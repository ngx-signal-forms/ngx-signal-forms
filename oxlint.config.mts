import { defineConfig, type OxlintOverride } from 'oxlint';

// NOTE: `options.typeAware` enables type-aware rules, which the `tsrs` package
// runs (see https://oxc.rs/docs/guide/usage/linter/type-aware). Several rules in this
// file — `no-unnecessary-condition`, `strict-void-return`,
// `no-unsafe-type-assertion`, `no-unnecessary-type-assertion`,
// `prefer-readonly`, `consistent-type-exports`,
// `no-unnecessary-type-parameters`, `consistent-return` — silently disappear
// if this option is turned off.
//
// `typeCheck` is intentionally NOT enabled: it surfaces raw TSC diagnostics
// (TS2322, TS2345, etc.) through oxlint for files that aren't in the build
// tsconfig. Type checking is tsc's responsibility; lint should be for lint
// rules. Leaving `typeCheck` on turns oxlint into a noisy second type checker.
//
// The file is `.mts` so Node loads it as an ES module directly. As
// `oxlint.config.ts` under a package.json without `"type": "module"`, Node
// warns (MODULE_TYPELESS_PACKAGE_JSON) and parses it twice on every run.
//
// Oxlint does not lint `.html` files or inline Angular templates (JS plugins
// cannot add parsers), so `@angular-eslint/eslint-plugin-template` rules
// have no effect here. The axe-based a11y specs cover templates instead.

/**
 * Toolkit entry points and the entries each one may import, in layer order.
 * ng-packagr fails the build on a cycle, but only after a full build. These
 * lists give the same answer at lint time, and they also stop an import that
 * is legal for ng-packagr but wrong for the design (for example `headless`
 * reaching up into `assistive`). Change a list only on purpose, with the
 * layer order in docs/PACKAGE_ARCHITECTURE.md.
 *
 * `root` is the public barrel `@ngx-signal-forms/toolkit`. Its one source
 * file is `packages/toolkit/index.ts`. Every other entry has its own folder.
 */
const toolkitEntryLayers = {
  core: [],
  root: ['core'],
  headless: ['root', 'core'],
  assistive: ['root', 'core', 'headless'],
  'form-field': ['root', 'core', 'headless', 'assistive'],
  vest: ['root'],
  testing: [],
} as const satisfies Record<string, readonly string[]>;

type ToolkitEntry = keyof typeof toolkitEntryLayers;

const isToolkitEntry = (name: string): name is ToolkitEntry =>
  Object.hasOwn(toolkitEntryLayers, name);

const toolkitEntries = Object.keys(toolkitEntryLayers).filter(isToolkitEntry);

/** The entries that have a folder below `packages/toolkit`. */
const toolkitEntryFolders = toolkitEntries.filter((entry) => entry !== 'root');

const toolkitEntrySpecifier = (entry: ToolkitEntry) =>
  entry === 'root'
    ? '@ngx-signal-forms/toolkit'
    : `@ngx-signal-forms/toolkit/${entry}`;

const toolkitEntryFiles = (entry: ToolkitEntry) =>
  entry === 'root'
    ? 'packages/toolkit/index.ts'
    : `packages/toolkit/${entry}/**/*.ts`;

/**
 * ADR-0006 and ADR-0007: every surface gets error and warning timing from
 * `createErrorVisibility()` and `createWarningVisibility()`. The pure rule
 * functions behind those two seams stay out of reach, so a surface cannot
 * grow its own copy of the timing logic again.
 */
const visibilitySeamMessage =
  'Use createErrorVisibility() or createWarningVisibility(). The pure timing rules stay behind those two seams (ADR-0006, ADR-0007).';

/**
 * A field tree mock that takes any record lets a spec pass against a shape
 * Angular never emits (#286). This stops one from coming back.
 */
const looseMockImport = {
  group: ['**/loose-mock-field-tree'],
  message:
    'Use createMockFieldTree() from core/utilities/testing/mock-field-tree, or a real form().',
};

/**
 * `no-restricted-imports` options for the shipped source of one toolkit
 * entry. One override holds the full list, because a later override replaces
 * the rule options of an earlier one instead of merging them.
 */
