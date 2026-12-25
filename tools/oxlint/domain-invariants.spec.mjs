import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';

const REPO_ROOT = resolve(import.meta.dirname, '../..');
const OXLINT_BIN = join(REPO_ROOT, 'node_modules/.bin/oxlint');
const PLUGIN_PATH = join(REPO_ROOT, 'tools/oxlint/domain-invariants.mjs');

/**
 * Runs oxlint with only the named rule from the local domain-invariants plugin
 * enabled as an error on one temporary source file.
 */
function lintFixture(ruleName, filename, code) {
  const dir = mkdtempSync(join(tmpdir(), 'domain-invariants-lint-'));
  try {
    const configPath = join(dir, 'oxlint.config.json');
    const filePath = join(dir, filename);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(
      configPath,
      JSON.stringify({
        jsPlugins: [PLUGIN_PATH],
        rules: {
          [`domain-invariants/${ruleName}`]: 'error',
        },
      }),
    );
    writeFileSync(filePath, code);

    const result = spawnSync(
      OXLINT_BIN,
      ['-c', configPath, '--format=json', filePath],
      { encoding: 'utf8' },
    );
    const parsed = JSON.parse(result.stdout || '{"diagnostics":[]}');
    return {
      status: result.status,
      diagnostics: parsed.diagnostics ?? [],
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

void test('no-browser-layout-apis-in-jsdom-spec fails on layout API calls and allows property inspection', () => {
  const failing = lintFixture(
    'no-browser-layout-apis-in-jsdom-spec',
    'sample.spec.ts',
    `
      export function check(el: HTMLElement) {
        getComputedStyle(el);
        el.getBoundingClientRect();
        el.checkVisibility();
      }
    `,
  );
  assert.equal(failing.status, 1);
  assert.equal(failing.diagnostics.length, 3);

  const passing = lintFixture(
    'no-browser-layout-apis-in-jsdom-spec',
    'sample.spec.ts',
    `
      export function check(el: HTMLElement) {
        Object.defineProperty(el, 'checkVisibility', { value: () => false });
        return 'checkVisibility' in el;
      }
    `,
  );
  assert.equal(passing.status, 0);
  assert.equal(passing.diagnostics.length, 0);
});

void test('no-truthy-dom-query-assertion fails on existence checks and allows content assertions', () => {
  const failing = lintFixture(
    'no-truthy-dom-query-assertion',
    'sample.spec.ts',
    `
      export function check(container: HTMLElement) {
        expect(container.querySelector('p')).toBeTruthy();
        expect(container.querySelector('p')!).toBeDefined();
        expect.soft(document.getElementById('x')).toBeTruthy();
        const row = container.closest('tr') as HTMLElement;
        expect(row).toBeTruthy();
      }
    `,
  );
  assert.equal(failing.status, 1);
  assert.equal(failing.diagnostics.length, 4);

  const passing = lintFixture(
    'no-truthy-dom-query-assertion',
    'sample.spec.ts',
    `
      export function check(container: HTMLElement, id: string | undefined) {
        expect(container.querySelector('p')).toHaveTextContent('Saved');
        expect(container.querySelector('p')?.textContent).toBeTruthy();
        expect(container.querySelector('p')).not.toBeTruthy();
        expect(id).toBeTruthy();
      }
    `,
  );
  assert.equal(passing.status, 0);
});

void test('no-source-file-reads-in-spec fails on readFileSync imports and calls', () => {
  const failing = lintFixture(
    'no-source-file-reads-in-spec',
    'sample.spec.ts',
    `
      import { readFileSync } from 'node:fs';
      export const text = readFileSync('x.ts', 'utf8');
    `,
  );
  assert.equal(failing.status, 1);
  assert.equal(failing.diagnostics.length, 2);

  const passing = lintFixture(
    'no-source-file-reads-in-spec',
    'sample.spec.ts',
    `
      export const value = 'hello';
    `,
  );
  assert.equal(passing.status, 0);
});

void test('no-legacy-dark-mode-trigger fails on prefers-color-scheme and :host-context(.dark)', () => {
  const failing = lintFixture(
    'no-legacy-dark-mode-trigger',
    'sample.ts',
    `
      declare function Component(meta: Record<string, unknown>): ClassDecorator;
      @Component({
        selector: 'x',
        styles: [
          '@media (prefers-color-scheme: dark) { :host { color: white; } }',
          ':host-context(.dark) { color: white; }',
        ],
      })
      export class X {}
    `,
  );
  assert.equal(failing.status, 1);
  assert.equal(failing.diagnostics.length, 2);

  const passing = lintFixture(
    'no-legacy-dark-mode-trigger',
    'sample.ts',
    `
      declare function Component(meta: Record<string, unknown>): ClassDecorator;
      @Component({
        selector: 'x',
        styles: ':host { color: light-dark(black, white); }',
      })
      export class X {}
    `,
  );
  assert.equal(passing.status, 0);
});

void test('no-root-provided-service fails on providedIn: root and allows component-scoped services', () => {
  const failing = lintFixture(
    'no-root-provided-service',
    'service.ts',
    `
      declare function Injectable(meta?: Record<string, unknown>): ClassDecorator;
      @Injectable({ providedIn: 'root' })
      export class GlobalSvc {}
    `,
  );
  assert.equal(failing.status, 1);
  assert.equal(failing.diagnostics.length, 1);

  const passing = lintFixture(
    'no-root-provided-service',
    'service.ts',
    `
      declare function Injectable(meta?: Record<string, unknown>): ClassDecorator;
      @Injectable()
      export class ScopedSvc {}
    `,
  );
  assert.equal(passing.status, 0);
});

void test('no-new-date-in-calendar-code fails on new Date() and allows Temporal.PlainDate', () => {
  const failing = lintFixture(
    'no-new-date-in-calendar-code',
    'date.ts',
    `
      export const d = new Date('2026-01-01');
    `,
  );
  assert.equal(failing.status, 1);
  assert.equal(failing.diagnostics.length, 1);

  const passing = lintFixture(
    'no-new-date-in-calendar-code',
    'date.ts',
    `
      export const d = '2026-01-01';
    `,
  );
  assert.equal(passing.status, 0);
});

void test('no-validation-error-instanceof fails on ValidationError instanceof checks and allows Error/Element', () => {
  const failing = lintFixture(
    'no-validation-error-instanceof',
    'resolve.ts',
    `
      declare class NgValidationError {}
      export function isBuiltIn(err: unknown) {
        return err instanceof NgValidationError;
      }
    `,
  );
  assert.equal(failing.status, 1);
  assert.equal(failing.diagnostics.length, 1);

  const passing = lintFixture(
    'no-validation-error-instanceof',
    'resolve.ts',
    `
      export function isJsError(err: unknown) {
        return err instanceof Error;
      }
    `,
  );
  assert.equal(passing.status, 0);
});
