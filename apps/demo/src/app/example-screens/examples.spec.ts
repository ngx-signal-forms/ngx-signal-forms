import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { By } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DeferBlockState, TestBed } from '@angular/core/testing';
import { NgxSignalFormDebugger } from '@ngx-signal-forms/debugger';
import { describe, expect, it } from 'vitest';
import { appRoutes } from '../app.routes';
import { EXAMPLES, getLivePath, TOOLKIT_FEATURES } from '../examples';

const DOCS_DIR = resolve(import.meta.dirname, '../../../../../docs');

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap((nested) => stringsIn(nested));
}

/** Backticks come in pairs, with text between them. */
const CLOSED_CODE_MARKS = /^(?:[^`]*`[^`]+`)*[^`]*$/u;

async function open(url: string) {
  TestBed.configureTestingModule({
    providers: [provideRouter(appRoutes, withComponentInputBinding())],
  });
  const harness = await RouterTestingHarness.create(url);
  await harness.fixture.whenStable();
  const page = harness.routeNativeElement;
  if (!page) throw new Error(`No page at ${url}`);
  return { harness, page };
}

describe.each(EXAMPLES.map((example) => ({ title: example.title, example })))(
  'example: $title',
  ({ example }) => {
    it('fills in every content section, with closed code marks', () => {
      const { why, features, tryThis, howItsUsed } = example.content;
      for (const section of [why, features, tryThis, howItsUsed]) {
        expect(section).not.toHaveLength(0);
      }
      for (const text of stringsIn(example.content)) {
        expect(text.trim()).not.toBe('');
        expect(text).toMatch(CLOSED_CODE_MARKS);
      }
    });

    it('renders the overview', async () => {
      const { page } = await open(example.path);

      expect(page.querySelector('h1')).toHaveTextContent(example.title);
      expect(page.querySelectorAll('dt')).toHaveLength(
        example.content.features.length,
      );
    });

    it('renders the live example and gives the debugger a field tree', async () => {
      const { harness, page } = await open(getLivePath(example));

      expect(page.querySelector('h1')).toHaveTextContent(example.title);
      expect(page.querySelector('form')).toBeInTheDocument();
      if (!example.fieldTree) return;

      const [debuggerBlock] = await harness.fixture.getDeferBlocks();
      await debuggerBlock?.render(DeferBlockState.Complete);
      const debuggerElement = harness.fixture.debugElement.query(
        By.directive(NgxSignalFormDebugger),
      );
      const { formTree } =
        debuggerElement.componentInstance as NgxSignalFormDebugger;
      expect(formTree()).toBeTypeOf('function');
    });
  },
);

describe('toolkit features', () => {
  it.each(Object.values(TOOLKIT_FEATURES))(
    '$name links to a guide that exists',
    ({ name, docs }) => {
      expect(name).toMatch(CLOSED_CODE_MARKS);
      expect(existsSync(resolve(DOCS_DIR, docs.file))).toBe(true);
    },
  );
});
