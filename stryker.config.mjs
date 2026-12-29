// Mutation testing for the toolkit's logic folders. Run it with
// `pnpm nx run toolkit:mutation`. See docs/CONTRIBUTING_TESTING.md.
const folders = {
  core: 'packages/toolkit/core/utilities',
  vest: 'packages/toolkit/vest/src',
  headless: 'packages/toolkit/headless/src/lib',
};
// `STRYKER_SCOPE=core|vest|headless` mutates one folder. The default is all.
const scope = process.env['STRYKER_SCOPE'] ?? 'all';
if (scope !== 'all' && !Object.hasOwn(folders, scope)) {
  throw new Error(
    `STRYKER_SCOPE must be all, ${Object.keys(folders).join(', ')}.`,
  );
}
const mutated = scope === 'all' ? Object.values(folders) : [folders[scope]];

export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  // Angular needs literal options in `input()`, `model()` and the queries.
  // A mutant there stops the compile before any test runs.
  ignorers: ['angular'],
  vitest: {
    configFile: 'packages/toolkit/vitest.jsdom.config.mts',
    pool: 'vmThreads',
  },
  mutate: [
    ...mutated.map((folder) => `${folder}/**/*.ts`),
    '!packages/toolkit/**/*.spec.ts',
    '!packages/toolkit/**/testing/**',
    '!packages/toolkit/**/*.fixture.ts',
  ],
  // The sandbox copy needs only the toolkit and the root config that its
  // Vitest and TypeScript setup reads.
  ignorePatterns: [
    '/*',
    '!/packages',
    '/packages/*',
    '!/packages/toolkit',
    '!/package.json',
    '!/tsconfig.base.json',
    '!/tsconfig.json',
    '**/.vitest',
  ],
  reporters: ['clear-text', 'json', 'html'],
  clearTextReporter: { logTests: false, reportTests: false },
  jsonReporter: { fileName: `tmp/mutation/${scope}.json` },
  htmlReporter: { fileName: `tmp/mutation/${scope}.html` },
  incrementalFile: `tmp/mutation/incremental-${scope}.json`,
  tempDirName: 'tmp/stryker',
  thresholds: { high: 90, low: 75, break: null },
};
