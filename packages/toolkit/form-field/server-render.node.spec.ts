import { beforeAll, describe, expect, it } from 'vitest';
import { renderOnServer } from '../core/utilities/testing/render-on-server';

/** Returns the first opening tag that matches, such as `<input id="email">`. */
function openingTag(html: string, pattern: RegExp): string {
  const tag = pattern.exec(html)?.[0];
  if (tag === undefined) {
    throw new Error(`No tag matches ${String(pattern)} in:\n${html}`);
  }
  return tag;
}

/** Reads one attribute from an opening tag, or `null` when it is absent. */
function attribute(tag: string, name: string): string | null {
  return new RegExp(`\\s${name}="([^"]*)"`, 'u').exec(tag)?.[1] ?? null;
}

/**
 * Renders through `@angular/platform-server` in plain Node. There is no
 * global `document` or `window`, so code that reads one of them during
 * construction throws and fails the render.
 */
describe('server rendering', () => {
  let html = '';

  beforeAll(async () => {
    html = await renderOnServer('named');
  });

  it('renders without a global document or window', () => {
    expect('document' in globalThis).toBe(false);
    expect('window' in globalThis).toBe(false);
    expect(html).toContain('ng-server-context');
  });

  it('gives the hints and the error their ids', () => {
    const hintIds = [...html.matchAll(/<ngx-form-field-hint[^>]*>/gu)].map(
      ([tag]) => attribute(tag, 'id'),
    );
    expect(hintIds).toEqual([
      'email-hint',
      expect.stringMatching(/^hint-\d+$/u),
    ]);

    const alert = openingTag(html, /<div[^>]*role="alert"[^>]*>/u);
    expect(attribute(alert, 'id')).toBe('email-error');
    expect(html).toContain('Email is required');
  });

  it('sends the control without its ARIA', () => {
    const input = openingTag(html, /<input[^>]*>/u);
    expect(attribute(input, 'id')).toBe('email');
    // Current behavior, tracked in #985. Auto-ARIA writes these in a render
    // hook, and Angular runs no render hooks on a server. When that is fixed,
    // expect `aria-invalid="true"`, `aria-required="true"` and
    // `aria-describedby="email-hint email-error"`.
    expect(input).not.toMatch(/\saria-/u);
  });
});
