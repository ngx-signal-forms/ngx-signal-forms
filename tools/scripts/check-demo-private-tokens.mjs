// Checks that the demo apps do not read or set a private custom property of
// the toolkit (#841). A `--_*` property is private to the toolkit and can
// change in any release, so a consumer must use a public `--ngx-*` token.
//
// The demo apps declare `--_*` properties of their own, such as the
// `--_switch-*` values of the demo switch control. So the check does not ban
// the `--_` prefix. It fails only on a name that the toolkit uses.
//
// Toolkit names: each `--_*` property that the toolkit source declares or
// reads in a `var()`, in its `.css` files and in the inline `styles` of its
// components. Comments do not count.
//
// Demo files: each `.css`, `.scss`, `.html` and `.ts` file under `apps/` and
// `packages/demo/`. The check reads the text of the file, not a parsed
// stylesheet, so it also finds a name in an inline component style, a
// template or host `[style.--x]` binding, a `style.setProperty()` call or a
// Tailwind arbitrary value. A name built at run time, such as
// `` `--_field-${part}` ``, is not found.
import { parse } from 'postcss';
import ts from 'typescript';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const PRIVATE_NAME = /--_[A-Za-z0-9_-]+/gu;
const VAR_PRIVATE_NAME = /var\(\s*(--_[A-Za-z0-9_-]+)/gu;
const DEMO_ROOTS = ['apps', 'packages/demo'];
const DEMO_EXTENSIONS = /\.(?:css|scss|html|ts)$/u;
const TOOLKIT_SKIPPED = new Set(['api-reports', 'scripts']);
const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  'dist',
  'coverage',
  'playwright-report',
  'test-results',
]);

/**
 * @param {string} directory
 * @param {(path: string) => boolean} accept
 * @param {Set<string>} [skip] more directory names to skip, at the top level
 * @yields {string} the path of each accepted file
 */
function* walkFiles(directory, accept, skip = new Set()) {
  if (!existsSync(directory)) return;
  const entries = readdirSync(directory, { withFileTypes: true }).toSorted(
    (a, b) => (a.name < b.name ? -1 : 1),
  );
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      const skipped =
        entry.name.startsWith('.') ||
        SKIPPED_DIRECTORIES.has(entry.name) ||
        skip.has(entry.name);
      if (!skipped) yield* walkFiles(path, accept);
      continue;
    }
    if (entry.isFile() && accept(path)) yield path;
  }
}

/**
 * The string values of each `styles` property in a TypeScript file, as in
 * `@Component({ styles: [...] })`. A template literal with a substitution is
 * skipped.
 *
 * @param {string} text
 * @param {string} fileName
 * @returns {string[]}
 */
export function inlineStyles(text, fileName) {
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest);
  /** @type {string[]} */
  const styles = [];
  /** @param {ts.Node} node */
  const visit = (node) => {
    if (
      ts.isPropertyAssignment(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'styles'
    ) {
      const values = ts.isArrayLiteralExpression(node.initializer)
        ? node.initializer.elements
        : [node.initializer];
      for (const value of values) {
        if (ts.isStringLiteralLike(value)) styles.push(value.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return styles;
}

/**
 * @param {string} css
 * @param {Set<string>} names receives each private name
 */
function collectPrivateNames(css, names) {
  parse(css).walkDecls((decl) => {
    if (decl.prop.startsWith('--_')) names.add(decl.prop);
    for (const match of decl.value.matchAll(VAR_PRIVATE_NAME)) {
      names.add(match[1]);
    }
  });
}

/**
 * @param {string} path
 * @returns {boolean} true for a toolkit stylesheet or non-spec source file
 */
function isToolkitSource(path) {
  return (
    path.endsWith('.css') ||
    (path.endsWith('.ts') && !/\.spec\.ts$|\.d\.ts$/u.test(path))
  );
}

/**
 * Each `--_*` name that the toolkit source declares or reads.
 *
 * @param {string} root repository root
 * @returns {Set<string>}
 */
export function toolkitPrivateNames(root) {
  /** @type {Set<string>} */
  const names = new Set();
  for (const file of walkFiles(
    join(root, 'packages/toolkit'),
    isToolkitSource,
    TOOLKIT_SKIPPED,
  )) {
    const text = readFileSync(file, 'utf8');
    const stylesheets = file.endsWith('.css')
      ? [text]
      : inlineStyles(text, file);
    for (const css of stylesheets) collectPrivateNames(css, names);
  }
  return names;
}

/**
 * @param {string} text
 * @param {number} index
 * @returns {{ line: number, column: number }}
 */
function position(text, index) {
  const before = text.slice(0, index);
  const lineStart = before.lastIndexOf('\n') + 1;
  return {
    line: before.split('\n').length,
    column: index - lineStart + 1,
  };
}

/**
 * Checks the demo apps for a private custom property of the toolkit.
 *
 * @param {string} root repository root
 * @returns {string[]} one message per use
 */
export function checkDemoPrivateTokens(root) {
  const toolkitNames = toolkitPrivateNames(root);
  const errors = [];
  for (const demoRoot of DEMO_ROOTS) {
    const files = walkFiles(join(root, demoRoot), (path) =>
      DEMO_EXTENSIONS.test(path),
    );
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      const rel = relative(root, file).replaceAll('\\', '/');
      for (const match of text.matchAll(PRIVATE_NAME)) {
        if (!toolkitNames.has(match[0])) continue;
        const { line, column } = position(text, match.index);
        errors.push(
          `${rel}:${line}:${column}: ${match[0]} is a private token of the toolkit. Use a public --ngx-* token.`,
        );
      }
    }
  }
  return errors;
}

function main() {
  const errors = checkDemoPrivateTokens(resolve(import.meta.dirname, '../..'));
  for (const error of errors) console.error(error);
  if (errors.length > 0) {
    console.error(
      `\n${errors.length} use(s) of a toolkit private token in the demo apps.`,
    );
    process.exitCode = 1;
  }
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main();