const entryImportRules = (entry: ToolkitEntry, { isSeam = false } = {}) => {
  const allowed: readonly string[] = toolkitEntryLayers[entry];
  const banned = toolkitEntries.filter(
    (other) => other !== entry && !allowed.includes(other),
  );
  const layerMessage = `The '${entry}' entry point may import only: ${allowed.length > 0 ? allowed.join(', ') : 'no other toolkit entry'}. See toolkitEntryLayers in oxlint.config.mts.`;

  return {
    paths: [
      ...banned.map((other) => ({
        name: toolkitEntrySpecifier(other),
        message: layerMessage,
      })),
      // Outside `core`, the timing rules are reachable only by name
      // through the `/core` barrel.
      ...(entry === 'core'
        ? []
        : [
            {
              name: toolkitEntrySpecifier('core'),
              importNames: ['shouldShowErrors', 'shouldShowWarnings'],
              message: visibilitySeamMessage,
            },
          ]),
    ],
    patterns: [
      {
        // A sibling entry is reached through its package name, never through
        // a relative path: ng-packagr builds each entry as its own bundle.
        // The root barrel sits one level up, so its sibling paths start at
        // `./`.
        group: toolkitEntryFolders
          .filter((other) => other !== entry)
          .map((other) =>
            entry === 'root' ? `./${other}/**` : `**/../${other}/**`,
          ),
        message:
          'Import a sibling toolkit entry through its `@ngx-signal-forms/toolkit/<entry>` name, not through a relative path.',
      },
      looseMockImport,
      // Inside `core`, they are reachable by file. Only a seam may read it.
      ...(entry === 'core' && !isSeam
        ? [
            {
              group: ['**/error-strategies'],
              message: visibilitySeamMessage,
            },
          ]
        : []),
    ],
  };
};

const toolkitTestFiles = [
  '**/*.spec.ts',
  '**/*.fixture.ts',
  'packages/toolkit/core/utilities/testing/**',
  'packages/toolkit/scripts/**',
];

const consumerCoreImport = {
  name: '@ngx-signal-forms/toolkit/core',
  message:
    "Use '@ngx-signal-forms/toolkit'. The /core entry point is a build-time-only secondary entry, stripped from the published exports map and unavailable to consumers.",
};

/**
 * Most conditions on a nullable string or boolean test ids, field names and
 * flags, where an empty or `false` value means the same as a missing one.
 *
 * The trade-off: config values differ. `requiredMarker: ''` and
 * `hideHintOnError: false` override a default and `undefined` does not, so
 * read them with `??`. With these options the rule does not report a
 * truthiness test on such a value.
 *
 * The rule still reports `any`, `unknown` and a nullable number. An override
 * that sets only the severity drops these options, so each one passes them
 * again.
 */
const strictBooleanOptions = {
  allowNullableBoolean: true,
  allowNullableString: true,
};

