import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import commentRules from './eslint.comment-rules.mjs';

// The app is a full-stack React Router v8 app in TypeScript (app/** is
// .ts/.tsx), with the custom Express server (server.js), the Vite/React Router
// config (*.js), and the app's Electron main process (electron/**, *.cjs)
// staying plain JavaScript. Recommended JS rules + the React and React-Hooks
// plugins, plus the TypeScript parser + typed linting for the .ts/.tsx sources,
// with prettier last so formatting is left to Prettier. The React front-end +
// the loaders/actions (app/**) run on both server and client under SSR; the
// custom server and the Electron main process run on Node - so both global sets
// are enabled. React Router's generated types + build output are ignored
// (regenerable, not authored source).
export default [
  { ignores: ['node_modules/**', 'build/**', '.react-router/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
    ...react.configs.flat.recommended,
    settings: { react: { version: 'detect' } },
  },
  {
    files: ['app/**/*.{js,jsx,ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    // The two classic hooks rules only. The plugin's v7 `recommended` set also
    // has the React Compiler's strict rules (refs during render, setState in an
    // effect...): left off on purpose, the starter is plain React without the
    // compiler.
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  // TypeScript sources: parse with the TypeScript parser and turn on TYPE-AWARE
  // linting (projectService pulls the app's tsconfig.json), so type-informed
  // rules like no-floating-promises work. `any` is explicitly allowed here (the
  // app stays malleable and the main-process bridge is typed `any`), so
  // no-explicit-any is off.
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      // The core no-unused-vars rule misfires on TypeScript type-only positions
      // (interface members, param names inside a function-type annotation);
      // TypeScript itself reports genuinely unused values, so turn the core
      // rule off for .ts/.tsx.
      'no-unused-vars': 'off',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      'prefer-const': 'error',
      // The new JSX transform (jsx: 'react-jsx') needs no `React` in scope.
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
    },
  },
  {
    // The Playwright e2e specs (e2e/) and the test/build config files live
    // OUTSIDE app/, so they are not part of the TypeScript project. Lint them
    // WITHOUT the type-aware project service (which errors on out-of-project
    // files) - so the type-aware rule is off for them too. The unit tests under
    // app/**/*.test.ts stay fully type-aware (they ARE in the project).
    files: ['e2e/**/*.ts', 'playwright.config.ts', 'vitest.config.ts'],
    languageOptions: {
      parserOptions: { projectService: false, project: null },
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'off',
    },
  },
  prettier,
  // How comments are written (after prettier, which turns max-len off).
  ...commentRules,
];
