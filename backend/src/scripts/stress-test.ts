import http from 'http';
import { AddressInfo } from 'net';
import mongoose, { Types } from 'mongoose';
import app from '../app';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { ApplicationModel } from '../models/application.model';
import { InterviewModel } from '../models/interview.model';
import { JobModel } from '../models/job.model';

import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { env } from '../config/env';
import { UserModel } from '../models/user.model';
import { COLLECTIONS, databaseTarget } from './database-target';
import { getAdminEmail, seedPassword } from './seed-admin';

interface HttpResult {
  status: number;
  body: Record<string, unknown>;
  elapsedMs: number;
}

interface CandidateFixture {
  userId: string;
  email: string;
  token: string;
  resumeId: string;
}

async function apiRequest(
  baseUrl: string,
  method: string,
  endpoint: string,
  token?: string,
  payload?: unknown
): Promise<HttpResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const t0 = performance.now();
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  });
  const elapsedMs = performance.now() - t0;

  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  return { status: res.status, body, elapsedMs };
}

function assertCondition(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

async function run(): Promise<void> {
  const { values } = parseArgs({ options: { profile: { type: 'string', default: 'default' } } });
  if (values.profile !== 'default' && values.profile !== 'proposal') {
    throw new Error('Chọn --profile=default hoặc --profile=proposal.');
  }
  const proposal = values.profile === 'proposal';
  const candidateCount = proposal ? 100 : 30;
  const hireQuota = proposal ? 1 : 3;
  const ADMIN_EMAIL = getAdminEmail();
  const ADMIN_PASSWORD = seedPassword('SEED_ADMIN_PASSWORD');
  const target = databaseTarget(env.MONGO_APP_URI, env.MONGO_REPORT_URI);
  if (env.NODE_ENV === 'production' || !target.local || !target.test || process.env.STRESS_BASE_URL) {
    throw new Error('Chỉ kiểm thử ứng dụng nội bộ với database cục bộ jobutt_test hoặc jobutt_test_*.');
  }
  await connectDatabase();
  const db = mongoose.connection.db;
  if (!db || db.databaseName !== target.database) throw new Error('Database đích không khớp.');
  const collections = COLLECTIONS;

  // Ghi nhận số bản ghi trước stress test để xác nhận dọn dẹp sạch 100%
  const countsBefore: Record<string, number> = {};
  for (const name of collections) {
    countsBefore[name] = await db.collection(name).countDocuments();
  }

  const server = http.createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = 'http://127.0.0.1:' + addr.port + '/api';

  const runTag = `${Date.now()}`;
  const createdUserIds: Types.ObjectId[] = [];
  const createdCompanyIds: Types.ObjectId[] = [];
  const createdResumeIds: Types.ObjectId[] = [];
  const createdJobIds: Types.ObjectId[] = [];

  try {
    console.log(`[test:stress] Target API: ${baseUrl}`);
    const health = await apiRequest(baseUrl, 'GET', '/health');
    assertCondition(health.status === 200, `Health check phải trả 200 (nhận ${health.status})`);

    // ---------------------------------------------------------
    // CHUẨN BỊ FIXTURE RIÊNG CHO STRESS TEST (dọn sạch ở finally)
    // ---------------------------------------------------------
    const adminLogin = await apiRequest(baseUrl, 'POST', '/auth/login', undefined, {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    assertCondition(
      adminLogin.status === 200,
      `Đăng nhập ADMIN (${ADMIN_EMAIL}) thất bại: ${JSON.stringify(adminLogin.body)}`
    );
    const adminToken = (adminLogin.body.data as { access_token: string }).access_token;

    // Tạo 1 HR + 1 Doanh nghiệp VERIFIED riêng cho stress test
    // Tài khoản tạm đã xác thực. Không đi qua luồng gửi email đăng ký.
    const password = randomBytes(24).toString('hex');
    const passwordHash = await bcrypt.hash(password, 8);
    const createFixtureUser = async (email: string, full_name: string, role: 'HR' | 'CANDIDATE') => {
      const user = await UserModel.create({
        email, full_name, role, password_hash: passwordHash, email_verified: true, status: 'ACTIVE',
      });
      createdUserIds.push(user._id as Types.ObjectId);
      return String(user._id);
    };
    const hrEmail = 'stress_hr_' + runTag + '@example.test';
    await createFixtureUser(hrEmail, 'HR Stress Test', 'HR');

    const hrLogin1 = await apiRequest(baseUrl, 'POST', '/auth/login', undefined, {
      email: hrEmail,
      password,
    });
    assertCondition(hrLogin1.status === 200, 'Đăng nhập HR lần 1 thất bại');
    let hrToken = (hrLogin1.body.data as { access_token: string }).access_token;

    const compCreate = await apiRequest(baseUrl, 'POST', '/companies', hrToken, {
      tax_code: `99${runTag.slice(-8)}`,
      name: `Công ty Stress Test ${runTag}`,
      city: 'Hà Nội',
      address: '54 Triều Khúc, Thanh Xuân, Hà Nội',
      size: '100-500',
    });
    assertCondition(
      compCreate.status === 201,
      `Tạo công ty stress test thất bại: ${JSON.stringify(compCreate.body)}`
    );
    const companyId = (compCreate.body.data as { _id: string })._id;
    createdCompanyIds.push(new Types.ObjectId(companyId));

    const compVerify = await apiRequest(
      baseUrl,
      'PATCH',
      `/companies/${companyId}/verify`,
      adminToken,
      { verified_status: 'VERIFIED' }
    );
    assertCondition(compVerify.status === 200, 'ADMIN duyệt công ty stress test thất bại');

    // Đăng nhập lại HR để token mang company_id mới nhất
    const hrLogin2 = await apiRequest(baseUrl, 'POST', '/auth/login', undefined, {
      email: hrEmail,
      password,
    });
    hrToken = (hrLogin2.body.data as { access_token: string }).access_token;

    const candidates: CandidateFixture[] = [];
    for (let start = 0; start < candidateCount; start += 10) {
      const chunkPromises = Array.from({ length: Math.min(10, candidateCount - start) }, async (_, offset) => {
        const idx = start + offset + 1;
        const email = 'stress_cand_' + runTag + '_' + idx + '@example.test';
        const userId = await createFixtureUser(email, 'Ứng Viên Stress ' + idx, 'CANDIDATE');

        const login = await apiRequest(baseUrl, 'POST', '/auth/login', undefined, {
          email,
          password,
        });
        assertCondition(login.status === 200, `Đăng nhập ứng viên #${idx} thất bại`);
        const token = (login.body.data as { access_token: string }).access_token;

        const resume = await apiRequest(baseUrl, 'POST', '/resumes', token, {
          title: `CV Stress Candidate #${idx}`,
          summary: 'Ứng viên kiểm thử chịu tải đồng thời JobUTT',
          skills: ['Node.js', 'TypeScript', 'MongoDB'],
          experiences: [
            {
              company: 'UTT Tech Lab',
              position: 'Backend Developer',
              from: '2024-01-01T00:00:00.000Z',
              to: null,
              description: 'Xây dựng REST API và MongoDB Transaction',
            },
          ],
          educations: [
            {
              school: 'Trường Đại học Công nghệ Giao thông Vận tải (UTT)',
              major: 'Hệ thống Thông tin',
              from: '2021-09-01T00:00:00.000Z',
              to: '2025-06-30T00:00:00.000Z',
              gpa: 3.5,
            },
          ],
          is_default: true,
        });
        assertCondition(resume.status === 201, `Tạo CV ứng viên #${idx} thất bại`);
        const resumeId = (resume.body.data as { _id: string })._id;

        createdResumeIds.push(new Types.ObjectId(resumeId));
        return { userId, email, token, resumeId };
      });
      const results = await Promise.allSettled(chunkPromises);
      for (const result of results) {
        if (result.status === 'rejected') throw result.reason;
        candidates.push(result.value);
      }
    }

    const futureDeadline = new Date(Date.now() + 30 * 86_400_000).toISOString();

    // =========================================================
    // STRESS 1: Nộp đơn đồng thời (max_applications = 5)
    // =========================================================
    const job1Res = await apiRequest(baseUrl, 'POST', '/jobs', hrToken, {
      title: `[STRESS-1] Lập trình viên Backend Stress Test ${runTag}`,
      description: 'Tin kiểm thử đồng thời giới hạn max_applications = 5',
      skills: ['Node.js', 'MongoDB'],
      salary_range: { min: 15000000, max: 25000000, currency: 'VND' },
      location: { city: 'Hà Nội', address: '54 Triều Khúc' },
      work_mode: 'HYBRID',
      hiring_quota: 2,
      max_applications: 5,
      deadline: futureDeadline,
      status: 'OPEN',
    });
    assertCondition(job1Res.status === 201, `Tạo Job Stress 1 thất bại: ${JSON.stringify(job1Res.body)}`);
    const job1Id = (job1Res.body.data as { _id: string })._id;
    createdJobIds.push(new Types.ObjectId(job1Id));

    const tS1 = performance.now();
    const s1Results = await Promise.all(
      candidates.map((c) =>
        apiRequest(baseUrl, 'POST', '/applications', c.token, {
          job_id: job1Id,
          resume_id: c.resumeId,
          cover_letter: 'Nộp đơn đồng thời Stress 1',
        })
      )
    );
    const s1Elapsed = Number((performance.now() - tS1).toFixed(1));

    const s1Created = s1Results.filter((r) => r.status === 201).length;
    const s1Conflict = s1Results.filter((r) => r.status === 409).length;
    const s1Other = s1Results.filter((r) => r.status !== 201 && r.status !== 409);
    const job1Db = await JobModel.findById(job1Id).lean();
    const app1DbCount = await ApplicationModel.countDocuments({ job_id: new Types.ObjectId(job1Id) });

    assertCondition(
      s1Created === 5 && s1Conflict === candidateCount - 5 && s1Other.length === 0,
      `Stress 1 kỳ vọng 5x201 & ${candidateCount - 5}x409, thực tế: 201=${s1Created}, 409=${s1Conflict}, other=${JSON.stringify(s1Other.map((o) => ({ status: o.status, body: o.body })))}`
    );
    assertCondition(
      job1Db?.applied_count === 5 && app1DbCount === 5 && job1Db?.status === 'OPEN',
      `Stress 1 DB lệch: job.applied_count=${job1Db?.applied_count}, applications=${app1DbCount}, status=${job1Db?.status}`
    );

    // =========================================================
    // STRESS 2: Đặt lịch phỏng vấn đồng thời (20 req cùng HR & cùng slot)
    // =========================================================
    const job2Res = await apiRequest(baseUrl, 'POST', '/jobs', hrToken, {
      title: `[STRESS-2] Kỹ sư Phỏng vấn Stress Test ${runTag}`,
      description: 'Tin kiểm thử đồng thời 20 lịch phỏng vấn trùng khung giờ',
      skills: ['TypeScript', 'MongoDB'],
      salary_range: { min: 18000000, max: 30000000, currency: 'VND' },
      location: { city: 'Hà Nội', address: '54 Triều Khúc' },
      work_mode: 'REMOTE',
      hiring_quota: 10,
      max_applications: 50,
      deadline: futureDeadline,
      status: 'OPEN',
    });
    assertCondition(job2Res.status === 201, 'Tạo Job Stress 2 thất bại');
    const job2Id = (job2Res.body.data as { _id: string })._id;
    createdJobIds.push(new Types.ObjectId(job2Id));

    const job2AppIds: string[] = [];
    for (let i = 0; i < 20; i += 1) {
      const c = candidates[i];
      const appRes = await apiRequest(baseUrl, 'POST', '/applications', c.token, {
        job_id: job2Id,
        resume_id: c.resumeId,
        cover_letter: `Đơn chuẩn bị Stress 2 #${i + 1}`,
      });
      assertCondition(appRes.status === 201, `Nộp đơn chuẩn bị Stress 2 #${i + 1} thất bại`);
      const appId = (appRes.body.data as { application: { _id: string } }).application._id;
      job2AppIds.push(appId);
    }

    const sharedInterviewDate = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const sharedSlot = '09:00-10:00';
    const tS2 = performance.now();
    const s2Results = await Promise.all(
      job2AppIds.map((appId) =>
        apiRequest(baseUrl, 'POST', '/interviews', hrToken, {
          application_id: appId,
          interview_date: sharedInterviewDate,
          time_slot: sharedSlot,
          mode: 'ONLINE',
          location_or_link: 'https://meet.google.com/utt-stress-2',
          notes: 'Kiểm thử trùng ca đồng thời',
        })
      )
    );
    const s2Elapsed = Number((performance.now() - tS2).toFixed(1));

    const s2Created = s2Results.filter((r) => r.status === 201).length;
    const s2Conflict = s2Results.filter((r) => r.status === 409).length;
    const s2Other = s2Results.filter((r) => r.status !== 201 && r.status !== 409);

    const job2InterviewsCount = await InterviewModel.countDocuments({
      job_id: new Types.ObjectId(job2Id),
      status: 'SCHEDULED',
    });
    const job2Apps = await ApplicationModel.find({
      job_id: new Types.ObjectId(job2Id),
    }).lean();
    const job2InterviewApps = job2Apps.filter((a) => a.status === 'INTERVIEW');
    const job2RolledBackApps = job2Apps.filter(
      (a) => a.status === 'APPLIED' && a.status_history.length === 1
    );

    assertCondition(
      s2Created === 1 && s2Conflict === 19 && s2Other.length === 0,
      `Stress 2 kỳ vọng 1x201 & 19x409, thực tế: 201=${s2Created}, 409=${s2Conflict}, other=${JSON.stringify(s2Other.map((o) => ({ status: o.status, body: o.body })))}`
    );
    assertCondition(
      job2InterviewsCount === 1 &&
        job2InterviewApps.length === 1 &&
        job2RolledBackApps.length === 19,
      `Stress 2 DB rollback không khớp: interviews=${job2InterviewsCount}, INTERVIEW=${job2InterviewApps.length}, rolledBackAPPLIED=${job2RolledBackApps.length}`
    );

    // =========================================================
    // STRESS 3: Chốt HIRED đồng thời (20 req)
    // =========================================================
    const job3Res = await apiRequest(baseUrl, 'POST', '/jobs', hrToken, {
      title: `[STRESS-3] Kỹ sư Chốt Tuyển Stress Test ${runTag}`,
      description: 'Tin kiểm thử đồng thời chốt HIRED với hiring_quota = ' + hireQuota,
      skills: ['Node.js', 'Docker'],
      salary_range: { min: 20000000, max: 35000000, currency: 'VND' },
      location: { city: 'Hà Nội', address: '54 Triều Khúc' },
      work_mode: 'ONSITE',
      hiring_quota: hireQuota,
      max_applications: 50,
      deadline: futureDeadline,
      status: 'OPEN',
    });
    assertCondition(job3Res.status === 201, 'Tạo Job Stress 3 thất bại');
    const job3Id = (job3Res.body.data as { _id: string })._id;
    createdJobIds.push(new Types.ObjectId(job3Id));

    const job3AppIds: string[] = [];
    for (let i = 0; i < 20; i += 1) {
      const c = candidates[i];
      const appRes = await apiRequest(baseUrl, 'POST', '/applications', c.token, {
        job_id: job3Id,
        resume_id: c.resumeId,
        cover_letter: `Đơn chuẩn bị Stress 3 #${i + 1}`,
      });
      assertCondition(appRes.status === 201, `Nộp đơn chuẩn bị Stress 3 #${i + 1} thất bại`);
      const appId = (appRes.body.data as { application: { _id: string } }).application._id;
      job3AppIds.push(appId);
    }

    const tS3 = performance.now();
    const s3Results = await Promise.all(
      job3AppIds.map((appId) =>
        apiRequest(baseUrl, 'PATCH', `/applications/${appId}/hire`, hrToken, {
          note: 'Chốt HIRED đồng thời Stress 3',
        })
      )
    );
    const s3Elapsed = Number((performance.now() - tS3).toFixed(1));

    const s3Ok = s3Results.filter((r) => r.status === 200).length;
    const s3Conflict = s3Results.filter((r) => r.status === 409).length;
    const s3Other = s3Results.filter((r) => r.status !== 200 && r.status !== 409);

    const job3Db = await JobModel.findById(job3Id).lean();
    const job3Apps = await ApplicationModel.find({
      job_id: new Types.ObjectId(job3Id),
    }).lean();
    const job3HiredApps = job3Apps.filter((a) => a.status === 'HIRED');
    const job3RolledBackApps = job3Apps.filter(
      (a) => a.status === 'APPLIED' && a.status_history.length === 1
    );

    assertCondition(
      s3Ok === hireQuota && s3Conflict === 20 - hireQuota && s3Other.length === 0,
      `Stress 3 kỳ vọng ${hireQuota}x200 & ${20 - hireQuota}x409, thực tế: 200=${s3Ok}, 409=${s3Conflict}, other=${JSON.stringify(s3Other.map((o) => ({ status: o.status, body: o.body })))}`
    );
    assertCondition(
      job3Db?.hired_count === hireQuota &&
        job3Db?.status === 'CLOSED' &&
        job3HiredApps.length === hireQuota &&
        job3RolledBackApps.length === 20 - hireQuota,
      `Stress 3 DB lệch: hired_count=${job3Db?.hired_count}, status=${job3Db?.status}, HIRED=${job3HiredApps.length}, rolledBack=${job3RolledBackApps.length}`
    );

    // =========================================================
    // STRESS 4: Tải đọc đồng thời GET /api/jobs/search ($facet)
    // =========================================================
    const searchEndpoints = [
      '/jobs/search?q=k%E1%BB%B9+s%C6%B0+devops&city=%C4%90%C3%A0+N%E1%BA%B5ng&work_mode=HYBRID',
      '/jobs/search?q=ky+su+devops&city=%C4%90%C3%A0+N%E1%BA%B5ng&work_mode=HYBRID',
      '/jobs/search?q=blockchain&city=H%C3%A0+N%E1%BB%99i',
      '/jobs/search?q=flutter&work_mode=REMOTE',
      '/jobs/search?city=%C4%90%C3%A0+N%E1%BA%B5ng&work_mode=REMOTE&skill=Kubernetes',
      '/jobs/search?q=elasticsearch&salary_min=15000000',
    ];

    const tS4 = performance.now();
    const s4Results = await Promise.all(
      Array.from({ length: 30 }, (_, idx) =>
        apiRequest(baseUrl, 'GET', searchEndpoints[idx % searchEndpoints.length])
      )
    );
    const s4Elapsed = Number((performance.now() - tS4).toFixed(1));

    const s4Ok = s4Results.filter((r) => r.status === 200).length;
    assertCondition(s4Ok === 30, `Stress 4 kỳ vọng 30/30 trả 200 OK, thực tế: ${s4Ok}/30`);

    // Kiểm tra đủ 5 nhánh $facet và tương đương tiếng Việt có/không dấu
    for (const r of s4Results) {
      const data = r.body.data as Record<string, unknown>;
      assertCondition(
        Boolean(
          data &&
            data.results &&
            Array.isArray(data.by_city) &&
            Array.isArray(data.by_work_mode) &&
            Array.isArray(data.by_salary_bucket) &&
            Array.isArray(data.by_skills)
        ),
        'Stress 4: phản hồi GET /api/jobs/search thiếu nhánh $facet'
      );
    }

    const accentedTotal = (s4Results[0].body.data as { results: { total: number } }).results.total;
    const unaccentedTotal = (s4Results[1].body.data as { results: { total: number } }).results
      .total;
    assertCondition(
      accentedTotal > 0 && accentedTotal === unaccentedTotal,
      `Tiếng Việt có dấu (${accentedTotal}) và không dấu (${unaccentedTotal}) không khớp`
    );

    const latencies = s4Results.map((r) => r.elapsedMs).sort((a, b) => a - b);
    const avgMs = Number(
      (latencies.reduce((sum, v) => sum + v, 0) / latencies.length).toFixed(2)
    );
    const minMs = Number(latencies[0].toFixed(2));
    const p50Ms = percentile(latencies, 50);
    const p95Ms = percentile(latencies, 95);
    const maxMs = Number(latencies[latencies.length - 1].toFixed(2));

    console.log('\n=== JOBUTT STRESS TEST SUMMARY (Promise.all) ===');
    console.table([
      {
        Scenario: 'Stress 1: POST /api/applications (max_applications=5)',
        ParallelReqs: candidateCount,
        Success: `${s1Created} x 201`,
        Conflict409: `${s1Conflict} x 409`,
        DBVerify: `applied_count=${job1Db?.applied_count}, apps=${app1DbCount}, status=${job1Db?.status}`,
        TotalMs: s1Elapsed,
        Status: 'PASS',
      },
      {
        Scenario: 'Stress 2: POST /api/interviews (1 HR + 1 slot)',
        ParallelReqs: 20,
        Success: `${s2Created} x 201`,
        Conflict409: `${s2Conflict} x 409`,
        DBVerify: `interviews=1, INTERVIEW=1, rolledBack=19`,
        TotalMs: s2Elapsed,
        Status: 'PASS',
      },
      {
        Scenario: 'Stress 3: PATCH /api/applications/:id/hire (quota=' + hireQuota + ')',
        ParallelReqs: 20,
        Success: `${s3Ok} x 200`,
        Conflict409: `${s3Conflict} x 409`,
        DBVerify: `hired_count=${hireQuota}, job=CLOSED, rolledBack=${20 - hireQuota}`,
        TotalMs: s3Elapsed,
        Status: 'PASS',
      },
      {
        Scenario: 'Stress 4: GET /api/jobs/search ($facet, ' + countsBefore.jobs + ' seed jobs)',
        ParallelReqs: 30,
        Success: `${s4Ok} x 200`,
        Conflict409: '0',
        DBVerify: `avg=${avgMs}ms, p95=${p95Ms}ms, VN_match=${accentedTotal}`,
        TotalMs: s4Elapsed,
        Status: 'PASS',
      },
    ]);
    console.log(
      `[Stress 4 Latency] min=${minMs}ms | p50=${p50Ms}ms | avg=${avgMs}ms | p95=${p95Ms}ms | max=${maxMs}ms`
    );
  } finally {
    // ---------------------------------------------------------
    await new Promise<void>((resolve) => server.close(() => resolve()));
    // Dọn các fixture sau khi mọi request đã hoàn tất.
    // ---------------------------------------------------------
    if (createdJobIds.length > 0) {
      await db.collection('interviews').deleteMany({ job_id: { $in: createdJobIds } });
      await db.collection('applications').deleteMany({ job_id: { $in: createdJobIds } });
      await db.collection('saved_jobs').deleteMany({ job_id: { $in: createdJobIds } });
      await db.collection('jobs').deleteMany({ _id: { $in: createdJobIds } });
    }
    if (createdResumeIds.length > 0) {
      await db.collection('resumes').deleteMany({ _id: { $in: createdResumeIds } });
    }
    if (createdCompanyIds.length > 0) {
      await db.collection('companies').deleteMany({ _id: { $in: createdCompanyIds } });
    }
    if (createdUserIds.length > 0) {
      await db.collection('users').deleteMany({ _id: { $in: createdUserIds } });
    }

    const countsAfter: Record<string, number> = {};
    let totalAfter = 0;
    let cleanOk = true;
    for (const name of collections) {
      const cnt = await db.collection(name).countDocuments();
      countsAfter[name] = cnt;
      totalAfter += cnt;
      if (cnt !== countsBefore[name]) {
        cleanOk = false;
      }
    }
    console.log(
      `[test:stress] Cleanup verified: ${cleanOk ? 'CLEAN (exact pre-test counts preserved)' : 'DIFF DETECTED'} | Total remaining docs: ${totalAfter.toLocaleString()}`
    );

    assertCondition(cleanOk, 'Số lượng tài liệu thay đổi sau khi dọn dữ liệu kiểm thử.');
  }
}

run().finally(disconnectDatabase).catch((err) => {
  console.error('[test:stress] FAILED:', err);
  process.exitCode = 1;
});
