import { defineConfig } from '@playwright/test';

const APP_ORIGIN = 'http://127.0.0.1:43232';

// The visual check serves its two builds itself; see scripts/quality/visual-diff.mjs.
const visualOnly = process.argv.includes('--project=visual');

export default defineConfig({
  testDir: './test',
  outputDir: 'temp/e2e/results',
  reporter: 'list',
  fullyParallel: true,
  workers: 2,
  timeout: 240_000,
  use: {
    browserName: 'chromium',
    baseURL: APP_ORIGIN,
    timezoneId: 'UTC',
    locale: 'en-GB',
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
    deviceScaleFactor: 1,
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'e2e', testMatch: 'e2e/**/*.pw.ts' },
    {
      name: 'visual',
      testMatch: 'visual/**/*.pw.ts',
      outputDir: 'temp/visual/results',
      snapshotPathTemplate: `${process.env.VISUAL_BASELINE ?? 'temp/visual/base'}/{arg}{ext}`,
      use: { baseURL: process.env.VISUAL_ORIGIN }
    }
  ],
  // End-to-end tests check the production build in `dist`, the files that deploy; build first.
  webServer: visualOnly
    ? undefined
    : {
        command: `npx vite preview --host 127.0.0.1 --port ${new URL(APP_ORIGIN).port} --strictPort`,
        url: APP_ORIGIN
      }
});
