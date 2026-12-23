import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  workers: 4,
  use: { baseURL: 'http://localhost:4173', channel: process.env.BROWSER_CHANNEL ?? 'chrome' },
  // Tests run against the built app, because only the build is served with the security headers.
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
});
