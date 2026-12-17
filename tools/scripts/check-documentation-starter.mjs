import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { documentationStarter } from '../../packages/toolkit/scripts/documentation-starter.mjs';
import { compileComponents } from './compile-components.mjs';

const readme = await readFile(
  fileURLToPath(new URL('../../README.md', import.meta.url)),
  'utf8',
);

const { ok, output } = await compileComponents(
  { 'contact.ts': documentationStarter(readme) },
  submitInDom,
);
assert.ok(ok, `the README starter does not compile:\n${output}`);

/** Submits the compiled form with an invalid and a valid value. */
async function submitInDom(outDir) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
  });
  for (const key of [
    'window',
    'document',
    'Node',
    'HTMLElement',
    'Element',
    'Event',
  ]) {
    Object.defineProperty(globalThis, key, {
      value: dom.window[key],
      configurable: true,
    });
  }
  await import('@angular/compiler');
  const { TestBed } = await import('@angular/core/testing');
  const { BrowserTestingModule, platformBrowserTesting } =
    await import('@angular/platform-browser/testing');
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  const { ContactComponent } = await import(
    pathToFileURL(join(outDir, 'contact.js')).href
  );
  const fixture = TestBed.createComponent(ContactComponent);
  try {
    fixture.detectChanges();
    const formElement = fixture.nativeElement.querySelector('form');
    const input = fixture.nativeElement.querySelector('input');
    formElement.dispatchEvent(
      new dom.window.Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
    assert.equal(fixture.componentInstance.savedEmail(), '');
    assert.equal(fixture.componentInstance.contactForm.email().touched(), true);
    input.value = 'reader@example.com';
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    fixture.detectChanges();
    formElement.dispatchEvent(
      new dom.window.Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    assert.equal(fixture.componentInstance.savedEmail(), 'reader@example.com');
    assert.match(
      fixture.nativeElement.querySelector('p[role="status"]').textContent,
      /Saved: reader@example.com/u,
    );
    console.log(
      'Starter: strict Angular compilation and invalid/valid DOM submission passed.',
    );
  } finally {
    fixture.destroy();
    TestBed.resetTestingModule();
    dom.window.close();
  }
}
