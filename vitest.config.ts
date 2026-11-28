import { defineConfig } from 'vitest/config';

// Vitest config for the app's UNIT tests - the fast, in-process tests under
// `app/` (files named `*.test.ts`). They run on the bundled Node with
// node:sqlite: no browser, no build, no server. That is why these are the tests
// the assistant's "Run tests" button runs (Settings > Malleability in the
// assistant window, offered when the core runs from its source): the core runs
// `npm test` for you, outside the assistant's sandbox, and hands any failures
// back to the assistant to fix.
//
// This config is standalone (it does not load vite.config.js), so the React
// Router Vite plugin is not pulled in for these plain-Node unit tests. Browser
// / full-stack tests use Playwright instead - see playwright.config.ts + e2e/.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['app/**/*.test.ts'],
  },
});
