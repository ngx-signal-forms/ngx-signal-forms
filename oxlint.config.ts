import { defineConfig } from 'oxlint';

// NOTE: `options.typeAware` enables type-aware rules, which the `tsrs` package
// runs (see https://oxc.rs/docs/guide/usage/linter/type-aware). Several rules in this
// file — `no-unnecessary-condition`, `strict-void-return`,
// `no-unsafe-type-assertion`, `no-unnecessary-type-assertion`,
// `prefer-readonly`, `prefer-readonly-parameter-types`,
// `consistent-type-exports`, `no-unnecessary-type-parameters`,
// `consistent-return` — silently disappear if this option is turned off.
//
// `typeCheck` is intentionally NOT enabled: it surfaces raw TSC diagnostics
// (TS2322, TS2345, etc.) through oxlint for files that aren't in the build
// tsconfig. Type checking is tsc's responsibility; lint should be for lint
// rules. Leaving `typeCheck` on turns oxlint into a noisy second type checker.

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

const toolkitEntries = Object.keys(toolkitEntryLayers) as ToolkitEntry[];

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
 * `no-restricted-imports` options for the shipped source of one toolkit
 * entry. One override holds the full list, because a later override replaces
 * the rule options of an earlier one instead of merging them.
 */
const entryImportRules = (entry: ToolkitEntry, { isSeam = false } = {}) => {
  const allowed: readonly string[] = toolkitEntryLayers[entry];
  const banned = toolkitEntries.filter(
    (other) => other !== entry && !allowed.includes(other),
  );
  const layerMessage = `The '${entry}' entry point may import only: ${allowed.length > 0 ? allowed.join(', ') : 'no other toolkit entry'}. See toolkitEntryLayers in oxlint.config.ts.`;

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
  },
  env: {
    browser: true,
    node: true,
    es2024: true,
  },
  settings: {
    jsdoc: {
      // TSDoc standard tags that oxlint's JSDoc plugin doesn't recognize
      // out of the box. Self-mapping tells `jsdoc/check-tag-names` to treat
      // them as known, so we can keep using TSDoc conventions in public
      // API comments without the rule complaining.
      tagNamePreference: {
        remarks: 'remarks',
        packageDocumentation: 'packageDocumentation',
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
    '@typescript-eslint/no-require-imports': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/no-var-requires': 'off',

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

    // The `u` flag changes nothing for the ASCII patterns in this
    // repository, and the rule produced a fifth of all warnings.
    'require-unicode-regexp': 'off',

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
    // (description-first, no tags); the `check-*` rules below still validate
    // any tags that *are* present. Disabling the `require-*` family keeps
    // pedantic: warn usable without flooding the signal with tag demands.
    'jsdoc/require-param': 'off',
    'jsdoc/require-param-type': 'off',
    'jsdoc/require-param-description': 'off',
    'jsdoc/require-returns': 'off',
    'jsdoc/require-returns-type': 'off',
    'jsdoc/require-returns-description': 'off',

    // Rules auto-enabled via category and therefore NOT listed here:
    //   - `prefer-readonly-parameter-types`, `strict-void-return` → via `pedantic: warn`
    //   - `no-unnecessary-condition`, `prefer-optional-chain` → via `nursery: warn`
  },
  overrides: [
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
        '@typescript-eslint/prefer-readonly-parameter-types': 'off',
        '@typescript-eslint/no-unnecessary-condition': 'off',
        'vitest/no-conditional-tests': 'warn',
        'vitest/no-import-node-test': 'error',
        'vitest/require-local-test-context-for-concurrent-snapshots': 'error',
        // A focused/disabled test that reaches main silently drops coverage
        // (`.only` skips every other test in the file; `.skip` skips itself).
        // No specs currently use either — the deliberate exceptions are
        // `.skipIf` (dev-mode-only gates) and `.fails` (issue #550's known-
        // failure twins), neither of which these two rules flag.
        'vitest/no-focused-tests': 'error',
        'vitest/no-disabled-tests': 'error',
      },
    },
    {
      files: ['apps/*-e2e/**/*.ts'],
      rules: {
        'unicorn/consistent-function-scoping': 'off',
        '@typescript-eslint/prefer-readonly-parameter-types': 'off',
        '@typescript-eslint/no-unnecessary-condition': 'off',
      },
    },
    {
      // Every demo app, present and future. `apps/*-e2e` has its own block.
      files: ['apps/*/src/**/*.ts', 'packages/demo/**/*.ts'],
      rules: {
        '@typescript-eslint/prefer-readonly-parameter-types': 'off',
      },
    },
    {
      /// Tools work with external nx types (ChangelogChange, NxReleaseConfig)
      /// whose array properties cannot be made deeply readonly without modifying
      /// the upstream declarations. Disabling the rule here is intentional.
      files: ['tools/**/*.ts'],
      rules: {
        '@typescript-eslint/prefer-readonly-parameter-types': 'off',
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
              // Shared Playwright a11y scan helper (tools/a11y), imported by
              // every e2e project's accessibility.spec.ts. Not an Nx project,
              // so allow it explicitly rather than tagging it.
              '^@ngx-signal-forms/a11y-testing$',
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
            paths: [
              {
                name: '@ngx-signal-forms/toolkit/core',
                message:
                  "Use '@ngx-signal-forms/toolkit'. The /core entry point is a build-time-only secondary entry, stripped from the published exports map and unavailable to consumers.",
              },
            ],
          },
        ],
      },
    },
    // Toolkit entry-point layers and the visibility seam. See
    // `toolkitEntryLayers` and `visibilitySeamMessage` above. Specs and test
    // helpers are exempt: a spec may render a higher layer to prove a
    // contract across surfaces.
    ...toolkitEntries.map((entry) => ({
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
      // A non-null assertion in shipped or demo source hides a real
      // `undefined`. Specs keep the warning: a failed assumption there fails
      // the test, not a user.
      files: ['packages/**/*.ts', 'apps/*/src/**/*.ts', 'tools/**/*.ts'],
      excludeFiles: [...toolkitTestFiles, 'apps/*-e2e/**'],
      rules: {
        '@typescript-eslint/no-non-null-assertion': 'error',
      },
    },
    {
      files: ['**/*.html'],
      jsPlugins: ['@angular-eslint/eslint-plugin-template'],
      rules: {
        '@angular-eslint/template/banana-in-box': 'error',
        '@angular-eslint/template/eqeqeq': 'error',
        '@angular-eslint/template/no-negated-async': 'error',
        '@angular-eslint/template/prefer-control-flow': 'error',
        '@angular-eslint/template/alt-text': 'error',
        '@angular-eslint/template/click-events-have-key-events': 'error',
        '@angular-eslint/template/elements-content': 'error',
        '@angular-eslint/template/interactive-supports-focus': 'error',
        '@angular-eslint/template/label-has-associated-control': 'error',
        '@angular-eslint/template/mouse-events-have-key-events': 'error',
        '@angular-eslint/template/no-autofocus': 'error',
        '@angular-eslint/template/no-distracting-elements': 'error',
        '@angular-eslint/template/role-has-required-aria': 'error',
        '@angular-eslint/template/table-scope': 'error',
        '@angular-eslint/template/valid-aria': 'error',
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
      files: ['packages/toolkit/**/*.ts'],
      rules: {
        'jsdoc/check-tag-names': 'warn',
        'jsdoc/check-property-names': 'warn',
        'jsdoc/empty-tags': 'warn',
        'jsdoc/no-defaults': 'warn',
        'jsdoc/require-param-name': 'warn',
        'jsdoc/require-property-name': 'warn',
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
        '@typescript-eslint/prefer-readonly-parameter-types': 'off',
        '@typescript-eslint/strict-void-return': 'off',
      },
    },
  ],
});
