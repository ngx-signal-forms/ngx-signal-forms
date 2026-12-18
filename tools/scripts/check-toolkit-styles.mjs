// Checks shipped toolkit CSS files for invariants that oxlint cannot inspect
// because oxlint does not parse CSS:
//
// 1. One dark-mode trigger: inherited `color-scheme` read through `light-dark()`.
//    No `prefers-color-scheme` media query or `:host-context(.dark)` selector.
// 2. Entry-point layering in stylesheets: `assistive/` CSS must not reference
//    `../form-field/`.
// 3. Only form-field-wrapper.state.css resolves wrapper state.
import { parse } from 'postcss';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ENTRY_DIRECTORIES = ['assistive', 'core', 'form-field', 'headless'];
const LEGACY_DARK_MODE_RE =
  /prefers-color-scheme|:host-context\(\s*[^)]*\.dark/u;

const feedback =
  /\.ngx-signal-form-field-wrapper--(?:invalid|warning|valid|disabled)\b/u;
const interaction =
  /:(?:hover|focus(?:-within|-visible)?|disabled)\b|\[aria-disabled/u;
// An interaction rule outside the state stylesheet may only reset native
// chrome on the projected control, or style an affix button's own state.
const resetsNativeChrome = (decl) =>
  decl.prop === 'cursor' || /^(?:none|0|transparent)$/u.test(decl.value);
const affix = /\[(?:prefix|suffix)\]/u;

function wrapperStateViolations(css) {
  const failures = [];
  parse(css).walkDecls((decl) => {
    const selectors = [];
    let forcedColors = false;
    for (let node = decl.parent; node; node = node.parent) {
      if (node.type === 'rule') selectors.unshift(node.selector);
      if (node.type === 'atrule' && node.params.includes('forced-colors'))
        forcedColors = true;
    }
    const selector = selectors.join(' ');
    const writesOutput =
      decl.prop.startsWith('--_state-') &&
      decl.prop !== '--_state-ring-opacity';
    const decidesFeedback =
      feedback.test(selector) && decl.prop !== '--ngx-form-field-hint-display';
    const decidesInteraction =
      interaction.test(selector) &&
      !resetsNativeChrome(decl) &&
      !affix.test(selector);
    const overridesSystemColor =
      forcedColors &&
      selector.includes('__content') &&
      /^(?:border|outline|box-shadow|background|opacity|color)/u.test(
        decl.prop,
      );
    if (
      writesOutput ||
      decidesFeedback ||
      decidesInteraction ||
      overridesSystemColor
    ) {
      failures.push(`${decl.source?.start?.line} ${selector} { ${decl.prop} }`);
    }
  });
  return failures;
}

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
      if (
        /\/form-field-wrapper(?:\..+)?\.css$/u.test(rel) &&
        !rel.endsWith('/form-field-wrapper.state.css')
      ) {
        for (const violation of wrapperStateViolations(text)) {
          errors.push(
            `${rel}:${violation} belongs in form-field-wrapper.state.css`,
          );
        }
      }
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
