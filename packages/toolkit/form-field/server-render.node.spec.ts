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

  it.each(['named', 'derived'] as const)(
    'links the %s field to its hint and error',
    async (host) => {
      const markup = host === 'named' ? html : await renderOnServer(host);
      const input = openingTag(markup, /<input[^>]*>/u);
      expect(attribute(input, 'id')).toBe('email');
      expect(attribute(input, 'aria-invalid')).toBe('true');
      expect(attribute(input, 'aria-required')).toBe('true');
      expect(attribute(input, 'aria-describedby')).toBe(
        'email-hint email-error',
      );
      expect(
        attribute(openingTag(markup, /<ngx-form-field-hint[^>]*>/u), 'id'),
      ).toBe('email-hint');
      expect(
        attribute(openingTag(markup, /<div[^>]*role="alert"[^>]*>/u), 'id'),
      ).toBe('email-error');
    },
  );
});
