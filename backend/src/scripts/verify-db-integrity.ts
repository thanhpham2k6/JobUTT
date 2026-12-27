import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { mongo } from 'mongoose';
import { env } from '../config/env';
import { slotMinutes } from '../modules/interviews/slot';
import { COLLECTIONS, databaseTarget } from './database-target';
import { getAdminEmail } from './seed-admin';

const VIEWS = {
  v_recruitment_funnel: 'applications',
  v_hot_skills_stats: 'jobs',
  v_report_jobs: 'jobs',
  v_report_interviews: 'interviews',
};

type CollectionName = typeof COLLECTIONS[number];

// Additional local indexes are fine. Check required names and constraints,
// rather than relying on a fixed global count.
const INDEXES: Record<CollectionName, string[]> = {
  companies: ['uq_companies_tax_code'],
  users: ['uq_users_email'],
  resumes: ['idx_resumes_candidate_default', 'idx_resumes_skills_created', 'puq_resumes_candidate_default'],
  jobs: [
    'idx_jobs_status_snapshot_city_mode_created', 'idx_jobs_status_location_city_mode_created',
    'idx_jobs_company_status_created', 'idx_jobs_skills_status_created', 'idx_jobs_text_search',
  ],
  applications: [
    'uq_applications_candidate_job', 'idx_applications_company_status_created',
    'idx_applications_candidate_created', 'idx_applications_job_status',
  ],
  saved_jobs: ['uq_saved_jobs_candidate_job'],
  interviews: [
    'puq_interviews_interviewer_slot', 'puq_interviews_candidate_slot',
    'puq_interviews_interviewer_minutes', 'puq_interviews_candidate_minutes',
    'idx_interviews_application_status', 'idx_interviews_company_status_date',
    'idx_interviews_candidate_date', 'idx_interviews_job_company_status',
  ],
};

function indexValid(name: string, indexes: mongo.Document[]) {
  const index = indexes.find((i) => i.name === name);
  if (!index) return false;
  if (name.startsWith('puq_')) {
    const filter = name.startsWith('puq_resumes') ? { is_default: true } : { status: 'SCHEDULED' };
    return index.unique === true && isDeepStrictEqual(index.partialFilterExpression, filter);
  }
  return !name.startsWith('uq_') || (index.unique === true && !index.partialFilterExpression);
}

// Stream projections only. Lookups below are linear in the number of documents
// and do not require one database round trip per foreign key.
export async function verifyRelationships(db: mongo.Db) {
  const issues: Record<string, number> = {};
  const check = (ok: boolean, rule: string) => {
    if (!ok) issues[rule] = (issues[rule] ?? 0) + 1;
  };
  const rows = (name: CollectionName, projection: mongo.Document) =>
    db.collection(name).find({}, { projection });

  const companies = new Set<string>();
  for await (const row of rows('companies', { _id: 1 })) companies.add(String(row._id));
  const users = new Map<string, { role: string; company: string }>();
  for await (const row of rows('users', { role: 1, company_id: 1 })) {
    const company = String(row.company_id);
    if (row.company_id) check(companies.has(company), 'users.company_id');
    users.set(String(row._id), { role: row.role, company });
  }
  const resumes = new Map<string, string>();
  for await (const row of rows('resumes', { candidate_id: 1 })) {
    const candidate = String(row.candidate_id);
    check(users.get(candidate)?.role === 'CANDIDATE', 'resumes.candidate_id');
    resumes.set(String(row._id), candidate);
  }

  const jobs = new Map<string, {
    company: string; appliedCount: number; hiredCount: number; applied: number; hired: number;
  }>();
  for await (const row of rows('jobs', {
    'company_snapshot.company_id': 1, created_by: 1, applied_count: 1,
    hired_count: 1, max_applications: 1, hiring_quota: 1,
  })) {
    const company = String(row.company_snapshot?.company_id);
    check(companies.has(company), 'jobs.company_snapshot.company_id');
    const hr = users.get(String(row.created_by));
    check(hr?.role === 'HR' && hr.company === company, 'jobs.created_by');
    check(row.applied_count <= row.max_applications && row.hired_count <= row.hiring_quota, 'jobs.quota');
    jobs.set(String(row._id), {
      company, appliedCount: row.applied_count, hiredCount: row.hired_count, applied: 0, hired: 0,
    });
  }
  const apps = new Map<string, { job: string; candidate: string; company: string }>();
  for await (const row of rows('applications', {
    candidate_id: 1, job_id: 1, company_id: 1, resume_id: 1, status: 1,
    'status_history.status': 1, 'status_history.changed_by': 1,
  })) {
    const candidate = String(row.candidate_id);
    const company = String(row.company_id);
    const jobId = String(row.job_id);
    const job = jobs.get(jobId);
    check(!!job, 'applications.job_id');
    check(job?.company === company && companies.has(company), 'applications.company_id');
    check(users.get(candidate)?.role === 'CANDIDATE', 'applications.candidate_id');
    check(resumes.get(String(row.resume_id)) === candidate, 'applications.resume_id');
    check(row.status_history?.at(-1)?.status === row.status, 'applications.status_history.status');
    for (const event of row.status_history ?? []) {
      check(users.has(String(event.changed_by)), 'applications.status_history.changed_by');
    }
    if (job) {
      job.applied++;
      if (row.status === 'HIRED') job.hired++;
    }
    apps.set(String(row._id), { job: jobId, candidate, company });
  }
  for (const job of jobs.values()) {
    check(job.applied === job.appliedCount, 'jobs.applied_count');
    check(job.hired === job.hiredCount, 'jobs.hired_count');
  }
  for await (const row of rows('saved_jobs', { candidate_id: 1, job_id: 1 })) {
    check(users.get(String(row.candidate_id))?.role === 'CANDIDATE', 'saved_jobs.candidate_id');
    check(jobs.has(String(row.job_id)), 'saved_jobs.job_id');
  }
  for await (const row of rows('interviews', {
    application_id: 1, job_id: 1, company_id: 1, candidate_id: 1, interviewer_id: 1,
    interview_date: 1, time_slot: 1, slot_minutes: 1, status: 1,
  })) {
    const app = apps.get(String(row.application_id));
    check(!!app, 'interviews.application_id');
    check(app?.candidate === String(row.candidate_id), 'interviews.candidate_id');
    check(app?.company === String(row.company_id), 'interviews.company_id');
    check(app?.job === String(row.job_id), 'interviews.job_id');
    const hr = users.get(String(row.interviewer_id));
    check(hr?.role === 'HR' && hr.company === String(row.company_id), 'interviews.interviewer_id');
    if (row.status === 'SCHEDULED') {
      try {
        check(row.interview_date.getTime() % 86_400_000 === 0 &&
          isDeepStrictEqual(row.slot_minutes, slotMinutes(row.time_slot)), 'interviews.slot_minutes');
      } catch {
        check(false, 'interviews.slot_minutes');
      }
    }
  }
  return issues;
}

