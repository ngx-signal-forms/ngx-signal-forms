// Compiles the complete component examples of the docs and the skill against
// the built toolkit, with strict types and strict templates. A reader or an
// agent copies these examples.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileComponents } from './compile-components.mjs';

const PAGES = [
  'README.md',
  'ACCESSIBILITY.md',
  'docs/*.md',
  'packages/toolkit/*.md',
  'packages/toolkit/*/*.md',
  '.agents/skills/ngx-signal-forms/**/*.md',
];
const CODE_BLOCK = /^```typescript\n([\s\S]*?)\n```$/gmu;
const IMPORT = /^(?:import|export)\b[^;]*?\bfrom '([^']+)';/gmu;
const KNOWN_PACKAGE = /^(?:@angular\/|@ngx-signal-forms\/toolkit|rxjs|vest)/u;

/**
 * The examples that a reader can copy as a whole: a component with an inline
 * template that imports only known packages. Other blocks are fragments.
 *
 * @param {string} path
 * @param {string} page
 * @returns {{ path: string, line: number, code: string }[]} `line` is the
 *   line of the code fence, so line 1 of the code is the next one.
 */
export function completeExamples(path, page) {
  return [...page.matchAll(CODE_BLOCK)]
    .map(({ 1: code, index }) => ({
      path,
      line: page.slice(0, index).split('\n').length,
      code,
    }))
    .filter(({ code }) => {
      const imports = [...code.matchAll(IMPORT)].map(([, from]) => from);
      return (
        /^@Component\(/mu.test(code) &&
        /^ {2}template:/mu.test(code) &&
        imports.includes('@angular/core') &&
        imports.every((from) => KNOWN_PACKAGE.test(from))
      );
    });
}

/**
 * Compiler output with the page and line of each example in place of its
 * temporary file `<index>.ts`.
 *
 * @param {string} output
 * @param {{ path: string, line: number }[]} examples
 */
export function pointToPages(output, examples) {
  return (
    output
      // oxlint-disable-next-line no-control-regex -- the compiler colors its output
      .replaceAll(/\u001B\[[0-9;]*m/gu, '')
      .replaceAll(/^(\d+)\.ts:(\d+)/gmu, (_, index, line) => {
        const example = examples[Number(index)];
        return `${example.path}:${example.line + Number(line)}`;
      })
  );
}

if (import.meta.main) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const examples = globSync(PAGES, { cwd: root })
    .toSorted()
    .flatMap((path) =>
      completeExamples(path, readFileSync(join(root, path), 'utf8')),
    );
  assert.ok(examples.length > 0, 'found no complete example to compile');
  const { ok, output } = await compileComponents(
    Object.fromEntries(
      examples.map(({ code }, index) => [`${index}.ts`, code]),
    ),
  );
  assert.ok(
    ok,
    `an example does not compile:\n${pointToPages(output, examples)}`,
  );
  console.log(`${examples.length} complete examples compile.`);
}
