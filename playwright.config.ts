import { defineConfig } from '@playwright/test';

import { appOrigin, prototypeOrigin } from './tests/parity/origins.mjs';

const prototypeOnly = process.argv.includes('--project=prototype');
const e2eOnly = process.argv.includes('--project=e2e');

export default defineConfig({
  testDir: './tests',
  outputDir: 'temp/cinematic/parity/test-results',
  reporter: 'list',
  fullyParallel: true,
  workers: 2,
  timeout: process.env.CINEMATIC_PARITY_EXTENDED === '1' ? 720_000 : 240_000,
  use: {
    browserName: 'chromium',
    baseURL: appOrigin,
    timezoneId: 'UTC',
    locale: 'en-GB',
    colorScheme: 'dark',
    reducedMotion: 'no-preference',
    deviceScaleFactor: 1,
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'parity', testMatch: 'parity/**/*.pw.ts' },
    { name: 'prototype', testMatch: 'parity/visual.pw.ts' },
    { name: 'e2e', testMatch: 'e2e/**/*.pw.ts' }
  ],
  webServer: [
    ...(!prototypeOnly
      ? [
          {
            command: `npm run dev -- --host 127.0.0.1 --port ${new URL(appOrigin).port} --strictPort`,
            url: appOrigin,
            env: { VITE_CINEMATIC_TEST: '1' }
          }
        ]
      : []),
    ...(!e2eOnly
      ? [
          {
            command: 'node tests/parity/serve-prototype.mjs',
            url: prototypeOrigin
          }
        ]
      : [])
  ]
});
