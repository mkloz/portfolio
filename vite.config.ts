/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { discoveryAssets } from './scripts/discovery/pages.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), discoveryAssets()],
  build: {
    // Fonts stay files: the site's policy loads fonts from its own address only, which turns away inlined data: fonts.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined)
  },
  resolve: {
    alias: [
      {
        find: '@',
        replacement: fileURLToPath(new URL('./src', import.meta.url))
      }
    ]
  },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      // The drawing engines carry the animated version; keep them fully tested.
      include: ['src/lib/cinematic/**'],
      reporter: ['text-summary'],
      thresholds: { lines: 98, functions: 98, statements: 97, branches: 92 }
    }
  },
  server: {
    port: 3000,
    strictPort: false
  }
});
