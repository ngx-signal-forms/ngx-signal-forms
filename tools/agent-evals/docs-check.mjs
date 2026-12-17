// Finds doc and skill examples that do not match the public API.
//
//   pnpm nx run workspace:docs-check
//   node tools/agent-evals/docs-check.mjs --only CUSTOM_CONTROLS
//
// Claude reads each page next to the API reports of the toolkit and Angular's
// signal forms types. It must quote the page and the API for each finding. The
// script drops a finding when a quote does not exist, so check the rest by
// hand: a true quote can still carry a wrong conclusion.
//
// This calls the Claude API and costs money, so CI does not run it. Sign in
// with `ant auth login`, or set `ANTHROPIC_API_KEY`. The report goes to
// `tmp/agent-evals/docs-check.md`.
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '../..');
const REPORT = 'tmp/agent-evals/docs-check.md';
/** The docs.json group that is about this repository, not about the API. */
const SKIPPED_GROUP = 'Contributing';

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['findings'],
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['quote', 'problem', 'apiQuote', 'missingName', 'fix'],
        properties: {
          quote: {
            type: 'string',
            description: 'The wrong text, copied exactly from the page.',
          },
          problem: { type: 'string', description: 'What goes wrong, briefly.' },
          apiQuote: {
            type: 'string',
            description:
              'The declaration that proves it, copied exactly from the reference. Empty when the page uses a name that does not exist.',
          },
          missingName: {
            type: 'string',
            description:
              'The name that the reference does not have. Empty when apiQuote is set.',
          },
          fix: { type: 'string', description: 'The corrected text.' },
        },
      },
    },
  },
};

const INSTRUCTIONS = `You check the documentation of @ngx-signal-forms/toolkit, an Angular library, against its public API.

The reference below holds the type declarations of every entry point and of @angular/forms/signals. The core entry point is internal: a name in it is public only when the index report exports it from @ngx-signal-forms/toolkit.

Report an example or a statement that fails for a reader who copies it:
- an import from the wrong entry point, or a name that does not exist
- a wrong option, input, output, selector, argument or return type
- a statement about a default or a type that the declarations contradict

Do not report style, missing imports in a fragment, code that the page marks as wrong or as an old version, APIs of other libraries, or behavior that declarations cannot show. An empty list is a good answer. Report each mistake once.`;

const flat = (text) => text.replaceAll(/\s+/gu, ' ').trim();

/**
 * Whether the quotes of a finding exist. A finding without proof is dropped.
 *
 * @param {{ quote: string, apiQuote: string, missingName: string }} finding
 * @param {string} page
 * @param {string} reference
 */
export function isProven(finding, page, reference) {
  const quote = flat(finding.quote);
  if (quote === '' || !flat(page).includes(quote)) return false;
  const apiQuote = flat(finding.apiQuote);
  if (apiQuote !== '') return flat(reference).includes(apiQuote);
  const name = finding.missingName.trim();
  return (
    name !== '' && finding.quote.includes(name) && !reference.includes(name)
  );
}

/** The line of the quote's first line in the page, or 1. */
export function lineOf(quote, page) {
  const first = flat(quote.trim().split('\n')[0]);
  const index = page
    .split('\n')
    .findIndex((line) => flat(line).includes(first));
  return Math.max(index, 0) + 1;
}

function read(path) {
  return readFileSync(join(ROOT, path), 'utf8');
}

function pagePaths() {
  const docs = JSON.parse(read('docs.json'))
    .navigation.groups.filter(({ group }) => group !== SKIPPED_GROUP)
    .flatMap(({ pages }) => pages.map((page) => `${page}.md`));
  const skill = globSync('.agents/skills/ngx-signal-forms/**/*.md', {
    cwd: ROOT,
  });
  return [...docs, ...skill.toSorted()];
}

function apiReference() {
  const reports = globSync('packages/toolkit/api-reports/*.d.ts', {
    cwd: ROOT,
  }).toSorted();
  return [...reports, 'node_modules/@angular/forms/types/signals.d.ts']
    .map((path) => `<file path="${path}">\n${read(path)}\n</file>`)
    .join('\n');
}

function section(path, page, findings) {
  return findings
    .map(
      (finding) => `## ${path}:${lineOf(finding.quote, page)}

${finding.problem}

\`\`\`text
${finding.quote}
\`\`\`

API: ${finding.apiQuote === '' ? `no \`${finding.missingName}\`` : `\`${flat(finding.apiQuote)}\``}

Fix:

\`\`\`text
${finding.fix}
\`\`\`
`,
    )
    .join('\n');
}

async function main() {
  const { values } = parseArgs({ options: { only: { type: 'string' } } });
  const paths = pagePaths().filter((path) => path.includes(values.only ?? ''));
  if (paths.length === 0) throw new Error(`no page matches ${values.only}`);
  const { ask, askAll } = await import('./claude.mjs');
  const reference = apiReference();
  const system = `${INSTRUCTIONS}\n\n<reference>\n${reference}\n</reference>`;

  const results = await askAll(paths, async (path) => {
    const page = read(path);
    const { answer, dollars } = await ask({
      system,
      prompt: `<page path="${path}">\n${page}\n</page>\n\nCheck this page.`,
      schema: SCHEMA,
    });
    const proven = answer.findings.filter((finding) =>
      isProven(finding, page, reference),
    );
    const dropped = answer.findings.length - proven.length;
    console.log(`${path}: ${proven.length} found, ${dropped} dropped`);
    return { count: proven.length, dollars, text: section(path, page, proven) };
  });

  const done = results.filter(({ status }) => status === 'fulfilled');
  const sum = (key) => done.reduce((total, { value }) => total + value[key], 0);
  const failed = results.flatMap(({ status, reason }, index) =>
    status === 'rejected' ? [`- ${paths[index]}: ${reason.message}`] : [],
  );
  mkdirSync(join(ROOT, 'tmp/agent-evals'), { recursive: true });
  writeFileSync(
    join(ROOT, REPORT),
    [
      '# Docs check\n',
      `${sum('count')} findings in ${done.length} pages. Check each one by hand.\n`,
      ...(failed.length > 0 ? ['Not checked:\n', ...failed, ''] : []),
      ...done.map(({ value }) => value.text).filter(Boolean),
    ].join('\n'),
  );
  console.log(
    `\n${sum('count')} findings, about $${sum('dollars').toFixed(2)}. See ${REPORT}`,
  );
  if (failed.length > 0) console.error(`Not checked:\n${failed.join('\n')}`);
  if (failed.length > 0 || sum('count') > 0) process.exitCode = 1;
}

if (import.meta.main) await main();
