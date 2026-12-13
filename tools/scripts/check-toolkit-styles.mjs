// Checks shipped toolkit CSS files for invariants that oxlint cannot inspect
// because oxlint does not parse CSS:
//
// 1. One dark-mode trigger: inherited `color-scheme` read through `light-dark()`.
//    No `prefers-color-scheme` media query or `:host-context(.dark)` selector.
// 2. Entry-point layering in stylesheets: `assistive/` CSS must not reference
//    `../form-field/`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ENTRY_DIRECTORIES = ['assistive', 'core', 'form-field', 'headless'];
const LEGACY_DARK_MODE_RE =
  /prefers-color-scheme|:host-context\(\s*[^)]*\.dark/u;

function* walkCssFiles(directory) {
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') yield* walkCssFiles(path);
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.css')) {
      yield path;
    }
  }
}

/**
 * Checks shipped toolkit CSS files under `<root>/packages/toolkit`.
 *
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkToolkitStyles(root) {
  const toolkitRoot = join(root, 'packages/toolkit');
  const errors = [];

  for (const entry of ENTRY_DIRECTORIES) {
    for (const file of walkCssFiles(join(toolkitRoot, entry))) {
      const text = readFileSync(file, 'utf8');
      const rel = relative(root, file).replaceAll('\\', '/');
      if (LEGACY_DARK_MODE_RE.test(text)) {
        errors.push(
          `${rel}: uses prefers-color-scheme or :host-context(.dark); use color-scheme and light-dark() instead`,
        );
      }
      if (entry === 'assistive' && text.includes('../form-field/')) {
        errors.push(
          `${rel}: references ../form-field/; assistive must not depend on form-field`,
        );
      }
    }
  }

  return errors;
}

function main() {
  const errors = checkToolkitStyles(resolve(import.meta.dirname, '../..'));
  for (const error of errors) console.error(error);
  if (errors.length > 0) {
    console.error(`\n${errors.length} toolkit style problem(s).`);
    process.exitCode = 1;
  }
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main();