export default defineConfig({
  plugins: [
    'typescript',
    'unicorn',
    'oxc',
    'import',
    'promise',
    'node',
    'jsdoc',
    'vitest',
  ],
  categories: {
    correctness: 'error',
    suspicious: 'error',
    pedantic: 'warn',
    perf: 'warn',
    nursery: 'warn',
    // `style` intentionally off — oxfmt handles formatting concerns.
    // `restriction` intentionally off — opt into individual restriction
    // rules below (e.g. `no-explicit-any`) rather than enabling wholesale.
  },
  options: {
    typeAware: true,
    // Flag `oxlint-disable` comments that no longer suppress anything.
    reportUnusedDisableDirectives: 'warn',
  },
  env: {
    browser: true,
    node: true,
    es2024: true,
  },
  settings: {
    jsdoc: {
      // Tags that oxlint's JSDoc plugin doesn't recognize out of the box.
      // Self-mapping tells `jsdoc/check-tag-names` to treat them as known.
      // `remarks` and `packageDocumentation` are TSDoc standard tags.
      // `group` is the TypeDoc tag that sorts the public API into the
      // use-case sections of the entry-point READMEs; `group-tags.spec.ts`
      // enforces it (#360).
      tagNamePreference: {
        remarks: 'remarks',
        packageDocumentation: 'packageDocumentation',
        group: 'group',
      },
    },
  },
  globals: {
    ngDevMode: 'readonly',
  },
  ignorePatterns: [
    '.angular',
    '.nx',
    '.worktrees',
    '.agents',
    '.github/skills',
    '**/dist',
    '**/tmp',
    '**/node_modules',
    // Committed baseline snapshots of built `.d.ts` output (#514) — generated
    // files, not source to lint. Same reasoning as `**/dist` above.
    'packages/toolkit/api-reports',
    '**/vite.config.*.timestamp*',
    '**/vitest.config.*.timestamp*',
    '**/mockServiceWorker.js',
  ],
  rules: {
    // Opt-ins from the `restriction` category (kept off as a whole).
    // `no-explicit-any` has no hit in the repository, so it is an error: a
    // new `any` fails lint instead of joining the warning list.
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-non-null-assertion': 'warn',

    // Opt-ins from the `style` category (kept off as a whole because oxfmt
    // handles formatting — these are structural, not whitespace).
    '@typescript-eslint/prefer-readonly': 'warn',
    '@typescript-eslint/consistent-type-exports': 'warn',

    // Severity downgrades from `suspicious: error` → warn. These rules would
    // otherwise fire as errors via the category and block CI on warnings-tier
    // issues the team wants visible but not blocking.
    '@typescript-eslint/no-unsafe-type-assertion': 'warn',
    '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
    '@typescript-eslint/no-unnecessary-type-parameters': 'warn',
    '@typescript-eslint/no-unnecessary-template-expression': 'warn',
    '@typescript-eslint/consistent-return': 'warn',
    'no-shadow': 'warn',
    'unicorn/consistent-function-scoping': 'warn',

    // Warnings do not fail lint, and the pre-commit hook hides them, so a
    // rule that guards correctness must be an error to have an effect.
    'no-unused-vars': 'error',
    // `== null` is the one loose comparison in use: it tests null and
    // undefined together. Every other loose comparison is an error.
    eqeqeq: ['error', 'always', { null: 'ignore' }],
    '@typescript-eslint/no-misused-promises': 'error',

    // Every regex carries `u` (`v` needs ES2024; the demo build targets
    // ES2022). With `u` the parser rejects invalid escapes instead of reading
    // them as literal characters. No hit is left, so the rule is an error.
    'require-unicode-regexp': 'error',

    // Explicit severity + options (would otherwise be `error` via `suspicious`
    // without the `allowWithDecorator` escape hatch Angular needs).
    '@typescript-eslint/no-extraneous-class': [
      'error',
      { allowWithDecorator: true },
    ],

    // Pedantic/perf noise that never pays off in this codebase.
    // Disabling globally rather than per-file because these rules have no
    // context where they're valuable here (tests, Angular co-location of
    // classes, inline call-site comments, intentional sequential awaits,
    // file/function length limits that clash with library entrypoints).
    'max-lines': 'off',
    'max-lines-per-function': 'off',
    'max-classes-per-file': 'off',
    'no-inline-comments': 'off',
    'no-negated-condition': 'off',
    'no-await-in-loop': 'off',
    'import/max-dependencies': 'off',

    // `prefer-readonly-parameter-types` wants every parameter deeply
    // readonly. Angular types (`InjectionToken`, `Type`, `Signal`,
    // `FieldTree`) and the toolkit's config interfaces cannot be, so the rule
    // only produces noise.
    '@typescript-eslint/prefer-readonly-parameter-types': 'off',

    '@typescript-eslint/strict-boolean-expressions': [
      'warn',
      strictBooleanOptions,
    ],

    // `no-array-callback-reference` wants `errors.some((e) => isBlocking(e))`
    // for `errors.some(isBlocking)`. The shorter form is the house style for a
    // named predicate. The trade-off: TypeScript accepts a callback with an
    // optional extra parameter, so `['1', '2'].map(parseInt)` compiles and
    // passes the index as the radix. No rule reports that now.
    'unicorn/no-array-callback-reference': 'off',

    // `require-await` flags `async` callbacks without `await`. Signal Forms
    // types submit `action` as `(...) => Promise<TreeValidationResult>`, and
    // the rule's suggestion (drop `async`) breaks that contract.
    'require-await': 'off',
    '@typescript-eslint/require-await': 'off',

    // For a dynamic id, `prefer-query-selector` rewrites `getElementById(id)`
    // to `querySelector(`#${id}`)`, which throws or misses for ids that need
    // CSS escaping (Angular-generated ids can contain `.` or `:`).
    // `allowWithVariables` keeps `getElementById` for variables and still
    // flags literal ids, where `querySelector` is safe.
    'unicorn/prefer-query-selector': ['warn', { allowWithVariables: true }],

    // `prefer-dom-node-dataset` auto-rewrites `setAttribute('data-x', v)` to
    // `element.dataset.x = v`, which trips TS4111 under this repo's strict
    // `noPropertyAccessFromIndexSignature` tsconfig (DOMStringMap requires
    // bracket access). The rule is incompatible with strict TS dataset typing.
    'unicorn/prefer-dom-node-dataset': 'off',

    // `prefer-at` rewrites `arr[arr.length - 1]` → `arr.at(-1)`, which
    // widens the return type from `T` to `T | undefined`. Under strict TS
    // this breaks callers that expect the non-optional form. Safe-mode fix
    // is not actually safe for strictly-typed code.
    'unicorn/prefer-at': 'off',

    // `no-useless-undefined` removes explicit `undefined` defaults and
    // `return undefined` forms, but those are sometimes load-bearing — e.g.
    // Angular `input<T>(undefined)` defaults and callback signatures that
    // must return `undefined` rather than `void`.
    'unicorn/no-useless-undefined': 'off',

    // `prefer-nullish-coalescing` rewrites `a || b` → `a ?? b`, but for
    // strings the two differ: `'' || null` is `null`, `'' ?? null` is `''`.
    // We depend on the falsy-OR behavior in a few spots (e.g. treating
    // empty `id` attributes as "no value").
    '@typescript-eslint/prefer-nullish-coalescing': 'off',

    // `vitest/require-mock-type-parameters` wants `vi.mock<typeof Module>()`
    // type params on every mock call. Significant boilerplate with marginal
    // type safety gain; vitest infers mock shapes from the imported module.
    'vitest/require-mock-type-parameters': 'off',

    // `import/no-unassigned-import` flags side-effect imports like CSS,
    // polyfills, and test setup (`import 'zone.js'`, `import './styles.css'`).
    // These are load-bearing in Angular/Vitest and can't be rewritten.
    'import/no-unassigned-import': 'off',

    // Pedantic-category jsdoc rules that demand `@param`/`@returns` tags on
    // every function. This codebase intentionally uses narrative JSDoc
    // (description-first, no tags); the `check-*` rules still validate
    // any tags that *are* present. Disabling the `require-*` family keeps
    // pedantic: warn usable without flooding the signal with tag demands.
    'jsdoc/require-param': 'off',
    'jsdoc/require-param-type': 'off',
    'jsdoc/require-param-description': 'off',
    'jsdoc/require-returns': 'off',
    'jsdoc/require-returns-type': 'off',
    'jsdoc/require-returns-description': 'off',
    // TypeScript carries the types; JSDoc `{Type}` annotations would duplicate them.
    'jsdoc/require-yields-type': 'off',

    // Rules auto-enabled via category and therefore NOT listed here:
    //   - `strict-void-return` → via `pedantic: warn`
    //   - `no-unnecessary-condition`, `prefer-optional-chain` → via `nursery: warn`
    //   - `jsdoc/check-tag-names`, `vitest/no-focused-tests`,
    //     `vitest/no-disabled-tests` → via `correctness: error`
  },
  overrides: [
    {
      // Plain JavaScript tooling (scripts, hooks, configs). Without type
      // annotations every value is `any`, so the type-aware safety rules
      // report every line instead of real defects.
      files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
      rules: {
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        '@typescript-eslint/strict-boolean-expressions': 'off',
      },
    },
    {
      files: [
        '**/*.spec.ts',
        '**/*.spec.tsx',
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.spec.js',
        '**/*.test.js',
        // Shared test-only helpers, not specs themselves — same relaxed
        // rules apply (they exist purely to build spec fixtures).
        'packages/toolkit/core/utilities/testing/**/*.ts',
      ],
      globals: {
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        vi: 'readonly',
      },
      rules: {
        'unicorn/consistent-function-scoping': 'off',
        '@typescript-eslint/no-unnecessary-condition': 'off',
        // Most hits are validator callbacks in inline test forms, fallbacks such
        // as `?? []`, and null guards that throw.
        'vitest/no-conditional-in-test': 'off',
        // Opt-in from the `style` category.
        'vitest/no-import-node-test': 'error',
      },
    },
    {
      files: ['apps/*-e2e/**/*.ts'],
      rules: {
        'unicorn/consistent-function-scoping': 'off',
        '@typescript-eslint/no-unnecessary-condition': 'off',
      },
    },
    {
      // Specs that read computed styles parse CSS lengths such as `'16px'`.
      // `parseFloat` is correct there; `prefer-number-coercion`'s
      // `Number(...)` gives NaN. Source, page objects and configs keep the
      // rule, because they parse data, not CSS.
      files: ['**/*.browser.spec.ts', 'apps/*-e2e/src/**/*.spec.ts'],
      rules: {
        'unicorn/prefer-number-coercion': 'off',
      },
    },
    {
      /// Tools work with external nx types (ChangelogChange, NxReleaseConfig)
      /// that we cannot narrow without casts.
      files: ['tools/**/*.ts'],
      rules: {
        '@typescript-eslint/no-unsafe-type-assertion': 'off',
      },
    },
    {
      files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
      jsPlugins: ['@nx/eslint-plugin'],
      rules: {
        '@nx/enforce-module-boundaries': [
          'error',
          {
            enforceBuildableLibDependency: true,
            allow: [
              '^@ngx-signal-forms/toolkit/.*$',
              // Shared Playwright helpers (tools/a11y and tools/e2e), imported
              // by every e2e project. They are not Nx projects, so allow them
              // explicitly rather than tagging them.
              '^@ngx-signal-forms/(a11y|e2e)-testing$',
              // The demo's page list. The e2e suite visits every page in it.
              '^@ngx-signal-forms/demo-examples$',
            ],
            depConstraints: [
              // The published toolkit must never reach into demo-only code.
              // This is what keeps the design-system reference apps (#40)
              // from contaminating the toolkit bundle.
              // It must also stay design-system-free. Keep the banned list
              // in step with FORBIDDEN_PATTERNS in
              // tools/scripts/check-toolkit-peer-deps.mjs.
              {
                sourceTag: 'scope:lib',
                onlyDependOnLibsWithTags: ['scope:lib'],
                bannedExternalImports: [
                  '@angular/cdk',
                  '@angular/cdk/*',
                  '@angular/material',
                  '@angular/material/*',
                  '@angular/material-*',
                  'primeng',
                  'primeng/*',
                  'primeicons',
                  'primeicons/*',
                  '@primeuix/*',
                  '@primeng/*',
                  '@spartan-ng/*',
                ],
              },
              {
                sourceTag: 'scope:demo',
                onlyDependOnLibsWithTags: ['scope:lib', 'scope:demo'],
              },
              {
                sourceTag: 'type:lib',
                onlyDependOnLibsWithTags: ['type:lib'],
              },
              {
                sourceTag: 'type:app',
                onlyDependOnLibsWithTags: ['type:lib', 'type:app'],
              },
            ],
          },
        ],
      },
    },
    {
      files: ['apps/*/src/**/*.ts', 'packages/toolkit/**/*.ts'],
      excludeFiles: ['apps/*-e2e/**'],
      jsPlugins: ['@angular-eslint/eslint-plugin'],
      rules: {
        '@angular-eslint/contextual-lifecycle': 'error',
        '@angular-eslint/no-empty-lifecycle-method': 'error',
        '@angular-eslint/no-input-rename': 'error',
        '@angular-eslint/no-inputs-metadata-property': 'error',
        '@angular-eslint/no-output-native': 'error',
        '@angular-eslint/no-output-on-prefix': 'error',
        '@angular-eslint/no-output-rename': 'error',
        '@angular-eslint/no-outputs-metadata-property': 'error',
        '@angular-eslint/prefer-inject': 'error',
        // Angular 22 defaults to OnPush, so a component sets no strategy.
        '@angular-eslint/prefer-on-push-component-change-detection': [
          'error',
          { allowExplicitOnPush: false },
        ],
        '@angular-eslint/prefer-standalone': 'error',
        '@angular-eslint/use-pipe-transform-interface': 'error',
        '@angular-eslint/use-lifecycle-interface': 'warn',
      },
    },
    {
      // A naming rule, so it stays with the two apps that use the `ngx`
      // prefix. The PrimeNG and Spartan reference apps name their parts
      // after their design system (`prime-form-field`, `spartan-form-field`).
      files: ['apps/demo/src/**/*.ts', 'apps/demo-material/src/**/*.ts'],
      jsPlugins: ['@angular-eslint/eslint-plugin'],
      rules: {
        '@angular-eslint/directive-selector': [
          'error',
          { type: 'attribute', prefix: 'ngx', style: 'camelCase' },
        ],
        '@angular-eslint/component-selector': [
          'error',
          { type: 'element', prefix: 'ngx', style: 'kebab-case' },
        ],
      },
    },
    {
      files: ['packages/toolkit/**/*.ts'],
      jsPlugins: ['@angular-eslint/eslint-plugin'],
      rules: {
        '@angular-eslint/directive-selector': [
          'error',
          {
            type: 'attribute',
            prefix: ['ngxSignalForm', 'ngx'],
            style: 'camelCase',
          },
        ],
        '@angular-eslint/component-selector': [
          'error',
          {
            type: 'element',
            prefix: ['ngx-signal-form', 'ngx'],
            style: 'kebab-case',
          },
        ],
        // Opt-in from the `restriction` category: void tags such as
        // `@internal` take no text.
        'jsdoc/empty-tags': 'warn',
      },
    },
    {
      files: ['packages/toolkit/**/*.spec.ts'],
      jsPlugins: ['@angular-eslint/eslint-plugin'],
      rules: {
        '@angular-eslint/directive-selector': 'off',
        '@angular-eslint/component-selector': 'off',
      },
    },
    {
      // Demo and e2e code is what a consumer writes, so it gets the consumer
      // rule. `packages/demo/debugger` is the one internal reader of `/core`.
      files: ['apps/**/*.ts', 'packages/demo/**/*.ts'],
      excludeFiles: ['packages/demo/debugger/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [consumerCoreImport],
          },
        ],
      },
    },
    {
      // The shared `test` fails on console errors and toolkit dev warnings.
      files: ['apps/*-e2e/**/*.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              consumerCoreImport,
              {
                name: '@playwright/test',
                importNames: ['test'],
                message: "Import it from '@ngx-signal-forms/e2e-testing'.",
              },
            ],
          },
        ],
      },
    },
    {
      // Toolkit specs and test helpers. The entry-layer overrides below skip
      // them, so no later override replaces this one.
      files: [
        'packages/toolkit/**/*.spec.ts',
        'packages/toolkit/**/*.fixture.ts',
        'packages/toolkit/core/utilities/testing/**',
      ],
      rules: {
        'no-restricted-imports': ['error', { patterns: [looseMockImport] }],
        // No hit is left for the rules below, so a new one is an error (#834).
        // For an element, use requireElement() from
        // core/utilities/testing/require-element instead of `value!`.
        '@typescript-eslint/no-non-null-assertion': 'error',
        '@typescript-eslint/no-unnecessary-type-parameters': 'error',
        '@typescript-eslint/no-unsafe-argument': 'error',
        '@typescript-eslint/no-unsafe-assignment': 'error',
        '@typescript-eslint/no-unsafe-call': 'error',
        '@typescript-eslint/no-unsafe-member-access': 'error',
        '@typescript-eslint/no-unsafe-return': 'error',
        '@typescript-eslint/no-unsafe-type-assertion': 'error',
        '@typescript-eslint/strict-boolean-expressions': [
          'error',
          strictBooleanOptions,
        ],
        '@typescript-eslint/strict-void-return': 'error',
        'max-depth': 'error',
        'no-loop-func': 'error',
        'no-shadow': 'error',
        'unicorn/no-lonely-if': 'error',
        'unicorn/no-object-as-default-parameter': 'error',
      },
    },
    {
      // Toolkit release scripts. The rules on `any` stay off for plain
      // JavaScript, see the first override.
      files: ['packages/toolkit/scripts/**/*.mjs'],
      rules: {
        '@typescript-eslint/no-unnecessary-condition': 'error',
        '@typescript-eslint/no-unsafe-type-assertion': 'error',
      },
    },
    // Toolkit entry-point layers and the visibility seam. See
    // `toolkitEntryLayers` and `visibilitySeamMessage` above. Specs and test
    // helpers are exempt: a spec may render a higher layer to prove a
    // contract across surfaces.
    ...toolkitEntries.map((entry): OxlintOverride => ({
      files: [toolkitEntryFiles(entry)],
      excludeFiles: toolkitTestFiles,
      rules: {
        'no-restricted-imports': ['error', entryImportRules(entry)],
      },
    })),
    {
      // The two seams and the barrel are the only readers of the pure timing
      // rules. They keep the layer rule of `core`.
      files: [
        'packages/toolkit/core/utilities/create-error-visibility.ts',
        'packages/toolkit/core/utilities/create-warning-visibility.ts',
        'packages/toolkit/core/index.ts',
      ],
      rules: {
        'no-restricted-imports': [
          'error',
          entryImportRules('core', { isSeam: true }),
        ],
      },
    },
    {
      // `form-field-error.ts` resolves messages once through its
      // `NgxHeadlessErrorState` host directive; it must not call
      // `createErrorMessageSignal` directly. Keep the `assistive` layer rules.
      files: ['packages/toolkit/assistive/form-field-error.ts'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            ...entryImportRules('assistive'),
            paths: [
              ...entryImportRules('assistive').paths,
              {
                name: '@ngx-signal-forms/toolkit/headless',
                importNames: ['createErrorMessageSignal'],
                message:
                  'Read resolvedErrors and resolvedWarnings from the NgxHeadlessErrorState host directive instead of resolving messages twice.',
              },
            ],
          },
        ],
      },
    },
    {
      // Domain invariants enforced on jsdom specs (#840 items 1 and 2).
      files: ['**/*.spec.ts'],
      excludeFiles: ['**/*.browser.spec.ts', 'apps/*-e2e/**'],
      jsPlugins: ['./tools/oxlint/domain-invariants.mjs'],
      rules: {
        'domain-invariants/no-browser-layout-apis-in-jsdom-spec': 'error',
      },
    },
    {
      // An assertion on a DOM query checks content, not existence (#840 item 5).
      files: ['**/*.spec.ts', '**/*.fixture.ts'],
      jsPlugins: ['./tools/oxlint/domain-invariants.mjs'],
      rules: {
        'domain-invariants/no-truthy-dom-query-assertion': 'error',
      },
    },
    {
      // Specs must not read source files to assert on text (#840 item 2).
      // Script unit specs and the structural JSDoc `@group` AST checker are
      // exempt.
      files: ['**/*.spec.ts'],
      excludeFiles: [
        'packages/toolkit/scripts/**/*.spec.ts',
        'packages/toolkit/headless/src/group-tags.spec.ts',
      ],
      jsPlugins: ['./tools/oxlint/domain-invariants.mjs'],
      rules: {
        'domain-invariants/no-source-file-reads-in-spec': 'error',
      },
    },
    {
      // Toolkit component, service, dark-mode, and validation-error invariants
      // (#840 items 2 and 3). `edited-control.ts` and `create-unique-id.ts`
      // hold the only root services the toolkit allows.
      files: ['packages/toolkit/**/*.ts'],
      excludeFiles: toolkitTestFiles,
      jsPlugins: ['./tools/oxlint/domain-invariants.mjs'],
      rules: {
        'domain-invariants/no-legacy-dark-mode-trigger': 'error',
        'domain-invariants/no-validation-error-instanceof': 'error',
      },
    },
    {
      files: ['packages/toolkit/**/*.ts'],
      excludeFiles: [
        ...toolkitTestFiles,
        'packages/toolkit/core/services/edited-control.ts',
        'packages/toolkit/core/utilities/create-unique-id.ts',
      ],
      jsPlugins: ['./tools/oxlint/domain-invariants.mjs'],
      rules: {
        'domain-invariants/no-root-provided-service': 'error',
      },
    },
    {
      // Calendar-date code in the advanced demo uses Temporal.PlainDate
      // (#840 item 4). `navigation.feature.ts` stores an instant timestamp
      // (`lastSavedAt`), not a calendar date.
      files: ['apps/demo/src/app/05-advanced/**/*.ts'],
      excludeFiles: [
        '**/*.spec.ts',
        'apps/demo/src/app/05-advanced/advanced-wizard/stores/features/navigation.feature.ts',
      ],
      jsPlugins: ['./tools/oxlint/domain-invariants.mjs'],
      rules: {
        'domain-invariants/no-new-date-in-calendar-code': 'error',
      },
    },
    {
      // A non-null assertion in shipped or demo source hides a real
      // `undefined`. Toolkit specs get the error from the test override above.
      // Demo specs keep the warning.
      files: ['packages/**/*.ts', 'apps/*/src/**/*.ts', 'tools/**/*.ts'],
      excludeFiles: [...toolkitTestFiles, 'apps/*-e2e/**'],
      rules: {
        '@typescript-eslint/no-non-null-assertion': 'error',
      },
    },
    {
      // Shipped toolkit source has no hit left for these rules, so a new one
      // is an error (#834). The other projects follow, and then the severity
      // moves to `rules` above.
      files: ['packages/toolkit/**/*.ts'],
      excludeFiles: toolkitTestFiles,
      rules: {
        '@typescript-eslint/no-unnecessary-condition': 'error',
        '@typescript-eslint/no-unsafe-argument': 'error',
        '@typescript-eslint/no-unsafe-assignment': 'error',
        '@typescript-eslint/no-unsafe-call': 'error',
        '@typescript-eslint/no-unsafe-member-access': 'error',
        '@typescript-eslint/no-unsafe-return': 'error',
        '@typescript-eslint/no-unsafe-type-assertion': 'error',
        '@typescript-eslint/strict-boolean-expressions': [
          'error',
          strictBooleanOptions,
        ],
        'unicorn/consistent-function-scoping': 'error',
        'unicorn/prefer-dom-node-remove': 'error',
      },
    },
    {
      // The demo apps, demo libraries and e2e projects have no hit left for
      // these rules, specs included, so a new one is an error (#834).
      files: ['apps/**/*.ts', 'packages/demo/**/*.ts'],
      rules: {
        '@typescript-eslint/ban-types': 'error',
        '@typescript-eslint/consistent-return': 'error',
        '@typescript-eslint/no-non-null-assertion': 'error',
        '@typescript-eslint/no-unnecessary-type-assertion': 'error',
        '@typescript-eslint/no-unsafe-argument': 'error',
        '@typescript-eslint/no-unsafe-assignment': 'error',
        '@typescript-eslint/no-unsafe-call': 'error',
        '@typescript-eslint/no-unsafe-member-access': 'error',
        '@typescript-eslint/no-unsafe-return': 'error',
        '@typescript-eslint/no-unsafe-type-assertion': 'error',
        '@typescript-eslint/strict-boolean-expressions': [
          'error',
          strictBooleanOptions,
        ],
        'max-depth': 'error',
        'no-shadow': 'error',
      },
    },
    {
      // The same, for the two rules that specs turn off above.
      files: ['apps/**/*.ts', 'packages/demo/**/*.ts'],
      excludeFiles: ['apps/*-e2e/**', '**/*.spec.ts'],
      rules: {
        '@typescript-eslint/no-unnecessary-condition': 'error',
        'unicorn/consistent-function-scoping': 'error',
      },
    },
    {
      // Repository tools (#834). `console-guard.spec.ts` keeps the spec rules.
      files: ['tools/**/*.{ts,mts,js,mjs,cjs}'],
      excludeFiles: ['**/*.spec.ts'],
      rules: {
        '@typescript-eslint/no-confusing-void-expression': 'error',
        '@typescript-eslint/no-unnecessary-condition': 'error',
        'max-depth': 'error',
        'no-shadow': 'error',
        'oxc/no-accumulating-spread': 'error',
        'unicorn/consistent-function-scoping': 'error',
      },
    },
    {
      // Root config files (#834).
      files: [
        'commitlint.config.cjs',
        'lint-staged.config.mjs',
        'oxlint.config.mts',
        'vite.config.mts',
        'vitest.config.mts',
        'vitest.coverage.config.mts',
      ],
      rules: {
        '@typescript-eslint/no-unsafe-type-assertion': 'error',
      },
    },
    {
      files: ['apps/*-e2e/**/*.ts'],
      jsPlugins: ['eslint-plugin-playwright'],
      rules: {
        'playwright/no-focused-test': 'error',
        'playwright/no-skipped-test': 'warn',
        'playwright/valid-expect': 'error',
        'playwright/no-force-option': 'warn',
        'playwright/no-wait-for-timeout': 'warn',
        'playwright/prefer-web-first-assertions': 'warn',
      },
    },
    {
      // Generated by `nx g @spartan-ng/cli:ui` — these files mirror the
      // upstream Spartan helm sources verbatim. We deliberately do not
      // rewrite them to fit our local style; instead we relax the rules
      // that conflict with helm's conventions (underscore-prefixed private
      // signals, `cva` typing patterns, etc.).
      files: ['packages/demo/spartan-ui/**/*.ts'],
      rules: {
        'no-underscore-dangle': 'off',
        '@typescript-eslint/no-non-null-assertion': 'off',
        '@typescript-eslint/no-unsafe-type-assertion': 'off',
        '@typescript-eslint/no-unnecessary-condition': 'off',
        '@typescript-eslint/strict-void-return': 'off',
      },
    },
    {
      // In this vendored helper, `setupGlobalObserver` types `platformId` as
      // `Object` and nests its observer callback five blocks deep, and
      // `classes` reads an untyped `ElementRef`.
      files: ['packages/demo/spartan-ui/utils/src/lib/hlm.ts'],
      rules: {
        '@typescript-eslint/ban-types': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        'max-depth': 'off',
      },
    },
  ],
});
