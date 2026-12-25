import js from '@eslint/js';
import eslintReact from '@eslint-react/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/', 'temp/', 'redesign/', 'public/', '.agents/', '.codex/', '.firecrawl/', '.impeccable/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [eslintReact.configs['recommended-typescript']],
    // What an effect starts, it stops. The preset only warns of these, and `--quiet` hides warnings.
    rules: Object.fromEntries(
      ['event-listener', 'fetch', 'intersection-observer', 'interval', 'resize-observer', 'timeout'].map((what) => [
        `@eslint-react/web-api-no-leaked-${what}`,
        'error'
      ])
    )
  },
  reactHooks.configs.flat.recommended,
  {
    plugins: { 'react-refresh': reactRefresh, 'simple-import-sort': simpleImportSort },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser },
    rules: {
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      'react-refresh/only-export-components': ['error', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }
      ]
    }
  },
  {
    // Code that runs in Node: scripts, configs, the Cloudflare function and the Playwright tests, which also hand
    // functions to the browser.
    files: ['scripts/**', 'functions/**', 'test/**', '*.config.{js,mjs,cjs,ts}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } }
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node }
  },
  // Prettier has a check of its own; here it only silences the rules that would argue with it.
  prettier
]);
