// E2E：直接測試已啟動的網站（npm run start），不在這裡啟動伺服器。
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './test/e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3001',
    // 預設用本機 Google Chrome；沒有 Chrome 時設 E2E_CHANNEL=chromium，改用 Playwright 內建的 Chromium
    channel: process.env.E2E_CHANNEL || 'chrome',
    headless: true,
    viewport: { width: 1280, height: 1000 },
    locale: 'zh-TW',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
