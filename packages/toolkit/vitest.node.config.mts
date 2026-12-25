/// <reference types='vitest' />

import { defineConfig } from 'vitest/config';
import {
  toolkitNodeSpecFiles,
  toolkitReporters,
  toolkitSharedConfig,
} from './vitest.shared.mts';

/**
 * Server rendering specs. They run in plain Node, so a read of `document` or
 * `window` throws. The jsdom project cannot host them: its `vmThreads` pool
 * and `test-setup.ts` (TestBed on a browser platform) both need a DOM.
 */
export default defineConfig({
  ...toolkitSharedConfig,
  test: {
    ...toolkitSharedConfig.test,
    name: 'toolkit-node',
    reporters: toolkitReporters('node'),
    setupFiles: ['./test-setup.node.ts'],
    environment: 'node',
    include: [toolkitNodeSpecFiles],
    pool: 'forks',
  },
});
