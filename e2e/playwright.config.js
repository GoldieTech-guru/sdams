const path = require('path');
const { defineConfig, devices } = require('@playwright/test');
const { API_PORT, API_URL, WEB_PORT, WEB_URL } = require('./support/config');

module.exports = defineConfig({
  testDir: './tests',
  // The tests share one database and some are multi-step stories, so they run one at a time.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  globalTeardown: require.resolve('./support/teardown.js'),
  use: {
    baseURL: WEB_URL,
    locale: 'en-GB',
    timezoneId: 'Africa/Lagos',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      // A test copy of the API. NODE_ENV=test turns off rate limits and speeds up password hashing.
      command: 'npm start',
      cwd: path.join(__dirname, '../backend'),
      url: `${API_URL}/api/health/db`,
      env: { ...process.env, NODE_ENV: 'test', PORT: String(API_PORT), FRONTEND_ORIGIN: WEB_URL },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run dev -- --port ${WEB_PORT} --strictPort`,
      cwd: path.join(__dirname, '../frontend'),
      url: WEB_URL,
      env: { ...process.env, VITE_PROXY_TARGET: API_URL },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.js/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
  ],
});