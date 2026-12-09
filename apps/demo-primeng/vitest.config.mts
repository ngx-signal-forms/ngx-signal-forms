/// <reference types='vitest' />

import { resolve } from 'node:path';
import { angular } from '@analogjs/vite-plugin-angular';
import { defineConfig } from 'vitest/config';

const toolkitRoot = resolve(import.meta.dirname, '../../packages/toolkit');

// `toolkit/core` is intentionally aliased even though this app's source
// never imports from it directly — the toolkit's root barrel
// (`packages/toolkit/index.ts`) re-exports through
// `@ngx-signal-forms/toolkit/core`, so vite must resolve that subpath
// transitively. Sibling demos (Material, Spartan) keep the same
// path-mapping for the same reason.
const toolkitEntryAliases = [
  {
    find: /^@ngx-signal-forms\/toolkit\/assistive$/u,
    replacement: resolve(toolkitRoot, 'assistive/index.ts'),
  },
  {
    find: /^@ngx-signal-forms\/toolkit\/core$/u,
    replacement: resolve(toolkitRoot, 'core/index.ts'),
  },
  {
    find: /^@ngx-signal-forms\/toolkit\/form-field$/u,
    replacement: resolve(toolkitRoot, 'form-field/index.ts'),
  },
  {
    find: /^@ngx-signal-forms\/toolkit\/headless$/u,
    replacement: resolve(toolkitRoot, 'headless/src/index.ts'),
  },
  {
    find: /^@ngx-signal-forms\/toolkit$/u,
    replacement: resolve(toolkitRoot, 'index.ts'),
  },
];

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/demo-primeng',
  plugins: [
    angular({
      tsconfig: resolve(import.meta.dirname, 'tsconfig.spec.json'),
    }),
  ],
  resolve: {
    tsconfigPaths: true,
    alias: toolkitEntryAliases,
  },
  optimizeDeps: {
    include: [
      '@analogjs/vitest-angular/setup-serializers',
      '@analogjs/vitest-angular/setup-snapshots',
      '@angular/compiler',
      '@angular/platform-browser/testing',
      '@testing-library/jest-dom/vitest',
    ],
  },
  test: {
    name: 'demo-primeng',
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    pool: 'forks',
    reporters: ['default'],
  },
});
