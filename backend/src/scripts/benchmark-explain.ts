import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { buildSearchJobsPipeline } from '../modules/jobs/job.service';

interface PlanSummary {
  stageChain: string;
  scanStage: string;
  indexName: string | null;
  isMultiKey: boolean;
  inMemorySort: boolean;
}

interface QueryBenchmarkMetric {
  id: string;
  name: string;
  collection: string;
  indexGroup: string;
  queryDescription: string;
  scanStage: string;
  stageChain: string;
  indexName: string | null;
  isMultiKey: boolean;
  inMemorySort: boolean;
  nReturned: number;
  totalKeysExamined: number;
  totalDocsExamined: number;
  executionTimeMillis: number;
  wallClockAvgMs: number;
}

interface PhaseSnapshot {
  capturedAt: string;
  collectionCounts: Record<string, number>;
  indexesByCollection: Record<string, string[]>;
  queries: QueryBenchmarkMetric[];
}

interface ComparisonRow {
  id: string;
  name: string;
  collection: string;
  indexGroup: string;
  beforeStage: string;
  afterStage: string;
  afterIndexName: string | null;
  beforeDocsExamined: number;
  afterDocsExamined: number;
  docsReductionPct: number;
  beforeKeysExamined: number;
  afterKeysExamined: number;
  beforeTimeMs: number;
  afterTimeMs: number;
  beforeWallMs: number;
  afterWallMs: number;
  speedupFactor: string;
}

interface BenchmarkReportFile {
  generatedAt: string;
  datasetTotalDocs: number;
  before?: PhaseSnapshot;
  after?: PhaseSnapshot;
  comparison?: ComparisonRow[];
}

const OUTPUT_FILE = path.resolve(
  __dirname,
  '../../../docs/benchmarks/week7-explain-results.json'
);

type PlanNode = Record<string, unknown>;

function walkPlan(
  node: PlanNode | undefined,
  stages: string[],
  meta: {
    scanStage: string | null;
    indexName: string | null;
    isMultiKey: boolean;
    inMemorySort: boolean;
  }
): void {
  if (!node || typeof node !== 'object') return;

  const stage = typeof node.stage === 'string' ? node.stage : null;
  if (stage) {
    stages.push(stage);
    if (stage === 'SORT') {
      meta.inMemorySort = true;
    }
    if (stage === 'COLLSCAN' || stage === 'IXSCAN' || stage === 'TEXT_MATCH') {
      if (!meta.scanStage || stage === 'TEXT_MATCH' || stage === 'IXSCAN') {
        meta.scanStage = stage;
      }
    }
    if (typeof node.indexName === 'string' && !meta.indexName) {
      meta.indexName = node.indexName;
    }
    if (node.isMultiKey === true) {
      meta.isMultiKey = true;
    }
  }

  if (node.inputStage && typeof node.inputStage === 'object') {
    walkPlan(node.inputStage as PlanNode, stages, meta);
  }
  if (Array.isArray(node.inputStages)) {
    for (const child of node.inputStages) {
      walkPlan(child as PlanNode, stages, meta);
    }
  }
}

function summarizePlan(winningPlan: PlanNode | undefined): PlanSummary {
  const stages: string[] = [];
  const meta = {
    scanStage: null as string | null,
    indexName: null as string | null,
    isMultiKey: false,
    inMemorySort: false,
  };
  walkPlan(winningPlan, stages, meta);

  return {
    stageChain: stages.join(' -> ') || 'UNKNOWN',
    scanStage: meta.scanStage ?? stages[stages.length - 1] ?? 'UNKNOWN',
    indexName: meta.indexName,
    isMultiKey: meta.isMultiKey,
    inMemorySort: meta.inMemorySort,
  };
}

function parsePhaseArg(): 'before' | 'after' | 'auto' {
  for (const arg of process.argv.slice(2)) {
    if (arg === '--phase=before') return 'before';
    if (arg === '--phase=after') return 'after';
  }
  return 'auto';
}

async function measureWallClockAvg(fn: () => Promise<unknown>, runs = 3): Promise<number> {
  // Chạy 1 lần warm-up nhẹ rồi đo trung bình
  await fn();
  const times: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const t0 = performance.now();
    await fn();
    times.push(performance.now() - t0);
  }
  const avg = times.reduce((acc, v) => acc + v, 0) / times.length;
  return Number(avg.toFixed(2));
}

