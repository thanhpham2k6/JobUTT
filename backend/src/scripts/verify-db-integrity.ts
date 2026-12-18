import mongoose, { Connection } from 'mongoose';
import { env } from '../config/env';

const EXPECTED_COLLECTIONS = [
  'companies',
  'users',
  'resumes',
  'jobs',
  'applications',
  'saved_jobs',
  'interviews',
] as const;

const EXPECTED_VIEWS = ['v_recruitment_funnel', 'v_hot_skills_stats'] as const;
const EXPECTED_TOTAL_DOCS = 191001;
const EXPECTED_CUSTOM_INDEXES = 18;

interface CollectionInfoDoc {
  name: string;
  type?: string;
  options?: {
    validator?: { $jsonSchema?: unknown };
    validationLevel?: string;
    validationAction?: string;
    viewOn?: string;
  };
}

interface PlanNode {
  stage?: string;
  indexName?: string;
  inputStage?: PlanNode;
  inputStages?: PlanNode[];
}

function collectStages(node: PlanNode | undefined, stages: string[], indexes: string[]): void {
  if (!node) return;
  if (node.stage) stages.push(node.stage);
  if (node.indexName) indexes.push(node.indexName);
  if (node.inputStage) collectStages(node.inputStage, stages, indexes);
  if (Array.isArray(node.inputStages)) {
    for (const child of node.inputStages) {
      collectStages(child, stages, indexes);
    }
  }
}