async function dataDigest(db: mongo.Db, name: string) {
  const hash = createHash('sha256');
  // Exact BSON, sorted by _id so the order of insertion during restore is irrelevant.
  for await (const row of db.collection(name).find({}, { raw: true }).sort({ _id: 1 })) {
    hash.update(row as unknown as Buffer);
  }
  return hash.digest('hex');
}

function planStages(node: mongo.Document | undefined): string[] {
  if (!node) return [];
  const children = [node.queryPlan, node.inputStage, ...(node.inputStages ?? [])].filter(Boolean);
  return [...(node.stage ? [node.stage] : []), ...children.flatMap(planStages)];
}

async function main() {
  const { values } = parseArgs({ options: {
    'allow-degraded': { type: 'boolean' }, json: { type: 'boolean' },
    'write-baseline': { type: 'string' }, baseline: { type: 'string' },
  } });
  const save = values['write-baseline'];
  const compare = values.baseline;
  if ((save && compare) || [save, compare].some((p) => p !== undefined && !p.endsWith('.json'))) {
    throw new Error('Chọn --write-baseline=<file.json> hoặc --baseline=<file.json>.');
  }
  const expected = compare ? JSON.parse(await readFile(compare, 'utf8')) : undefined;
  if (!env.MONGO_ADMIN_URI) throw new Error('Thiếu MONGO_ADMIN_URI.');
  const uris = [env.MONGO_ADMIN_URI, env.MONGO_APP_URI, env.MONGO_REPORT_URI];
  const { database } = databaseTarget(...uris);
  const clients = uris.map((uri) => new mongo.MongoClient(uri));
  const [db, app, report] = clients.map((client) => client.db());

  try {
    const hello = await db.command({ hello: 1 });
    const namespaces = await db.listCollections({}, { nameOnly: false }).toArray();
    const collections = [];
    const snapshot: Record<string, unknown> = {};
    for (const name of COLLECTIONS) {
      const meta = namespaces.find((c) => c.type === 'collection' && c.name === name);
      const options = meta?.options;
      const indexes = meta ? await db.collection(name).indexes() : [];
      const count = meta ? await db.collection(name).countDocuments() : 0;
      const customIndexes = indexes.map((i) => i.name).filter((n) => n && n !== '_id_').sort();
      const invalidIndexes = INDEXES[name].filter((n) => !indexValid(n, indexes));
      const strict = !!options?.validator?.$jsonSchema && options.validationLevel === 'strict' &&
        options.validationAction === 'error';
      collections.push({ name, exists: !!meta, count, strict, customIndexes, invalidIndexes });
      if (meta && (save || compare)) {
        const schema = JSON.stringify([options, indexes.sort((a, b) => String(a.name).localeCompare(String(b.name)))]);
        snapshot[name] = { count, data: await dataDigest(db, name),
          schema: createHash('sha256').update(schema).digest('hex') };
      }
    }
    const views = [];
    for (const [name, source] of Object.entries(VIEWS)) {
      const meta = namespaces.find((c) => c.type === 'view' && c.name === name);
      const exists = !!meta && meta.options?.viewOn === source;
      let readable = false;
      if (exists) {
        await report.collection(name).findOne({}, { projection: { _id: 1 } }).then(
          () => { readable = true; }, () => { readable = false; }
        );
        snapshot[name] = createHash('sha256').update(JSON.stringify(meta.options)).digest('hex');
      }
      views.push({ name, exists, readable });
    }

    // Report user must not be able to read any of the underlying collections.
    const baseAccessFailures = [];
    for (const name of COLLECTIONS) {
      try {
        await report.collection(name).findOne({}, { projection: { _id: 1 } });
        baseAccessFailures.push(name);
      } catch (err) {
        const mongoErr = err as mongo.MongoServerError;
        const isUnauthorized =
          mongoErr.code === 13 ||
          (mongoErr.code === 8000 && /not allowed to do action/i.test(mongoErr.message ?? ''));
        if (!isUnauthorized) throw err;
      }
    }
    const email = getAdminEmail();
    const admin = await db.collection('users').findOne({ email, role: 'ADMIN', status: 'ACTIVE' }, { projection: { _id: 1 } });
    const adminAccountIntact = !!admin && !!(await app.collection('users').findOne(
      { _id: admin._id, email }, { projection: { _id: 1 } }
    ));
    const allCollections = collections.every((c) => c.exists);
    const issues = allCollections ? await verifyRelationships(db) : { missingCollections: 1 };
    const plan = allCollections ? await db.collection('jobs')
      .find({ status: 'OPEN', 'location.city': 'Hà Nội', work_mode: 'HYBRID' })
      .sort({ created_at: -1 }).limit(20).explain('executionStats') : undefined;
    const stages = planStages(plan?.queryPlanner?.winningPlan);
    const jobsExplain = { stages, usesIxscan: stages.includes('IXSCAN'),
      nReturned: plan?.executionStats?.nReturned, totalDocsExamined: plan?.executionStats?.totalDocsExamined };
    const baseline = { version: 1, snapshot };
    const baselineMatches = compare ? isDeepStrictEqual(expected, baseline) : null;
    const allChecksPassed = !!hello.setName && adminAccountIntact && !baseAccessFailures.length &&
      collections.every((c) => c.exists && c.strict && !c.invalidIndexes.length) &&
      views.every((v) => v.exists && v.readable) && !Object.keys(issues).length &&
      jobsExplain.usesIxscan && baselineMatches !== false;
    const summary = {
      checkedAt: new Date().toISOString(), database, replicaSet: hello.setName,
      totalDocs: collections.reduce((n, row) => n + row.count, 0),
      totalCustomIndexes: collections.reduce((n, row) => n + row.customIndexes.length, 0),
      existingCollectionsCount: collections.filter((row) => row.exists).length,
      strictSchemaCount: collections.filter((row) => row.strict).length,
      existingViewsCount: views.filter((row) => row.exists).length,
      collections, views, adminAccountIntact, baseAccessFailures, issues, jobsExplain, baselineMatches, allChecksPassed,
    };
    if (values.json) console.log(JSON.stringify(summary, null, 2));
    else {
      console.log(`[db:verify] ${database} | ${summary.totalDocs} documents | ${summary.totalCustomIndexes} indexes`);
      console.table(collections.map(({ customIndexes, invalidIndexes, ...row }) => ({
        ...row, indexes: customIndexes.length, invalid: invalidIndexes.join(', '),
      })));
      console.table(views);
      console.log({ adminAccountIntact, baseAccessFailures, issues, jobsExplain, baselineMatches });
      console.log(allChecksPassed ? 'PASS' : 'FAIL');
    }
    if (save && allChecksPassed) {
      await writeFile(save, JSON.stringify(baseline, null, 2), { flag: 'wx' });
    }
    if (!allChecksPassed && (!values['allow-degraded'] || save || compare)) process.exitCode = 1;
  } finally {
    await Promise.allSettled(clients.map((client) => client.close()));
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[db:verify] Failed:', err.message);
    process.exitCode = 1;
  });
}
