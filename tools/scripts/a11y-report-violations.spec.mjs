import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { issueExists } from './a11y-report-violations.mjs';

/**
 * A failed search used to read as "no issue found", so every `gh issue list`
 * failure opened a duplicate issue. A broken search must stop issue creation.
 */
void test('issueExists throws when `gh issue list` fails, instead of reporting no issue found', async (t) => {
  const binDir = await mkdtemp(join(tmpdir(), 'ngx-a11y-gh-fail-'));
  t.after(() => rm(binDir, { recursive: true, force: true }));
  const fakeGh = join(binDir, 'gh');
  await writeFile(fakeGh, '#!/bin/sh\necho "gh: rate limited" >&2\nexit 1\n');
  await chmod(fakeGh, 0o755);

  const originalPath = process.env.PATH;
  process.env.PATH = `${binDir}:${originalPath}`;
  t.after(() => {
    process.env.PATH = originalPath;
  });

  assert.throws(() => issueExists('a11y(demo-e2e): color-contrast on /'));
});

/**
 * The script reads `dist/.a11y/<app>/*.json` and `apps/<app>/a11y-baseline.json`
 * relative to its own location, so each test runs a copy of it inside a
 * scratch workspace. This is the ADR-0013 gate: `--check` must fail a pull
 * request on a violation the baseline does not list.
 */
async function workspace(t, { results = {}, baselines = {} }) {
  const root = await mkdtemp(join(tmpdir(), 'ngx-a11y-report-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const script = join(root, 'tools/scripts/a11y-report-violations.mjs');
  await mkdir(dirname(script), { recursive: true });
  await copyFile(
    new URL('./a11y-report-violations.mjs', import.meta.url),
    script,
  );
  const write = async (path, value) => {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), JSON.stringify(value));
  };
  for (const [path, value] of Object.entries(results)) {
    await write(`dist/.a11y/${path}`, value);
  }
  for (const [app, violations] of Object.entries(baselines)) {
    await write(`apps/${app}/a11y-baseline.json`, { app, violations });
  }
  return {
    run: (...args) =>
      spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' }),
    baseline: async (app) =>
      JSON.parse(
        await readFile(join(root, `apps/${app}/a11y-baseline.json`), 'utf8'),
      ),
  };
}

const violation = (overrides = {}) => ({
  route: '/forms',
  ruleId: 'color-contrast',
  target: '.hint',
  impact: 'serious',
  help: 'Elements must have sufficient color contrast',
  helpUrl: 'https://dequeuniversity.com/rules/axe/color-contrast',
  ...overrides,
});
const scan = (project, violations) => ({ app: 'demo', project, violations });

void test('--check fails on a violation the baseline does not list', async (t) => {
  const { run } = await workspace(t, {
    results: { 'demo/chromium__forms.json': scan('chromium', [violation()]) },
    baselines: { demo: [] },
  });

  const result = run('--check');
  assert.equal(result.status, 1);
  assert.match(result.stdout, /demo: 1 current, 1 new, 0 resolved/u);
  assert.match(result.stdout, /NEW\s+\[serious\] color-contrast @ \/forms/u);
});

void test('--check passes when the baseline lists every violation, and a resolved one is only reported', async (t) => {
  const { run } = await workspace(t, {
    results: { 'demo/chromium__forms.json': scan('chromium', [violation()]) },
    baselines: {
      demo: [
        violation({ browsers: ['chromium'] }),
        violation({ ruleId: 'label', browsers: ['chromium'] }),
      ],
    },
  });

  const result = run('--check');
  assert.equal(result.status, 0);
  assert.match(result.stdout, /1 current, 0 new, 1 resolved/u);
  assert.match(result.stdout, /GONE label @ \/forms/u);
});

void test('the same violation in two browsers is one finding, keyed by route, rule and target', async (t) => {
  const { run, baseline } = await workspace(t, {
    results: {
      'demo/chromium__forms.json': scan('chromium', [violation()]),
      'demo/firefox__forms.json': scan('firefox', [violation()]),
      'demo/chromium__other.json': scan('chromium', [
        violation({ route: '/other' }),
      ]),
    },
    baselines: { demo: [] },
  });

  assert.match(run().stdout, /demo: 2 current, 2 new, 0 resolved/u);
  assert.equal(run('--update-baseline').status, 0);
  const { violations } = await baseline('demo');
  assert.deepEqual(
    violations.map(({ route, browsers }) => [route, browsers]),
    [
      ['/forms', ['chromium', 'firefox']],
      ['/other', ['chromium']],
    ],
  );
});

void test('without a flag the report changes nothing and exits 0, even with a new violation', async (t) => {
  const { run, baseline } = await workspace(t, {
    results: { 'demo/chromium__forms.json': scan('chromium', [violation()]) },
    baselines: { demo: [] },
  });

  const result = run();
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Report-only/u);
  assert.deepEqual((await baseline('demo')).violations, []);
});

void test('--update-baseline drops a resolved violation and --check then passes', async (t) => {
  const { run, baseline } = await workspace(t, {
    results: { 'demo/chromium__forms.json': scan('chromium', []) },
    baselines: { demo: [violation({ browsers: ['chromium'] })] },
  });

  assert.equal(run('--update-baseline').status, 0);
  assert.deepEqual((await baseline('demo')).violations, []);
  assert.equal(run('--check').status, 0);
});

void test('--check passes when no scan results exist', async (t) => {
  const { run } = await workspace(t, {});

  const result = run('--check');
  assert.equal(result.status, 0);
  assert.match(result.stdout, /No a11y results found/u);
});
