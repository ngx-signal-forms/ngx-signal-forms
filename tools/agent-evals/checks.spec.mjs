import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askAll, cost } from './claude.mjs';
import { isProven, lineOf } from './docs-check.mjs';
import { compilerErrors, problems } from './skill-check.mjs';

const PAGE = `# Controls

\`\`\`ts
buildAriaDescribedBy(id, {
  hasError: true,
});
\`\`\`
`;
const REFERENCE = `interface Options {
  /** Show the error id. */
  showErrors: boolean;
}`;
const finding = (parts) => ({
  quote: 'hasError: true',
  apiQuote: '',
  missingName: '',
  ...parts,
});

void test('a finding needs a quote that is in the page', () => {
  const proof = { apiQuote: 'showErrors: boolean;' };

  assert.equal(isProven(finding(proof), PAGE, REFERENCE), true);
  assert.equal(
    isProven(finding({ ...proof, quote: 'hasErrors: 1' }), PAGE, REFERENCE),
    false,
  );
  assert.equal(
    isProven(finding({ ...proof, quote: ' ' }), PAGE, REFERENCE),
    false,
  );
});

void test('a finding needs a declaration, or a name that does not exist', () => {
  const proven = (parts) => isProven(finding(parts), PAGE, REFERENCE);

  assert.equal(proven({ apiQuote: 'hasWarning: boolean;' }), false);
  assert.equal(proven({ missingName: 'hasError' }), true);
  assert.equal(proven({ missingName: 'showErrors' }), false);
  assert.equal(proven({ missingName: 'unrelated' }), false);
  // A name that the page quotes and the reference declares is not missing.
  assert.equal(
    isProven(
      finding({ missingName: 'hasError' }),
      PAGE,
      `${REFERENCE}\nhasError: boolean;`,
    ),
    false,
  );
  assert.equal(proven({}), false);
});

void test('a quote may wrap its lines in another way', () => {
  const quote = 'buildAriaDescribedBy(id, { hasError: true, });';

  assert.equal(
    isProven(finding({ quote, missingName: 'hasError' }), PAGE, REFERENCE),
    true,
  );
});

void test('a finding links to the line of its quote', () => {
  assert.equal(lineOf('hasError: true,\n});', PAGE), 5);
  assert.equal(lineOf('not there', PAGE), 1);
});

void test('a failed compiler run gives its error lines without colors', () => {
  const output = [
    '\u001B[96ma.ts\u001B[0m:3:7 - \u001B[91merror\u001B[0m TS2305: No export.',
    "a.ts:9:1 - error NG8002: Can't bind to 'x'.",
    '9   <input [x]="1">',
  ].join('\n');

  assert.deepEqual(compilerErrors({ ok: false, output }), [
    'a.ts:3:7 - error TS2305: No export.',
    "a.ts:9:1 - error NG8002: Can't bind to 'x'.",
  ]);
  assert.deepEqual(compilerErrors({ ok: true, output: '' }), []);
});

void test('a compiler crash is never a pass', () => {
  assert.deepEqual(compilerErrors({ ok: false, output: 'Error: boom\n' }), [
    'Error: boom',
  ]);
  assert.equal(compilerErrors({ ok: false, output: '' }).length, 1);
});

void test('code that compiles still fails when it avoids the API of the task', () => {
  const task = { uses: [/validateVest/u] };

  assert.deepEqual(problems(task, 'validateVest(path, suite)', []), []);
  assert.deepEqual(problems(task, 'required(path)', ['a.ts: error']), [
    'does not match /validateVest/u',
    'a.ts: error',
  ]);
});

void test('the first question runs alone, and a failure does not stop the rest', async () => {
  const events = [];
  const results = await askAll(
    ['a', 'b', 'c'],
    async (item) => {
      events.push(`start ${item}`);
      await Promise.resolve();
      events.push(`end ${item}`);
      if (item === 'b') throw new Error('no answer');
      return item;
    },
    2,
  );

  assert.deepEqual(events.slice(0, 3), ['start a', 'end a', 'start b']);
  assert.deepEqual(
    results.map(({ status }) => status),
    ['fulfilled', 'rejected', 'fulfilled'],
  );
  assert.equal(results[2].value, 'c');
});

void test('the cost counts cached text at its own price', () => {
  const million = 1_000_000;

  assert.equal(cost({ input_tokens: million, output_tokens: million }), 24);
  assert.equal(
    cost({
      input_tokens: 0,
      output_tokens: 0,
      cache_creation_input_tokens: million,
      cache_read_input_tokens: million,
    }),
    5.2,
  );
});
