import { expect, test, type Page, type Request } from '@playwright/test';

const job = {
  _id: 'job1', title: 'Lập trình viên API', status: 'OPEN', skills: ['TypeScript'],
  work_mode: 'HYBRID', company_snapshot: { company_id: 'c1', name: 'Công ty A' },
  salary_range: { min: 25_000_000, max: 55_000_000, currency: 'VND' },
  location: { city: 'Hà Nội' }, deadline: '2099-10-15T16:59:59.999Z',
  hiring_quota: 2, hired_count: 0, applied_count: 1, max_applications: 10,
};
const resume = {
  _id: 'cv1', title: 'Hồ sơ backend', skills: ['TypeScript'], is_default: true,
  summary: 'Kinh nghiệm tích hợp hệ thống', experiences: [], educations: [],
};
const application = {
  _id: 'a1', status: 'APPLIED', status_history: [],
  candidate_id: { full_name: 'Nguyễn An', email: 'an@example.test' },
  job_id: job, resume_id: resume, cover_letter: 'Kính gửi phòng tuyển dụng',
};
const facets = {
  results: { items: [job], total: 1 }, by_city: [{ city: 'Hà Nội', count: 1 }],
  by_work_mode: [{ work_mode: 'HYBRID', count: 1 }], by_skills: [],
  by_salary_bucket: [30_000_000, '50000000+', '30000000+'].map((bucket) => ({ bucket, count: 1 })),
};

// Không cho bất kỳ yêu cầu /api nào đi tới cơ sở dữ liệu thật.
async function mockApi(
  page: Page,
  role: 'CANDIDATE' | 'HR' | 'ADMIN' | null,
  handlers: Record<string, (request: Request) => unknown>
) {
  const user = { _id: 'u1', full_name: 'Nguyễn An', email: 'an@example.test', role, company_id: 'c1' };
  if (role) {
    await page.addInitScript((profile) => {
      localStorage.setItem('jobutt_access_token', 'test-session');
      localStorage.setItem('jobutt_user', JSON.stringify(profile));
    }, user);
  }
  const routes: typeof handlers = {
    'GET /auth/me': () => user,
    'GET /jobs/search': () => facets,
    'GET /jobs/job1': () => job,
    'GET /companies/c1': () => ({ name: 'Công ty A', verified_status: 'VERIFIED' }),
    'GET /saved-jobs': () => [],
    'GET /resumes/me': () => [resume],
    'GET /applications/a1': () => ({
      ...application, resume_snapshot: { ...resume, summary: 'Nội dung tại thời điểm nộp' },
      job_snapshot: { ...job, title: 'Vị trí cũ', description: 'Mô tả khi nộp đơn' },
    }),
    ...handlers,
  };
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const req = route.request();
    const key = `${req.method()} ${new URL(req.url()).pathname.slice(4)}`;
    if (key === 'POST /auth/login') {
      return route.fulfill({ status: 403, json: { code: 'EMAIL_NOT_VERIFIED', message: 'Cần xác nhận' } });
    }
    if (!routes[key]) return route.fulfill({ status: 404, json: { message: key } });
    const result = await routes[key](req);
    if (result && typeof result === 'object' && '__raw' in (result as Record<string, unknown>)) {
      const raw = result as { __raw: true; status: number; body: unknown };
      return route.fulfill({ status: raw.status, json: raw.body });
    }
    const data = result;
    const total = Array.isArray(data) ? data.length : 1;
    return route.fulfill({
      json: { success: true, data, pagination: { page: 1, limit: 10, total, total_pages: 1 } },
    });
  });
}

test('Bộ lọc lấy số tin lương cao riêng và chỉ gọi một lần khi đổi thành phố', async ({ page }) => {
  const queries: URLSearchParams[] = [];
  await mockApi(page, null, {
    'GET /jobs/search': (req) => {
      queries.push(new URL(req.url()).searchParams);
      return facets;
    },
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Lương cao.*1/ })).toBeVisible();
  queries.length = 0;
  await page.getByRole('button', { name: /Hà Nội 1/ }).click();
  await expect(page.getByText(job.title, { exact: true }).first()).toBeVisible();
  await expect.poll(() => queries.length).toBe(1);
  expect(queries[0].get('city')).toBe('Hà Nội');
  expect(queries[0].get('disjunctive')).toBe('true');
});

