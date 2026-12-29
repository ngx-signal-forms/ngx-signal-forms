import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  judge,
  parseNameStatus,
  planCheck,
  readPullRequest,
  summarizeReport,
} from './check-regression-test.mjs';

const plan = (lines) =>
  planCheck(
    parseNameStatus(
      lines.map((line) => `${line.replaceAll('\t', '\0')}\0`).join(''),
    ),
  );

void test('a path with non-ASCII characters keeps its name', () => {
  assert.deepEqual(parseNameStatus('M\0packages/toolkit/core/café.ts\0'), [
    { status: 'M', path: 'packages/toolkit/core/café.ts' },
  ]);
});

void test('a changed source file goes back to base and its changed spec runs', () => {
  assert.deepEqual(
    plan([
      'M\tpackages/toolkit/vest/src/vest-adapter.ts',
      'M\tpackages/toolkit/vest/src/validate-vest.spec.ts',
    ]),
    {
      jsdomSpecs: ['packages/toolkit/vest/src/validate-vest.spec.ts'],
      nodeSpecs: [],
      browserSpecs: [],
      sourceToRestore: ['packages/toolkit/vest/src/vest-adapter.ts'],
      sourceToRemove: [],
    },
  );
});

void test('a source file the pull request adds is removed, and a deleted one is restored', () => {
  const result = plan([
    'A\tpackages/toolkit/core/utilities/new-helper.ts',
    'D\tpackages/toolkit/core/utilities/old-helper.ts',
  ]);

  assert.deepEqual(result.sourceToRemove, [
    'packages/toolkit/core/utilities/new-helper.ts',
  ]);
  assert.deepEqual(result.sourceToRestore, [
    'packages/toolkit/core/utilities/old-helper.ts',
  ]);
});

void test('test helpers, fixtures, snapshots and api reports stay at the pull request version', () => {
  const result = plan([
    'M\tpackages/toolkit/core/utilities/testing/fake-field.ts',
    'M\tpackages/toolkit/testing/index.ts',
    'M\tpackages/toolkit/form-field/wrapper.fixture.ts',
    'M\tpackages/toolkit/test-setup.ts',
    'M\tpackages/toolkit/vitest.shared.mts',
    'M\tpackages/toolkit/api-reports/core.d.ts',
    'M\tpackages/toolkit/form-field/__snapshots__/dom.spec.ts.snap',
    'M\tpackages/toolkit/README.md',
  ]);

  assert.deepEqual(result.sourceToRestore, []);
  assert.deepEqual(result.sourceToRemove, []);
});

void test('specs are sorted by the Vitest project that runs them, and a deleted spec is not run', () => {
  const result = plan([
    'M\tpackages/toolkit/core/a.spec.ts',
    'A\tpackages/toolkit/core/b.node.spec.ts',
    'M\tpackages/toolkit/core/c.browser.spec.ts',
    'D\tpackages/toolkit/core/d.spec.ts',
  ]);

  assert.deepEqual(result.jsdomSpecs, ['packages/toolkit/core/a.spec.ts']);
  assert.deepEqual(result.nodeSpecs, ['packages/toolkit/core/b.node.spec.ts']);
  assert.deepEqual(result.browserSpecs, [
    'packages/toolkit/core/c.browser.spec.ts',
  ]);
});

void test('files outside the toolkit are ignored', () => {
  assert.deepEqual(
    plan([
      'M\tapps/demo/src/app/app.ts',
      'M\tapps/demo-e2e/src/forms/a.spec.ts',
      'M\ttools/scripts/check-examples.mjs',
    ]),
    {
      jsdomSpecs: [],
      nodeSpecs: [],
      browserSpecs: [],
      sourceToRestore: [],
      sourceToRemove: [],
    },
  );
});

void test('only a `fix` title is checked, with or without a scope and a breaking mark', () => {
  for (const title of [
    'fix: a',
    'fix(vest): a',
    'fix(toolkit)!: a',
    'fix!: a',
  ]) {
    assert.equal(readPullRequest(title, '').applies, true, title);
  }
  for (const title of [
    'feat: a',
    'fixture: a',
    'docs(fix): a',
    'build(deps): fix a',
  ]) {
    assert.equal(readPullRequest(title, '').applies, false, title);
  }
});

void test('without a title the check applies, so a local run needs no environment', () => {
  assert.equal(readPullRequest(undefined, undefined).applies, true);
});

void test('a skip line gives its reason, whatever separator follows `skip`', () => {
  for (const line of [
    'Regression-test: skip - types only',
    'Regression-test: skip — types only',
    'regression-test: skip: types only',
    'Regression-test: skip types only',
  ]) {
    const body = `## Summary\n\nText.\n\n${line}\n`;
    assert.equal(
      readPullRequest('fix: a', body).skipReason,
      'types only',
      line,
    );
  }
});

void test('a skip line without a reason is reported and does not skip', () => {
  const result = readPullRequest('fix: a', 'Regression-test: skip\n');

  assert.equal(result.skipReason, undefined);
  assert.equal(result.skipWithoutReason, true);
});

void test('text on a later line is not the reason of a skip line', () => {
  const result = readPullRequest(
    'fix: a',
    'Regression-test: skip\n\n## Checklist\n',
  );

  assert.equal(result.skipReason, undefined);
  assert.equal(result.skipWithoutReason, true);
});

void test('a skip line inside a sentence does not skip', () => {
  const result = readPullRequest(
    'fix: a',
    'I did not add Regression-test: skip - because here.',
  );

  assert.equal(result.skipReason, undefined);
  assert.equal(result.skipWithoutReason, false);
});

void test('a failed test proves the fix, even when another spec file could not load', () => {
  const summary = summarizeReport({
    testResults: [
      {
        name: 'a.spec.ts',
        status: 'failed',
        assertionResults: [
          { status: 'passed', fullName: 'a passes' },
          { status: 'failed', fullName: 'a fails' },
        ],
      },
      { name: 'b.spec.ts', status: 'failed', assertionResults: [] },
    ],
  });

  assert.deepEqual(summary.failedTests, ['a fails']);
  assert.deepEqual(summary.unloadedFiles, ['b.spec.ts']);
  assert.equal(judge(summary).ok, true);
});

void test('specs that all pass without the fix fail the check', () => {
  const summary = summarizeReport({
    testResults: [
      {
        name: 'a.spec.ts',
        status: 'passed',
        assertionResults: [{ status: 'passed', fullName: 'a passes' }],
      },
    ],
  });

  const verdict = judge(summary);
  assert.equal(verdict.ok, false);
  assert.match(verdict.message, /All 1 test\(s\)/u);
});

void test('skipped tests are not reported as passing', () => {
  const summary = summarizeReport({
    testResults: [
      {
        name: 'a.spec.ts',
        status: 'passed',
        assertionResults: [{ status: 'skipped', fullName: 'a is skipped' }],
      },
    ],
  });

  const verdict = judge(summary);
  assert.equal(verdict.ok, false);
  assert.equal(verdict.message, 'The changed specs ran no test.');
});

void test('a spec file that cannot load does not count as a failing test', () => {
  const summary = summarizeReport({
    testResults: [
      {
        name: 'a.spec.ts',
        status: 'failed',
        message: 'Failed to resolve import',
      },
    ],
  });

  const verdict = judge(summary);
  assert.equal(verdict.ok, false);
  assert.match(verdict.message, /could not load/u);
});
