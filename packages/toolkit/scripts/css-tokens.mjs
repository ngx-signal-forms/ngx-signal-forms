// Reads the public CSS custom properties of the built toolkit and their
// defaults, for the `css-tokens.json` report of `check-published-package.mjs`
// (#841).
//
// Source: the BUILT package. Component styles ship inside the
// `ɵɵngDeclareComponent({ styles: [...] })` calls of `fesm2022/*.mjs`, so the
// report reads what consumers get after ng-packagr and its minifier, not the
// source CSS. A loose `.css` file in the package is read too.
//
// Classification of a custom property name:
//   - `--ngx-*` is public. The theming guide documents every public token.
//   - `--_*` is private. It is not in the report.
//   - A name in `COORDINATION_HOOKS` has the public prefix, but the toolkit
//     sets it to tell consumer CSS about its state. It is not a theming token,
//     so the report records its name only, in `hooks`, and not its value.
//   - Any other name is an error: add a prefix rule here first.
//
// Each token records:
//   - `default`: the fallback of each `var(--token, fallback)` read, or `null`
//     for a read without a fallback.
//   - `initial`: the `initial-value` of an `@property` rule.
//   - `set`: each value the toolkit itself declares for the token, keyed by
//     component selector, at-rules and CSS selector. Such a declaration
//     replaces an inherited consumer value in that context.
//
// A token declared or read more than once gets one entry per distinct value.
// `default` and `initial` keep the distinct values only, without their
// location, so a new read site with the same default does not change the
// report. A single value is a string, several are a sorted array.
// Light and dark values stay in their `light-dark()` call.
//
// A `var(--_private)` reference is replaced with the private value from the
// component's unconditional `:host` rules. The last declaration wins, as in
// the cascade. So a changed default shows in the diff even when the source
// keeps it in a private token. Without a `:host` value, the reference gets
// the private value of the component's other rules if they all agree. A
// private property that has different values in variants or at-rules, such
// as `@media` or `@layer`, and no `:host` value, stays as `var(--_private)`.
// So does a private property that only another component declares, such as
// the fieldset's `--_tinted-surface-*` values for nested messages.
//
// All values have normalized white space, so a source reformat that changes
// the minified spacing does not change the report.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { AtRule, Rule, parse } from 'postcss';
import ts from 'typescript';

export const PUBLIC_PREFIX = '--ngx-';
export const PRIVATE_PREFIX = '--_';

/**
 * Public-prefixed names that the toolkit sets to report its own state.
 * The theming guide documents them for reading, not for theming.
 */
export const COORDINATION_HOOKS = new Set([
  // The wrapper sets it to `none` while `hideHintOnError` hides the hint.
  '--ngx-form-field-hint-display',
]);

/**
 * @typedef {{ name: string, css: string[] }} StyleScope
 * One component (or one loose `.css` file): the stylesheets that apply to
 * the same host.
 */

/**
 * @typedef {{
 *   default?: string | null | (string | null)[],
 *   initial?: string | string[],
 *   set?: Record<string, string>,
 * }} CssTokenEntry
 */

/**
 * @typedef {{
 *   tokens: Record<string, CssTokenEntry>,
 *   hooks: string[],
 *   unclassified: string[],
 * }} CssTokenSnapshot
 */

/**
 * @param {string} name
 * @returns {'public' | 'private' | 'hook' | 'unclassified'}
 */
export function classifyCustomProperty(name) {
  if (name.startsWith(PRIVATE_PREFIX)) return 'private';
  if (COORDINATION_HOOKS.has(name)) return 'hook';
  if (name.startsWith(PUBLIC_PREFIX)) return 'public';
  return 'unclassified';
}

/**
 * @param {string} text
 * @param {number} start index of the opening quote
 * @returns {number} index after the closing quote
 */
function skipString(text, start) {
  const quote = text[start];
  let index = start + 1;
  while (index < text.length && text[index] !== quote) {
    index += text[index] === '\\' ? 2 : 1;
  }
  return index + 1;
}

/**
 * @param {string} text
 * @param {number} open index of an opening parenthesis
 * @returns {number} index of the matching closing parenthesis
 */
function matchingParen(text, open) {
  let depth = 0;
  for (let index = open; index < text.length; index++) {
    const char = text[index];
    if (char === '"' || char === "'") {
      index = skipString(text, index) - 1;
    } else if (char === '(') {
      depth++;
    } else if (char === ')' && --depth === 0) {
      return index;
    }
  }
  throw new SyntaxError(`unbalanced parentheses in CSS value: ${text}`);
}

/**
 * @param {string} text
 * @param {number} index
 * @returns {boolean}
 */
