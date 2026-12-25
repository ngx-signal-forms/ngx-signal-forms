// Local oxlint plugin that enforces repository domain invariants as AST rules.
// Rules live here rather than in prose so violations fail deterministically at
// lint time. See issue #840 and oxlint.config.mts.

const BROWSER_LAYOUT_APIS = new Set([
  'getComputedStyle',
  'getBoundingClientRect',
  'checkVisibility',
]);

const FS_SPECIFIERS = new Set([
  'node:fs',
  'fs',
  'node:fs/promises',
  'fs/promises',
]);
const FS_READ_NAMES = new Set(['readFileSync', 'readFile']);

const LEGACY_DARK_MODE_RE =
  /prefers-color-scheme|:host-context\(\s*[^)]*\.dark/u;

const DOM_QUERIES = new Set([
  'querySelector',
  'querySelectorAll',
  'getElementById',
  'closest',
]);
// `toBeDefined()` is worse than `toBeTruthy()` here: it also passes on `null`.
const EXISTENCE_ONLY_MATCHERS = new Set(['toBeTruthy', 'toBeDefined']);
const EXPRESSION_WRAPPERS = new Set([
  'ChainExpression',
  'ParenthesizedExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
]);

function unwrapExpression(node) {
  let current = node;
  while (current && EXPRESSION_WRAPPERS.has(current.type)) {
    current = current.expression;
  }
  return current;
}

function isDomQueryCall(node) {
  const call = unwrapExpression(node);
  if (call?.type !== 'CallExpression') return false;
  const { callee } = call;
  return (
    callee.type === 'MemberExpression' &&
    DOM_QUERIES.has(propertyName(callee.property, callee.computed))
  );
}

/** The `const` initializer of a name, looked up from the scope of `node`. */
function constInitializer(context, node) {
  for (
    let scope = context.sourceCode.getScope(node);
    scope;
    scope = scope.upper
  ) {
    const variable = scope.set.get(node.name);
    if (!variable) continue;
    const [definition] = variable.defs;
    return definition?.parent?.kind === 'const' ? definition.node.init : null;
  }
  return null;
}

/** True for `expect(x)` and `expect.soft(x)`. */
function isExpectCall(node) {
  if (node?.type !== 'CallExpression') return false;
  const { callee } = node;
  const target =
    callee.type === 'MemberExpression' &&
    propertyName(callee.property, callee.computed) === 'soft'
      ? callee.object
      : callee;
  return target.type === 'Identifier' && target.name === 'expect';
}

function propertyName(key, computed) {
  if (!key) return null;
  if (!computed && key.type === 'Identifier') return key.name;
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value;
  return null;
}

function staticStringValue(node) {
  if (!node) return null;
  if (node.type === 'Literal' && typeof node.value === 'string')
    return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis.map((q) => q.value.cooked ?? q.value.raw).join('');
  }
  return null;
}

function findDecoratorObject(node, decoratorName) {
  const expr = node.expression;
  if (expr?.type !== 'CallExpression') return null;
  if (
    expr.callee?.type !== 'Identifier' ||
    expr.callee.name !== decoratorName
  ) {
    return null;
  }
  const [arg] = expr.arguments ?? [];
  return arg?.type === 'ObjectExpression' ? arg : null;
}

function collectStyleStrings(node) {
  if (!node) return [];
  const text = staticStringValue(node);
  if (text !== null) return [{ node, text }];
  if (node.type === 'TemplateLiteral') {
    const combined = node.quasis
      .map((q) => q.value.cooked ?? q.value.raw)
      .join('');
    return [{ node, text: combined }];
  }
  if (node.type === 'ArrayExpression') {
    return node.elements.flatMap((el) => collectStyleStrings(el));
  }
  return [];
}

