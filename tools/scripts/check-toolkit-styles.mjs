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
// chrome on the projected control, or style an affix's own state. Both
// exemptions look at the element the rule styles, so a `:has()` condition
// cannot claim them.
const NATIVE_RESETS = new Map([
  ['outline', /^(?:none|0)$/u],
  ['box-shadow', /^none$/u],
  ['border', /^(?:none|0)$/u],
  ['background', /^(?:none|transparent)$/u],
  ['background-color', /^transparent$/u],
]);
const resetsNativeChrome = (decl) =>
  decl.prop === 'cursor' ||
  (NATIVE_RESETS.get(decl.prop)?.test(decl.value.trim()) ?? false);
const affix = /\[(?:prefix|suffix)\]/u;
const control =
  /\b(?:input|textarea|select|button)\b|\[role=|\[data-ngx-(?:signal-form-control-kind|field-trigger)/u;
const wrapper = /ngx-signal-form-field-wrapper|ngx-form-field-wrapper/u;

// Removes each `:has(...)` group, so only the styled element's path is left.
function withoutHas(selector) {
  let result = '';
  for (let index = 0; index < selector.length; index++) {
    if (!selector.startsWith(':has(', index)) {
      result += selector[index];
      continue;
    }
    let depth = 0;
    for (index += 4; index < selector.length; index++) {
      if (selector[index] === '(') depth++;
      if (selector[index] === ')' && --depth === 0) break;
    }
  }
  return result;
}

// The compound selector after the last top-level combinator.
function lastCompound(selector) {
  let depth = 0;
  let start = 0;
  for (let index = 0; index < selector.length; index++) {
    const char = selector[index];
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (depth === 0 && /[\s>+~]/u.test(char)) start = index + 1;
  }
  return selector.slice(start);
}

// Every complex selector a declaration gets, with nested rules resolved.
function complexSelectors(decl) {
  let selectors = [''];
  const rules = [];
  for (let node = decl.parent; node; node = node.parent) {
    if (node.type === 'rule') rules.unshift(node);
  }
  for (const rule of rules) {
    selectors = selectors.flatMap((parent) =>
      rule.selectors.map((child) => {
        if (!parent) return child;
        return child.includes('&')
          ? child.replaceAll('&', parent)
          : `${parent} ${child}`;
      }),
    );
  }
  return selectors;
}

function decidesInteraction(selector, decl) {
  if (!interaction.test(selector)) return false;
  const styled = withoutHas(selector);
  if (resetsNativeChrome(decl) && control.test(lastCompound(styled))) {
    return false;
  }
  const affixAt = styled.search(affix);
  return !(affixAt >= 0 && interaction.test(styled.slice(affixAt)));
}

function wrapperStateViolations(css, wrapperFile) {
  const failures = [];
  parse(css).walkDecls((decl) => {
    let forcedColors = false;
    for (let node = decl.parent; node; node = node.parent) {
      if (node.type === 'atrule' && node.params.includes('forced-colors'))
        forcedColors = true;
    }
    const writesOutput =
      decl.prop.startsWith('--_state-') &&
      decl.prop !== '--_state-ring-opacity';
    for (const selector of complexSelectors(decl)) {
      // Other stylesheets are checked only where they reach into a wrapper.
      if (!wrapperFile && !wrapper.test(selector) && !writesOutput) continue;
      const decidesFeedback =
        feedback.test(selector) &&
        decl.prop !== '--ngx-form-field-hint-display';
      const overridesSystemColor =
        forcedColors &&
        selector.includes('__content') &&
        /^(?:border|outline|box-shadow|background|opacity|color)/u.test(
          decl.prop,
        );
      if (
        writesOutput ||
        decidesFeedback ||
        decidesInteraction(selector, decl) ||
        overridesSystemColor
      ) {
        failures.push(
          `${decl.source?.start?.line} ${selector} { ${decl.prop} }`,
        );
        return;
      }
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
      if (!rel.endsWith('/form-field-wrapper.state.css')) {
        const wrapperFile = /\/form-field-wrapper(?:\..+)?\.css$/u.test(rel);
        for (const violation of wrapperStateViolations(text, wrapperFile)) {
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