function isVarCallAt(text, index) {
  return (
    text.slice(index, index + 4).toLowerCase() === 'var(' &&
    !/[\w-]/u.test(text[index - 1] ?? '')
  );
}

/**
 * Splits the arguments of a `var()` call at its first top-level comma.
 *
 * @param {string} inner the text between `var(` and `)`
 * @returns {{ name: string, fallback: string | undefined }}
 */
function splitVarArguments(inner) {
  let depth = 0;
  for (let index = 0; index < inner.length; index++) {
    const char = inner[index];
    if (char === '"' || char === "'") index = skipString(inner, index) - 1;
    else if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (char === ',' && depth === 0) {
      return {
        name: inner.slice(0, index).trim(),
        fallback: inner.slice(index + 1),
      };
    }
  }
  return { name: inner.trim(), fallback: undefined };
}

/**
 * Lists every `var()` call in a value, nested fallbacks included.
 *
 * @param {string} value
 * @returns {{ name: string, fallback: string | undefined }[]}
 */
export function findVarCalls(value) {
  const calls = [];
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    if (char === '"' || char === "'") {
      index = skipString(value, index) - 1;
    } else if (isVarCallAt(value, index)) {
      const close = matchingParen(value, index + 3);
      const call = splitVarArguments(value.slice(index + 4, close));
      calls.push(call);
      if (call.fallback !== undefined)
        calls.push(...findVarCalls(call.fallback));
      index = close;
    }
  }
  return calls;
}

/**
 * Collapses white space outside strings: one space between words, none
 * inside parentheses, and one space after a comma.
 *
 * @param {string} value
 * @returns {string}
 */
export function normalizeCssValue(value) {
  let out = '';
  let space = false;
  const emit = (/** @type {string} */ text) => {
    if (space && out !== '' && !out.endsWith('(')) out += ' ';
    space = false;
    out += text;
  };
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    if (char === '"' || char === "'") {
      const end = skipString(value, index);
      emit(value.slice(index, end));
      index = end - 1;
    } else if (/\s/u.test(char)) {
      space = true;
    } else if (char === ')' || char === ',') {
      space = false;
      out += char;
      space = char === ',';
    } else {
      emit(char);
    }
  }
  return out;
}

/**
 * Replaces each `var(--_private)` whose value the scope's unconditional
 * `:host` rules declare. Keeps every other `var()` call and resolves its
 * fallback.
 *
 * @param {string} value
 * @param {Map<string, string>} hostPrivates
 * @param {ReadonlySet<string>} [resolving] private names being replaced, to stop a cycle
 * @returns {string}
 */
export function resolvePrivateReferences(
  value,
  hostPrivates,
  resolving = new Set(),
) {
  let out = '';
  for (let index = 0; index < value.length; index++) {
    const char = value[index];
    if (char === '"' || char === "'") {
      const end = skipString(value, index);
      out += value.slice(index, end);
      index = end - 1;
    } else if (isVarCallAt(value, index)) {
      const close = matchingParen(value, index + 3);
      const { name, fallback } = splitVarArguments(
        value.slice(index + 4, close),
      );
      const hostValue = hostPrivates.get(name);
      if (hostValue !== undefined && !resolving.has(name)) {
        out += resolvePrivateReferences(
          hostValue,
          hostPrivates,
          new Set([...resolving, name]),
        );
      } else if (fallback === undefined) {
        out += `var(${name})`;
      } else {
        out += `var(${name}, ${resolvePrivateReferences(fallback, hostPrivates, resolving)})`;
      }
      index = close;
    } else {
      out += char;
    }
  }
  return out;
}

/**
 * Describes where a node sits: its at-rules and rule selectors, outermost
 * first.
 *
 * @param {import('postcss').Node} node
 * @returns {string}
 */
function contextOf(node) {
  const parts = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent instanceof Rule) {
      parts.unshift(normalizeCssValue(parent.selector));
    } else if (parent instanceof AtRule) {
      parts.unshift(normalizeCssValue(`@${parent.name} ${parent.params}`));
    }
  }
  return parts.join(' ');
}

/**
 * Picks one value for each private property of a scope:
 *   1. the value of its unconditional `:host` rules. A later declaration
 *      replaces an earlier one, and `!important` wins, as in the cascade.
 *   2. otherwise, the value of all its declarations if they agree, such as a
 *      private set only for one presentation.
 * A private with several values and no unconditional `:host` value gets none.
 *
 * @param {import('postcss').Root[]} roots
 * @returns {Map<string, string>}
 */