test('Tạo CV không chèn nội dung mẫu, lưu đúng ngày và mô tả', async ({ page }) => {
  let saved: unknown;
  await mockApi(page, 'CANDIDATE', {
    'GET /resumes/me': () => [],
    'POST /resumes': (req) => (saved = req.postDataJSON()),
  });
  await page.goto('/candidate/resumes');
  await page.getByRole('button', { name: 'Tạo CV đầu tiên' }).click();
  await page.locator('#resume-title').fill('CV sinh viên');
  await expect(page.locator('#resume-skills')).toHaveValue('');
  await page.getByText('+ Thêm kinh nghiệm').click();
  await page.getByLabel('Tên công ty kinh nghiệm thứ 1').fill('Công ty A');
  await page.getByLabel('Vị trí kinh nghiệm thứ 1').fill('Kiểm thử viên');
  await page.getByLabel('Ngày bắt đầu kinh nghiệm thứ 1').fill('2024-01-10');
  await page.getByLabel('Mô tả kinh nghiệm thứ 1').fill('Viết kiểm thử giao diện');
  await page.getByText('+ Thêm học vấn').click();
  await page.getByLabel('Trường học thứ 1').fill('UTT');
  await page.getByLabel('Chuyên ngành học vấn thứ 1').fill('HTTT');
  await page.getByLabel('Ngày bắt đầu học vấn thứ 1').fill('2022-09-01');
  await page.getByLabel('Ngày kết thúc học vấn thứ 1').fill('2025-08-21');
  await page.getByRole('button', { name: 'Tạo CV', exact: true }).click();
  await expect.poll(() => saved).toMatchObject({
    skills: [], experiences: [{ description: 'Viết kiểm thử giao diện' }],
    educations: [{ to: '2025-08-21T00:00:00.000Z', gpa: null }],
  });
});

