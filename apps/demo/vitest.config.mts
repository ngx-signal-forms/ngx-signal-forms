/// <reference types='vitest' />

import { angular } from '@analogjs/vite-plugin-angular';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/demo',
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
    ],
  },
  test: {
    name: 'demo',
    globals: true,
    setupFiles: ['./test-setup.ts'],
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    /**
     * `vmThreads` runs each spec file in its own VM context, which keeps
     * Angular TestBed state isolated without paying per-file Node fork startup.
     */
    pool: 'vmThreads',
    /**
     * Full-form demo specs render complex components in jsdom and can exceed
     * the 5s default on slower shared CI runners.
     */
    testTimeout: 20_000,
  },
});