function collectHostPrivates(roots) {
  /** @type {Map<string, { value: string, important: boolean }>} */
  const host = new Map();
  /** @type {Map<string, Set<string>>} */
  const all = new Map();
  for (const root of roots) {
    root.walkDecls((decl) => {
      if (!decl.prop.startsWith(PRIVATE_PREFIX)) return;
      all.set(decl.prop, (all.get(decl.prop) ?? new Set()).add(decl.value));
      const rule = decl.parent;
      if (
        !(rule instanceof Rule) ||
        rule.parent?.type !== 'root' ||
        normalizeCssValue(rule.selector) !== ':host'
      )
        return;
      const current = host.get(decl.prop);
      if (current?.important && !decl.important) return;
      host.set(decl.prop, { value: decl.value, important: decl.important });
    });
  }
  /** @type {Map<string, string>} */
  const values = new Map();
  for (const [name, declared] of all) {
    const hostValue = host.get(name)?.value;
    if (hostValue !== undefined) values.set(name, hostValue);
    else if (declared.size === 1) values.set(name, [...declared][0]);
  }
  return values;
}

/**
 * @param {string} text
 * @returns {string[]}
 */
function customPropertyNamesIn(text) {
  return [...text.matchAll(/(?<![\w-])--[\w-]+/gu)].map((match) => match[0]);
}

/**
 * Builds the report from style scopes. Pure: the spec feeds it CSS directly.
 *
 * @param {StyleScope[]} scopes
 * @returns {CssTokenSnapshot}
 */
export function buildCssTokenSnapshotFromScopes(scopes) {
  /** @type {Map<string, { defaults: Set<string | null>, initials: Set<string>, set: Map<string, string> }>} */
  const tokens = new Map();
  const hooks = new Set();
  const unclassified = new Set();

  const note = (/** @type {string} */ name) => {
    const kind = classifyCustomProperty(name);
    if (kind === 'hook') hooks.add(name);
    if (kind === 'unclassified') unclassified.add(name);
    if (kind !== 'public') return undefined;
    let entry = tokens.get(name);
    if (!entry) {
      entry = { defaults: new Set(), initials: new Set(), set: new Map() };
      tokens.set(name, entry);
    }
    return entry;
  };

  for (const scope of scopes) {
    const roots = scope.css.map((css) => parse(css));
    const hostPrivates = collectHostPrivates(roots);
    const finish = (/** @type {string} */ value) =>
      normalizeCssValue(resolvePrivateReferences(value, hostPrivates));

    for (const root of roots) {
      root.walkAtRules((atRule) => {
        if (atRule.name === 'property') {
          const name = atRule.params.trim();
          const entry = note(name);
          atRule.each((child) => {
            if (
              entry &&
              child.type === 'decl' &&
              child.prop === 'initial-value'
            ) {
              entry.initials.add(finish(child.value));
            }
          });
        } else {
          // Names in at-rule conditions, such as `@container style(--x: y)`.
          for (const name of customPropertyNamesIn(atRule.params)) note(name);
        }
      });

      root.walkDecls((decl) => {
        if (decl.parent?.type === 'atrule' && decl.parent.name === 'property')
          return;
        if (decl.prop.startsWith('--')) {
          const entry = note(decl.prop);
          if (entry) {
            const where = `${scope.name} ${contextOf(decl)}`;
            entry.set.set(where, finish(decl.value));
          }
        }
        for (const { name, fallback } of findVarCalls(decl.value)) {
          note(name)?.defaults.add(
            fallback === undefined ? null : finish(fallback),
          );
        }
      });
    }
  }

  /** @type {Record<string, CssTokenEntry>} */
  const out = {};
  for (const [name, entry] of [...tokens].toSorted(([a], [b]) =>
    compareCodeUnits(a, b),
  )) {
    /** @type {CssTokenEntry} */
    const record = {};
    if (entry.defaults.size > 0) {
      const defaults = [...entry.defaults].toSorted((a, b) =>
        a === null ? -1 : b === null ? 1 : compareCodeUnits(a, b),
      );
      record.default = defaults.length === 1 ? defaults[0] : defaults;
    }
    if (entry.initials.size > 0) {
      const initials = [...entry.initials].toSorted(compareCodeUnits);
      record.initial = initials.length === 1 ? initials[0] : initials;
    }
    if (entry.set.size > 0) {
      record.set = Object.fromEntries(
        [...entry.set].toSorted(([a], [b]) => compareCodeUnits(a, b)),
      );
    }
    out[name] = record;
  }
  return {
    tokens: out,
    hooks: [...hooks].toSorted(compareCodeUnits),
    unclassified: [...unclassified].toSorted(compareCodeUnits),
  };
}

