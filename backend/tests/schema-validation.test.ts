import mongoose, { Types } from 'mongoose';
import request from 'supertest';
import app from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { JobModel } from '../src/models/job.model';
import {
  assertSeededBaselineIntact,
  CollectionSnapshot,
  getCollectionCounts,
  RegisteredAccount,
  SuiteTracker,
} from './helpers/test-context';

describe('Suite 2 — Validation 3 Tầng (Zod 400, MongoDB $jsonSchema 121 & Unique E11000)', () => {
  const tracker = new SuiteTracker('val');
  let baseline: CollectionSnapshot;
  let adminToken: string;
  let hr1: RegisteredAccount;
  let hr2: RegisteredAccount;
  let cand1: RegisteredAccount;
  let companyTaxCode: string;
  let jobId: string;
  let resumeId: string;

  beforeAll(async () => {
    await connectDatabase();
    baseline = await getCollectionCounts();
    const admin = await tracker.loginAsAdmin();
    adminToken = admin.token;

    hr1 = await tracker.registerAccount({ prefix: 'hr1', role: 'HR' });
    hr2 = await tracker.registerAccount({ prefix: 'hr2', role: 'HR' });
    cand1 = await tracker.registerAccount({ prefix: 'cand1', role: 'CANDIDATE' });

    companyTaxCode = tracker.makeTaxCode('UNIQ');
    await tracker.createVerifiedCompanyForHr(hr1.token, adminToken, {
      prefix: 'UNIQ',
      tax_code: companyTaxCode,
    });
    const job = await tracker.createJob(hr1.token, {
      title: `Kiểm thử Validation ${tracker.runTag}`,
      max_applications: 5,
    });
    jobId = job._id;

    const resume = await tracker.createResume(cand1.token);
    resumeId = resume._id;
  });

  afterAll(async () => {
    try {
      await tracker.cleanup();
      await assertSeededBaselineIntact(baseline);
    } finally {
      await disconnectDatabase();
    }
  });

  it('Tầng 1 (Zod): chặn dữ liệu đầu vào sai với HTTP 400 VALIDATION_ERROR', async () => {
    // 1. Đăng ký email sai định dạng, mật khẩu quá ngắn, role ADMIN bị cấm
    const badRegister = await request(app).post('/api/auth/register').send({
      email: 'not-an-email',
      password: '123',
      full_name: 'A',
      role: 'ADMIN',
    });
    expect(badRegister.status).toBe(400);
    expect(badRegister.body.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(badRegister.body.errors)).toBe(true);
    expect(badRegister.body.errors.length).toBeGreaterThanOrEqual(3);

    // 2. Đăng tin với lương âm, max < min, work_mode không hợp lệ, hiring_quota = 0
    const badJob = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${hr1.token}`)
      .send({
        title: 'AB',
        skills: ['Node.js'],
        salary_range: { min: -5000000, max: -1000000, currency: 'VND' },
        location: { city: '' },
        work_mode: 'INVALID_MODE',
        hiring_quota: 0,
        max_applications: 0,
        deadline: '2029-12-31T23:59:59.000Z',
      });
    expect(badJob.status).toBe(400);
    expect(badJob.body.code).toBe('VALIDATION_ERROR');

    // 3. Tạo CV với GPA > 4
    const badResume = await request(app)
      .post('/api/resumes')
      .set('Authorization', `Bearer ${cand1.token}`)
      .send({
        title: 'CV sai GPA',
        educations: [
          {
            school: 'UTT',
            major: 'HTTT',
            from: '2022-09-01T00:00:00.000Z',
            gpa: 4.8,
          },
        ],
      });
    expect(badResume.status).toBe(400);
    expect(badResume.body.code).toBe('VALIDATION_ERROR');

    // 4. Tìm kiếm salary_max < salary_min và ObjectId sai định dạng
    const badSearch = await request(app).get(
      '/api/jobs/search?salary_min=40000000&salary_max=10000000'
    );
    expect(badSearch.status).toBe(400);
    expect(badSearch.body.code).toBe('VALIDATION_ERROR');

    const badObjectId = await request(app).get('/api/jobs/khong-phai-objectid');
    expect(badObjectId.status).toBe(400);
    expect(badObjectId.body.code).toBe('VALIDATION_ERROR');
  });

  it('Tầng 2 (MongoDB $jsonSchema strict): chèn trực tiếp native document sai enum/thiếu trường/lương âm -> lỗi code 121', async () => {
    const db = mongoose.connection.db!;
    expect(db).toBeDefined();

    // 1. users: role ngoài enum & thiếu password_hash
    await expect(
      db.collection('users').insertOne({
        email: tracker.makeEmail('invalid-schema'),
        full_name: 'Thiếu password và sai role',
        role: 'SUPERADMIN',
        status: 'ACTIVE',
      })
    ).rejects.toMatchObject({ code: 121 });

    // 2. companies: verified_status ngoài enum
    await expect(
      db.collection('companies').insertOne({
        tax_code: tracker.makeTaxCode('BAD121'),
        name: 'Công ty sai enum',
        verified_status: 'APPROVED_INVALID',
      })
    ).rejects.toMatchObject({ code: 121 });

    // 3. jobs: lương âm (salary_range.min < 0), work_mode sai enum, hiring_quota = 0
    await expect(
      db.collection('jobs').insertOne({
        title: 'Tin lương âm xuyên thẳng DB',
        company_snapshot: {
          company_id: new Types.ObjectId(),
          name: 'Test Co',
        },
        skills: ['MongoDB'],
        salary_range: { min: -1000000, max: 10000000, currency: 'VND' },
        location: { city: 'Hà Nội' },
        work_mode: 'FULLTIME_INVALID',
        hiring_quota: 0,
        max_applications: 5,
        applied_count: 0,
        hired_count: 0,
        deadline: new Date('2029-12-31T00:00:00Z'),
        status: 'OPEN',
        created_by: new Types.ObjectId(),
      })
    ).rejects.toMatchObject({ code: 121 });

    // 4. applications: thiếu trường bắt buộc status_history & sai enum status
    await expect(
      db.collection('applications').insertOne({
        candidate_id: new Types.ObjectId(),
        job_id: new Types.ObjectId(),
        resume_id: new Types.ObjectId(),
        company_id: new Types.ObjectId(),
        status: 'UNKNOWN_STATUS',
      })
    ).rejects.toMatchObject({ code: 121 });

    // 5. interviews: mode ngoài enum ['ONLINE', 'OFFLINE']
    await expect(
      db.collection('interviews').insertOne({
        application_id: new Types.ObjectId(),
        job_id: new Types.ObjectId(),
        company_id: new Types.ObjectId(),
        interviewer_id: new Types.ObjectId(),
        candidate_id: new Types.ObjectId(),
        interview_date: new Date('2029-06-01T00:00:00Z'),
        time_slot: '09:00-10:00',
        mode: 'TELEPATHY',
        status: 'SCHEDULED',
      })
    ).rejects.toMatchObject({ code: 121 });
  });

  it('Tầng 3 (Unique & Compound Unique Index E11000): chặn trùng email, tax_code, nộp trùng CV và lưu trùng tin', async () => {
    // 1. Trùng email (uq_users_email)
    const dupEmail = await request(app).post('/api/auth/register').send({
      email: cand1.email,
      password: 'Password@123',
      full_name: 'Trùng email',
      role: 'CANDIDATE',
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.code).toBe('DUPLICATE_KEY');
    expect(dupEmail.body.fields).toContain('email');

    // 2. Trùng tax_code (uq_companies_tax_code)
    const dupTax = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${hr2.token}`)
      .send({
        tax_code: companyTaxCode,
        name: 'Công ty trùng mã số thuế',
      });
    expect(dupTax.status).toBe(409);
    expect(dupTax.body.code).toBe('DUPLICATE_KEY');
    expect(dupTax.body.fields).toContain('tax_code');

    // 3. Nộp trùng CV vào cùng một tin (uq_applications_candidate_job) -> 409 & rollback applied_count
    const firstApply = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${cand1.token}`)
      .send({
        job_id: jobId,
        resume_id: resumeId,
        cover_letter: 'Nộp lần 1',
      });
    expect(firstApply.status).toBe(201);
    tracker.trackApplication(firstApply.body.data.application._id);

    const dupApply = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${cand1.token}`)
      .send({
        job_id: jobId,
        resume_id: resumeId,
        cover_letter: 'Nộp lần 2 trùng lặp',
      });
    expect(dupApply.status).toBe(409);
    expect(dupApply.body.code).toBe('DUPLICATE_APPLICATION');

    const jobAfterDup = await JobModel.findById(jobId).lean();
    expect(jobAfterDup?.applied_count).toBe(1);

    // 4. Lưu trùng tin (uq_saved_jobs_candidate_job) + GET/DELETE saved-jobs
    const firstSave = await request(app)
      .post('/api/saved-jobs')
      .set('Authorization', `Bearer ${cand1.token}`)
      .send({ job_id: jobId });
    expect(firstSave.status).toBe(201);
    tracker.trackSavedJob(firstSave.body.data._id);

    const dupSave = await request(app)
      .post('/api/saved-jobs')
      .set('Authorization', `Bearer ${cand1.token}`)
      .send({ job_id: jobId });
    expect(dupSave.status).toBe(409);
    expect(dupSave.body.code).toBe('DUPLICATE_KEY');

    const listSaved = await request(app)
      .get('/api/saved-jobs')
      .set('Authorization', `Bearer ${cand1.token}`);
    expect(listSaved.status).toBe(200);
    expect(listSaved.body.data.length).toBe(1);

    const unsave = await request(app)
      .delete(`/api/saved-jobs/${jobId}`)
      .set('Authorization', `Bearer ${cand1.token}`);
    expect(unsave.status).toBe(200);
  });

  it('Migration v6 (P2-C & P2-D): chặn trực tiếp native insert/update lịch SCHEDULED thiếu/sai slot_minutes và jobs lệch số học (code 121)', async () => {
    const db = mongoose.connection.db!;
    const validJobBase = {
      title: 'Job v6 validator test',
      company_snapshot: { company_id: new Types.ObjectId(), name: 'Test Co' },
      skills: ['SQL'],
      skills_normalized: ['sql'],
      salary_range: { min: 10_000_000, max: 20_000_000, currency: 'VND' },
      location: { city: 'Hà Nội' },
      work_mode: 'HYBRID',
      hiring_quota: 1,
      max_applications: 2,
      applied_count: 0,
      hired_count: 0,
      deadline: new Date('2032-01-01T00:00:00.000Z'),
      status: 'OPEN',
      created_by: new Types.ObjectId(),
    };

    // P2-D: Các ca vi phạm số học liên trường trên jobs đều phải trả code 121
    const badJobs = [
      { ...validJobBase, hired_count: 2, applied_count: 2 }, // hired_count > hiring_quota
      { ...validJobBase, hired_count: 1, applied_count: 0 }, // hired_count > applied_count
      { ...validJobBase, applied_count: 3 }, // applied_count > max_applications
      { ...validJobBase, hiring_quota: 3, max_applications: 2 }, // hiring_quota > max_applications
      { ...validJobBase, salary_range: { min: 30_000_000, max: 10_000_000, currency: 'VND' } }, // min > max
    ];
    for (const payload of badJobs) {
      await expect(db.collection('jobs').insertOne(payload)).rejects.toMatchObject({ code: 121 });
    }

    // P2-C: Lịch SCHEDULED thiếu slot_minutes, mảng giả/thiếu phút, ngày không chuẩn UTC+7, giờ ngược -> code 121
    const validIvBase = {
      application_id: new Types.ObjectId(),
      job_id: new Types.ObjectId(),
      company_id: new Types.ObjectId(),
      interviewer_id: new Types.ObjectId(),
      candidate_id: new Types.ObjectId(),
      interview_date: new Date('2033-05-01T00:00:00.000Z'),
      time_slot: '09:00-10:00',
      mode: 'ONLINE',
      status: 'SCHEDULED',
    };
    const badInterviews = [
      { ...validIvBase }, // thiếu slot_minutes
      { ...validIvBase, slot_minutes: [] }, // mảng rỗng
      { ...validIvBase, slot_minutes: [540, 541] }, // thiếu phút
      { ...validIvBase, slot_minutes: Array.from({ length: 60 }, (_, i) => 570 + i) }, // lệch khoảng [540, 600)
      { ...validIvBase, interview_date: new Date('2033-05-01T09:00:00.000Z'), slot_minutes: Array.from({ length: 60 }, (_, i) => 540 + i) }, // ngày không chuẩn 00:00Z
      { ...validIvBase, time_slot: '10:00-09:00', slot_minutes: [540] }, // start >= end
    ];
    for (const payload of badInterviews) {
      await expect(db.collection('interviews').insertOne(payload)).rejects.toMatchObject({ code: 121 });
    }

    // Lịch lịch sử COMPLETED hoặc CANCELLED không có slot_minutes vẫn hợp lệ (tương thích dữ liệu cũ)
    const legacyId = new Types.ObjectId();
    try {
      const inserted = await db.collection('interviews').insertOne({
        ...validIvBase,
        _id: legacyId,
        status: 'CANCELLED',
      });
      expect(inserted.acknowledged).toBe(true);
    } finally {
      await db.collection('interviews').deleteOne({ _id: legacyId });
    }
  });
});