function extractCursorExplain(explainResult: Record<string, unknown>): {
  winningPlan: PlanNode | undefined;
  executionStats: Record<string, unknown>;
} {
  if (explainResult.executionStats && explainResult.queryPlanner) {
    const qp = explainResult.queryPlanner as Record<string, unknown>;
    return {
      winningPlan: qp.winningPlan as PlanNode | undefined,
      executionStats: explainResult.executionStats as Record<string, unknown>,
    };
  }

  // Trường hợp Aggregation pipeline: stages[0].$cursor chứa queryPlanner & executionStats
  const stages = explainResult.stages as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(stages) && stages.length > 0) {
    const cursorStage = stages[0].$cursor as Record<string, unknown> | undefined;
    if (cursorStage) {
      const qp = (cursorStage.queryPlanner ?? {}) as Record<string, unknown>;
      const stats = (cursorStage.executionStats ?? {}) as Record<string, unknown>;
      return {
        winningPlan: qp.winningPlan as PlanNode | undefined,
        executionStats: stats,
      };
    }
  }

  return { winningPlan: undefined, executionStats: {} };
}

function printPhaseTable(phase: string, metrics: QueryBenchmarkMetric[]): void {
  console.log(`\n=== EXPLAIN BENCHMARK — PHASE: ${phase.toUpperCase()} ===`);
  const rows = metrics.map((m) => ({
    ID: m.id,
    Collection: m.collection,
    Stage: m.scanStage,
    Index: m.indexName ?? '(none)',
    InMemSort: m.inMemorySort ? 'YES' : 'NO',
    Returned: m.nReturned,
    KeysExamined: m.totalKeysExamined,
    DocsExamined: m.totalDocsExamined,
    ExplainMs: m.executionTimeMillis,
    WallAvgMs: m.wallClockAvgMs,
  }));
  console.table(rows);
}

function buildComparison(
  before: PhaseSnapshot,
  after: PhaseSnapshot
): ComparisonRow[] {
  const afterById = new Map(after.queries.map((q) => [q.id, q]));

  return before.queries
    .filter((bq) => afterById.has(bq.id))
    .map((bq) => {
      const aq = afterById.get(bq.id)!;
      const docsReductionPct =
        bq.totalDocsExamined > 0
          ? Number(
              (
                ((bq.totalDocsExamined - aq.totalDocsExamined) / bq.totalDocsExamined) *
                100
              ).toFixed(2)
            )
          : 0;
      const ratio =
        aq.wallClockAvgMs > 0
          ? Number((bq.wallClockAvgMs / aq.wallClockAvgMs).toFixed(1))
          : bq.wallClockAvgMs;

      return {
        id: bq.id,
        name: bq.name,
        collection: bq.collection,
        indexGroup: bq.indexGroup,
        beforeStage: bq.stageChain,
        afterStage: aq.stageChain,
        afterIndexName: aq.indexName,
        beforeDocsExamined: bq.totalDocsExamined,
        afterDocsExamined: aq.totalDocsExamined,
        docsReductionPct,
        beforeKeysExamined: bq.totalKeysExamined,
        afterKeysExamined: aq.totalKeysExamined,
        beforeTimeMs: bq.executionTimeMillis,
        afterTimeMs: aq.executionTimeMillis,
        beforeWallMs: bq.wallClockAvgMs,
        afterWallMs: aq.wallClockAvgMs,
        speedupFactor: `${ratio}x`,
      };
    });
}

