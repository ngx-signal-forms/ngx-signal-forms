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
    (root) => assert.deepEqual(checkToolkitStyles(root), []),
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