const plugin = {
  meta: {
    name: 'domain-invariants',
  },
  rules: {
    'no-browser-layout-apis-in-jsdom-spec': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow calling getComputedStyle, getBoundingClientRect, or checkVisibility outside *.browser.spec.ts.',
        },
        schema: [],
      },
      create(context) {
        return {
          CallExpression(node) {
            const { callee } = node;
            if (
              callee.type === 'Identifier' &&
              BROWSER_LAYOUT_APIS.has(callee.name)
            ) {
              context.report({
                node,
                message: `Call ${callee.name}() only in a *.browser.spec.ts file. jsdom has no layout or computed CSS.`,
              });
              return;
            }
            if (callee.type === 'MemberExpression') {
              const name = propertyName(callee.property, callee.computed);
              if (name && BROWSER_LAYOUT_APIS.has(name)) {
                context.report({
                  node,
                  message: `Call ${name}() only in a *.browser.spec.ts file. jsdom has no layout or computed CSS.`,
                });
              }
            }
          },
        };
      },
    },

    'no-source-file-reads-in-spec': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow reading source files via readFileSync/readFile in specs.',
        },
        schema: [],
      },
      create(context) {
        const message =
          'Do not read source files in a spec to assert on their text. Enforce the rule in oxlint or a workspace check instead.';
        return {
          ImportDeclaration(node) {
            if (!FS_SPECIFIERS.has(node.source?.value)) return;
            for (const specifier of node.specifiers ?? []) {
              if (
                specifier.type === 'ImportSpecifier' &&
                FS_READ_NAMES.has(specifier.imported?.name)
              ) {
                context.report({ node: specifier, message });
              }
            }
          },
          CallExpression(node) {
            const { callee } = node;
            if (
              callee.type === 'Identifier' &&
              FS_READ_NAMES.has(callee.name)
            ) {
              context.report({ node, message });
              return;
            }
            if (callee.type === 'MemberExpression') {
              const name = propertyName(callee.property, callee.computed);
              if (name && FS_READ_NAMES.has(name)) {
                context.report({ node, message });
              }
            }
          },
        };
      },
    },

    'no-truthy-dom-query-assertion': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow toBeTruthy() and toBeDefined() on the result of a DOM query.',
        },
        schema: [],
      },
      create(context) {
        return {
          CallExpression(node) {
            const { callee } = node;
            if (callee.type !== 'MemberExpression') return;
            const matcher = propertyName(callee.property, callee.computed);
            if (!EXISTENCE_ONLY_MATCHERS.has(matcher)) return;
            // `callee.object` is the `expect()` call itself, so a negated
            // assertion (`expect(x).not.toBeTruthy()`) does not match.
            if (!isExpectCall(callee.object)) return;
            let subject = unwrapExpression(callee.object.arguments[0]);
            if (subject?.type === 'Identifier') {
              subject = constInitializer(context, subject);
            }
            if (!isDomQueryCall(subject)) return;
            context.report({
              node,
              message: `${matcher}() on a DOM query proves only that an element exists. Find it with getByRole, or assert on its content or attributes.`,
            });
          },
        };
      },
    },

    'no-legacy-dark-mode-trigger': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow prefers-color-scheme and :host-context(.dark) in inline @Component styles.',
        },
        schema: [],
      },
      create(context) {
        return {
          Decorator(node) {
            const obj = findDecoratorObject(node, 'Component');
            if (!obj) return;
            for (const prop of obj.properties) {
              if (
                prop.type === 'Property' &&
                propertyName(prop.key, prop.computed) === 'styles'
              ) {
                for (const entry of collectStyleStrings(prop.value)) {
                  if (LEGACY_DARK_MODE_RE.test(entry.text)) {
                    context.report({
                      node: entry.node,
                      message:
                        'Use color-scheme and light-dark() for dark mode, not prefers-color-scheme or :host-context(.dark).',
                    });
                  }
                }
              }
            }
          },
        };
      },
    },

    'no-root-provided-service': {
      meta: {
        type: 'problem',
        docs: {
          description:
            "Disallow new providedIn: 'root' services in packages/toolkit outside the allowlist.",
        },
        schema: [],
      },
      create(context) {
        return {
          Decorator(node) {
            const obj = findDecoratorObject(node, 'Injectable');
            if (!obj) return;
            for (const prop of obj.properties) {
              if (
                prop.type === 'Property' &&
                propertyName(prop.key, prop.computed) === 'providedIn' &&
                staticStringValue(prop.value) === 'root'
              ) {
                context.report({
                  node: prop,
                  message:
                    "Do not add a providedIn: 'root' service in packages/toolkit. Scope state per form or allowlist an explicit exception in oxlint.config.mts.",
                });
              }
            }
          },
        };
      },
    },

    'no-new-date-in-calendar-code': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow new Date() in calendar-date demo code; use Temporal.PlainDate.',
        },
        schema: [],
      },
      create(context) {
        return {
          NewExpression(node) {
            const { callee } = node;
            const isDateCtor =
              (callee.type === 'Identifier' && callee.name === 'Date') ||
              (callee.type === 'MemberExpression' &&
                propertyName(callee.property, callee.computed) === 'Date');
            if (isDateCtor) {
              context.report({
                node,
                message:
                  'Use Temporal.PlainDate instead of new Date() for calendar dates in apps/demo/src/app/05-advanced.',
              });
            }
          },
        };
      },
    },

    'no-validation-error-instanceof': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow narrowing Angular validation errors with instanceof; check their public kind property instead.',
        },
        schema: [],
      },
      create(context) {
        return {
          BinaryExpression(node) {
            if (node.operator !== 'instanceof') return;
            const rhs =
              node.right.type === 'Identifier'
                ? node.right.name
                : node.right.type === 'MemberExpression'
                  ? propertyName(node.right.property, node.right.computed)
                  : null;
            if (rhs?.endsWith('ValidationError')) {
              context.report({
                node,
                message:
                  'Narrow validation errors by their public `kind` property, not with `instanceof`.',
              });
            }
          },
        };
      },
    },
  },
};

export default plugin;
