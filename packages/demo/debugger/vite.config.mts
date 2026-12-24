/// <reference types='vitest' />

import { angular } from '@analogjs/vite-plugin-angular';
import { defineConfig } from 'vitest/config';

process.env['NX_DAEMON'] ??= 'false';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/packages/demo/debugger',
  plugins: [angular({ tsconfig: './tsconfig.spec.json' })],
  resolve: {
    tsconfigPaths: true,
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
    name: 'debugger',
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test-setup.ts'],
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    pool: 'forks',
    maxConcurrency: process.env['CI'] === 'true' ? 2 : 5,
    ...(process.env['CI'] === 'true' ? { maxWorkers: 2 } : {}),
  },
});
