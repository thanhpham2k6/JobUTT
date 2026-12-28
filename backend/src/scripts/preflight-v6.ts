import { mongo } from 'mongoose';
import { env } from '../config/env';
import { normalizeTimeSlot, slotMinutes } from '../modules/interviews/slot';
import { databaseTarget } from './database-target';

export interface PreflightV6Report {
  database: string;
  checkedAt: string;
  totalJobs: number;
  totalInterviews: number;
  violations: Record<string, number>;
  sampleIds: Record<string, string[]>;
  passed: boolean;
}

export async function runPreflightV6(db: mongo.Db): Promise<PreflightV6Report> {
  const violations: Record<string, number> = {};
  const sampleIds: Record<string, string[]> = {};
  const record = (rule: string, id: unknown) => {
    violations[rule] = (violations[rule] ?? 0) + 1;
    if (!sampleIds[rule]) sampleIds[rule] = [];
    if (sampleIds[rule].length < 5) sampleIds[rule].push(String(id));
  };

  let totalJobs = 0;
  for await (const job of db.collection('jobs').find(
    {},
    {
      projection: {
        hired_count: 1,
        applied_count: 1,
        max_applications: 1,
        hiring_quota: 1,
        salary_range: 1,
        archived_at: 1,
        skills: 1,
      },
    }
  )) {
    totalJobs += 1;
    if (
      typeof job.hired_count !== 'number' ||
      typeof job.applied_count !== 'number' ||
      typeof job.max_applications !== 'number' ||
      typeof job.hiring_quota !== 'number' ||
      job.hired_count < 0 ||
      job.applied_count < 0 ||
      job.hired_count > job.applied_count ||
      job.applied_count > job.max_applications ||
      job.hired_count > job.hiring_quota ||
      job.hiring_quota > job.max_applications
    ) {
      record('jobs.arithmetic_bounds', job._id);
    }
    if (
      !job.salary_range ||
      typeof job.salary_range.min !== 'number' ||
      typeof job.salary_range.max !== 'number' ||
      job.salary_range.min < 0 ||
      job.salary_range.min > job.salary_range.max
    ) {
      record('jobs.salary_bounds', job._id);
    }
    if (job.archived_at !== undefined && job.archived_at !== null && !(job.archived_at instanceof Date)) {
      record('jobs.archived_at_type', job._id);
    }
  }

  let totalInterviews = 0;
  for await (const iv of db.collection('interviews').find(
    { status: 'SCHEDULED' },
    { projection: { interview_date: 1, time_slot: 1, slot_minutes: 1, status: 1 } }
  )) {
    totalInterviews += 1;
    if (!(iv.interview_date instanceof Date) || iv.interview_date.getTime() % 86_400_000 !== 0) {
      record('interviews.scheduled_date_not_utc7_midnight', iv._id);
    }
    const normalized = typeof iv.time_slot === 'string' ? normalizeTimeSlot(iv.time_slot) : null;
    if (!normalized || normalized !== iv.time_slot) {
      record('interviews.scheduled_invalid_time_slot', iv._id);
      continue;
    }
    const expected = slotMinutes(normalized);
    if (
      !Array.isArray(iv.slot_minutes) ||
      iv.slot_minutes.length !== expected.length ||
      iv.slot_minutes.some((m: unknown, idx: number) => m !== expected[idx])
    ) {
      record('interviews.scheduled_invalid_slot_minutes', iv._id);
    }
  }

  const passed = Object.keys(violations).length === 0;
  return {
    database: db.databaseName,
    checkedAt: new Date().toISOString(),
    totalJobs,
    totalInterviews,
    violations,
    sampleIds,
    passed,
  };
}

async function main() {
  const uri = env.MONGO_ADMIN_URI || env.MONGO_APP_URI;
  const { database } = databaseTarget(uri);
  const client = new mongo.MongoClient(uri);
  try {
    const report = await runPreflightV6(client.db(database));
    console.log(JSON.stringify(report, null, 2));
    if (!report.passed) process.exitCode = 1;
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[preflight:v6] Failed:', err.message);
    process.exitCode = 1;
  });
}
