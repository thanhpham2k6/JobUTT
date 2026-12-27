import { defineConfig } from '@playwright/test';

// Chỉ runner tạo MongoDB tạm mới cấp cổng Express và mật khẩu cho ca ghi dữ liệu này.
const api = process.env.JOBUTT_ISOLATED_API_URL;
if (!api || !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/api$/.test(api) ||
    !new URL(api).port || !process.env.SEED_DEMO_PASSWORD) {
  throw Error('Cần API cục bộ và tài khoản demo do backend/tests/run-isolated.cjs cung cấp.');
}

const port = 4177;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e-isolated',
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  webServer: {
    command: `npm run dev -- --mode e2e --host 127.0.0.1 --port ${port} --strictPort`,
    env: { VITE_API_BASE_URL: api, NODE_ENV: 'development' },
    url: baseURL,
    reuseExistingServer: false,
  },
});
