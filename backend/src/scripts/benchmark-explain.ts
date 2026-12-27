import fs from 'fs';
import path from 'path';
import mongoose, { mongo } from 'mongoose';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { COLLECTIONS } from './database-target';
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
  resultDigest: string;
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
  speedupFactor: string | null;
  resultsMatch: boolean;
}

interface BenchmarkReportFile {
  generatedAt: string;
  datasetTotalDocs: number;
  before?: PhaseSnapshot;
  after?: PhaseSnapshot;
  comparison?: ComparisonRow[];
}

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

  if (node.queryPlan && typeof node.queryPlan === 'object') {
    walkPlan(node.queryPlan as PlanNode, stages, meta);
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
      const resultsMatch = bq.resultDigest === aq.resultDigest && bq.nReturned === aq.nReturned;
      const ratio = resultsMatch && bq.nReturned > 0 && aq.wallClockAvgMs > 0
        ? (bq.wallClockAvgMs / aq.wallClockAvgMs).toFixed(2) : null;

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
        resultsMatch,
        speedupFactor: ratio ? `${ratio}x` : null,
      };
    });
}

type Phase = 'before' | 'after';

async function run() {
  const { values } = parseArgs({ options: {
    phase: { type: 'string', default: 'both' }, output: { type: 'string' },
  } });
  if (!['before', 'after', 'both'].includes(values.phase)) {
    throw new Error('--phase phải là before, after hoặc both.');
  }
  const output = values.output ?? path.resolve(__dirname, '../../../backups', `benchmark-${Date.now()}.json`);
  if (!output.endsWith('.json') || fs.existsSync(output)) {
    throw new Error('Chọn file .json mới. Benchmark không ghi đè kết quả cũ.');
  }

  await connectDatabase();
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is not ready');
  const collectionCounts: Record<string, number> = {};
  const indexesByCollection: Record<string, string[]> = {};
  let datasetTotalDocs = 0;
  for (const name of COLLECTIONS) {
    const collection = db.collection(name);
    collectionCounts[name] = await collection.countDocuments();
    datasetTotalDocs += collectionCounts[name];
    indexesByCollection[name] = (await collection.indexes()).map((i) => i.name ?? '');
  }
  if (values.phase !== 'before' && !indexesByCollection.jobs.includes('idx_jobs_text_search')) {
    throw new Error('Chưa có Text Index. Chạy migrate:up hoặc chỉ đo --phase=before.');
  }

  const sampleInterviewApp = await db.collection('applications')
    .findOne({ status: 'INTERVIEW' }, { projection: { company_id: 1 } });
  const targetCompanyId = sampleInterviewApp?.company_id ?? (
    await db.collection('companies')
      .find({ verified_status: 'VERIFIED' }).sort({ tax_code: 1 }).limit(1).next()
  )?._id;
  if (!targetCompanyId) throw new Error('Thiếu công ty đã duyệt để đo benchmark.');

  const filters: Array<{
    id: string; name: string; collection: string; indexGroup: string; filter: mongo.Document;
  }> = [
    {
      id: 'Q1', name: 'Lọc và sắp xếp tin tuyển dụng', collection: 'jobs', indexGroup: 'Compound ESR',
      filter: { status: 'OPEN', 'company_snapshot.city': 'Đà Nẵng', work_mode: 'REMOTE' },
    },
    {
      id: 'Q2', name: 'Đơn ứng tuyển theo công ty và trạng thái', collection: 'applications',
      indexGroup: 'Compound ESR', filter: { company_id: targetCompanyId, status: 'INTERVIEW' },
    },
    {
      id: 'Q3a', name: 'Lọc tin tuyển dụng theo kỹ năng', collection: 'jobs', indexGroup: 'Multikey',
      filter: { skills: 'Kubernetes', status: 'OPEN' },
    },
    {
      id: 'Q3b', name: 'Lọc CV theo kỹ năng', collection: 'resumes', indexGroup: 'Multikey',
      filter: { skills: 'Elasticsearch' },
    },
    {
      id: 'Q4', name: 'So sánh tìm kiếm regex và text', collection: 'jobs',
      indexGroup: 'Regex vs. Text', filter: { status: 'OPEN' },
    },
  ];

  // Construct once. Both variants use exactly the same city, mode, expiration
  // instant and facet branches. Only the text search strategy changes.
  // Stabilize $sort in results and tie-break by_skills before $limit so BEFORE
  // (COLLSCAN) and AFTER (IXSCAN) return identical deterministic slices.
  const searchPipeline = buildSearchJobsPipeline({
    q: 'kỹ sư devops', city: 'Đà Nẵng', work_mode: 'HYBRID', status: 'OPEN', page: 1, limit: 20,
  }) as mongo.Document[];
  const facetStage = searchPipeline.find((stage) => '$facet' in stage)?.$facet as
    | Record<string, mongo.Document[]>
    | undefined;
  if (facetStage) {
    if (Array.isArray(facetStage.results)) {
      facetStage.results = facetStage.results.map((stage) =>
        '$sort' in stage ? { $sort: { created_at: -1, _id: -1 } } : stage
      );
    }
    if (Array.isArray(facetStage.by_skills)) {
      facetStage.by_skills = facetStage.by_skills.flatMap((stage) =>
        '$sortByCount' in stage
          ? [{ $group: { _id: stage.$sortByCount, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }]
          : [stage]
      );
    }
  }
  const report: BenchmarkReportFile = { generatedAt: new Date().toISOString(), datasetTotalDocs };

  const executePhase = async (phase: Phase): Promise<PhaseSnapshot> => {
    const before = phase === 'before';
    // A per-operation natural hint gives the baseline without modifying indexes.
    const options = before ? { hint: { $natural: 1 } } : {};
    const queries: QueryBenchmarkMetric[] = [];
    for (const spec of filters) {
      const filter = { ...spec.filter };
      const sort: mongo.Sort = spec.id === 'Q4' ? { created_at: -1, _id: -1 } : { created_at: -1 };
      if (spec.id === 'Q4') {
        if (before) filter.search_normalized = { $regex: '\\bblockchain\\b' };
        else filter.$text = { $search: '"blockchain"' };
      }
      const cursor = () => db.collection(spec.collection).find(filter, options).sort(sort).limit(20);
      const explain = await cursor().explain('executionStats');
      const { winningPlan, executionStats } = extractCursorExplain(explain);
      const rows = await cursor().toArray();
      // Q1–Q3 are sorted only by date to preserve ESR. Equal dates may be
      // returned in any order. Q4 uses _id to break ties consistently.
      const signature = rows.map((r) => spec.id === 'Q4' ? r._id : r.created_at);
      queries.push({
        id: spec.id, name: spec.name, collection: spec.collection, indexGroup: spec.indexGroup,
        queryDescription: JSON.stringify({ filter, sort, limit: 20, ...options }),
        ...summarizePlan(winningPlan),
        nReturned: rows.length,
        resultDigest: digest(signature),
        totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
        totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
        executionTimeMillis: Number(executionStats.executionTimeMillis ?? 0),
        wallClockAvgMs: await measureWallClockAvg(() => cursor().toArray()),
      });
    }

    const pipeline = structuredClone(searchPipeline);
    if (before) {
      const match = pipeline[0].$match;
      delete match.$text;
      match.search_normalized = { $regex: '\\bdevops\\b' };
    }
    const aggregate = () => db.collection('jobs').aggregate(pipeline, options);
    const explain = await aggregate().explain('executionStats');
    const { winningPlan, executionStats } = extractCursorExplain(explain);
    const [facet] = await aggregate().toArray();
    const facets = ['by_city', 'by_work_mode', 'by_skills', 'by_salary_bucket'].map((name) =>
      facet[name].map((value: unknown) => JSON.stringify(value)).sort()
    );
    const lastStageMs = Number(explain.stages?.at(-1)?.executionTimeMillisEstimate ?? 0);
    queries.push({
      id: 'Q5', name: 'Tìm kiếm đa tiêu chí và $facet', collection: 'jobs', indexGroup: 'Regex vs. Text',
      queryDescription: JSON.stringify({ match: pipeline[0].$match, page: 1, limit: 20, ...options }),
      ...summarizePlan(winningPlan),
      nReturned: facet.total_count[0]?.total ?? 0,
      resultDigest: digest([facet.results.map((r: mongo.Document) => r._id), facet.total_count, facets]),
      totalKeysExamined: Number(executionStats.totalKeysExamined ?? 0),
      totalDocsExamined: Number(executionStats.totalDocsExamined ?? 0),
      executionTimeMillis: Math.max(Number(executionStats.executionTimeMillis ?? 0), lastStageMs),
      wallClockAvgMs: await measureWallClockAvg(() => aggregate().toArray()),
    });
    printPhaseTable(phase, queries);
    return { capturedAt: new Date().toISOString(), collectionCounts, indexesByCollection, queries };
  };

  if (values.phase !== 'after') report.before = await executePhase('before');
  if (values.phase !== 'before') report.after = await executePhase('after');
  if (report.before && report.after) {
    report.comparison = buildComparison(report.before, report.after);
    console.table(report.comparison.map((row) => ({
      ID: row.id, Before: row.beforeStage, After: row.afterStage, Match: row.resultsMatch,
      BeforeMs: row.beforeWallMs, AfterMs: row.afterWallMs, Speedup: row.speedupFactor ?? 'N/A',
    })));
    if (report.comparison.some((row) => !row.resultsMatch)) {
      console.error('Kết quả khác nhau, không tính mức tăng tốc của các truy vấn đó.');
      process.exitCode = 1;
    }
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2), { flag: 'wx' });
  console.log(`[benchmark:explain] Saved ${output}`);
}

function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

run()
  .catch((err) => {
    console.error('[benchmark:explain] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
