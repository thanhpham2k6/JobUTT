import request from 'supertest';
import { Types } from 'mongoose';
import app from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { verifyRelationships } from '../src/scripts/verify-db-integrity';
import { runInTransaction } from '../src/utils/transaction';
import { ApplicationModel } from '../src/models/application.model';
import { CompanyModel } from '../src/models/company.model';
import { InterviewModel } from '../src/models/interview.model';
import { JobModel } from '../src/models/job.model';
import { ResumeModel } from '../src/models/resume.model';
import { UserModel } from '../src/models/user.model';
import {
  assertSeededBaselineIntact, CollectionSnapshot, getCollectionCounts,
  RegisteredAccount, SuiteTracker,
} from './helpers/test-context';

describe('Tính toàn vẹn hồ sơ và quy trình tuyển dụng', () => {
  const tracker = new SuiteTracker('flow');
  let baseline: CollectionSnapshot;
  let hr: RegisteredAccount;
  let otherHr: RegisteredAccount;
  let candidate: RegisteredAccount;
  let otherCandidate: RegisteredAccount;
  const auth = (account: RegisteredAccount) => ({ Authorization: 'Bearer ' + account.token });
  const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

  beforeAll(async () => {
    await connectDatabase();
    baseline = await getCollectionCounts();
    const admin = await tracker.loginAsAdmin();
    hr = await tracker.registerAccount({ prefix: 'hr', role: 'HR' });
    otherHr = await tracker.registerAccount({ prefix: 'hr2', role: 'HR' });
    candidate = await tracker.registerAccount({ prefix: 'cand', role: 'CANDIDATE' });
    otherCandidate = await tracker.registerAccount({ prefix: 'cand2', role: 'CANDIDATE' });
    await tracker.createVerifiedCompanyForHr(hr.token, admin.token, { prefix: 'first' });
    await tracker.createVerifiedCompanyForHr(otherHr.token, admin.token, { prefix: 'second' });
  });

  afterAll(async () => {
    try {
      await tracker.cleanup();
      await assertSeededBaselineIntact(baseline);
    } finally {
      await disconnectDatabase();
    }
  });

  async function apply(owner: RegisteredAccount, person: RegisteredAccount, resume?: string) {
    const job = await tracker.createJob(owner.token, { deadline: day(60) });
    const resume_id = resume ?? (await tracker.createResume(person.token))._id;
    const res = await request(app).post('/api/applications').set(auth(person))
      .send({ job_id: job._id, resume_id }).expect(201);
    const id = res.body.data.application._id as string;
    tracker.trackApplication(id);
    return { id, jobId: job._id };
  }

  function schedule(id: string, slot: string, date: string, owner = hr, interviewer_id?: string) {
    return request(app).post('/api/interviews').set(auth(owner)).send({
      application_id: id, interview_date: date, time_slot: slot, mode: 'ONLINE', interviewer_id,
    });
  }

  function change(id: string, status: string, person = hr) {
    return request(app).patch('/api/applications/' + id + '/status').set(auth(person))
      .send({ status, note: 'Ghi nhận ' + status });
  }

  function hire(id: string) {
    return request(app).patch('/api/applications/' + id + '/hire').set(auth(hr)).send({});
  }

  it('Một HR tạo công ty đồng thời chỉ tạo được một bản ghi và một liên kết', async () => {
    const account = await tracker.registerAccount({ prefix: 'new-hr', role: 'HR' });
    const codes = [tracker.makeTaxCode('A'), tracker.makeTaxCode('B')];
    const responses = await Promise.all(codes.map((tax_code) =>
      request(app).post('/api/companies').set(auth(account)).send({ tax_code, name: 'Công ty ' + tax_code })
    ));
    expect(responses.map((res) => res.status).sort()).toEqual([201, 400]);
    const companies = await CompanyModel.find({ tax_code: { $in: codes } }).lean();
    expect(companies).toHaveLength(1);
    const user = await UserModel.findById(account.user._id).lean();
    expect(String(user?.company_id)).toBe(String(companies[0]._id));
  });

  it('Chỉ một CV mặc định, khi sửa và xóa vẫn xem đúng CV đã nộp', async () => {
    const person = await tracker.registerAccount({ prefix: 'cv', role: 'CANDIDATE' });
    const cvs = await Promise.all(['Hồ sơ A', 'Hồ sơ B'].map((title) =>
      tracker.createResume(person.token, { title, is_default: true })
    ));
    const filter = { candidate_id: person.user._id, is_default: true };
    const defaults = await ResumeModel.find(filter).lean();
    expect(defaults).toHaveLength(1);
    const cv = cvs.find((item) => item._id === String(defaults[0]._id))!;
    const { id, jobId } = await apply(hr, person, cv._id);
    await request(app).patch('/api/resumes/' + cv._id).set(auth(person)).send({
      experiences: [{ company: 'UTT', position: 'HR', from: '2025-05-01', to: '2025-01-01' }],
    }).expect(400);
    await request(app).patch('/api/resumes/' + cv._id).set(auth(person))
      .send({ title: 'Đã sửa sau khi nộp', skills: ['Go'] }).expect(200);
    await request(app).delete('/api/resumes/' + cv._id).set(auth(person)).expect(200);
    await request(app).get('/api/resumes/' + cv._id).set(auth(person)).expect(404);
    expect(await ResumeModel.countDocuments({ ...filter, archived_at: null })).toBe(1);
    const detail = await request(app).get('/api/applications/' + id).set(auth(hr)).expect(200);
    expect(detail.body.data.resume_snapshot.title).toBe(cv.title);
    expect(detail.body.data.resume_id.skills).toEqual(cv.skills);
    const list = await request(app).get('/api/applications').query({ job_id: jobId })
      .set(auth(hr)).expect(200);
    expect(list.body.data[0].resume_id.title).toBe(cv.title);
    expect(list.body.data[0].resume_id.experiences).toBeUndefined();
    await request(app).post('/api/applications').set(auth(person))
      .send({ job_id: jobId, resume_id: cv._id }).expect(404);
  });

  it('Chặn sai vai trò và sai công ty, rút đơn hoặc từ chối sẽ khóa trạng thái cuối', async () => {
    const { id } = await apply(hr, candidate);
    await change(id, 'OFFER', candidate).expect(403);
    await change(id, 'REJECTED', otherHr).expect(403);
    await change(id, 'WITHDRAWN', otherCandidate).expect(403);
    await change(id, 'WITHDRAWN', hr).expect(403);
    await change(id, 'SCREENING').expect(200);
    await change(id, 'OFFER').expect(200);
    await change(id, 'SCREENING').expect(409);
    await change(id, 'WITHDRAWN', candidate).expect(200);
    await hire(id).expect(409);
    const withdrawn = await ApplicationModel.findById(id).lean();
    expect(withdrawn?.status_history.map((h) => h.status)).toEqual([
      'APPLIED', 'SCREENING', 'OFFER', 'WITHDRAWN',
    ]);
    const next = await apply(hr, candidate);
    await change(next.id, 'REJECTED').expect(200);
    await change(next.id, 'OFFER').expect(409);
  });

  it('Đơn cũ giữ bản cuối trước lần sửa đầu tiên và phân biệt với CV nộp mới', async () => {
    const cv = await tracker.createResume(candidate.token, { title: 'Phiên bản ban đầu' });
    const legacy = await apply(hr, candidate, cv._id);
    const current = await apply(hr, candidate, cv._id);
    // Mô phỏng tài liệu từ trước khi có bản chụp, chỉ trên đơn riêng của suite.
    await ApplicationModel.collection.updateOne(
      { _id: new Types.ObjectId(legacy.id) },
      { $unset: { resume_snapshot: '' } }
    );
    const detail = (id: string) => request(app).get('/api/applications/' + id).set(auth(hr)).expect(200);
    const before = await detail(legacy.id);
    expect(before.body.data.resume_snapshot).toBeUndefined();
    expect(before.body.data.resume_id.title).toBe(cv.title);
    for (const title of ['Sửa lần một', 'Sửa lần hai']) {
      await request(app).patch('/api/resumes/' + cv._id).set(auth(candidate)).send({ title }).expect(200);
    }
    const after = await detail(legacy.id);
    expect(after.body.data.resume_snapshot_source).toBe('BEFORE_EDIT');
    expect(after.body.data.resume_snapshot.title).toBe(cv.title);
    const fresh = await detail(current.id);
    expect(fresh.body.data.resume_snapshot_source).toBeUndefined();
    expect(fresh.body.data.resume_snapshot.title).toBe(cv.title);
  });

  it('Chặn ca giao nhau đến từng phút, đổi ca lỗi phải giữ lịch cũ và đổi thành công phải hủy lịch cũ', async () => {
    const a = await apply(hr, candidate);
    const b = await apply(hr, otherCandidate);
    const c = await apply(otherHr, candidate);
    const date = day(5);
    await schedule(a.id, '09:00-10:00', day(-2)).expect(400);
    await schedule(a.id, '09:00-10:00', '2030-02-30').expect(400);
    await schedule(a.id, '10:00-09:00', date).expect(400);
    await schedule(a.id, '09:00-10:00', date, hr, candidate.user._id).expect(403);
    await schedule(a.id, '09:00-10:00', date, hr, otherHr.user._id).expect(403);
    const first = await schedule(a.id, '9:00 - 10:00', date + 'T14:33:00Z').expect(201);
    const original = first.body.data.interview;
    expect(original.time_slot).toBe('09:00-10:00');
    expect(original.interview_date).toBe(date + 'T00:00:00.000Z');
    const sameHr = await schedule(b.id, '09:59-10:20', date).expect(409);
    expect(sameHr.body.code).toBe('INTERVIEWER_SLOT_CONFLICT');
    const sameCandidate = await schedule(c.id, '08:45-09:01', date, otherHr).expect(409);
    expect(sameCandidate.body.code).toBe('CANDIDATE_SLOT_CONFLICT');
    expect((await ApplicationModel.findById(c.id).lean())?.status).toBe('APPLIED');
    await schedule(b.id, '10:00-11:00', date).expect(201);
    await schedule(a.id, '09:45-10:15', date).expect(409);
    expect((await InterviewModel.findById(original._id).lean())?.status).toBe('SCHEDULED');
    await schedule(a.id, '08:45-09:45', date).expect(201);
    expect((await InterviewModel.findById(original._id).lean())?.status).toBe('CANCELLED');
    await change(a.id, 'WITHDRAWN', candidate).expect(200);
    expect(await InterviewModel.countDocuments({ application_id: a.id, status: 'SCHEDULED' })).toBe(0);
    await schedule(c.id, '09:15-09:30', date, otherHr).expect(201);
  });

  it('FAIL cập nhật cả đơn và lịch sử, không thể sửa kết quả hoặc chốt tuyển sau đó', async () => {
    const { id, jobId } = await apply(hr, candidate);
    const res = await schedule(id, '09:00-10:00', day(7)).expect(201);
    const url = '/api/interviews/' + res.body.data.interview._id + '/status';
    await request(app).patch(url).set(auth(hr)).send({ status: 'COMPLETED' }).expect(400);
    await request(app).patch(url).set(auth(hr)).send({ status: 'COMPLETED', result: 'FAIL' }).expect(200);
    await request(app).patch(url).set(auth(hr)).send({ status: 'COMPLETED', result: 'PASS' }).expect(409);
    await hire(id).expect(409);
    const application = await ApplicationModel.findById(id).lean();
    expect(application?.status).toBe('REJECTED');
    expect(application?.status_history.at(-1)?.status).toBe('REJECTED');
    expect((await JobModel.findById(jobId).lean())?.hired_count).toBe(0);
  });

  it('Tuyển và rút đơn đồng thời chỉ một bên thành công, số đã tuyển khớp kết quả', async () => {
    const { id, jobId } = await apply(hr, candidate);
    const responses = await Promise.all([hire(id), change(id, 'WITHDRAWN', candidate)]);
    expect(responses.map((res) => res.status).sort()).toEqual([200, 409]);
    const result = await ApplicationModel.findById(id).lean();
    expect(result?.status_history).toHaveLength(2);
    expect((await JobModel.findById(jobId).lean())?.hired_count).toBe(result?.status === 'HIRED' ? 1 : 0);
  });

  it('Gỡ tin không làm mất đơn và không cho tuyển hoặc đặt lịch mới', async () => {
    const { id, jobId } = await apply(hr, candidate);
    await request(app).delete('/api/jobs/' + jobId).set(auth(hr)).expect(200);
    await hire(id).expect(404);
    await schedule(id, '09:00-10:00', day(8)).expect(404);
    const result = await request(app).get('/api/applications/' + id).set(auth(candidate)).expect(200);
    expect(result.body.data.status).toBe('APPLIED');
    expect(result.body.data.job_id._id).toBe(jobId);
  });

  it('Từ chối công ty khi đang nhận đơn đóng toàn bộ tin đang mở, duyệt lại không tự mở tin', async () => {
    const admin = await tracker.loginAsAdmin();
    const owner = await tracker.registerAccount({ prefix: 'review', role: 'HR' });
    const company = await tracker.createVerifiedCompanyForHr(owner.token, admin.token, { prefix: 'reject' });
    const job = await tracker.createJob(owner.token, { deadline: day(60) });
    const second = await tracker.createJob(owner.token, { deadline: day(60) });
    const draft = await tracker.createJob(owner.token, { status: 'DRAFT', deadline: day(60) });
    const cv = await tracker.createResume(candidate.token);
    const verify = (verified_status: string) => request(app)
      .patch('/api/companies/' + company._id + '/verify')
      .set({ Authorization: 'Bearer ' + admin.token }).send({ verified_status });
    const submit = () => request(app).post('/api/applications').set(auth(candidate))
      .send({ job_id: job._id, resume_id: cv._id });
    const [submission] = await Promise.all([submit(), verify('REJECTED').expect(200)]);
    expect([201, 400]).toContain(submission.status);
    const after = await JobModel.findById(job._id).lean();
    expect(after?.applied_count).toBe(submission.status === 201 ? 1 : 0);
    expect(after?.status).toBe('CLOSED');
    expect((await JobModel.findById(second._id).lean())?.status).toBe('CLOSED');
    expect((await JobModel.findById(draft._id).lean())?.status).toBe('DRAFT');
    await submit().expect(400);
    await request(app).patch('/api/jobs/' + job._id).set(auth(owner)).send({ status: 'OPEN' }).expect(403);
    await verify('VERIFIED').expect(200);
    expect((await JobModel.findById(job._id).lean())?.status).toBe('CLOSED');
  });

  it('Gỡ tin tự động hủy lịch SCHEDULED, giải phóng ca ứng viên và chặn cập nhật đơn/lịch', async () => {
    const { id, jobId } = await apply(hr, candidate);
    const other = await apply(otherHr, candidate);
    const date = day(12);
    const created = await schedule(id, '10:00-11:00', date).expect(201);
    const interviewId = created.body.data.interview._id as string;

    await request(app).delete('/api/jobs/' + jobId).set(auth(hr)).expect(200);
    expect((await InterviewModel.findById(interviewId).lean())?.status).toBe('CANCELLED');
    await change(id, 'SCREENING').expect(404);
    await request(app)
      .patch('/api/interviews/' + interviewId + '/status')
      .set(auth(hr))
      .send({ status: 'COMPLETED', result: 'PASS' })
      .expect(409);
    // Ca phỏng vấn cũ đã được giải phóng để công ty khác đặt lịch trùng khung giờ
    await schedule(other.id, '10:00-11:00', date, otherHr).expect(201);
  });

  it('Từ chối công ty tự động hủy lịch SCHEDULED và chặn thao tác đặt lịch/cập nhật đơn/chốt tuyển', async () => {
    const admin = await tracker.loginAsAdmin();
    const owner = await tracker.registerAccount({ prefix: 'rejiv', role: 'HR' });
    const company = await tracker.createVerifiedCompanyForHr(owner.token, admin.token, { prefix: 'rejiv' });
    const { id } = await apply(owner, otherCandidate);
    const iv = await schedule(id, '15:00-16:00', day(14), owner).expect(201);
    const ivId = iv.body.data.interview._id as string;

    await request(app)
      .patch('/api/companies/' + company._id + '/verify')
      .set({ Authorization: 'Bearer ' + admin.token })
      .send({ verified_status: 'REJECTED' })
      .expect(200);

    expect((await InterviewModel.findById(ivId).lean())?.status).toBe('CANCELLED');
    await change(id, 'OFFER', owner).expect(403);
    await schedule(id, '16:00-17:00', day(15), owner).expect(403);
    await request(app).patch('/api/applications/' + id + '/hire').set(auth(owner)).send({}).expect(403);
  });

  it('Resend ưu tiên body.email hơn JWT đang đăng nhập và chặn tài khoản bị khóa ở verify/resend', async () => {
    const admin = await tracker.loginAsAdmin();
    const unverified = await tracker.registerAccount({ prefix: 'unver', role: 'CANDIDATE' });
    const lockedEmail = tracker.makeEmail('locked');
    const lockedReg = await request(app)
      .post('/api/auth/register')
      .send({ email: lockedEmail, password: 'TestOnly@123', full_name: 'Locked Candidate', role: 'CANDIDATE' })
      .expect(201);
    const lockedUserId = lockedReg.body.data.user._id as string;
    tracker.trackUser(lockedUserId);
    const lockedToken = new URL(lockedReg.body.data.email_verification.preview_url).searchParams.get('token');
    expect(typeof lockedToken).toBe('string');

    // Gọi resend với JWT của hr (đã verified hoặc tài khoản khác) nhưng truyền body.email tường minh
    const resendRes = await request(app)
      .post('/api/auth/resend-verification')
      .set(auth(hr))
      .send({ email: unverified.email })
      .expect(200);
    expect(resendRes.body.data.email_verification.sent).toBe(true);
    const updatedUnverified = await UserModel.findById(unverified.user._id).lean();
    expect(updatedUnverified?.email_verification_token).toBeTruthy();

    // Khóa tài khoản rồi kiểm tra verify-email và resend-verification đều trả 403 ACCOUNT_LOCKED
    await request(app)
      .patch('/api/users/' + lockedUserId + '/status')
      .set({ Authorization: 'Bearer ' + admin.token })
      .send({ status: 'LOCKED' })
      .expect(200);

    const verifyLocked = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: lockedToken })
      .expect(403);
    expect(verifyLocked.body.code).toBe('ACCOUNT_LOCKED');

    const resendLocked = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: lockedEmail })
      .expect(403);
    expect(resendLocked.body.code).toBe('ACCOUNT_LOCKED');
  });

  it('Hook findOneAndUpdate của ResumeModel và CompanyModel truyền session trong transaction', async () => {
    const resume = await tracker.createResume(candidate.token);
    const hrDoc = await UserModel.findById(hr.user._id).lean();
    const companyId = hrDoc?.company_id;
    expect(companyId).toBeTruthy();

    await runInTransaction(async (session) => {
      const updatedResume = await ResumeModel.findOneAndUpdate(
        { _id: resume._id },
        { $set: { title: 'CV Transaction Hook ' + tracker.runTag } },
        { session, returnDocument: 'after' }
      );
      expect(updatedResume?.search_normalized).toContain('transaction');

      const updatedCompany = await CompanyModel.findOneAndUpdate(
        { _id: companyId },
        { $set: { size: '100-499' } },
        { session, returnDocument: 'after' }
      );
      expect(updatedCompany?.size).toBe('100-499');
    });
  });

  it('P1-A: Đặt lịch và gỡ tin đồng thời (OPEN, CLOSED, đổi lịch) không bao giờ để lại lịch SCHEDULED', async () => {
    // 1. 20 vòng tranh chấp Promise.all trên tin OPEN + giải phóng ca cho tin khác cùng HR
    for (let i = 0; i < 20; i += 1) {
      const { id, jobId } = await apply(hr, candidate);
      const date = day(30 + i);
      const [bookRes, delRes] = await Promise.all([
        schedule(id, '09:00-10:00', date),
        request(app).delete('/api/jobs/' + jobId).set(auth(hr)),
      ]);
      expect(delRes.status).toBe(200);
      expect([201, 404]).toContain(bookRes.status);
      expect(await InterviewModel.countDocuments({ job_id: jobId, status: 'SCHEDULED' })).toBe(0);
      if (bookRes.status === 404) {
        const appDoc = await ApplicationModel.findById(id).lean();
        expect(appDoc?.status).toBe('APPLIED');
        expect(appDoc?.status_history).toHaveLength(1);
      }
      // Ca 09:00-10:00 phải khả dụng cho tin hợp lệ khác của cùng HR và cùng ứng viên
      const follow = await apply(hr, candidate);
      const followIv = await schedule(follow.id, '09:00-10:00', date).expect(201);
      await request(app)
        .patch('/api/interviews/' + followIv.body.data.interview._id + '/status')
        .set(auth(hr))
        .send({ status: 'CANCELLED' })
        .expect(200);
    }

    // 2. Tin CLOSED chưa gỡ + đổi lịch đang chờ khi tin bị gỡ đồng thời
    const closedCase = await apply(hr, otherCandidate);
    await request(app).patch('/api/jobs/' + closedCase.jobId).set(auth(hr)).send({ status: 'CLOSED' }).expect(200);
    const firstDate = day(60);
    await schedule(closedCase.id, '10:00-11:00', firstDate).expect(201);
    const [reschedRes, delClosedRes] = await Promise.all([
      schedule(closedCase.id, '11:00-12:00', firstDate),
      request(app).delete('/api/jobs/' + closedCase.jobId).set(auth(hr)),
    ]);
    expect(delClosedRes.status).toBe(200);
    expect([201, 404]).toContain(reschedRes.status);
    expect(await InterviewModel.countDocuments({ job_id: closedCase.jobId, status: 'SCHEDULED' })).toBe(0);
  });

  it('P1-B: Đặt lịch và từ chối doanh nghiệp đồng thời (OPEN & CLOSED) không để lại lịch SCHEDULED, giữ nguyên DRAFT', async () => {
    const admin = await tracker.loginAsAdmin();
    const owner = await tracker.registerAccount({ prefix: 'p1b', role: 'HR' });
    const company = await tracker.createVerifiedCompanyForHr(owner.token, admin.token, { prefix: 'p1b' });
    const draftJob = await tracker.createJob(owner.token, { status: 'DRAFT', deadline: day(90) });
    const verify = (verified_status: string) =>
      request(app)
        .patch('/api/companies/' + company._id + '/verify')
        .set({ Authorization: 'Bearer ' + admin.token })
        .send({ verified_status });

    for (let i = 0; i < 20; i += 1) {
      if (i > 0) await verify('VERIFIED').expect(200);
      const { id, jobId } = await apply(owner, candidate);
      // Một nửa số vòng thử trên tin CLOSED chưa gỡ (vẫn xử lý hồ sơ cũ)
      if (i % 2 === 1) {
        await request(app).patch('/api/jobs/' + jobId).set(auth(owner)).send({ status: 'CLOSED' }).expect(200);
      }
      const date = day(70 + i);
      const [bookRes, rejRes] = await Promise.all([
        schedule(id, '14:00-15:00', date, owner),
        verify('REJECTED'),
      ]);
      expect(rejRes.status).toBe(200);
      expect([201, 403]).toContain(bookRes.status);
      expect(await InterviewModel.countDocuments({ company_id: company._id, status: 'SCHEDULED' })).toBe(0);
      expect((await JobModel.findById(draftJob._id).lean())?.status).toBe('DRAFT');

      // Ứng viên vẫn đặt được cùng ca ở doanh nghiệp khác (otherHr)
      const otherApp = await apply(otherHr, candidate);
      const otherIv = await schedule(otherApp.id, '14:00-15:00', date, otherHr).expect(201);
      await request(app)
        .patch('/api/interviews/' + otherIv.body.data.interview._id + '/status')
        .set(auth(otherHr))
        .send({ status: 'CANCELLED' })
        .expect(200);
    }
  });

  it('P2-K: verifyRelationships phát hiện lịch SCHEDULED mồ côi trên tin đã gỡ', async () => {
    const { id, jobId } = await apply(hr, candidate);
    const created = await schedule(id, '15:00-16:00', day(110)).expect(201);
    const ivId = created.body.data.interview._id as string;
    const db = InterviewModel.db.db!;
    // Giả lập lịch mồ côi bằng cách đánh dấu archived_at trực tiếp qua collection gốc
    await db.collection('jobs').updateOne({ _id: new Types.ObjectId(jobId) }, { $set: { archived_at: new Date() } });
    try {
      const issues = await verifyRelationships(db);
      expect(issues['interviews.scheduled_on_archived_job']).toBeGreaterThanOrEqual(1);
    } finally {
      await db.collection('jobs').updateOne({ _id: new Types.ObjectId(jobId) }, { $set: { archived_at: null } });
      await InterviewModel.updateOne({ _id: ivId }, { $set: { status: 'CANCELLED' } });
    }
  });
});
