import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  checkDemoPrivateTokens,
  toolkitPrivateNames,
} from './check-demo-private-tokens.mjs';

const TOOLKIT = {
  'packages/toolkit/form-field/wrapper.css': [
    '/* --_comment-only is not a token */',
    ':host {',
    '  --_field-gap: var(--ngx-form-field-gap, 0.5rem);',
    '  color: var(--_tinted-surface-clr-text);',
    '}',
    '',
  ].join('\n'),
  'packages/toolkit/assistive/hint.ts': [
    "@Component({ selector: 'ngx-hint', styles: `",
    '  :host { --_hint-color: red; }',
    '` })',
    'export class Hint {}',
    '',
  ].join('\n'),
  'packages/toolkit/assistive/hint.spec.ts':
    "@Component({ styles: ':host { --_spec-only: 1px; }' })\n",
};

function withFiles(files, run) {
  const root = mkdtempSync(join(tmpdir(), 'check-demo-private-tokens-'));
  try {
    for (const [rel, content] of Object.entries({ ...TOOLKIT, ...files })) {
      const full = join(root, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
    return run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

void test('collects private names from toolkit CSS and inline component styles', () => {
  withFiles({}, (root) => {
    assert.deepEqual([...toolkitPrivateNames(root)].toSorted(), [
      '--_field-gap',
      '--_hint-color',
      '--_tinted-surface-clr-text',
    ]);
  });
});

void test('passes public tokens, demo-own private tokens and toolkit CSS', () => {
  withFiles(
    {
      'apps/demo/src/styles.scss':
        'ngx-form-field-wrapper { --ngx-form-field-gap: 1rem; }\n',
      'apps/demo/src/app/switch.ts':
        "@Component({ styles: ':host { --_switch-width: 36px; inline-size: var(--_switch-width); }' })\n",
      'apps/demo/src/app/page.html':
        '<div [style.--ngx-form-field-gap]="gap()"></div>\n',
    },
    (root) => {
      assert.deepEqual(checkDemoPrivateTokens(root), []);
    },
  );
});

void test('fails when a demo stylesheet reads a toolkit private token', () => {
  withFiles(
    {
      'apps/demo-material/src/styles.css':
        '.x {\n  gap: var(--_field-gap);\n}\n',
    },
    (root) => {
      assert.deepEqual(checkDemoPrivateTokens(root), [
        'apps/demo-material/src/styles.css:2:12: --_field-gap is a private token of the toolkit. Use a public --ngx-* token.',
      ]);
    },
  );
});

void test('fails when inline component styles set a toolkit private token', () => {
  withFiles(
    {
      'packages/demo/shared/src/card.ts':
        '@Component({\n  styles: `:host { --_hint-color: blue; }`,\n})\n',
    },
    (root) => {
      const errors = checkDemoPrivateTokens(root);
      assert.equal(errors.length, 1);
      assert.match(
        errors[0],
        /^packages\/demo\/shared\/src\/card\.ts:2:20: --_hint-color /u,
      );
    },
  );
});

void test('fails on a toolkit private token in a template or host style binding', () => {
  withFiles(
    {
      'apps/demo/src/app/page.html':
        '<p [style.--_tinted-surface-clr-text]="color"></p>\n',
      'apps/demo/src/app/widget.ts':
        "@Component({ host: { '[style.--_field-gap]': 'gap()' } })\n",
    },
    (root) => {
      const errors = checkDemoPrivateTokens(root);
      assert.equal(errors.length, 2);
      assert.match(
        errors[0],
        /^apps\/demo\/src\/app\/page\.html:1:11: --_tinted-surface-clr-text /u,
      );
      assert.match(
        errors[1],
        /^apps\/demo\/src\/app\/widget\.ts:1:30: --_field-gap /u,
      );
    },
  );
});

void test('does not count names from comments or spec files of the toolkit', () => {
  withFiles(
    {
      'apps/demo/src/styles.scss':
        '.x { --_comment-only: 1px; --_spec-only: 2px; }\n',
    },
    (root) => {
      assert.deepEqual(checkDemoPrivateTokens(root), []);
    },
  );
});
