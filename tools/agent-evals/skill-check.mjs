// Checks that the `ngx-signal-forms` skill is enough to write working code.
//
//   pnpm nx run workspace:skill-check
//   node tools/agent-evals/skill-check.mjs --only submit
//
// Claude gets the skill and a task, and no other text about the toolkit. Its
// component must compile against the built toolkit with strict templates, and
// use the API that the task is about. The script compiles the code and never
// runs it. A failure means that the skill is wrong or unclear, or that Claude
// made a mistake, so read the code before you change the skill.
//
// This calls the Claude API and costs money, so CI does not run it. Sign in
// with `ant auth login`, or set `ANTHROPIC_API_KEY`. The code goes to
// `tmp/agent-evals/skill-check/`.
import {
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { compileComponents } from '../scripts/compile-components.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const SKILL = '.agents/skills/ngx-signal-forms';
const OUT = 'tmp/agent-evals/skill-check';

/** `uses` holds patterns that the code of the component must match. */
export const TASKS = [
  {
    id: 'wrapper',
    prompt:
      'A sign-up form with an email and a password field in the styled form field wrapper. The email is required and must be valid. The password needs 12 characters. Show a hint under the password.',
    uses: [/toolkit\/form-field['"]/u, /<ngx-form-field-wrapper/u],
  },
  {
    id: 'submit',
    prompt:
      'A contact form that saves asynchronously and shows errors only after the first submit. The button shows that the save is running. A failed save puts a server error on the email field.',
    uses: [/forms\/toolkit/u, /on-submit/u],
  },
  {
    id: 'warning',
    prompt:
      'A password field with a warning, not an error, when the password has fewer than 16 characters. The form can be submitted while the warning shows.',
    uses: [/forms\/toolkit/u, /warningError|warn:/u],
  },
  {
    id: 'fieldset',
    prompt:
      'A shipping address in a fieldset with street, postal code and city. The fieldset shows the errors of its fields in one place.',
    uses: [/toolkit\/form-field['"]/u, /<ngx-form-fieldset|ngxFormFieldset/u],
  },
  {
    id: 'control',
    prompt:
      'A custom star rating control from 1 to 5 that works with the keyboard, and a review form that uses it in the styled form field wrapper. The rating is required.',
    uses: [/FormValueControl/u, /<ngx-form-field-wrapper/u],
  },
  {
    id: 'headless',
    prompt:
      'A username field with your own markup and no styled toolkit component. Use the headless entry point for the error state, and connect the error text to the input for screen readers.',
    uses: [/toolkit\/headless['"]/u],
  },
  {
    id: 'vest',
    prompt:
      'A registration form whose rules live in a Vest suite: a required username, and a warning for a weak password.',
    uses: [/toolkit\/vest['"]/u, /validateVest/u],
  },
];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['code'],
  properties: {
    code: {
      type: 'string',
      description: 'One TypeScript file with every component and import.',
    },
  },
};

const INSTRUCTIONS = `You write Angular code with @ngx-signal-forms/toolkit. The skill below is all you know about the toolkit. Follow it, and do not guess an API that it does not show.

Write one TypeScript file with standalone components and inline templates. It must compile with strict types and strict templates. Import only from @angular/*, rxjs, vest and @ngx-signal-forms/toolkit.`;

/**
 * The error lines of a compiler run. A failed run without such a line, such as
 * a crash, gives its whole output.
 *
 * @param {{ ok: boolean, output: string }} run
 * @returns {string[]}
 */
export function compilerErrors({ ok, output }) {
  if (ok) return [];
  // oxlint-disable-next-line no-control-regex -- the compiler colors its output
  const plain = output.replaceAll(/\u001B\[[0-9;]*m/gu, '').trim();
  const errors = plain
    .split('\n')
    .filter((line) => /\berror\b.*\b(?:TS|NG)-?\d+/u.test(line));
  return errors.length > 0 ? errors : [plain || 'the compiler failed'];
}

/** @returns {string[]} why the code of a task fails, empty when it passes */
export function problems(task, code, errors) {
  return [
    ...task.uses
      .filter((pattern) => !pattern.test(code))
      .map((pattern) => `does not match ${pattern}`),
    ...errors,
  ];
}

function skillText() {
  return globSync(`${SKILL}/**/*.md`, { cwd: ROOT })
    .toSorted()
    .map(
      (path) =>
        `<file path="${path}">\n${readFileSync(join(ROOT, path), 'utf8')}\n</file>`,
    )
    .join('\n');
}

async function main() {
  const { values } = parseArgs({ options: { only: { type: 'string' } } });
  const tasks = TASKS.filter(({ id }) => id.includes(values.only ?? ''));
  if (tasks.length === 0) throw new Error(`no task matches ${values.only}`);
  const { ask, askAll } = await import('./claude.mjs');
  const system = `${INSTRUCTIONS}\n\n<skill>\n${skillText()}\n</skill>`;

  const results = await askAll(tasks, ({ prompt }) =>
    ask({ system, prompt, schema: SCHEMA }),
  );
  rmSync(join(ROOT, OUT), { recursive: true, force: true });
  mkdirSync(join(ROOT, OUT), { recursive: true });
  let passed = 0;
  let dollars = 0;
  for (const [index, task] of tasks.entries()) {
    const { status, value, reason } = results[index];
    let found = [`Claude gave no code: ${reason?.message}`];
    if (status === 'fulfilled') {
      const { code } = value.answer;
      const name = `${task.id}.ts`;
      dollars += value.dollars;
      writeFileSync(join(ROOT, OUT, name), code);
      // One run per task: a type error in one file stops the template checks
      // of every file.
      const run = await compileComponents({ [name]: code });
      found = problems(task, code, compilerErrors(run));
    }
    if (found.length === 0) passed++;
    console.log(
      [`${found.length === 0 ? 'ok  ' : 'FAIL'} ${task.id}`, ...found].join(
        '\n     ',
      ),
    );
  }
  console.log(
    `\n${passed} of ${tasks.length} passed, about $${dollars.toFixed(2)}. The code is in ${OUT}/`,
  );
  if (passed < tasks.length) process.exitCode = 1;
}

if (import.meta.main) await main();
