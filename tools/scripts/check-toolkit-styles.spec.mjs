import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { checkToolkitStyles } from './check-toolkit-styles.mjs';

function withToolkitFiles(files, run) {
  const root = mkdtempSync(join(tmpdir(), 'check-toolkit-styles-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const full = join(root, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
    return run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

void test('passes when styles use light-dark() and respect entry layers', () => {
  withToolkitFiles(
    {
      'packages/toolkit/assistive/error.css':
        ':host { color: light-dark(#991b1b, #fca5a5); }\n',
      'packages/toolkit/form-field/wrapper.css':
        ':host { border-color: light-dark(#ccc, #444); }\n',
    },
    (root) => {
      assert.deepEqual(checkToolkitStyles(root), []);
    },
  );
});

void test('fails on prefers-color-scheme and :host-context(.dark) in toolkit CSS', () => {
  withToolkitFiles(
    {
      'packages/toolkit/assistive/a.css':
        '@media (prefers-color-scheme: dark) { :host { color: white; } }\n',
      'packages/toolkit/form-field/b.css':
        ':host-context(.dark) .label { color: white; }\n',
    },
    (root) => {
      const errors = checkToolkitStyles(root);
      assert.equal(errors.length, 2);
      assert.match(errors[0], /^packages\/toolkit\/assistive\/a\.css:/u);
      assert.match(errors[1], /^packages\/toolkit\/form-field\/b\.css:/u);
    },
  );
});

void test('fails when assistive CSS references ../form-field/', () => {
  withToolkitFiles(
    {
      'packages/toolkit/assistive/a.css':
        "@import '../form-field/tokens.css';\n",
    },
    (root) => {
      const errors = checkToolkitStyles(root);
      assert.equal(errors.length, 1);
      assert.match(errors[0], /must not depend on form-field/u);
    },
  );
});

void test('detects wrapper state decisions in appearance styles, including nested rules', () => {
  const cases = [
    ':host { --_state-shadow: none; }',
    ':host(.ngx-signal-form-field-wrapper--invalid) label { color: red; }',
    '.ngx-signal-form-field-wrapper__content { &:hover { border-color: blue; } }',
    ':host:has(button[aria-disabled="true"]) { opacity: .6; }',
    ':host ::ng-deep [data-ngx-field-trigger="plain"]:focus-visible { outline: 2px solid blue; }',
    '@media (forced-colors: active) { .ngx-signal-form-field-wrapper__content { outline: none; } }',
  ];
  for (const css of cases) {
    withToolkitFiles(
      { 'packages/toolkit/form-field/form-field-wrapper.selection.css': css },
      (root) => {
        const errors = checkToolkitStyles(root);
        assert.equal(errors.length, 1, css);
        assert.match(errors[0], /belongs in form-field-wrapper\.state\.css/u);
      },
    );
  }
});

void test('allows resolver outputs, geometry, focus targets and independent controls', () => {
  withToolkitFiles(
    {
      'packages/toolkit/form-field/form-field-wrapper.state.css':
        ':host:hover { --_state-shadow: none; }',
      'packages/toolkit/form-field/form-field-wrapper.css': `
      :host .ngx-signal-form-field-wrapper__content { border-radius: 2px; outline: var(--_state-outline); }
      :host ::ng-deep .ngx-signal-form-field-wrapper__main input:focus-visible { outline: none; box-shadow: none; }
      :host ::ng-deep .ngx-signal-form-field-wrapper__main input:hover { border: 0; background-color: transparent; }
      :host ::ng-deep button[suffix]:hover { color: blue; }
    `,
    },
    (root) => {
      assert.deepEqual(checkToolkitStyles(root), []);
    },
  );
});

void test('rejects exemptions that a :has() condition or another stylesheet claims', () => {
  const cases = [
    [
      'form-field-wrapper.selection.css',
      '.ngx-signal-form-field-wrapper__content:hover { border: none; }',
    ],
    [
      'form-field-wrapper.selection.css',
      ':host:has([suffix]:hover) .ngx-signal-form-field-wrapper__content { border-color: blue; }',
    ],
    [
      'form-fieldset.css',
      ':host ::ng-deep .ngx-signal-form-field-wrapper--invalid { border-color: red; }',
    ],
    [
      'form-field-wrapper.css',
      ':host ::ng-deep .ngx-signal-form-field-wrapper__main input:hover { opacity: 0; }',
    ],
    [
      'form-field-wrapper.css',
      ':host ::ng-deep .ngx-signal-form-field-wrapper__main input:hover { color: transparent; }',
    ],
  ];
  for (const [file, css] of cases) {
    withToolkitFiles(
      { [`packages/toolkit/form-field/${file}`]: css },
      (root) => {
        const errors = checkToolkitStyles(root);
        assert.equal(errors.length, 1, css);
        assert.match(errors[0], /belongs in form-field-wrapper\.state\.css/u);
      },
    );
  }
});

void test('ignores interaction rules in other stylesheets that do not reach a wrapper', () => {
  withToolkitFiles(
    {
      'packages/toolkit/form-field/form-fieldset.css':
        ':host:hover { color: blue; }',
    },
    (root) => {
      assert.deepEqual(checkToolkitStyles(root), []);
    },
  );
});
