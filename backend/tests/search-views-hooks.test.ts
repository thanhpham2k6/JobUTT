import request from 'supertest';
import app from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import {
  assertSeededBaselineIntact,
  CollectionSnapshot,
  getCollectionCounts,
  RegisteredAccount,
  SuiteTracker,
} from './helpers/test-context';

describe('Suite 3 — Mongoose Hooks, Faceted Search ($facet) & 2 Read-only Views', () => {
  const tracker = new SuiteTracker('svh');
  let baseline: CollectionSnapshot;
  let adminToken: string;
  let hr: RegisteredAccount;
  let cand: RegisteredAccount;
  let companyId: string;
  let jobId: string;

  beforeAll(async () => {
    await connectDatabase();
    baseline = await getCollectionCounts();
    const admin = await tracker.loginAsAdmin();
    adminToken = admin.token;

    hr = await tracker.registerAccount({ prefix: 'hr', role: 'HR' });
    cand = await tracker.registerAccount({ prefix: 'cand', role: 'CANDIDATE' });

    const company = await tracker.createVerifiedCompanyForHr(hr.token, adminToken, {
      prefix: 'HOOK',
      name: `Tập đoàn Công nghệ Ban đầu ${tracker.runTag}`,
      city: 'Hà Nội',
      logo_url: 'https://cdn.jobutt.test/old-logo.png',
    });
    companyId = company._id;
  });

  afterAll(async () => {
    try {
      await tracker.cleanup();
      await assertSeededBaselineIntact(baseline);
    } finally {
      await disconnectDatabase();
    }
  });

  it('Mongoose Hooks: chuẩn hóa tiếng Việt (Đ -> d), bỏ trùng skills[], quản lý CV mặc định và đồng bộ company_snapshot', async () => {
    // 1. Tạo tin có chữ Đ/đ có dấu và skills trùng lặp / khác hoa thường / dư khoảng trắng
    const createdJob = await tracker.createJob(hr.token, {
      title: `Kiến trúc sư Điện toán Đám mây Đặc thù ${tracker.runTag}`,
      description: 'Thiết kế hệ thống phân tán và đường ống dữ liệu lớn.',
      skills: ['  Node.js ', 'node.js', 'MongoDB', 'mongodb', 'Docker', 'DOCKER'],
      salary_range: { min: 25000000, max: 45000000, currency: 'VND' },
      location: { city: 'Đà Nẵng', address: 'Hải Châu, Đà Nẵng' },
      work_mode: 'REMOTE',
    });
    jobId = createdJob._id;

    expect(createdJob.skills).toEqual(['Node.js', 'MongoDB', 'Docker']);
    expect(String(createdJob.search_normalized)).toContain(
      `kien truc su dien toan dam may dac thu ${tracker.runTag}`
    );

    // 2. Cập nhật tin -> hook pre('save') chuẩn hóa lại skills & search_normalized
    const patchJob = await request(app)
      .patch(`/api/jobs/${jobId}`)
      .set('Authorization', `Bearer ${hr.token}`)
      .send({
        skills: ['TypeScript', 'typescript', '  Kubernetes  ', 'MongoDB'],
      });
    expect(patchJob.status).toBe(200);
    expect(patchJob.body.data.skills).toEqual(['TypeScript', 'Kubernetes', 'MongoDB']);

    // 3. Đổi tên, logo và thành phố công ty -> post('findOneAndUpdate') đồng bộ company_snapshot sang jobs
    const updatedName = `Tập đoàn Đổi Mới Đột Phá ${tracker.runTag}`;
    const updatedLogo = 'https://cdn.jobutt.test/new-logo-synced.png';
    const updatedCity = 'TP. Hồ Chí Minh';

    const updateComp = await request(app)
      .patch(`/api/companies/${companyId}`)
      .set('Authorization', `Bearer ${hr.token}`)
      .send({
        name: updatedName,
        logo_url: updatedLogo,
        city: updatedCity,
      });
    expect(updateComp.status).toBe(200);

    const jobAfterSync = await request(app).get(`/api/jobs/${jobId}`);
    expect(jobAfterSync.status).toBe(200);
    expect(jobAfterSync.body.data.company_snapshot.name).toBe(updatedName);
    expect(jobAfterSync.body.data.company_snapshot.logo_url).toBe(updatedLogo);
    expect(jobAfterSync.body.data.company_snapshot.city).toBe(updatedCity);

    // 4. Resume Hooks: chuẩn hóa skills, search_normalized (Đ -> d) và bật is_default tự tắt CV mặc định cũ
    const cv1 = await tracker.createResume(cand.token, {
      title: `Hồ sơ Đạt chuẩn Đặc biệt ${tracker.runTag}`,
      skills: ['  React ', 'react', 'TypeScript', 'TYPESCRIPT'],
      is_default: true,
    });
    expect(cv1.skills).toEqual(['React', 'TypeScript']);
    expect(String(cv1.search_normalized)).toContain(`ho so dat chuan dac biet ${tracker.runTag}`);

    const cv2 = await tracker.createResume(cand.token, {
      title: `Hồ sơ Backend Mặc định Mới ${tracker.runTag}`,
      skills: ['Node.js', 'MongoDB'],
      is_default: true,
    });

    const myResumes = await request(app)
      .get('/api/resumes/me')
      .set('Authorization', `Bearer ${cand.token}`);
    expect(myResumes.status).toBe(200);
    expect(myResumes.body.data.length).toBe(2);

    const refreshedCv1 = myResumes.body.data.find((r: { _id: string }) => r._id === cv1._id);
    const refreshedCv2 = myResumes.body.data.find((r: { _id: string }) => r._id === cv2._id);
    expect(refreshedCv1.is_default).toBe(false);
    expect(refreshedCv2.is_default).toBe(true);

    // Cập nhật & xóa CV1
    const patchCv1 = await request(app)
      .patch(`/api/resumes/${cv1._id}`)
      .set('Authorization', `Bearer ${cand.token}`)
      .send({ skills: ['Go', 'go', 'Docker'] });
    expect(patchCv1.status).toBe(200);
    expect(patchCv1.body.data.skills).toEqual(['Go', 'Docker']);

    // Nộp đơn bằng CV2 vào jobId để kiểm chứng dữ liệu phản ánh trên v_recruitment_funnel
    const applyRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${cand.token}`)
      .send({ job_id: jobId, resume_id: cv2._id, cover_letter: 'Test view funnel' });
    expect(applyRes.status).toBe(201);
    tracker.trackApplication(applyRes.body.data.application._id);

    const delCv1 = await request(app)
      .delete(`/api/resumes/${cv1._id}`)
      .set('Authorization', `Bearer ${cand.token}`);
    expect(delCv1.status).toBe(200);
  });

  it('Faceted Search (GET /api/jobs/search): tìm tiếng Việt có/không dấu, trả đủ 5 nhánh $facet và lọc đa tiêu chí', async () => {
    // 1. Tìm đúng tin vừa tạo bằng truy vấn KHÔNG dấu trên tiêu đề chứa Đ/đ
    const findUnique = await request(app)
      .get('/api/jobs/search')
      .query({ q: `dien toan dam may dac thu ${tracker.runTag}` });
    expect(findUnique.status).toBe(200);
    expect(findUnique.body.data.results.total).toBe(1);
    expect(findUnique.body.data.results.items[0]._id).toBe(jobId);

    // 2. So sánh tìm kiếm có dấu vs không dấu trên tập 40,000 tin tuyển dụng
    const [accentedRes, unaccentedRes] = await Promise.all([
      request(app)
        .get('/api/jobs/search')
        .query({ q: 'kỹ sư devops', city: 'Đà Nẵng', work_mode: 'HYBRID', limit: 5 }),
      request(app)
        .get('/api/jobs/search')
        .query({ q: 'ky su devops', city: 'Đà Nẵng', work_mode: 'HYBRID', limit: 5 }),
    ]);

    expect(accentedRes.status).toBe(200);
    expect(unaccentedRes.status).toBe(200);
    expect(accentedRes.body.data.results.total).toBeGreaterThan(0);
    expect(accentedRes.body.data.results.total).toBe(unaccentedRes.body.data.results.total);

    // Kiểm tra đủ 5 nhánh $facet + pagination
    const facetData = accentedRes.body.data;
    expect(Array.isArray(facetData.results.items)).toBe(true);
    expect(typeof facetData.results.total).toBe('number');
    expect(Array.isArray(facetData.by_city)).toBe(true);
    expect(Array.isArray(facetData.by_work_mode)).toBe(true);
    expect(Array.isArray(facetData.by_salary_bucket)).toBe(true);
    expect(Array.isArray(facetData.by_skills)).toBe(true);
    expect(accentedRes.body.pagination.total).toBe(facetData.results.total);

    for (const item of facetData.results.items) {
      expect(item.location.city).toBe('Đà Nẵng');
      expect(item.work_mode).toBe('HYBRID');
    }

    // 3. Lọc kết hợp kỹ năng và khoảng lương
    const filteredRes = await request(app)
      .get('/api/jobs/search')
      .query({
        skill: 'MongoDB',
        salary_min: 20000000,
        salary_max: 50000000,
        limit: 5,
      });
    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.results.items.length).toBeGreaterThan(0);
    for (const item of filteredRes.body.data.results.items) {
      expect(item.skills).toContain('MongoDB');
      expect(item.salary_range.max).toBeGreaterThanOrEqual(20000000);
      expect(item.salary_range.min).toBeLessThanOrEqual(50000000);
    }

    // 4. Danh sách tin cơ bản GET /api/jobs & hồ sơ công ty GET /api/companies
    const listRes = await request(app).get('/api/jobs').query({ company_id: companyId });
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const listCompRes = await request(app)
      .get('/api/companies')
      .query({ verified_status: 'VERIFIED', limit: 5 });
    expect(listCompRes.status).toBe(200);
    expect(listCompRes.body.data.length).toBeGreaterThan(0);

    const getCompRes = await request(app).get(`/api/companies/${companyId}`);
    expect(getCompRes.status).toBe(200);
    expect(getCompRes.body.data._id).toBe(companyId);

    // Tạo & xóa 1 tin tạm để kiểm chứng DELETE /api/jobs/:id
    const tempJob = await tracker.createJob(hr.token, {
      title: `Tin tạm để xóa ${tracker.runTag}`,
    });
    const delJobRes = await request(app)
      .delete(`/api/jobs/${tempJob._id}`)
      .set('Authorization', `Bearer ${hr.token}`);
    expect(delJobRes.status).toBe(200);
  });

  it('2 API Thống kê (/api/analytics/*) đọc qua jobutt_report_ro và phân quyền HR/ADMIN/CANDIDATE', async () => {
    // 1. Hot Skills (Public View v_hot_skills_stats)
    const hotSkillsRes = await request(app).get('/api/analytics/hot-skills?limit=10');
    expect(hotSkillsRes.status).toBe(200);
    expect(Array.isArray(hotSkillsRes.body.data)).toBe(true);
    expect(hotSkillsRes.body.data.length).toBeGreaterThan(0);
    expect(hotSkillsRes.body.data.length).toBeLessThanOrEqual(10);

    const firstSkill = hotSkillsRes.body.data[0];
    expect(typeof firstSkill.skill).toBe('string');
    expect(typeof firstSkill.job_count).toBe('number');
    expect(firstSkill.job_count).toBeGreaterThan(0);
    expect(typeof firstSkill.avg_salary).toBe('number');

    // 2. Recruitment Funnel (Protected View v_recruitment_funnel)
    // CANDIDATE bị chặn 403
    const candFunnel = await request(app)
      .get('/api/analytics/recruitment-funnel')
      .set('Authorization', `Bearer ${cand.token}`);
    expect(candFunnel.status).toBe(403);

    // HR chỉ thấy phễu tuyển dụng của chính công ty mình (đã có 1 đơn cho jobId)
    const hrFunnel = await request(app)
      .get('/api/analytics/recruitment-funnel')
      .set('Authorization', `Bearer ${hr.token}`);
    expect(hrFunnel.status).toBe(200);
    expect(hrFunnel.body.data.length).toBe(1);
    expect(hrFunnel.body.data[0].company_id).toBe(companyId);
    expect(hrFunnel.body.data[0].job_id).toBe(jobId);
    expect(hrFunnel.body.data[0].total_applications).toBe(1);
    expect(hrFunnel.body.data[0].by_status.APPLIED).toBe(1);
    expect(typeof hrFunnel.body.data[0].hire_rate_pct).toBe('number');

    // ADMIN xem được toàn cục (hoặc lọc theo company_id)
    const adminFunnel = await request(app)
      .get('/api/analytics/recruitment-funnel')
      .query({ page: 1, limit: 5 })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminFunnel.status).toBe(200);
    expect(adminFunnel.body.data.length).toBeGreaterThan(0);
    expect(adminFunnel.body.pagination.total).toBeGreaterThanOrEqual(hrFunnel.body.pagination.total);
  });
});
