import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { connectDatabase, disconnectDatabase, getReportConnection } from '../src/config/db';
import { env } from '../src/config/env';
import { JobModel } from '../src/models/job.model';
import { buildSearchJobsPipeline } from '../src/modules/jobs/job.service';
import { sendVerificationEmail } from '../src/utils/mailer';
import {
  assertSeededBaselineIntact, CollectionSnapshot, getCollectionCounts, SuiteTracker,
} from './helpers/test-context';

describe('Hạn nộp, chỉ tiêu, tìm kiếm và thống kê', () => {
  const tracker = new SuiteTracker('jobs');
  let baseline: CollectionSnapshot;
  let hr: string;
  let admin: string;
  let companyId: string;

  beforeAll(async () => {
    await connectDatabase();
    baseline = await getCollectionCounts();
    admin = (await tracker.loginAsAdmin()).token;
    hr = (await tracker.registerAccount({ role: 'HR', prefix: 'hr' })).token;
    companyId = (await tracker.createVerifiedCompanyForHr(hr, admin, {
      prefix: 'one', name: 'oldname' + tracker.runTag,
    }))._id;
  });

  afterAll(async () => {
    try {
      await tracker.cleanup();
      await assertSeededBaselineIntact(baseline);
    } finally {
      await disconnectDatabase();
    }
  });

  const auth = (token: string) => ({ Authorization: 'Bearer ' + token });
  const search = (q: string) => request(app).get('/api/jobs/search').query({ q }).expect(200);
  const patch = (id: string, body: object) =>
    request(app).patch('/api/jobs/' + id).set(auth(hr)).send(body);
  const apply = async (prefix: string, job_id: string) => {
    const candidate = await tracker.registerAccount({ role: 'CANDIDATE', prefix });
    const resume = await tracker.createResume(candidate.token);
    const res = await request(app).post('/api/applications').set(auth(candidate.token))
      .send({ job_id, resume_id: resume._id }).expect(201);
    return res.body.data.application._id as string;
  };
  const funnel = async (job_id: string) => {
    const response = await request(app).get('/api/analytics/recruitment-funnel')
      .set(auth(hr)).query({ job_id }).expect(200);
    expect(response.body.pagination.total).toBe(1);
    return response.body.data[0];
  };

  it('đổi tên đồng bộ văn bản, dải lương giao nhau và số đếm không trùng', async () => {
    const q = 'salary' + tracker.runTag;
    await tracker.createJob(hr, {
      title: q, salary_range: { min: 12e6, max: 55e6, currency: 'VND' },
    });
    await request(app).patch('/api/companies/' + companyId).set(auth(hr))
      .send({ name: 'newname' + tracker.runTag }).expect(200);
    expect((await search('oldname' + tracker.runTag)).body.data.results.total).toBe(0);
    expect((await search('newname' + tracker.runTag)).body.data.results.total).toBe(1);

    const res = await search(q).query({ salary_max: 14999999, disjunctive: true });
    expect(res.body.data.results.total).toBe(1);
    expect(res.body.data.by_salary_bucket).toHaveLength(5);
    for (const bucket of res.body.data.by_salary_bucket) expect(bucket.count).toBe(1);
    const city = await search(q).query({ city: 'Huế', disjunctive: true });
    expect(city.body.data.results.total).toBe(0);
    expect(city.body.data.by_city).toEqual([{ city: 'Hà Nội', count: 1 }]);
  });

  it('không cho mở lại khi đủ chỉ tiêu, hạ giới hạn, hay mở tin của công ty bị từ chối', async () => {
    const job = await tracker.createJob(hr, { hiring_quota: 1, max_applications: 2 });
    const id = await apply('one', job._id);
    await apply('two', job._id);
    await patch(job._id, { max_applications: 1 }).expect(409);
    await request(app).patch('/api/applications/' + id + '/hire').set(auth(hr)).send({}).expect(200);
    await patch(job._id, { status: 'OPEN', max_applications: 3 }).expect(409);
    expect(await funnel(job._id)).toMatchObject({
      interview_rate_pct: 0, reached_interview_count: 0, scheduled_interviews: 0,
      hire_rate_pct: 50, hiring_quota: 1, job_title: job.title, job_status: 'CLOSED',
    });
    const verify = (verified_status: string) => request(app)
      .patch('/api/companies/' + companyId + '/verify').set(auth(admin)).send({ verified_status });
    await verify('REJECTED').expect(200);
    await patch(job._id, { status: 'OPEN', hiring_quota: 2, max_applications: 3 }).expect(403);
    await verify('VERIFIED').expect(200);
    await patch(job._id, { status: 'OPEN', hiring_quota: 2, max_applications: 3 }).expect(200);
  });

  it('loại tin đầy, quá hạn, bản nháp và tin đã lưu trữ khỏi tìm việc', async () => {
    const title = 'expired' + tracker.runTag;
    const job = await tracker.createJob(hr, { title, hiring_quota: 1, max_applications: 1 });
    const id = await apply('full', job._id);
    expect((await search(title)).body.data.results.total).toBe(0);
    const list = await request(app).get('/api/jobs').query({ company_id: companyId, status: 'OPEN' }).expect(200);
    expect(list.body.data).not.toEqual(expect.arrayContaining([expect.objectContaining({ _id: job._id })]));
    await patch(job._id, { title: 'Tin đã sửa' }).expect(200);
    await JobModel.updateOne({ _id: job._id }, { max_applications: 3, deadline: new Date(0) });
    expect((await search(title)).body.data.results.total).toBe(0);
    await request(app).delete('/api/jobs/' + job._id).set(auth(hr)).expect(200);
    await request(app).get('/api/jobs/' + job._id).expect(404);
    const detail = await request(app).get('/api/applications/' + id).set(auth(hr)).expect(200);
    expect(detail.body.data.job_id.title).toBe('Tin đã sửa');
    expect(detail.body.data.job_snapshot.title).toBe(title);
    const draft = await tracker.createJob(hr, { status: 'DRAFT' });
    await request(app).get('/api/jobs/' + draft._id).expect(404);
    await request(app).get('/api/jobs/' + draft._id).set(auth(hr)).expect(200);
  });

  it('tỷ lệ phỏng vấn đếm mỗi đơn đã phỏng vấn một lần, bỏ lịch bị hủy', async () => {
    const job = await tracker.createJob(hr);
    const id = await apply('rounds', job._id);
    const second = await apply('rounds2', job._id);
    for (const [idx, application_id] of [id, id, second].entries()) {
      const iv = await request(app).post('/api/interviews').set(auth(hr)).send({
        application_id, interview_date: '2029-01-0' + (idx + 1), time_slot: '14:00-15:00', mode: 'ONLINE',
      }).expect(201);
      await request(app).patch('/api/interviews/' + iv.body.data.interview._id + '/status')
        .set(auth(hr)).send(idx === 2 ? { status: 'CANCELLED' } :
          { status: 'COMPLETED', result: 'PASS' }).expect(200);
    }
    expect(await funnel(job._id)).toMatchObject({
      interview_rate_pct: 50, reached_interview_count: 1, scheduled_interviews: 0,
    });
  });

  it('xác nhận bắt buộc không cấp JWT sớm và chỉ tiêu thụ token một lần', async () => {
    const before = env.REQUIRE_EMAIL_VERIFICATION;
    try {
      const legacy = await tracker.registerAccount({ role: 'CANDIDATE', prefix: 'legacy' });
      env.REQUIRE_EMAIL_VERIFICATION = true;
      await request(app).get('/api/auth/me').set(auth(legacy.token)).expect(403);
      const account = { email: tracker.makeEmail('confirm'), password: 'TestOnly@123' };
      const reg = await request(app).post('/api/auth/register')
        .send({ ...account, full_name: 'Email Test', role: 'CANDIDATE' }).expect(201);
      expect(reg.body.data.access_token).toBeNull();
      await request(app).post('/api/auth/login').send(account).expect(403);
      const token = new URL(reg.body.data.email_verification.preview_url).searchParams.get('token');
      const replies = await Promise.all([1, 2].map(() =>
        request(app).post('/api/auth/verify-email').send({ token })));
      expect(replies.map(r => r.status).sort()).toEqual([200, 400]);
      await request(app).post('/api/auth/login').send(account).expect(200);
    } finally {
      env.REQUIRE_EMAIL_VERIFICATION = before;
    }
  });

  it('thiếu SMTP ở production không trả URL xác nhận thử nghiệm', async () => {
    const saved = { NODE_ENV: env.NODE_ENV, SMTP_HOST: env.SMTP_HOST };
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      env.NODE_ENV = 'production';
      env.SMTP_HOST = undefined;
      const result = await sendVerificationEmail({
        to: tracker.makeEmail('smtp'), fullName: 'Test', verifyUrl: 'https://example.test/verify',
      });
      expect(result).toEqual({ sent: false, mode: 'failed' });
    } finally {
      Object.assign(env, saved);
      log.mockRestore();
    }
  });

  it('stopword biên từ không khớp chuỗi con và lọc skill không phân biệt hoa thường vẫn giữ IXSCAN', async () => {
    const tag = 'ixscan' + tracker.runTag;
    await tracker.createJob(hr, {
      title: 'Frontend React VietSky Insurance ' + tag,
      skills: ['React', 'MongoDB'],
    });

    // "su" trong "kỹ sư" không được khớp "Insurance" nhờ ranh giới từ
    const stopwordRes = await search('kỹ sư React ' + tag);
    expect(stopwordRes.body.data.results.total).toBe(0);

    // Từ khóa rỗng sau khi loại bỏ ký tự đặc biệt trả 0 kết quả an toàn
    const symbolRes = await search('!!!@@@###');
    expect(symbolRes.body.data.results.total).toBe(0);

    // Lọc skill không phân biệt hoa thường khớp "MongoDB" và chỉ phát ĐÚNG 1 truy vấn aggregate (không còn distinct)
    const jobMethods: string[] = [];
    mongoose.set('debug', (coll: string, method: string) => {
      if (coll === 'jobs') jobMethods.push(method);
    });
    try {
      const skillRes = await request(app)
        .get('/api/jobs/search')
        .query({ q: tag, skill: 'mongodb' })
        .expect(200);
      expect(skillRes.body.data.results.total).toBe(1);
      expect(jobMethods).toEqual(['aggregate']);
    } finally {
      mongoose.set('debug', false);
    }

    // Kiểm chứng explain() dùng IXSCAN trên idx_jobs_skills_norm_status_created
    const pipeline = buildSearchJobsPipeline({ status: 'OPEN', skill: 'mongodb', page: 1, limit: 10 });
    const explain = (await JobModel.aggregate(pipeline).explain('executionStats')) as Record<string, unknown>;
    const explainJson = JSON.stringify(explain);
    expect(explainJson).toContain('IXSCAN');
    expect(explainJson).toContain('idx_jobs_skills_norm_status_created');
    expect(explainJson).not.toContain('"stage":"COLLSCAN"');
  });

  it('chặn max_applications < hiring_quota (400) và origin CORS không hợp lệ (403)', async () => {
    await request(app)
      .post('/api/jobs')
      .set(auth(hr))
      .send({
        title: 'Invalid Quota Job',
        description: 'Kiểm tra ràng buộc max_applications >= hiring_quota',
        skills: ['Node.js'],
        salary_range: { min: 15_000_000, max: 25_000_000, currency: 'VND' },
        location: { city: 'Hà Nội' },
        work_mode: 'HYBRID',
        hiring_quota: 5,
        max_applications: 3,
        deadline: '2029-12-31T16:59:59.000Z',
        status: 'OPEN',
      })
      .expect(400);

    const validJob = await tracker.createJob(hr, { hiring_quota: 2, max_applications: 5 });
    await patch(validJob._id, { hiring_quota: 6, max_applications: 5 }).expect(400);

    const corsRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-untrusted-origin.example')
      .expect(403);
    expect(corsRes.body.code).toBe('CORS_FORBIDDEN');
  });

  it('GET /api/health và endpoint analytics trả 503 khi reportConnection không khả dụng', async () => {
    try {
      await getReportConnection().close();
      expect(() => getReportConnection()).toThrow();

      const healthRes = await request(app).get('/api/health').expect(503);
      expect(healthRes.body.status).toBe('degraded');
      expect(healthRes.body.reportDatabase).toBe('disconnected');

      const analyticsRes = await request(app).get('/api/analytics/hot-skills').expect(503);
      expect(analyticsRes.body.code).toBe('REPORT_DB_UNAVAILABLE');
    } finally {
      await connectDatabase();
    }
  });
});
