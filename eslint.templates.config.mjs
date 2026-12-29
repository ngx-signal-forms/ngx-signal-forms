// Lints Angular templates, in `.html` files and inline in components.
//
// Oxlint lints the TypeScript. Its JS plugins cannot add a parser, so it
// cannot read a template. This config runs only the template rules, with
// ESLint and the Angular template parser:
//
//   pnpm exec eslint --config eslint.templates.config.mjs .
import templatePlugin from '@angular-eslint/eslint-plugin-template';
import templateParser from '@angular-eslint/template-parser';

// ESLint must parse a `.ts` file before the processor below can take the
// inline templates out of it. No rule here reads the TypeScript, so an empty
// program stands in for it and the config needs no TypeScript parser.
const emptyProgramParser = {
  meta: { name: 'empty-program', version: '1.0.0' },
  parseForESLint: () => ({
    ast: {
      type: 'Program',
      sourceType: 'module',
      body: [],
      comments: [],
      tokens: [],
      range: [0, 0],
      loc: { start: { line: 1, column: 0 }, end: { line: 1, column: 0 } },
    },
    visitorKeys: { Program: [] },
    scopeManager: null,
    services: {},
  }),
};

export default [
  {
    ignores: [
      '**/node_modules/**',
      'dist/**',
      'tmp/**',
      'coverage/**',
      '**/*.spec.ts',
      '**/*.d.ts',
      // The docs site is static HTML, not an Angular template.
      'docs/**',
      '**/index.html',
      '**/*.{js,mjs,cjs}',
    ],
  },
  {
    files: ['apps/*/src/**/*.ts', 'packages/**/*.ts'],
    languageOptions: { parser: emptyProgramParser },
    processor: templatePlugin.processors['extract-inline-html'],
  },
  {
    files: ['**/*.html'],
    languageOptions: { parser: templateParser },
    plugins: { '@angular-eslint/template': templatePlugin },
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
];
