import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  // Every test resets one shared database, so tests must not run in parallel.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // No retries: a flaky test should be visible, not hidden.
  retries: 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // PW_CHANNEL=chrome runs against an installed Chrome instead of the bundled Chromium.
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined } },
  ],
  webServer: {
    command: 'npm start',
    cwd: '..',
    url: 'http://localhost:3000/api/health',
    reuseExistingServer: !process.env.CI,
  },
});
