// Checks that a `fix` pull request has a toolkit spec that fails without the
// fix.
//
// The script puts the toolkit source files that the pull request changed
// back to their base version, keeps the specs and test helpers of the pull
// request, and runs the changed specs. At least one test must fail. A spec
// file that cannot load does not count: it fails for a reason that has
// nothing to do with the behavior under test.
//
// The script changes files in `--dir` and does not restore them. Run it on a
// checkout that is thrown away afterwards, such as a CI job.
//
// Usage:
//   node tools/scripts/check-regression-test.mjs --base <sha> [--head <sha>] [--dir <path>]
//
// Environment: `PR_TITLE` and `PR_BODY`. Without `PR_TITLE` the title check
// is skipped and the specs always run.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const TOOLKIT_ROOT = 'packages/toolkit/';
const SPEC_FILE = /\.(?:spec|test)\.[cm]?[jt]sx?$/u;
const BROWSER_SPEC_FILE = /\.browser\.(?:spec|test)\.[cm]?[jt]sx?$/u;
const NODE_SPEC_FILE = /\.node\.(?:spec|test)\.[cm]?[jt]sx?$/u;
const SOURCE_FILE = /\.(?:[cm]?ts|css|scss|html)$/u;
// Files that belong to the tests. They stay at the pull request's version,
// so a spec still finds the helpers it was written against.
const TEST_SUPPORT_FILE =
  /(?:^|\/)(?:testing|__snapshots__|api-reports)\/|\.fixture\.ts$|(?:^|\/)test-setup[^/]*\.ts$|(?:^|\/)vitest\.[^/]+\.mts$/u;

const FIX_TITLE = /^fix(?:\([^)]*\))?!?:/u;
// `Regression-test: skip - <reason>` on its own line in the pull request body.
const SKIP_LINE = /^regression-test:[ \t]*skip\b[ \t\p{Pd}:]*(?<reason>.*)$/imu;

/**
 * @typedef {{ status: string, path: string }} ChangedFile
 * @typedef {{
 *   jsdomSpecs: string[],
 *   nodeSpecs: string[],
 *   browserSpecs: string[],
 *   sourceToRestore: string[],
 *   sourceToRemove: string[],
 * }} Plan
 */

/**
 * Parses `git diff --name-status --no-renames -z` output. With `-z`, Git
 * separates the fields with NUL and does not quote a path with non-ASCII
 * characters.
 *
 * @param {string} output
 * @returns {ChangedFile[]}
 */
export function parseNameStatus(output) {
  const fields = output.split('\0');
  const changed = [];
  for (let index = 0; index + 1 < fields.length; index += 2) {
    changed.push({ status: fields[index], path: fields[index + 1] });
  }
  return changed;
}

/**
 * Sorts the changed files into the specs to run and the source to put back.
 *
 * @param {readonly ChangedFile[]} changed
 * @returns {Plan}
 */
export function planCheck(changed) {
  /** @type {Plan} */
  const plan = {
    jsdomSpecs: [],
    nodeSpecs: [],
    browserSpecs: [],
    sourceToRestore: [],
    sourceToRemove: [],
  };

  for (const { status, path } of changed) {
    if (!path.startsWith(TOOLKIT_ROOT)) continue;

    if (SPEC_FILE.test(path)) {
      if (status === 'D') continue;
      if (BROWSER_SPEC_FILE.test(path)) plan.browserSpecs.push(path);
      else if (NODE_SPEC_FILE.test(path)) plan.nodeSpecs.push(path);
      else plan.jsdomSpecs.push(path);
      continue;
    }

    if (TEST_SUPPORT_FILE.test(path) || !SOURCE_FILE.test(path)) continue;

    if (status === 'A') plan.sourceToRemove.push(path);
    else plan.sourceToRestore.push(path);
  }

  return plan;
}

/**
 * Reads the pull request title and body.
 *
 * @param {string | undefined} title
 * @param {string | undefined} body
 * @returns {{ applies: boolean, skipReason: string | undefined, skipWithoutReason: boolean }}
 */
export function readPullRequest(title, body) {
  const applies = title === undefined || FIX_TITLE.test(title.trim());
  const match = SKIP_LINE.exec(body ?? '');
  const reason = match?.groups?.['reason']?.trim() ?? '';
  return {
    applies,
    skipReason: match !== null && reason !== '' ? reason : undefined,
    skipWithoutReason: match !== null && reason === '',
  };
}

/**
 * Counts the failed tests and the spec files that could not load in one
 * Vitest JSON report.
 *
 * @param {{ testResults?: { name: string, status: string, message?: string, assertionResults?: { status: string, fullName: string }[] }[] }} report
 * @returns {{ failedTests: string[], unloadedFiles: string[], passedTests: number }}
 */
export function summarizeReport(report) {
  const failedTests = [];
  const unloadedFiles = [];
  let passedTests = 0;

  for (const file of report.testResults ?? []) {
    const assertions = file.assertionResults ?? [];
    passedTests += assertions.filter((test) => test.status === 'passed').length;
    const failed = assertions.filter((test) => test.status === 'failed');
    failedTests.push(...failed.map((test) => test.fullName));
    if (file.status === 'failed' && failed.length === 0) {
      unloadedFiles.push(file.name);
    }
  }

  return { failedTests, unloadedFiles, passedTests };
}

