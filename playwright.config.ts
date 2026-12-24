import { defineConfig } from '@playwright/test';

/** Another port and folder let the tests run while someone uses the built app. */
const port = process.env.NOOK_PORT ?? '4173';
const dist = process.env.NOOK_DIST ?? 'dist';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  workers: 4,
  // On GitHub the reason of a failure then stands beside the run.
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  // Without the service worker every test loads the build it was made for. offline.spec.ts allows it.
  use: {
    baseURL: `http://localhost:${port}`,
    channel: process.env.BROWSER_CHANNEL ?? 'chrome',
    serviceWorkers: 'block',
  },
  // Tests run against the built app, because only the build is served with the security headers.
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --port ${port} --strictPort --outDir ${dist}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
  },
});