test('Ứng viên xem trước CV, gửi đơn và rút đơn đúng quyền', async ({ page }) => {
  let status = 'APPLIED';
  let submitted: unknown;
  await mockApi(page, 'CANDIDATE', {
    'POST /applications': (req) => (submitted = req.postDataJSON()),
    'GET /applications': () => [{ ...application, status }],
    'PATCH /applications/a1/status': (req) => (status = req.postDataJSON().status),
  });
  await page.goto('/jobs/job1');
  await page.getByRole('button', { name: 'Ứng tuyển ngay' }).first().click();
  await page.getByText('Xem trước CV đã chọn').click();
  await expect(page.getByText(resume.summary)).toBeVisible();
  await page.getByLabel('Thư giới thiệu').fill(application.cover_letter);
  await page.getByRole('button', { name: 'Nộp hồ sơ ứng tuyển' }).click();
  await expect.poll(() => submitted).toEqual({
    job_id: job._id, resume_id: resume._id, cover_letter: application.cover_letter,
  });
  await page.goto('/candidate/applications');
  await page.getByRole('button', { name: 'Xem CV và thư giới thiệu' }).click();
  await expect(page.getByText('Bản CV tại thời điểm nộp', { exact: true })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Rút đơn' }).click();
  await expect(page.getByText('Đã rút hồ sơ', { exact: true }).last()).toBeVisible();
  expect(status).toBe('WITHDRAWN');
  await expect(page.getByRole('button', { name: 'Rút đơn' })).toHaveCount(0);
});

test('Tin đầy, đủ chỉ tiêu và hết hạn đều ngừng nhận đơn', async ({ page }) => {
  const states = [
    { data: { applied_count: 10 }, label: 'Đã nhận đủ hồ sơ' },
    { data: { hired_count: 2 }, label: 'Đã tuyển đủ' },
    { data: { deadline: '2000-01-01T00:00:00Z' }, label: 'Hết hạn ứng tuyển' },
  ];
  let current = states[0];
  await mockApi(page, 'CANDIDATE', { 'GET /jobs/job1': () => ({ ...job, ...current.data }) });
  for (current of states) {
    await page.goto('/jobs/job1');
    await expect(page.getByRole('button', { name: current.label }).first()).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Ứng tuyển ngay' })).toHaveCount(0);
  }
});

test('HR xem bản CV lúc nộp và chỉ thấy thao tác hợp lệ', async ({ page }) => {
  let status = 'APPLIED';
  await mockApi(page, 'HR', {
    'GET /applications': () => [{ ...application, status }],
    'PATCH /applications/a1/status': (req) => (status = req.postDataJSON().status),
  });
  await page.goto('/hr/applications');
  await page.getByRole('button', { name: 'Xem CV và thư giới thiệu' }).click();
  await expect(page.getByText('Nội dung tại thời điểm nộp')).toBeVisible();
  await expect(page.getByText(application.cover_letter)).toBeVisible();
  await page.getByText('Tin tuyển dụng tại thời điểm nộp').click();
  await expect(page.getByText('Vị trí cũ · Công ty A')).toBeVisible();
  await expect(page.getByText('Mô tả khi nộp đơn')).toBeVisible();
  page.on('dialog', (dialog) => dialog.accept());
  for (const [name, next] of [
    ['Sàng lọc', 'SCREENING'], ['Đề nghị nhận việc', 'OFFER'], ['Từ chối', 'REJECTED'],
  ]) {
    await page.getByRole('button', { name }).click();
    await expect.poll(() => status).toBe(next);
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
  await expect(page.getByRole('button', { name: 'Xác nhận trúng tuyển' })).toHaveCount(0);
});

test('Đơn cũ phân biệt bản CV lưu trước khi sửa hoặc ẩn và bản hiện có', async ({ page }) => {
  await mockApi(page, 'HR', {
    'GET /applications': () => [application, { ...application, _id: 'a2' }],
    'GET /applications/a1': () => ({
      ...application,
      resume_snapshot_source: 'BEFORE_EDIT',
      resume_snapshot: { ...resume, summary: 'Bản trước khi chỉnh sửa' },
    }),
    'GET /applications/a2': () => ({ ...application, _id: 'a2' }),
  });
  await page.goto('/hr/applications');
  const open = page.getByRole('button', { name: 'Xem CV và thư giới thiệu' });
  await open.first().click();
  await expect(page.getByText('Bản CV của đơn cũ được lưu trước khi chỉnh sửa hoặc ẩn')).toBeVisible();
  await expect(page.getByText('Bản trước khi chỉnh sửa', { exact: true })).toBeVisible();
  await open.click();
  await expect(page.getByText('Bản CV hiện có của đơn cũ')).toBeVisible();
  await expect(page.getByText(resume.summary)).toBeVisible();
  await expect(page.getByText('Bản CV tại thời điểm nộp', { exact: true })).toHaveCount(0);
});

test('HR không đặt số hồ sơ nhỏ hơn chỉ tiêu và gửi hạn hết ngày Việt Nam', async ({ page }) => {
  let posted: unknown;
  await mockApi(page, 'HR', {
    'GET /jobs': () => [],
    'POST /jobs': (req) => (posted = req.postDataJSON()),
  });
  await page.goto('/hr/jobs');
  await page.getByRole('button', { name: 'Đăng tin mới' }).click();
  await page.locator('#job-title').fill(job.title);
  await page.locator('#job-deadline').fill('2099-10-15');
  await page.locator('#job-hiring-quota').fill('5');
  await page.locator('#job-max-applications').fill('3');
  await expect(page.locator('#job-max-applications:invalid')).toHaveCount(1);
  await page.locator('#job-max-applications').fill('10');
  await page.getByRole('button', { name: 'Đăng tin tuyển dụng' }).click();
  await expect.poll(() => posted).toMatchObject({ deadline: job.deadline });
});

test('Đăng ký chờ xác thực không tạo phiên, đăng nhập cho phép gửi lại', async ({ page }) => {
  await mockApi(page, null, {
    'POST /auth/register': () => ({
      access_token: null, user: { role: 'CANDIDATE', email: 'an@example.test' },
      email_verification: { sent: false, mode: 'failed' },
    }),
    'POST /auth/resend-verification': () => ({ email_verification: { sent: true, mode: 'smtp' } }),
  });
  await page.goto('/register');
  await page.locator('#register-full-name').fill('Nguyễn An');
  await page.locator('#register-email').fill('an@example.test');
  await page.locator('#register-password').fill('Test-Job-123');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.getByRole('heading', { name: 'Chưa gửi được email xác nhận' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('jobutt_access_token'))).toBeNull();
  await page.getByRole('button', { name: 'Đến trang đăng nhập' }).click();
  await page.locator('#login-email').fill('an@example.test');
  await page.locator('#login-password').fill('Test-Job-123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('button', { name: 'Gửi lại email xác nhận' }).click();
  await expect(page.getByText('Đã gửi lại email xác nhận.')).toBeVisible();
});

test('Xác nhận email chỉ gửi mã một lần kể cả trong StrictMode', async ({ page }) => {
  let calls = 0;
  await mockApi(page, null, {
    'POST /auth/verify-email': () => {
      calls++;
      return { email_verified: true };
    },
  });
  await page.goto('/verify-email?token=example-verification-token');
  await expect(page.getByRole('heading', { name: 'Xác nhận email thành công!' })).toBeVisible();
  expect(calls).toBe(1);
});

test('HR đổi lịch, đánh dấu chưa đạt và xác nhận trước khi từ chối', async ({ page }) => {
  let interview: unknown;
  let result: unknown;
  await mockApi(page, 'HR', {
    'GET /applications': () => [{ ...application, status: 'INTERVIEW' }],
    'POST /interviews': (req) => (interview = req.postDataJSON()),
    'GET /interviews': () => [{
      _id: 'i1', status: 'SCHEDULED', result: 'PENDING', job_id: job, mode: 'ONLINE',
      time_slot: '09:00-10:00', interview_date: '2099-10-15T00:00:00Z',
    }],
    'PATCH /interviews/i1/status': (req) => (result = req.postDataJSON()),
  });
  await page.goto('/hr/applications');
  await page.getByRole('button', { name: 'Đặt lại lịch PV' }).click();
  await page.locator('#interview-date').fill('2099-10-15');
  await page.locator('#interview-location').fill('https://example.test/meeting');
  await page.getByRole('button', { name: 'Xác nhận đặt lịch' }).click();
  await expect.poll(() => interview).toMatchObject({
    application_id: 'a1', interview_date: '2099-10-15T00:00:00.000Z', time_slot: '09:00-10:00',
  });
  await page.goto('/hr/interviews');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Chưa đạt' }).click();
  expect(result).toBeUndefined();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Chưa đạt' }).click();
  await expect.poll(() => result).toEqual({ status: 'COMPLETED', result: 'FAIL' });
});

test('Thống kê tách số hồ sơ đã phỏng vấn khỏi số lịch đang chờ', async ({ page }) => {
  await mockApi(page, 'ADMIN', {
    'GET /analytics/hot-skills': () => [],
    'GET /analytics/recruitment-funnel': () => [{
      company_id: 'c1', job_id: 'job1', job_title: job.title, hiring_quota: 5,
      total_applications: 10, scheduled_interviews: 2, reached_interview_count: 4,
      by_status: { INTERVIEW: 2, REJECTED: 3, HIRED: 1 }, interview_rate_pct: 40, hire_rate_pct: 10,
    }],
  });
  await page.goto('/analytics');
  await expect(page.getByText('4 (40%)', { exact: true })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: job.title });
  await expect(row.getByRole('cell').nth(2)).toHaveText('2');
  await expect(row.getByRole('cell').nth(3)).toHaveText('4');
});

test('Lỗi 503 ở /auth/me không làm mất phiên đăng nhập', async ({ page }) => {
  await mockApi(page, 'CANDIDATE', {
    'GET /auth/me': () => ({
      __raw: true,
      status: 503,
      body: { success: false, code: 'SERVICE_UNAVAILABLE', message: 'Máy chủ tạm quá tải' },
    }),
  });
  await page.goto('/candidate/resumes');
  await expect(page.getByText('Hồ sơ backend')).toBeVisible();
  const token = await page.evaluate(() => localStorage.getItem('jobutt_access_token'));
  expect(token).toBe('test-session');
});

test('Lỗi 403 ACCOUNT_LOCKED tự thu hồi phiên và chuyển về trang đăng nhập', async ({ page }) => {
  await mockApi(page, 'CANDIDATE', {
    'GET /auth/me': () => ({
      __raw: true,
      status: 403,
      body: { success: false, code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa' },
    }),
  });
  await page.goto('/candidate/resumes');
  await expect(page).toHaveURL(/\/login/);
  const token = await page.evaluate(() => localStorage.getItem('jobutt_access_token'));
  expect(token).toBeNull();
});

test('Xóa mục cuối cùng ở trang 2 trên Việc làm đã lưu tự lùi về trang 1', async ({ page }) => {
  let removed = false;
  await mockApi(page, 'CANDIDATE', {
    'GET /saved-jobs': (req) => {
      const p = Number(new URL(req.url()).searchParams.get('page') || '1');
      if (p === 1) {
        return {
          __raw: true,
          status: 200,
          body: {
            success: true,
            data: [{ _id: 's1', job_id: { ...job, _id: 'job1', title: 'Việc trang 1' }, saved_at: '2026-01-01T00:00:00Z' }],
            pagination: { page: 1, limit: 1, total: removed ? 1 : 2, total_pages: removed ? 1 : 2 },
          },
        };
      }
      return {
        __raw: true,
        status: 200,
        body: {
          success: true,
          data: removed
            ? []
            : [{ _id: 's2', job_id: { ...job, _id: 'job2', title: 'Việc trang 2' }, saved_at: '2026-01-02T00:00:00Z' }],
          pagination: { page: 2, limit: 1, total: removed ? 1 : 2, total_pages: removed ? 1 : 2 },
        },
      };
    },
    'DELETE /saved-jobs/job2': () => {
      removed = true;
      return { removed: true };
    },
  });
  await page.goto('/candidate/saved-jobs');
  await expect(page.getByText('Việc trang 1')).toBeVisible();
  await page.getByRole('button', { name: 'Sau' }).click();
  await expect(page.getByText('Việc trang 2')).toBeVisible();
  await page.getByRole('button', { name: 'Bỏ lưu' }).click();
  await expect(page.getByText('Việc trang 1')).toBeVisible();
});

test('Lỗi 401 UNAUTHORIZED tự thu hồi phiên và điều hướng về /login', async ({ page }) => {
  await mockApi(page, 'CANDIDATE', {
    'GET /auth/me': () => ({
      __raw: true,
      status: 401,
      body: { success: false, code: 'UNAUTHORIZED', message: 'Phiên đăng nhập đã hết hạn' },
    }),
  });
  await page.goto('/candidate/resumes');
  await expect(page).toHaveURL(/\/login/);
  const token = await page.evaluate(() => localStorage.getItem('jobutt_access_token'));
  expect(token).toBeNull();
});

test('Smoke đủ 8 tuyến đại diện cả 5 phân khu theo đúng vai trò không lỗi console, pageerror hay HTTP >= 400', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const httpErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) httpErrors.push(`${res.status()} ${res.url()}`);
  });

  const sharedMocks = {
    'GET /companies': () => [{ _id: 'c1', name: 'Công ty A', tax_code: '0101234567', verified_status: 'VERIFIED', city: 'Hà Nội' }],
    'GET /users': () => [{ _id: 'u1', full_name: 'Admin UTT', email: 'admin@jobutt.edu.vn', role: 'ADMIN', status: 'ACTIVE' }],
    'GET /jobs': () => [job],
    'GET /resumes/me': () => [{ _id: 'r1', title: 'CV Frontend', summary: 'React', skills: ['React'], is_default: true, experiences: [], educations: [] }],
    'GET /analytics/hot-skills': () => [{ skill: 'typescript', display_name: 'TypeScript', job_count: 10, avg_salary: 25_000_000 }],
    'GET /analytics/recruitment-funnel': () => [{
      company_id: 'c1', job_id: 'job1', job_title: job.title, hiring_quota: 2,
      total_applications: 4, scheduled_interviews: 1, reached_interview_count: 2,
      by_status: { APPLIED: 1, INTERVIEW: 1, HIRED: 1, REJECTED: 1 }, interview_rate_pct: 50, hire_rate_pct: 25,
    }],
  };

  // Phân khu Public & Auth (/, /jobs/job1, /login, /register)
  await mockApi(page, null, sharedMocks);
  for (const pathUrl of ['/', '/jobs/job1', '/login', '/register']) {
    await page.goto(pathUrl);
    await expect(page.locator('main, form, nav').first()).toBeVisible();
  }

  // Phân khu Candidate (/candidate/resumes)
  await mockApi(page, 'CANDIDATE', sharedMocks);
  await page.goto('/candidate/resumes');
  await expect(page.locator('main').first()).toBeVisible();

  // Phân khu HR (/hr/jobs)
  await mockApi(page, 'HR', sharedMocks);
  await page.goto('/hr/jobs');
  await expect(page.locator('main').first()).toBeVisible();

  // Phân khu Analytics & Admin (/analytics, /admin)
  await mockApi(page, 'ADMIN', sharedMocks);
  for (const pathUrl of ['/analytics', '/admin']) {
    await page.goto(pathUrl);
    await expect(page.locator('main').first()).toBeVisible();
  }

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(httpErrors).toEqual([]);
});