/**
 * @param {{ failedTests: readonly string[], unloadedFiles: readonly string[], passedTests: number }} summary
 * @returns {{ ok: boolean, message: string }}
 */
export function judge(summary) {
  if (summary.failedTests.length > 0) {
    return {
      ok: true,
      message: `${summary.failedTests.length} test(s) fail without the fix.`,
    };
  }
  if (summary.unloadedFiles.length > 0) {
    return {
      ok: false,
      message:
        'No test failed without the fix, and some spec files could not load ' +
        'against the base source. A spec that cannot load proves nothing ' +
        'about behavior.',
    };
  }
  return {
    ok: false,
    message:
      summary.passedTests === 0
        ? 'The changed specs ran no test.'
        : `All ${summary.passedTests} test(s) that ran in the changed specs pass without the fix.`,
  };
}

function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

function notice(message) {
  console.log(
    process.env['GITHUB_ACTIONS'] === 'true' ? `::notice::${message}` : message,
  );
}

function runVitest(dir, config, specs) {
  if (specs.length === 0) return { testResults: [] };
  const outputFile = join(
    mkdtempSync(join(tmpdir(), 'regression-test-')),
    'report.json',
  );
  const relative = specs.map((spec) => spec.slice(TOOLKIT_ROOT.length));
  const run = spawnSync(
    'pnpm',
    [
      'exec',
      'vitest',
      'run',
      '--config',
      config,
      '--reporter=json',
      `--outputFile=${outputFile}`,
      ...relative,
    ],
    { cwd: resolve(dir, TOOLKIT_ROOT), encoding: 'utf8' },
  );
  // Vitest exits non-zero when a test fails, which is the wanted result
  // here. A missing report is the only sign that the run itself broke.
  if (!existsSync(outputFile)) {
    throw new Error(
      `Vitest wrote no report for ${config} (exit ${run.status}).\n${run.stdout}\n${run.stderr}`,
    );
  }
  return JSON.parse(readFileSync(outputFile, 'utf8'));
}

function main() {
  const { values } = parseArgs({
    options: {
      base: { type: 'string' },
      head: { type: 'string', default: 'HEAD' },
      dir: { type: 'string', default: '.' },
    },
  });
  if (values.base === undefined) {
    console.error(
      'Usage: check-regression-test.mjs --base <sha> [--head <sha>] [--dir <path>]',
    );
    return 2;
  }

  const pullRequest = readPullRequest(
    process.env['PR_TITLE'],
    process.env['PR_BODY'],
  );
  if (!pullRequest.applies) {
    notice('Not a `fix` pull request. Nothing to check.');
    return 0;
  }
  if (pullRequest.skipReason !== undefined) {
    notice(`Skipped by the pull request body: ${pullRequest.skipReason}`);
    return 0;
  }
  if (pullRequest.skipWithoutReason) {
    console.error('`Regression-test: skip` needs a reason on the same line.');
    return 1;
  }

  const mergeBase = git(['merge-base', values.base, values.head]).trim();
  const plan = planCheck(
    parseNameStatus(
      git([
        'diff',
        '--name-status',
        '--no-renames',
        '-z',
        mergeBase,
        values.head,
      ]),
    ),
  );
  const sourceCount = plan.sourceToRestore.length + plan.sourceToRemove.length;
  const specs = [...plan.jsdomSpecs, ...plan.nodeSpecs];

  if (sourceCount === 0) {
    notice('The pull request changes no toolkit source. Nothing to check.');
    return 0;
  }
  if (specs.length === 0 && plan.browserSpecs.length > 0) {
    notice('Only browser specs changed. This check does not run them.');
    return 0;
  }
  if (specs.length === 0) {
    console.error(
      'This `fix` changes toolkit source and no toolkit spec. Add a test that ' +
        'fails without the fix, or add `Regression-test: skip - <reason>` to ' +
        'the pull request body.',
    );
    return 1;
  }

  for (const path of plan.sourceToRestore) {
    const target = resolve(values.dir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, git(['show', `${mergeBase}:${path}`]));
  }
  for (const path of plan.sourceToRemove) {
    rmSync(resolve(values.dir, path), { force: true });
  }
  console.log(
    `Put ${sourceCount} source file(s) back to ${mergeBase.slice(0, 8)}; running ${specs.length} spec file(s).`,
  );

  const reports = [
    runVitest(values.dir, 'vitest.jsdom.config.mts', plan.jsdomSpecs),
    runVitest(values.dir, 'vitest.node.config.mts', plan.nodeSpecs),
  ];
  const summary = summarizeReport({
    testResults: reports.flatMap((report) => report.testResults ?? []),
  });
  const verdict = judge(summary);

  for (const name of summary.failedTests.slice(0, 20))
    console.log(`  fails without the fix: ${name}`);
  for (const file of summary.unloadedFiles)
    console.log(`  could not load: ${file}`);

  if (verdict.ok) {
    notice(verdict.message);
    return 0;
  }
  console.error(
    `${verdict.message}\nMake a test fail for the reported bug, or add ` +
      '`Regression-test: skip - <reason>` to the pull request body.',
  );
  return 1;
}

if (import.meta.main) {
  process.exitCode = main();
}
