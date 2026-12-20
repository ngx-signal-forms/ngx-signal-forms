// Compiles the complete component examples of the docs and the skill against
// the built toolkit, with strict types and strict templates. A reader or an
// agent copies these examples.
import assert from 'node:assert/strict';
import { globSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTemplate } from '@angular/compiler';
import { pageAnchors, rewriteLinks } from './build-docs7-site.mjs';
import { compileComponents } from './compile-components.mjs';

const PAGES = [
  '*.md',
  '.github/**/*.md',
  'docs/**/*.md',
  'apps/**/README.md',
  'packages/**/*.md',
  '.agents/skills/ngx-signal-forms/**/*.md',
];
const CODE_BLOCK = /^```(?:ts|typescript)\n([\s\S]*?)\n```$/gmu;
const IMPORT = /^(?:import|export)\b[^;]*?\bfrom ['"]([^'"]+)['"];/gmu;
const KNOWN_PACKAGE =
  /^(?:@angular|@ngx-signal-forms\/toolkit|rxjs|vest)(?:\/|$)/u;

const HTML_BLOCK = /^```html\n([\s\S]*?)\n```$/gmu;

export function checkPages(pages, exists) {
  const routes = new Map([...pages.keys()].map((path) => [path, path]));
  const anchors = new Map(
    [...pages].map(([path, text]) => [path, pageAnchors(text)]),
  );
  const errors = [];
  for (const [file, text] of pages) {
    const links = rewriteLinks(text, {
      file,
      routes,
      ref: 'main',
      kind: (path) => (exists(path) ? 'file' : undefined),
    });
    errors.push(...links.errors);
    for (const { file: target, hash } of links.anchorLinks) {
      try {
        if (anchors.get(target)?.has(decodeURIComponent(hash))) continue;
      } catch {
        // Report malformed escapes with the other broken links.
      }
      errors.push(file + ': missing anchor: ' + target + '#' + hash);
    }
    for (const match of text.matchAll(HTML_BLOCK)) {
      const line = text.slice(0, match.index).split('\n').length;
      for (const error of parseTemplate(match[1], file).errors ?? []) {
        errors.push(
          file + ':' + (line + error.span.start.line + 1) + ': ' + error.msg,
        );
      }
    }
  }
  return errors;
}

/**
 * The examples that a reader can copy as a whole: a component with an inline
 * or named companion template that imports only known packages. Other blocks are fragments.
 *
 * @param {string} path
 * @param {string} page
 * @returns {{ path: string, line: number, code: string }[]} `line` is the
 *   line of the code fence, so line 1 of the code is the next one.
 */
export function completeExamples(path, page) {
  const templates = new Map();
  for (const [, html] of page.matchAll(HTML_BLOCK)) {
    const name = /^<!--\s*([^\s]+\.html)\s*-->/u.exec(html)?.[1];
    if (name) {
      assert.ok(!templates.has(name), path + ': duplicate template ' + name);
      templates.set(name, html);
    }
  }
  return [...page.matchAll(CODE_BLOCK)]
    .filter(({ 1: code }) => {
      const imports = [...code.matchAll(IMPORT)].map(([, from]) => from);
      return (
        /^@Component\(/mu.test(code) &&
        /^\s*template(?:Url)?:/mu.test(code) &&
        imports.includes('@angular/core') &&
        imports.every((from) => KNOWN_PACKAGE.test(from))
      );
    })
    .map(({ 1: code, index }) => ({
      path,
      line: page.slice(0, index).split('\n').length,
      code: code.replace(
        /^(\s*)templateUrl:\s*['"]\.\/([^'"]+)['"]/mu,
        (_, indent, name) => {
          const html = templates.get(name);
          assert.ok(html, path + ': missing HTML block for ' + name);
          return indent + 'template: ' + JSON.stringify(html);
        },
      ),
    }));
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
  const pages = new Map(
    globSync(PAGES, { cwd: root })
      .toSorted()
      .map((path) => [
        path.replaceAll('\\', '/'),
        readFileSync(join(root, path), 'utf8'),
      ]),
  );
  const errors = checkPages(pages, (path) => existsSync(join(root, path)));
  assert.equal(errors.length, 0, errors.join('\n'));
  console.log(pages.size + ' pages passed link and HTML checks.');
  const examples = [...pages].flatMap(([path, text]) =>
    completeExamples(path, text),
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
