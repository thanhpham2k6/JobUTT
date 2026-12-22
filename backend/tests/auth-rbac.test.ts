import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import {
  connectDatabase,
  disconnectDatabase,
  getReportConnection,
} from '../src/config/db';
import { buildVerificationEmailHtml } from '../src/utils/mailer';
import {
  assertSeededBaselineIntact,
  CollectionSnapshot,
  getCollectionCounts,
  RegisteredAccount,
  SuiteTracker,
} from './helpers/test-context';

describe('Suite 1 — Auth, JWT, Admin Governance & 2-Layer RBAC', () => {
  const tracker = new SuiteTracker('auth');
  let baseline: CollectionSnapshot;
  let adminToken: string;
  let adminId: string;
  let hrA: RegisteredAccount;
  let hrB: RegisteredAccount;
  let cand1: RegisteredAccount;
  let cand2: RegisteredAccount;
  let companyAId: string;
  let companyBId: string;
  let jobAId: string;
  let resume1Id: string;
  let appAId: string;
  let interviewAId: string;

  beforeAll(async () => {
    await connectDatabase();
    baseline = await getCollectionCounts();
    const admin = await tracker.loginAsAdmin();
    adminToken = admin.token;
    adminId = admin.user._id;
  });

  afterAll(async () => {
    try {
      await tracker.cleanup();
      await assertSeededBaselineIntact(baseline);
    } finally {
      await disconnectDatabase();
    }
  });

  it('kiểm tra GET /api/health (Replica Set rs0 + 2 kết nối), /api/docs.json và 404 route không tồn tại', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');
    expect(healthRes.body.database).toBe('connected');
    expect(healthRes.body.reportDatabase).toBe('connected');
    expect(healthRes.body.replicaSet).toBe('rs0');

    const docsRes = await request(app).get('/api/docs.json');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe('3.0.3');

    const notFoundRes = await request(app).get('/api/route-khong-ton-tai');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.code).toBe('NOT_FOUND');
  });

  it('đăng ký & đăng nhập JWT cho HR/CANDIDATE, chặn sai mật khẩu và token không hợp lệ', async () => {
    hrA = await tracker.registerAccount({ prefix: 'hr-a', role: 'HR', fullName: 'HR Công Ty A' });
    hrB = await tracker.registerAccount({ prefix: 'hr-b', role: 'HR', fullName: 'HR Công Ty B' });
    cand1 = await tracker.registerAccount({ prefix: 'cand-1', role: 'CANDIDATE', fullName: 'Ứng Viên 1' });
    cand2 = await tracker.registerAccount({ prefix: 'cand-2', role: 'CANDIDATE', fullName: 'Ứng Viên 2' });

    expect(hrA.user).not.toHaveProperty('password_hash');

    const loginOk = await request(app).post('/api/auth/login').send({
      email: hrA.email,
      password: hrA.password,
    });
    expect(loginOk.status).toBe(200);
    expect(loginOk.body.data.access_token).toBeTruthy();

    const wrongPass = await request(app).post('/api/auth/login').send({
      email: hrA.email,
      password: 'WrongPassword@999',
    });
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.code).toBe('INVALID_CREDENTIALS');

    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);
    expect(noToken.body.code).toBe('UNAUTHORIZED');

    const badToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badToken.status).toBe(401);
    expect(badToken.body.code).toBe('INVALID_TOKEN');

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${cand1.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe(cand1.email);
    expect(meRes.body.data.email_verified).toBe(false);

    // Xác nhận email qua token gửi lại & chống tái sử dụng token
    const resendRes = await request(app)
      .post('/api/auth/resend-verification')
      .set('Authorization', `Bearer ${cand1.token}`)
      .send({});
    expect(resendRes.status).toBe(200);
    expect(resendRes.body.data.email_verification.sent).toBe(true);
    const previewUrl: string = resendRes.body.data.email_verification.preview_url;
    expect(previewUrl).toContain('/verify-email?token=');
    const rawToken = new URL(previewUrl).searchParams.get('token');
    expect(rawToken).toBeTruthy();

    // Kiểm chứng template HTML email xác nhận chống XSS & chứa link chuẩn
    const sampleHtml = buildVerificationEmailHtml('Ứng Viên <UTT>', previewUrl);
    expect(sampleHtml).toContain('Ứng Viên &lt;UTT&gt;');
    expect(sampleHtml).toContain(previewUrl);

    const verifyOk = await request(app).get('/api/auth/verify-email').query({ token: rawToken });
    expect(verifyOk.status).toBe(200);
    expect(verifyOk.body.data.email_verified).toBe(true);

    const verifyReuse = await request(app).post('/api/auth/verify-email').send({ token: rawToken });
    expect(verifyReuse.status).toBe(400);
    expect(verifyReuse.body.code).toBe('INVALID_VERIFICATION_TOKEN');

    const resendAlreadyVerified = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: cand1.email });
    expect(resendAlreadyVerified.status).toBe(400);
    expect(resendAlreadyVerified.body.code).toBe('EMAIL_ALREADY_VERIFIED');

    // User profile & admin list RBAC
    const selfProfile = await request(app)
      .get(`/api/users/${cand1.user._id}`)
      .set('Authorization', `Bearer ${cand1.token}`);
    expect(selfProfile.status).toBe(200);

    const otherProfile = await request(app)
      .get(`/api/users/${cand2.user._id}`)
      .set('Authorization', `Bearer ${cand1.token}`);
    expect(otherProfile.status).toBe(403);
    expect(otherProfile.body.code).toBe('FORBIDDEN');

    const nonAdminListUsers = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${cand1.token}`);
    expect(nonAdminListUsers.status).toBe(403);

    const adminListUsers = await request(app)
      .get('/api/users?role=HR&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminListUsers.status).toBe(200);
    expect(Array.isArray(adminListUsers.body.data)).toBe(true);
  });

  it('Admin duyệt doanh nghiệp (VERIFIED), chặn HR đăng tin khi PENDING và khóa/mở tài khoản (LOCKED/ACTIVE)', async () => {
    const companyA = await tracker.createCompanyForHr(hrA.token, {
      prefix: 'A',
      name: `Công ty Alpha ${tracker.runTag}`,
    });
    companyAId = companyA._id;
    expect(companyA.verified_status).toBe('PENDING');

    // HR đã có công ty không được tạo công ty thứ 2
    const secondCompany = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${hrA.token}`)
      .send({
        tax_code: tracker.makeTaxCode('A2'),
        name: 'Công ty thứ 2',
      });
    expect(secondCompany.status).toBe(400);
    expect(secondCompany.body.code).toBe('HR_ALREADY_HAS_COMPANY');

    // Chưa VERIFIED -> không được đăng tin
    const jobWhilePending = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${hrA.token}`)
      .send({
        title: 'Tin thử khi chưa duyệt',
        skills: ['Node.js'],
        salary_range: { min: 15000000, max: 25000000, currency: 'VND' },
        location: { city: 'Hà Nội', address: 'Cầu Giấy' },
        work_mode: 'ONSITE',
        hiring_quota: 1,
        max_applications: 5,
        deadline: '2029-12-31T23:59:59.000Z',
        status: 'OPEN',
      });
    expect(jobWhilePending.status).toBe(403);
    expect(jobWhilePending.body.code).toBe('COMPANY_NOT_VERIFIED');

    // Non-admin không được duyệt công ty
    const hrTryVerify = await request(app)
      .patch(`/api/companies/${companyAId}/verify`)
      .set('Authorization', `Bearer ${hrA.token}`)
      .send({ verified_status: 'VERIFIED' });
    expect(hrTryVerify.status).toBe(403);

    // Admin duyệt Company A & tạo+duyệt Company B
    const verifyARes = await request(app)
      .patch(`/api/companies/${companyAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verified_status: 'VERIFIED' });
    expect(verifyARes.status).toBe(200);
    expect(verifyARes.body.data.verified_status).toBe('VERIFIED');

    const companyB = await tracker.createVerifiedCompanyForHr(hrB.token, adminToken, {
      prefix: 'B',
      name: `Công ty Beta ${tracker.runTag}`,
    });
    companyBId = companyB._id;

    // Admin không được tự khóa chính mình
    const selfLock = await request(app)
      .patch(`/api/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'LOCKED' });
    expect(selfLock.status).toBe(400);
    expect(selfLock.body.code).toBe('CANNOT_LOCK_SELF');

    // Admin khóa Candidate 2 -> chặn cả login và token cũ (HTTP 403 ACCOUNT_LOCKED)
    const lockRes = await request(app)
      .patch(`/api/users/${cand2.user._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'LOCKED' });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.data.status).toBe('LOCKED');

    const lockedLogin = await request(app).post('/api/auth/login').send({
      email: cand2.email,
      password: cand2.password,
    });
    expect(lockedLogin.status).toBe(403);
    expect(lockedLogin.body.code).toBe('ACCOUNT_LOCKED');

    const lockedTokenUse = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${cand2.token}`);
    expect(lockedTokenUse.status).toBe(403);
    expect(lockedTokenUse.body.code).toBe('ACCOUNT_LOCKED');

    // Admin mở lại tài khoản Candidate 2 -> hoạt động bình thường
    const unlockRes = await request(app)
      .patch(`/api/users/${cand2.user._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
    expect(unlockRes.status).toBe(200);

    const unlockedMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${cand2.token}`);
    expect(unlockedMe.status).toBe(200);
  });

  it('cô lập dữ liệu theo company_id: HR công ty B đọc/sửa/đặt lịch/chốt HIRED tài nguyên công ty A -> 403 Forbidden', async () => {
    const jobA = await tracker.createJob(hrA.token, {
      title: `Kỹ sư Bảo mật Công ty A ${tracker.runTag}`,
    });
    jobAId = jobA._id;

    const resume1 = await tracker.createResume(cand1.token);
    resume1Id = resume1._id;

    const applyRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${cand1.token}`)
      .send({
        job_id: jobAId,
        resume_id: resume1Id,
        cover_letter: 'Ứng tuyển vào Công ty A',
      });
    expect(applyRes.status).toBe(201);
    appAId = applyRes.body.data.application._id;
    tracker.trackApplication(appAId);

    const ivRes = await request(app)
      .post('/api/interviews')
      .set('Authorization', `Bearer ${hrA.token}`)
      .send({
        application_id: appAId,
        interview_date: '2029-05-10T00:00:00.000Z',
        time_slot: '09:00-10:00',
        mode: 'ONLINE',
        location_or_link: 'https://meet.jobutt.test/auth-rbac',
      });
    expect(ivRes.status).toBe(201);
    interviewAId = ivRes.body.data.interview._id;
    tracker.trackInterview(interviewAId);

    // HR B bị chặn 403 trên mọi thao tác xuyên company_id
    const editCompA = await request(app)
      .patch(`/api/companies/${companyAId}`)
      .set('Authorization', `Bearer ${hrB.token}`)
      .send({ name: 'Hack tên công ty A' });
    expect(editCompA.status).toBe(403);
    expect(editCompA.body.code).toBe('COMPANY_FORBIDDEN');

    const editJobA = await request(app)
      .patch(`/api/jobs/${jobAId}`)
      .set('Authorization', `Bearer ${hrB.token}`)
      .send({ title: 'Hack tiêu đề tin A' });
    expect(editJobA.status).toBe(403);
    expect(editJobA.body.code).toBe('COMPANY_FORBIDDEN');

    const deleteJobA = await request(app)
      .delete(`/api/jobs/${jobAId}`)
      .set('Authorization', `Bearer ${hrB.token}`);
    expect(deleteJobA.status).toBe(403);
    expect(deleteJobA.body.code).toBe('COMPANY_FORBIDDEN');

    const readAppA = await request(app)
      .get(`/api/applications/${appAId}`)
      .set('Authorization', `Bearer ${hrB.token}`);
    expect(readAppA.status).toBe(403);
    expect(readAppA.body.code).toBe('COMPANY_FORBIDDEN');

    const scheduleAppA = await request(app)
      .post('/api/interviews')
      .set('Authorization', `Bearer ${hrB.token}`)
      .send({
        application_id: appAId,
        interview_date: '2029-05-12T00:00:00.000Z',
        time_slot: '14:00-15:00',
        mode: 'OFFLINE',
      });
    expect(scheduleAppA.status).toBe(403);
    expect(scheduleAppA.body.code).toBe('COMPANY_FORBIDDEN');

    const hireAppA = await request(app)
      .patch(`/api/applications/${appAId}/hire`)
      .set('Authorization', `Bearer ${hrB.token}`)
      .send({ note: 'HR B cố tình chốt' });
    expect(hireAppA.status).toBe(403);
    expect(hireAppA.body.code).toBe('COMPANY_FORBIDDEN');

    const updateIvA = await request(app)
      .patch(`/api/interviews/${interviewAId}/status`)
      .set('Authorization', `Bearer ${hrB.token}`)
      .send({ status: 'CANCELLED' });
    expect(updateIvA.status).toBe(403);
    expect(updateIvA.body.code).toBe('COMPANY_FORBIDDEN');

    // HR B gọi danh sách đơn -> hoàn toàn không thấy đơn của Công ty A
    const listAppsHrB = await request(app)
      .get('/api/applications')
      .set('Authorization', `Bearer ${hrB.token}`);
    expect(listAppsHrB.status).toBe(200);
    expect(listAppsHrB.body.data).toEqual([]);

    // Candidate 2 không được xem CV hoặc đơn ứng tuyển của Candidate 1
    const cand2ReadResume1 = await request(app)
      .get(`/api/resumes/${resume1Id}`)
      .set('Authorization', `Bearer ${cand2.token}`);
    expect(cand2ReadResume1.status).toBe(403);

    const cand2ReadApp1 = await request(app)
      .get(`/api/applications/${appAId}`)
      .set('Authorization', `Bearer ${cand2.token}`);
    expect(cand2ReadApp1.status).toBe(403);
  });

  it('RBAC Lớp 2 (Database User jobutt_report_ro): đọc thành công 2 Views nhưng bị từ chối (code: 13 Unauthorized) trên bảng gốc', async () => {
    const reportDb = getReportConnection().db;
    expect(reportDb).toBeDefined();

    // Được phép đọc 2 Read-only Views
    const funnelRows = await reportDb!.collection('v_recruitment_funnel').find({}).limit(3).toArray();
    expect(Array.isArray(funnelRows)).toBe(true);
    expect(funnelRows.length).toBeGreaterThan(0);

    const skillRows = await reportDb!.collection('v_hot_skills_stats').find({}).limit(3).toArray();
    expect(Array.isArray(skillRows)).toBe(true);
    expect(skillRows.length).toBeGreaterThan(0);

    // Bị từ chối đọc trực tiếp collection gốc users (chứa password_hash)
    await expect(
      reportDb!.collection('users').find({}).limit(1).toArray()
    ).rejects.toMatchObject({ code: 13 });

    // Bị từ chối đọc trực tiếp collection gốc applications
    await expect(
      reportDb!.collection('applications').find({}).limit(1).toArray()
    ).rejects.toMatchObject({ code: 13 });

    // Bị từ chối ghi trực tiếp vào collection gốc jobs
    await expect(
      reportDb!.collection('jobs').insertOne({
        title: 'Unauthorized insert from report_ro',
        created_by: new mongoose.Types.ObjectId(),
      })
    ).rejects.toMatchObject({ code: 13 });
  });
});
