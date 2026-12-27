import { expect, test, type Page } from '@playwright/test';
import type { Job } from '../src/types/api';

async function login(page: Page, account: 'candidate2' | 'hr2') {
  await page.goto('/login');
  const email = `${account}@jobutt-seed.vn`;
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(process.env.SEED_DEMO_PASSWORD!);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('banner').getByText(email, { exact: true })).toBeVisible();
}

test('Ứng viên sửa CV sau khi nộp, HR vẫn đọc được đúng hồ sơ và tin gốc', async ({ page, request }) => {
  // Tin demo do seed:scale tạo mới nhất, thuộc hr2 và chưa nhận hồ sơ nào.
  const response = await request.get(`${process.env.JOBUTT_ISOLATED_API_URL}/jobs`, {
    params: { status: 'OPEN', limit: 10 }, maxRedirects: 0,
  });
  expect(response.ok()).toBe(true);
  const jobs: Job[] = (await response.json()).data;
  const demo = jobs.filter((job) =>
    job.hiring_quota === 1 && job.max_applications === 2 && job.applied_count === 0
  );
  expect(demo).toHaveLength(1);
  const [job] = demo;

  const title = 'CV kiểm thử tuyển dụng JobUTT';
  const original = 'Phát triển API quản lý hồ sơ sinh viên';
  const edited = 'Nội dung cập nhật riêng sau khi đã nộp';
  const coverLetter = 'Em mong muốn tham gia đội phát triển phần mềm.';

  await login(page, 'candidate2');
  await page.goto('/candidate/resumes');
  await page.getByRole('button', { name: 'Tạo phiên bản CV mới' }).click();
  await page.locator('#resume-title').fill(title);
  await page.locator('#resume-summary').fill('Sinh viên ngành Hệ thống thông tin');
  await page.locator('#resume-skills').fill('TypeScript, MongoDB');
  await page.locator('#resume-is-default').uncheck();
  await page.getByText('+ Thêm kinh nghiệm').click();
  await page.getByLabel('Tên công ty kinh nghiệm thứ 1').fill('Công ty thử nghiệm');
  await page.getByLabel('Vị trí kinh nghiệm thứ 1').fill('Lập trình viên');
  await page.getByLabel('Ngày bắt đầu kinh nghiệm thứ 1').fill('2024-01-01');
  await page.getByLabel('Ngày kết thúc kinh nghiệm thứ 1').fill('2024-05-31');
  await page.getByLabel('Mô tả kinh nghiệm thứ 1').fill(original);
  await page.getByText('+ Thêm học vấn').click();
  await page.getByLabel('Trường học thứ 1').fill('UTT');
  await page.getByLabel('Chuyên ngành học vấn thứ 1').fill('HTTT');
  await page.getByLabel('Ngày bắt đầu học vấn thứ 1').fill('2021-09-01');
  await page.getByLabel('Ngày kết thúc học vấn thứ 1').fill('2025-06-30');
  await page.getByLabel('Điểm GPA học vấn thứ 1').fill('3.48');
  await page.getByRole('button', { name: 'Tạo CV', exact: true }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  await page.goto(`/jobs/${job._id}`);
  await page.getByRole('button', { name: 'Ứng tuyển ngay' }).first().click();
  const cvChoice = page.locator('#apply-resume-select option').filter({ hasText: title });
  await expect(cvChoice).toHaveCount(1);
  const cvId = await cvChoice.getAttribute('value');
  expect(cvId).toBeTruthy();
  await page.locator('#apply-resume-select').selectOption(cvId!);
  await page.getByText('Xem trước CV đã chọn').click();
  await expect(page.getByText(original)).toBeVisible();
  await page.locator('#apply-cover-letter').fill(coverLetter);
  await page.getByRole('button', { name: 'Nộp hồ sơ ứng tuyển' }).click();
  await expect(page.getByText('Nộp hồ sơ ứng tuyển thành công!')).toBeVisible();

  await page.goto('/candidate/resumes');
  const card = page.locator('.card').filter({ hasText: title });
  await card.getByRole('button', { name: 'Sửa' }).click();
  await page.getByLabel('Mô tả kinh nghiệm thứ 1').fill(edited);
  await page.getByRole('button', { name: 'Lưu cập nhật' }).click();
  await expect(page.getByText('Đã cập nhật hồ sơ CV thành công')).toBeVisible();
  await page.reload();
  await card.getByRole('button', { name: 'Sửa' }).click();
  await expect(page.getByLabel('Mô tả kinh nghiệm thứ 1')).toHaveValue(edited);

  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await login(page, 'hr2');
  await page.goto('/hr/applications');
  await card.getByRole('button', { name: 'Xem CV và thư giới thiệu' }).click();
  await expect(card.getByText('Bản CV tại thời điểm nộp', { exact: true })).toBeVisible();
  await expect(card.getByText(original)).toBeVisible();
  await expect(card.getByText(edited)).toHaveCount(0);
  await expect(card.getByText('HTTT · UTT · GPA 3.48/4')).toBeVisible();
  await expect(card.getByText('01/09/2021 – 30/06/2025')).toBeVisible();
  await expect(card.getByText(coverLetter)).toBeVisible();
  await card.getByText('Tin tuyển dụng tại thời điểm nộp').click();
  const snapshot = card.locator('details');
  await expect(snapshot).toContainText(job.title);
  await expect(snapshot).toContainText(job.company_snapshot.name);
  await expect(snapshot).toContainText(job.description);
});
