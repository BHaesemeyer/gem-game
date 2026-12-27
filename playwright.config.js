import {defineConfig, devices} from '@playwright/test';

const PORT = 8790;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  expect: {timeout: 10_000},
  reporter: process.env.CI ? [['github'], ['list'], ['html', {open: 'never'}]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {name: 'phone', use: devices['Pixel 7']},
    {name: 'desktop', use: devices['Desktop Chrome']},
  ],
  // Builds the game and runs the real Worker locally, the way Cloudflare serves it, with an empty
  // stats database of its own.
  webServer: {
    command: `rm -rf .wrangler/e2e && npx wrangler dev --port ${PORT} --persist-to .wrangler/e2e --var STATS_KEY:e2e-key`,
    url: `http://localhost:${PORT}`,
    env: {WRANGLER_SEND_METRICS: 'false'},
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