async function main(): Promise<void> {
  const allowDegraded = process.argv.includes('--allow-degraded');
  const jsonOutput = process.argv.includes('--json');

  let adminConn: Connection | null = null;
  let appConn: Connection | null = null;
  let reportConn: Connection | null = null;

  try {
    const adminUri = env.MONGO_ADMIN_URI;
    if (!adminUri) {
      throw new Error('Thiếu biến môi trường MONGO_ADMIN_URI trong backend/.env');
    }

    adminConn = await mongoose
      .createConnection(adminUri, { autoCreate: false, autoIndex: false })
      .asPromise();
    const adminDb = adminConn.db;
    if (!adminDb) throw new Error('Không thể lấy handle DB từ MONGO_ADMIN_URI');

    const hello = await adminDb.command({ hello: 1 });
    const replicaSet = typeof hello.setName === 'string' ? hello.setName : 'unknown';

    const rawCollections = (await adminDb
      .listCollections({}, { nameOnly: false })
      .toArray()) as unknown as CollectionInfoDoc[];

    const collectionMap = new Map<string, CollectionInfoDoc>();
    for (const c of rawCollections) {
      collectionMap.set(c.name, c);
    }

    const collectionReport: Array<{
      name: string;
      exists: boolean;
      count: number;
      hasJsonSchema: boolean;
      validationLevel: string;
      validationAction: string;
      customIndexes: string[];
    }> = [];

    let totalDocs = 0;
    let strictSchemaCount = 0;
    let totalCustomIndexes = 0;

    for (const name of EXPECTED_COLLECTIONS) {
      const meta = collectionMap.get(name);
      const exists = Boolean(meta && meta.type === 'collection');
      if (!exists) {
        collectionReport.push({
          name,
          exists: false,
          count: 0,
          hasJsonSchema: false,
          validationLevel: 'MISSING',
          validationAction: 'MISSING',
          customIndexes: [],
        });
        continue;
      }

      const col = adminDb.collection(name);
      const count = await col.countDocuments();
      totalDocs += count;

      const hasJsonSchema = Boolean(meta?.options?.validator?.$jsonSchema);
      const validationLevel = meta?.options?.validationLevel ?? 'none';
      const validationAction = meta?.options?.validationAction ?? 'none';
      if (hasJsonSchema && validationLevel === 'strict' && validationAction === 'error') {
        strictSchemaCount += 1;
      }

      const rawIndexes = await col.indexes();
      const customIndexes = rawIndexes
        .map((i) => i.name)
        .filter((idxName): idxName is string => Boolean(idxName && idxName !== '_id_'))
        .sort();
      totalCustomIndexes += customIndexes.length;

      collectionReport.push({
        name,
        exists: true,
        count,
        hasJsonSchema,
        validationLevel,
        validationAction,
        customIndexes,
      });
    }

    // Kiểm tra tài khoản admin mặc định
    const adminUserDoc = collectionMap.has('users')
      ? await adminDb
          .collection('users')
          .findOne({ email: 'admin@jobutt.edu.vn' }, { projection: { email: 1, role: 1, status: 1 } })
      : null;

    // Kiểm tra 2 Read-only Views
    const viewReport = EXPECTED_VIEWS.map((viewName) => {
      const meta = collectionMap.get(viewName);
      return {
        name: viewName,
        exists: Boolean(meta && meta.type === 'view'),
        viewOn: meta?.options?.viewOn ?? null,
      };
    });

    // Kiểm tra 2 DB Users (RBAC Lớp 2)
    appConn = await mongoose
      .createConnection(env.MONGO_APP_URI, { autoCreate: false, autoIndex: false })
      .asPromise();
    const appPing = await appConn.db!.command({ ping: 1 });
    const appCanReadAdmin = collectionMap.has('users')
      ? Boolean(await appConn.db!.collection('users').findOne({ email: 'admin@jobutt.edu.vn' }))
      : false;

    reportConn = await mongoose
      .createConnection(env.MONGO_REPORT_URI, { autoCreate: false, autoIndex: false })
      .asPromise();
    const reportDb = reportConn.db!;

    let funnelSampleCount = 0;
    let hotSkillsSampleCount = 0;
    let reportViewsReadable = false;
    try {
      const [funnelRows, skillRows] = await Promise.all([
        reportDb.collection('v_recruitment_funnel').find({}).limit(1).toArray(),
        reportDb.collection('v_hot_skills_stats').find({}).limit(1).toArray(),
      ]);
      funnelSampleCount = funnelRows.length;
      hotSkillsSampleCount = skillRows.length;
      reportViewsReadable = true;
    } catch {
      reportViewsReadable = false;
    }

    let reportBlockedBaseCollection = false;
    let reportBlockedErrorCode: number | null = null;
    try {
      await reportDb.collection('users').find({}).limit(1).toArray();
    } catch (err) {
      const mongoErr = err as { code?: number };
      reportBlockedErrorCode = mongoErr.code ?? null;
      reportBlockedBaseCollection = mongoErr.code === 13;
    }

    // Kiểm tra nhanh .explain("executionStats") trên jobs để xác nhận Index hoạt động (IXSCAN)
    let jobsExplain: {
      executed: boolean;
      stages: string[];
      indexNames: string[];
      usesIxscan: boolean;
      nReturned: number;
      totalDocsExamined: number;
      totalKeysExamined: number;
      executionTimeMillis: number;
    } = {
      executed: false,
      stages: [],
      indexNames: [],
      usesIxscan: false,
      nReturned: 0,
      totalDocsExamined: 0,
      totalKeysExamined: 0,
      executionTimeMillis: 0,
    };

    if (collectionMap.get('jobs')?.type === 'collection') {
      const explainDoc = (await adminDb
        .collection('jobs')
        .find({
          status: 'OPEN',
          'company_snapshot.city': 'Hà Nội',
          work_mode: 'HYBRID',
        })
        .sort({ created_at: -1 })
        .limit(20)
        .explain('executionStats')) as {
        queryPlanner?: { winningPlan?: PlanNode };
        executionStats?: {
          nReturned?: number;
          totalDocsExamined?: number;
          totalKeysExamined?: number;
          executionTimeMillis?: number;
        };
      };

      const stages: string[] = [];
      const indexNames: string[] = [];
      collectStages(explainDoc.queryPlanner?.winningPlan, stages, indexNames);
      jobsExplain = {
        executed: true,
        stages,
        indexNames,
        usesIxscan: stages.includes('IXSCAN'),
        nReturned: explainDoc.executionStats?.nReturned ?? 0,
        totalDocsExamined: explainDoc.executionStats?.totalDocsExamined ?? 0,
        totalKeysExamined: explainDoc.executionStats?.totalKeysExamined ?? 0,
        executionTimeMillis: explainDoc.executionStats?.executionTimeMillis ?? 0,
      };
    }

    const existingCollectionsCount = collectionReport.filter((c) => c.exists).length;
    const existingViewsCount = viewReport.filter((v) => v.exists).length;

    const allChecksPassed =
      existingCollectionsCount === EXPECTED_COLLECTIONS.length &&
      totalDocs === EXPECTED_TOTAL_DOCS &&
      strictSchemaCount === EXPECTED_COLLECTIONS.length &&
      totalCustomIndexes === EXPECTED_CUSTOM_INDEXES &&
      existingViewsCount === EXPECTED_VIEWS.length &&
      Boolean(adminUserDoc && adminUserDoc.role === 'ADMIN' && adminUserDoc.status === 'ACTIVE') &&
      appPing.ok === 1 &&
      appCanReadAdmin &&
      reportViewsReadable &&
      funnelSampleCount > 0 &&
      hotSkillsSampleCount > 0 &&
      reportBlockedBaseCollection &&
      jobsExplain.usesIxscan;

    const summary = {
      checkedAt: new Date().toISOString(),
      replicaSet,
      existingCollectionsCount,
      totalDocs,
      strictSchemaCount,
      totalCustomIndexes,
      existingViewsCount,
      adminAccountIntact: Boolean(
        adminUserDoc && adminUserDoc.role === 'ADMIN' && adminUserDoc.status === 'ACTIVE'
      ),
      usersCheck: {
        jobutt_app_rw: { connected: appPing.ok === 1, canReadAdmin: appCanReadAdmin },
        jobutt_report_ro: {
          viewsReadable: reportViewsReadable,
          funnelSampleCount,
          hotSkillsSampleCount,
          blockedBaseUsersCode13: reportBlockedBaseCollection,
          blockedErrorCode: reportBlockedErrorCode,
        },
      },
      jobsExplain,
      collections: collectionReport,
      views: viewReport,
      allChecksPassed,
    };

    if (jsonOutput) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      console.log('========================================================================');
      console.log(' JOBUTT — KIEM DINH TOAN VEN CO SO DU LIEU (jobutt_db / Replica Set ' + replicaSet + ')');
      console.log('========================================================================');
      console.log(`Thoi diem kiem tra : ${summary.checkedAt}`);
      console.log(
        `Tong quan          : ${existingCollectionsCount}/7 Collections | ${totalDocs.toLocaleString('en-US')} ban ghi | ${strictSchemaCount}/7 $jsonSchema strict | ${totalCustomIndexes}/18 Custom Indexes | ${existingViewsCount}/2 Views`
      );
      console.log('');
      console.log('1. Chi tiet 7 Collection, $jsonSchema & Custom Indexes:');
      console.log(
        '   Collection      | Ton tai | Ban ghi   | $jsonSchema (level/action) | Custom Indexes'
      );
      console.log(
        '   ----------------+---------+-----------+----------------------------+---------------'
      );
      for (const c of collectionReport) {
        const schemaLabel = c.hasJsonSchema
          ? `${c.validationLevel}/${c.validationAction}`
          : 'NONE';
        console.log(
          `   ${c.name.padEnd(15)} | ${(c.exists ? 'CO' : 'MAT').padEnd(7)} | ${c.count
            .toLocaleString('en-US')
            .padStart(9)} | ${schemaLabel.padEnd(26)} | ${c.customIndexes.length}`
        );
      }
      console.log(
        `   TONG CONG       | ${existingCollectionsCount}/7     | ${totalDocs
          .toLocaleString('en-US')
          .padStart(9)} | ${strictSchemaCount}/7 strict/error           | ${totalCustomIndexes}`
      );

      console.log('');
      console.log('2. Danh sach 18 Custom Indexes hien co:');
      for (const c of collectionReport) {
        if (c.customIndexes.length > 0) {
          console.log(`   - ${c.name} (${c.customIndexes.length}): ${c.customIndexes.join(', ')}`);
        }
      }

      console.log('');
      console.log('3. Read-only Views:');
      for (const v of viewReport) {
        console.log(
          `   - ${v.name}: ${v.exists ? `TON TAI (viewOn: ${v.viewOn})` : 'KHONG TON TAI'}`
        );
      }

      console.log('');
      console.log('4. Tai khoan quan tri & RBAC Lop 2 (DB Users):');
      console.log(
        `   - admin@jobutt.edu.vn : ${summary.adminAccountIntact ? 'NGUYEN VEN (ADMIN / ACTIVE)' : 'LOI / KHONG TON TAI'}`
      );
      console.log(
        `   - jobutt_app_rw       : ${appPing.ok === 1 && appCanReadAdmin ? 'KET NOI & DOC OK' : 'LOI'}`
      );
      console.log(
        `   - jobutt_report_ro    : doc 2 Views = ${reportViewsReadable ? `OK (funnel=${funnelSampleCount}, hot_skills=${hotSkillsSampleCount})` : 'LOI'} | chan doc bang goc users = ${reportBlockedBaseCollection ? `OK (code: ${reportBlockedErrorCode} Unauthorized)` : 'LOI'}`
      );

      console.log('');
      console.log('5. Kiem chung explain("executionStats") tren jobs (Q1 Compound ESR):');
      if (jobsExplain.executed) {
        console.log(
          `   - Stages: ${jobsExplain.stages.join(' -> ')} | Index: ${jobsExplain.indexNames.join(', ') || 'NONE'}`
        );
        console.log(
          `   - IXSCAN: ${jobsExplain.usesIxscan ? 'DAT' : 'KHONG'} | nReturned=${jobsExplain.nReturned} | docsExamined=${jobsExplain.totalDocsExamined} | keysExamined=${jobsExplain.totalKeysExamined} | time=${jobsExplain.executionTimeMillis} ms`
        );
      } else {
        console.log('   - Bo qua do collection jobs dang khong ton tai.');
      }

      console.log('');
      console.log(
        `KET LUAN: ${allChecksPassed ? 'DAT 100% TOAN VEN DU LIEU, SCHEMA, INDEX, VIEWS & RBAC' : 'PHAT HIEN THIEU HUT / CHUA DAT TOAN VEN'}`
      );
      console.log('========================================================================');
    }

    if (!allChecksPassed && !allowDegraded) {
      process.exitCode = 1;
    }
  } finally {
    await Promise.allSettled([
      reportConn?.close(),
      appConn?.close(),
      adminConn?.close(),
    ]);
  }
}

main().catch((err) => {
  console.error('[db:verify] Loi khi kiem dinh CSDL:', err);
  process.exit(1);
});