/**
 * Locale-independent order, so the report is the same on every machine.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function compareCodeUnits(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Reads the `styles` of every `ɵɵngDeclareComponent` call in a built module.
 *
 * @param {string} source
 * @param {string} fileName
 * @returns {StyleScope[]}
 */
export function componentStyleScopes(source, fileName) {
  const sourceFile = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    /* setParentNodes */ true,
  );
  /** @type {StyleScope[]} */
  const scopes = [];
  const stringValue = (/** @type {import('typescript').Node} */ node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      return node.text;
    throw new TypeError(
      `${fileName}: expected a string literal in component styles, got: ${node.getText(sourceFile).slice(0, 80)}`,
    );
  };
  const visit = (/** @type {import('typescript').Node} */ node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(sourceFile).endsWith('ɵɵngDeclareComponent') &&
      node.arguments.length > 0 &&
      ts.isObjectLiteralExpression(node.arguments[0])
    ) {
      /** @type {Map<string, import('typescript').Expression>} */
      const properties = new Map();
      for (const property of node.arguments[0].properties) {
        if (ts.isPropertyAssignment(property))
          properties.set(
            property.name.getText(sourceFile),
            property.initializer,
          );
      }
      const styles = properties.get('styles');
      if (styles) {
        const selector = properties.get('selector');
        const name = selector ? stringValue(selector) : fileName;
        const css = ts.isArrayLiteralExpression(styles)
          ? styles.elements.map(stringValue)
          : [stringValue(styles)];
        scopes.push({ name, css });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return scopes;
}

/**
 * @param {string} directory
 * @returns {string[]}
 */
function walkFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory())
      return entry.name === 'node_modules' ? [] : walkFiles(path);
    return [path];
  });
}

/**
 * Reads the report from a built package directory.
 *
 * @param {string} distRoot
 * @returns {CssTokenSnapshot}
 */
export function buildCssTokenSnapshot(distRoot) {
  /** @type {StyleScope[]} */
  const scopes = [];
  for (const path of walkFiles(distRoot).toSorted(compareCodeUnits)) {
    const relativePath = relative(distRoot, path).split(sep).join('/');
    if (path.endsWith('.mjs')) {
      scopes.push(
        ...componentStyleScopes(readFileSync(path, 'utf8'), relativePath),
      );
    } else if (path.endsWith('.css')) {
      scopes.push({ name: relativePath, css: [readFileSync(path, 'utf8')] });
    }
  }
  return buildCssTokenSnapshotFromScopes(scopes);
}

/**
 * The committed file content. `unclassified` is not part of it: the check
 * fails on an unclassified name before it writes or compares the report.
 *
 * @param {Pick<CssTokenSnapshot, 'tokens' | 'hooks'>} snapshot
 * @returns {string}
 */
export function serializeCssTokens(snapshot) {
  return `${JSON.stringify({ tokens: snapshot.tokens, hooks: snapshot.hooks }, null, 2)}\n`;
}

/**
 * @param {string} text
 * @returns {Pick<CssTokenSnapshot, 'tokens' | 'hooks'>}
 */
export function parseCssTokens(text) {
  const parsed = JSON.parse(text);
  return { tokens: parsed.tokens ?? {}, hooks: parsed.hooks ?? [] };
}

/**
 * @param {Pick<CssTokenSnapshot, 'tokens' | 'hooks'>} snapshot
 * @returns {Map<string, string>} name -> comparable text
 */
function comparableEntries(snapshot) {
  return new Map([
    ...Object.entries(snapshot.tokens).map(
      ([name, entry]) =>
        /** @type {[string, string]} */ ([name, JSON.stringify(entry)]),
    ),
    ...snapshot.hooks.map(
      (name) => /** @type {[string, string]} */ ([name, 'hook']),
    ),
  ]);
}

/**
 * Names whose entry differs between the built package and the baseline.
 * A hook counts as a name without a value.
 *
 * @param {Pick<CssTokenSnapshot, 'tokens' | 'hooks'>} current
 * @param {Pick<CssTokenSnapshot, 'tokens' | 'hooks'>} baseline
 * @returns {{ added: string[], removed: string[], changed: string[] }}
 */
export function diffCssTokens(current, baseline) {
  const now = comparableEntries(current);
  const before = comparableEntries(baseline);
  const nowNames = [...now.keys()].toSorted(compareCodeUnits);
  return {
    added: nowNames.filter((name) => !before.has(name)),
    removed: [...before.keys()]
      .filter((name) => !now.has(name))
      .toSorted(compareCodeUnits),
    changed: nowNames.filter(
      (name) => before.has(name) && before.get(name) !== now.get(name),
    ),
  };
}
