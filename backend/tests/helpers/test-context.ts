import mongoose, { Types } from 'mongoose';
import request from 'supertest';
import app from '../../src/app';

export const EXPECTED_SEEDED_TOTAL = 191001;

export const COLLECTION_NAMES = [
  'companies',
  'users',
  'resumes',
  'jobs',
  'applications',
  'saved_jobs',
  'interviews',
] as const;

export type CollectionName = (typeof COLLECTION_NAMES)[number];

export interface CollectionSnapshot {
  counts: Record<CollectionName, number>;
  total: number;
}

export async function getCollectionCounts(): Promise<CollectionSnapshot> {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('MongoDB connection is not ready');
  }

  const entries = await Promise.all(
    COLLECTION_NAMES.map(async (name) => {
      const count = await db.collection(name).countDocuments();
      return [name, count] as const;
    })
  );

  const counts = Object.fromEntries(entries) as Record<CollectionName, number>;
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return { counts, total };
}

function toObjectIds(ids: Set<string>): Types.ObjectId[] {
  const list: Types.ObjectId[] = [];
  for (const id of ids) {
    if (Types.ObjectId.isValid(id)) {
      list.push(new Types.ObjectId(id));
    }
  }
  return list;
}

function escapeRegexLiteral(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface RegisteredAccount {
  token: string;
  user: {
    _id: string;
    email: string;
    full_name: string;
    role: 'CANDIDATE' | 'HR' | 'ADMIN';
    status: 'ACTIVE' | 'LOCKED';
    company_id: string | null;
  };
  email: string;
  password: string;
}

export class SuiteTracker {
  readonly runTag: string;
  readonly users = new Set<string>();
  readonly companies = new Set<string>();
  readonly jobs = new Set<string>();
  readonly resumes = new Set<string>();
  readonly applications = new Set<string>();
  readonly savedJobs = new Set<string>();
  readonly interviews = new Set<string>();

  constructor(suitePrefix: string) {
    const rand = Math.random().toString(36).slice(2, 6);
    const ts = Date.now().toString(36).slice(-4);
    this.runTag = `${suitePrefix}${ts}${rand}`.toLowerCase();
  }

  makeEmail(prefix: string): string {
    return `${prefix}.${this.runTag}@jest.jobutt.test`;
  }

  makeTaxCode(prefix: string): string {
    // Giữ độ dài <= 30 ký tự theo company.schema.ts
    return `JEST-${this.runTag}-${prefix}`.slice(0, 30).toUpperCase();
  }

  trackUser(id?: string | Types.ObjectId | null): void {
    if (id) this.users.add(id.toString());
  }

  trackCompany(id?: string | Types.ObjectId | null): void {
    if (id) this.companies.add(id.toString());
  }

  trackJob(id?: string | Types.ObjectId | null): void {
    if (id) this.jobs.add(id.toString());
  }

  trackResume(id?: string | Types.ObjectId | null): void {
    if (id) this.resumes.add(id.toString());
  }

  trackApplication(id?: string | Types.ObjectId | null): void {
    if (id) this.applications.add(id.toString());
  }

  trackSavedJob(id?: string | Types.ObjectId | null): void {
    if (id) this.savedJobs.add(id.toString());
  }

  trackInterview(id?: string | Types.ObjectId | null): void {
    if (id) this.interviews.add(id.toString());
  }

  async loginAsAdmin(): Promise<{ token: string; user: RegisteredAccount['user'] }> {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@jobutt.edu.vn',
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123456',
    });

    if (res.status !== 200) {
      throw new Error(`Không thể đăng nhập tài khoản ADMIN mặc định: HTTP ${res.status}`);
    }

    return {
      token: res.body.data.access_token as string,
      user: res.body.data.user as RegisteredAccount['user'],
    };
  }

  async registerAccount(params: {
    prefix: string;
    role: 'CANDIDATE' | 'HR';
    fullName?: string;
    password?: string;
  }): Promise<RegisteredAccount> {
    const email = this.makeEmail(params.prefix);
    const password = params.password ?? 'JestTest@123';
    const fullName = params.fullName ?? `Jest ${params.role} ${params.prefix}`;

    const res = await request(app).post('/api/auth/register').send({
      email,
      password,
      full_name: fullName,
      role: params.role,
    });

    if (res.status !== 201) {
      throw new Error(
        `Đăng ký ${email} thất bại: HTTP ${res.status} — ${JSON.stringify(res.body)}`
      );
    }

    const user = res.body.data.user as RegisteredAccount['user'];
    this.trackUser(user._id);

    return {
      token: res.body.data.access_token as string,
      user,
      email,
      password,
    };
  }

  async createCompanyForHr(
    hrToken: string,
    overrides: {
      prefix: string;
      name?: string;
      city?: string;
      logo_url?: string;
      tax_code?: string;
    }
  ): Promise<Record<string, unknown> & { _id: string; name: string; tax_code: string }> {
    const res = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        tax_code: overrides.tax_code ?? this.makeTaxCode(overrides.prefix),
        name: overrides.name ?? `Công ty Jest ${overrides.prefix} ${this.runTag}`,
        logo_url: overrides.logo_url ?? 'https://cdn.jobutt.test/logo-init.png',
        size: '50-100',
        address: 'Số 54 Triều Khúc, Thanh Xuân',
        city: overrides.city ?? 'Hà Nội',
        description: 'Doanh nghiệp tạo riêng cho bộ kiểm thử tích hợp Jest.',
      });

    if (res.status !== 201) {
      throw new Error(`Tạo công ty thất bại: HTTP ${res.status} — ${JSON.stringify(res.body)}`);
    }

    const company = res.body.data as Record<string, unknown> & {
      _id: string;
      name: string;
      tax_code: string;
    };
    this.trackCompany(company._id);
    return company;
  }

  async createVerifiedCompanyForHr(
    hrToken: string,
    adminToken: string,
    overrides: {
      prefix: string;
      name?: string;
      city?: string;
      logo_url?: string;
      tax_code?: string;
    }
  ): Promise<Record<string, unknown> & { _id: string; name: string; tax_code: string }> {
    const company = await this.createCompanyForHr(hrToken, overrides);
    const verifyRes = await request(app)
      .patch(`/api/companies/${company._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verified_status: 'VERIFIED' });

    if (verifyRes.status !== 200) {
      throw new Error(
        `Duyệt công ty thất bại: HTTP ${verifyRes.status} — ${JSON.stringify(verifyRes.body)}`
      );
    }

    return verifyRes.body.data as Record<string, unknown> & {
      _id: string;
      name: string;
      tax_code: string;
    };
  }

  async createJob(
    hrToken: string,
    overrides: Record<string, unknown> = {}
  ): Promise<Record<string, unknown> & { _id: string; title: string }> {
    const payload = {
      title: `Kỹ sư Phần mềm Jest ${this.runTag}`,
      description: 'Mô tả tin tuyển dụng dùng cho kiểm thử tự động tích hợp.',
      skills: ['TypeScript', 'MongoDB', 'Node.js'],
      salary_range: { min: 18000000, max: 32000000, currency: 'VND' },
      location: { city: 'Hà Nội', address: 'Thanh Xuân, Hà Nội' },
      work_mode: 'HYBRID',
      hiring_quota: 2,
      max_applications: 5,
      deadline: '2029-12-31T23:59:59.000Z',
      status: 'OPEN',
      ...overrides,
    };

    const res = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${hrToken}`)
      .send(payload);

    if (res.status !== 201) {
      throw new Error(`Tạo tin tuyển dụng thất bại: HTTP ${res.status} — ${JSON.stringify(res.body)}`);
    }

    const job = res.body.data as Record<string, unknown> & { _id: string; title: string };
    this.trackJob(job._id);
    return job;
  }

  async createResume(
    candidateToken: string,
    overrides: Record<string, unknown> = {}
  ): Promise<Record<string, unknown> & { _id: string; title: string }> {
    const payload = {
      title: `CV Backend Node.js ${this.runTag}`,
      summary: 'Ứng viên kiểm thử tích hợp JobUTT.',
      skills: ['Node.js', 'TypeScript', 'MongoDB'],
      experiences: [
        {
          company: 'UTT Tech Lab',
          position: 'Backend Intern',
          from: '2024-01-01T00:00:00.000Z',
          to: null,
          description: 'Phát triển REST API và tối ưu truy vấn MongoDB.',
        },
      ],
      educations: [
        {
          school: 'Đại học Công nghệ Giao thông Vận tải',
          major: 'Hệ thống thông tin',
          from: '2022-09-01T00:00:00.000Z',
          to: null,
          gpa: 3.6,
        },
      ],
      is_default: true,
      ...overrides,
    };

    const res = await request(app)
      .post('/api/resumes')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send(payload);

    if (res.status !== 201) {
      throw new Error(`Tạo CV thất bại: HTTP ${res.status} — ${JSON.stringify(res.body)}`);
    }

    const resume = res.body.data as Record<string, unknown> & { _id: string; title: string };
    this.trackResume(resume._id);
    return resume;
  }

  /**
   * Xóa sạch ĐÚNG các bản ghi do suite kiểm thử hiện tại tạo ra theo danh sách _id
   * và prefix định danh riêng (@jest.jobutt.test / JEST-<runTag>-).
   * Tuyệt đối KHÔNG gọi deleteMany({}) để bảo toàn nguyên vẹn 191,001 bản ghi seed.
   */
  async cleanup(): Promise<void> {
    const db = mongoose.connection.db;
    if (!db) return;

    const tagEscaped = escapeRegexLiteral(this.runTag);
    const emailPattern = new RegExp(`\\.${tagEscaped}@jest\\.jobutt\\.test$`, 'i');
    const taxPrefixPattern = new RegExp(`^JEST-${tagEscaped}`, 'i');

    // Thu thập thêm _id phát sinh từ email/tax_code của riêng runTag này (phòng trường hợp lỗi giữa chừng)
    const [extraUsers, extraCompanies] = await Promise.all([
      db.collection('users').find({ email: emailPattern }, { projection: { _id: 1 } }).toArray(),
      db
        .collection('companies')
        .find({ tax_code: taxPrefixPattern }, { projection: { _id: 1 } })
        .toArray(),
    ]);
    for (const u of extraUsers) this.trackUser(u._id);
    for (const c of extraCompanies) this.trackCompany(c._id);

    const userIds = toObjectIds(this.users);
    const companyIds = toObjectIds(this.companies);
    const jobIds = toObjectIds(this.jobs);
    const resumeIds = toObjectIds(this.resumes);
    const appIds = toObjectIds(this.applications);
    const savedJobIds = toObjectIds(this.savedJobs);
    const interviewIds = toObjectIds(this.interviews);

    // 1. Interviews
    const interviewOr: Record<string, unknown>[] = [];
    if (interviewIds.length) interviewOr.push({ _id: { $in: interviewIds } });
    if (appIds.length) interviewOr.push({ application_id: { $in: appIds } });
    if (jobIds.length) interviewOr.push({ job_id: { $in: jobIds } });
    if (companyIds.length) interviewOr.push({ company_id: { $in: companyIds } });
    if (userIds.length) {
      interviewOr.push({ candidate_id: { $in: userIds } });
      interviewOr.push({ interviewer_id: { $in: userIds } });
    }
    if (interviewOr.length) {
      await db.collection('interviews').deleteMany({ $or: interviewOr });
    }

    // 2. Applications
    const appOr: Record<string, unknown>[] = [];
    if (appIds.length) appOr.push({ _id: { $in: appIds } });
    if (jobIds.length) appOr.push({ job_id: { $in: jobIds } });
    if (companyIds.length) appOr.push({ company_id: { $in: companyIds } });
    if (userIds.length) appOr.push({ candidate_id: { $in: userIds } });
    if (appOr.length) {
      await db.collection('applications').deleteMany({ $or: appOr });
    }

    // 3. Saved Jobs
    const savedOr: Record<string, unknown>[] = [];
    if (savedJobIds.length) savedOr.push({ _id: { $in: savedJobIds } });
    if (jobIds.length) savedOr.push({ job_id: { $in: jobIds } });
    if (userIds.length) savedOr.push({ candidate_id: { $in: userIds } });
    if (savedOr.length) {
      await db.collection('saved_jobs').deleteMany({ $or: savedOr });
    }

    // 4. Resumes
    const resumeOr: Record<string, unknown>[] = [];
    if (resumeIds.length) resumeOr.push({ _id: { $in: resumeIds } });
    if (userIds.length) resumeOr.push({ candidate_id: { $in: userIds } });
    if (resumeOr.length) {
      await db.collection('resumes').deleteMany({ $or: resumeOr });
    }

    // 5. Jobs
    const jobOr: Record<string, unknown>[] = [];
    if (jobIds.length) jobOr.push({ _id: { $in: jobIds } });
    if (companyIds.length) jobOr.push({ 'company_snapshot.company_id': { $in: companyIds } });
    if (userIds.length) jobOr.push({ created_by: { $in: userIds } });
    if (jobOr.length) {
      await db.collection('jobs').deleteMany({ $or: jobOr });
    }

    // 6. Companies
    const companyOr: Record<string, unknown>[] = [{ tax_code: taxPrefixPattern }];
    if (companyIds.length) companyOr.push({ _id: { $in: companyIds } });
    await db.collection('companies').deleteMany({ $or: companyOr });

    // 7. Users
    const userOr: Record<string, unknown>[] = [{ email: emailPattern }];
    if (userIds.length) userOr.push({ _id: { $in: userIds } });
    await db.collection('users').deleteMany({ $or: userOr });
  }
}

export async function assertSeededBaselineIntact(baseline: CollectionSnapshot): Promise<void> {
  const after = await getCollectionCounts();
  expect(after.counts).toEqual(baseline.counts);
  expect(after.total).toBe(EXPECTED_SEEDED_TOTAL);

  const adminDoc = await mongoose.connection.db
    ?.collection('users')
    .findOne({ email: 'admin@jobutt.edu.vn' }, { projection: { role: 1, status: 1 } });
  expect(adminDoc).not.toBeNull();
  expect(adminDoc?.role).toBe('ADMIN');
  expect(adminDoc?.status).toBe('ACTIVE');
}