async function run(): Promise<void> {
  await connectDatabase();
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is not ready');

  const collections = [
    'companies',
    'users',
    'resumes',
    'jobs',
    'applications',
    'saved_jobs',
    'interviews',
  ];

  const collectionCounts: Record<string, number> = {};
  const indexesByCollection: Record<string, string[]> = {};
  let totalDocs = 0;

  for (const name of collections) {
    const cnt = await db.collection(name).countDocuments();
    collectionCounts[name] = cnt;
    totalDocs += cnt;
    const idxs = await db.collection(name).indexes();
    indexesByCollection[name] = idxs.map((idx) => idx.name ?? '');
  }

  const hasTextIndex = (indexesByCollection.jobs ?? []).includes('idx_jobs_text_search');
  const requestedPhase = parsePhaseArg();
  const phase: 'before' | 'after' =
    requestedPhase === 'auto' ? (hasTextIndex ? 'after' : 'before') : requestedPhase;

  // Lấy cố định 1 company VERIFIED đầu tiên theo tax_code để Q2 nhất quán giữa BEFORE & AFTER
  const targetCompany = await db
    .collection('companies')
    .find({ verified_status: 'VERIFIED' })
    .sort({ tax_code: 1 })
    .limit(1)
    .next();

  if (!targetCompany) {
    throw new Error('Không có dữ liệu companies để chạy benchmark. Hãy chạy npm run seed:scale trước.');
  }

  const metrics: QueryBenchmarkMetric[] = [];

  // =========================================================
  // Q1: Compound Index (ESR) — Lọc & sắp xếp tin tuyển dụng
  // =========================================================
  {
    const filter = {
      status: 'OPEN',
      'company_snapshot.city': 'Đà Nẵng',
      work_mode: 'REMOTE',
    };
    const sortSpec = { created_at: -1 as const };
    const explain = (await db
      .collection('jobs')
      .find(filter)
      .sort(sortSpec)
      .limit(20)
      .explain('executionStats')) as Record<string, unknown>;
    const { winningPlan, executionStats } = extractCursorExplain(explain);
    const plan = summarizePlan(winningPlan);
    const wallClockAvgMs = await measureWallClockAvg(() =>
      db.collection('jobs').find(filter).sort(sortSpec).limit(20).toArray()
    );

    metrics.push({
      id: 'Q1',
      name: 'Lọc & sắp xếp tin tuyển dụng (ESR Compound)',
      collection: 'jobs',
      indexGroup: 'Compound Index (ESR)',
      queryDescription:
        'jobs.find({ status: "OPEN", "company_snapshot.city": "Đà Nẵng", work_mode: "REMOTE" }).sort({ created_at: -1 }).limit(20)',
      scanStage: plan.scanStage,
      stageChain: plan.stageChain,
      indexName: plan.indexName,
      isMultiKey: plan.isMultiKey,
      inMemorySort: plan.inMemorySort,
      nReturned: Number(executionStats.nReturned ?? 0),
      totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
      totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
      executionTimeMillis: Number(executionStats.executionTimeMillis ?? 0),
      wallClockAvgMs,
    });
  }

  // =========================================================
  // Q2: Compound Index (ESR) — Dashboard HR quản lý đơn ứng tuyển
  // =========================================================
  {
    const filter = {
      company_id: targetCompany._id,
      status: 'INTERVIEW',
    };
    const sortSpec = { created_at: -1 as const };
    const explain = (await db
      .collection('applications')
      .find(filter)
      .sort(sortSpec)
      .limit(20)
      .explain('executionStats')) as Record<string, unknown>;
    const { winningPlan, executionStats } = extractCursorExplain(explain);
    const plan = summarizePlan(winningPlan);
    const wallClockAvgMs = await measureWallClockAvg(() =>
      db.collection('applications').find(filter).sort(sortSpec).limit(20).toArray()
    );

    metrics.push({
      id: 'Q2',
      name: 'Dashboard HR lọc đơn theo công ty & trạng thái (ESR)',
      collection: 'applications',
      indexGroup: 'Compound Index (ESR)',
      queryDescription:
        'applications.find({ company_id, status: "INTERVIEW" }).sort({ created_at: -1 }).limit(20)',
      scanStage: plan.scanStage,
      stageChain: plan.stageChain,
      indexName: plan.indexName,
      isMultiKey: plan.isMultiKey,
      inMemorySort: plan.inMemorySort,
      nReturned: Number(executionStats.nReturned ?? 0),
      totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
      totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
      executionTimeMillis: Number(executionStats.executionTimeMillis ?? 0),
      wallClockAvgMs,
    });
  }

  // =========================================================
  // Q3a: Multikey Index — Lọc việc làm theo mảng skills[]
  // =========================================================
  {
    const filter = {
      skills: 'Kubernetes',
      status: 'OPEN',
    };
    const sortSpec = { created_at: -1 as const };
    const explain = (await db
      .collection('jobs')
      .find(filter)
      .sort(sortSpec)
      .limit(20)
      .explain('executionStats')) as Record<string, unknown>;
    const { winningPlan, executionStats } = extractCursorExplain(explain);
    const plan = summarizePlan(winningPlan);
    const wallClockAvgMs = await measureWallClockAvg(() =>
      db.collection('jobs').find(filter).sort(sortSpec).limit(20).toArray()
    );

    metrics.push({
      id: 'Q3a',
      name: 'Lọc tin tuyển dụng theo kỹ năng mảng skills[] (Multikey)',
      collection: 'jobs',
      indexGroup: 'Multikey Index',
      queryDescription:
        'jobs.find({ skills: "Kubernetes", status: "OPEN" }).sort({ created_at: -1 }).limit(20)',
      scanStage: plan.scanStage,
      stageChain: plan.stageChain,
      indexName: plan.indexName,
      isMultiKey: plan.isMultiKey,
      inMemorySort: plan.inMemorySort,
      nReturned: Number(executionStats.nReturned ?? 0),
      totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
      totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
      executionTimeMillis: Number(executionStats.executionTimeMillis ?? 0),
      wallClockAvgMs,
    });
  }

  // =========================================================
  // Q3b: Multikey Index — Lọc hồ sơ CV theo mảng skills[]
  // =========================================================
  {
    const filter = { skills: 'Elasticsearch' };
    const sortSpec = { created_at: -1 as const };
    const explain = (await db
      .collection('resumes')
      .find(filter)
      .sort(sortSpec)
      .limit(20)
      .explain('executionStats')) as Record<string, unknown>;
    const { winningPlan, executionStats } = extractCursorExplain(explain);
    const plan = summarizePlan(winningPlan);
    const wallClockAvgMs = await measureWallClockAvg(() =>
      db.collection('resumes').find(filter).sort(sortSpec).limit(20).toArray()
    );

    metrics.push({
      id: 'Q3b',
      name: 'Tìm ứng viên CV theo kỹ năng mảng skills[] (Multikey)',
      collection: 'resumes',
      indexGroup: 'Multikey Index',
      queryDescription:
        'resumes.find({ skills: "Elasticsearch" }).sort({ created_at: -1 }).limit(20)',
      scanStage: plan.scanStage,
      stageChain: plan.stageChain,
      indexName: plan.indexName,
      isMultiKey: plan.isMultiKey,
      inMemorySort: plan.inMemorySort,
      nReturned: Number(executionStats.nReturned ?? 0),
      totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
      totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
      executionTimeMillis: Number(executionStats.executionTimeMillis ?? 0),
      wallClockAvgMs,
    });
  }

  // =========================================================
  // Q4: Text Search — Tìm kiếm toàn văn tiếng Việt trên jobs
  //   - BEFORE (chưa có Text Index): $regex trên search_normalized -> COLLSCAN 40K
  //   - AFTER  (có idx_jobs_text_search): $text trên search_normalized/title -> TEXT_MATCH / IXSCAN
  // =========================================================
  {
    let explain: Record<string, unknown>;
    let wallClockAvgMs: number;
    let queryDescription: string;

    if (hasTextIndex) {
      const filter = {
        $text: { $search: '"blockchain"' },
        status: 'OPEN',
      };
      queryDescription =
        'jobs.find({ $text: { $search: "\\"blockchain\\"" }, status: "OPEN" }).sort({ score: { $meta: "textScore" } }).limit(20)';
      explain = (await db
        .collection('jobs')
        .find(filter, { projection: { score: { $meta: 'textScore' } } })
        .sort({ score: { $meta: 'textScore' } })
        .limit(20)
        .explain('executionStats')) as Record<string, unknown>;
      wallClockAvgMs = await measureWallClockAvg(() =>
        db
          .collection('jobs')
          .find(filter, { projection: { score: { $meta: 'textScore' } } })
          .sort({ score: { $meta: 'textScore' } })
          .limit(20)
          .toArray()
      );
    } else {
      const filter = {
        status: 'OPEN',
        search_normalized: { $regex: 'blockchain', $options: 'i' },
      };
      queryDescription =
        'jobs.find({ status: "OPEN", search_normalized: /blockchain/i }).sort({ created_at: -1 }).limit(20)';
      explain = (await db
        .collection('jobs')
        .find(filter)
        .sort({ created_at: -1 })
        .limit(20)
        .explain('executionStats')) as Record<string, unknown>;
      wallClockAvgMs = await measureWallClockAvg(() =>
        db.collection('jobs').find(filter).sort({ created_at: -1 }).limit(20).toArray()
      );
    }

    const { winningPlan, executionStats } = extractCursorExplain(explain);
    const plan = summarizePlan(winningPlan);

    metrics.push({
      id: 'Q4',
      name: 'Tìm kiếm toàn văn tiếng Việt không dấu (Text Search)',
      collection: 'jobs',
      indexGroup: 'Text Index',
      queryDescription,
      scanStage: plan.scanStage,
      stageChain: plan.stageChain,
      indexName: plan.indexName,
      isMultiKey: plan.isMultiKey,
      inMemorySort: plan.inMemorySort,
      nReturned: Number(executionStats.nReturned ?? 0),
      totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
      totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
      executionTimeMillis: Number(executionStats.executionTimeMillis ?? 0),
      wallClockAvgMs,
    });
  }

  // =========================================================
  // Q5: Aggregation $facet — Pipeline thực tế của GET /api/jobs/search
  // =========================================================
  {
    const searchQuery = {
      q: 'kỹ sư devops',
      city: 'Đà Nẵng',
      work_mode: 'HYBRID' as const,
      status: 'OPEN' as const,
      page: 1,
      limit: 20,
    };
    const pipeline = buildSearchJobsPipeline(searchQuery, { useTextIndex: hasTextIndex });
    const explain = (await db
      .collection('jobs')
      .aggregate(pipeline)
      .explain('executionStats')) as Record<string, unknown>;
    const { winningPlan, executionStats } = extractCursorExplain(explain);
    const plan = summarizePlan(winningPlan);

    const wallClockAvgMs = await measureWallClockAvg(() =>
      db.collection('jobs').aggregate(pipeline).toArray()
    );

    // Lấy tổng thời gian estimate của toàn bộ các stage aggregation nếu có
    const stages = explain.stages as Array<Record<string, unknown>> | undefined;
    const lastStageMs =
      Array.isArray(stages) && stages.length > 0
        ? Number(stages[stages.length - 1].executionTimeMillisEstimate ?? 0)
        : 0;
    const explainTimeMs = Math.max(
      Number(executionStats.executionTimeMillis ?? 0),
      lastStageMs
    );

    metrics.push({
      id: 'Q5',
      name: 'Aggregation $facet (GET /api/jobs/search 5 nhánh)',
      collection: 'jobs',
      indexGroup: 'Text + Compound Index',
      queryDescription:
        'GET /api/jobs/search?q=kỹ+sư+devops&city=Đà+Nẵng&work_mode=HYBRID ($match + $facet 5 nhánh)',
      scanStage: plan.scanStage,
      stageChain: plan.stageChain,
      indexName: plan.indexName,
      isMultiKey: plan.isMultiKey,
      inMemorySort: plan.inMemorySort,
      nReturned: Number(executionStats.nReturned ?? 0),
      totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
      totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
      executionTimeMillis: explainTimeMs,
      wallClockAvgMs,
    });
  }

  printPhaseTable(phase, metrics);

  // Đọc file kết quả hiện có (nếu đã lưu phase trước) để gộp BEFORE & AFTER
  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  let report: BenchmarkReportFile = {
    generatedAt: new Date().toISOString(),
    datasetTotalDocs: totalDocs,
  };

  if (fs.existsSync(OUTPUT_FILE)) {
    try {
      const existing = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8')) as BenchmarkReportFile;
      report = {
        ...existing,
        generatedAt: new Date().toISOString(),
        datasetTotalDocs: totalDocs,
      };
    } catch {
      // Bỏ qua nếu file JSON cũ không hợp lệ
    }
  }

  const snapshot: PhaseSnapshot = {
    capturedAt: new Date().toISOString(),
    collectionCounts,
    indexesByCollection,
    queries: metrics,
  };

  if (phase === 'before') {
    report.before = snapshot;
    delete report.after;
    delete report.comparison;
  } else {
    report.after = snapshot;
    if (report.before) {
      report.comparison = buildComparison(report.before, report.after);
    }
  }

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`[benchmark:explain] Saved ${phase.toUpperCase()} metrics to ${OUTPUT_FILE}`);

  if (report.comparison && report.comparison.length > 0) {
    console.log('\n=== SO SÁNH HIỆU NĂNG EXPLAIN: TRƯỚC (COLLSCAN) vs. SAU (IXSCAN) ===');
    console.table(
      report.comparison.map((c) => ({
        ID: c.id,
        Collection: c.collection,
        BeforeStage: c.beforeStage,
        AfterStage: c.afterStage,
        IndexUsed: c.afterIndexName ?? '-',
        DocsBefore: c.beforeDocsExamined,
        DocsAfter: c.afterDocsExamined,
        DocsSaved: `${c.docsReductionPct}%`,
        WallBeforeMs: c.beforeWallMs,
        WallAfterMs: c.afterWallMs,
        Speedup: c.speedupFactor,
      }))
    );
  }
}

run()
  .catch((err) => {
    console.error('[benchmark:explain] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
