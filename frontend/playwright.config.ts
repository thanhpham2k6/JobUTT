import { defineConfig } from '@playwright/test';

const port = 4178;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  use: {
    actionTimeout: 6_000,
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    serviceWorkers: 'block',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  },
  webServer: {
    command: `npm run dev -- --mode e2e --host 127.0.0.1 --port ${port} --strictPort`,
    env: { VITE_API_BASE_URL: '/api' },
    url: baseURL,
    reuseExistingServer: false,
  },
});
