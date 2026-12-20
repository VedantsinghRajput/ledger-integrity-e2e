import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  // Each test gets 60s; ParaBank is a shared public demo and can be slow.
  timeout: 60_000,
  expect: { timeout: 10_000 },

  fullyParallel: true,
  // Fail the CI build if someone accidentally commits test.only
  forbidOnly: isCI,
  // Retry only in CI so flaky tests are visible locally
  // One retry only: each retry re-registers a customer, and extra requests feed the rate limit
  retries: isCI ? 1 : 0,
  // Locally we test the shared public demo, whose Cloudflare rate limit (Error 1015)
  // kicked in with 3 workers, so stay at 1. CI tests its own private ParaBank container,
  // so it can use 2. See FLAKY_TESTS.md.
  workers: isCI ? 2 : 1,

  reporter: isCI
    ? [['github'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }]]
    : [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: process.env.BASE_URL ?? 'https://parabank.parasoft.com/parabank/',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
