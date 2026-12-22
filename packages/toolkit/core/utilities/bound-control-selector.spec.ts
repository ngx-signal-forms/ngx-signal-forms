import { describe, expect, it } from 'vitest';
import { BOUND_CONTROL_SELECTOR } from './bound-control-selector';

const firstMatch = (host: HTMLElement): Element | null =>
  host.querySelector(BOUND_CONTROL_SELECTOR);

describe('BOUND_CONTROL_SELECTOR', () => {
  const makeHost = (innerHtml: string): HTMLElement => {
    const host = document.createElement('div');
    host.innerHTML = innerHtml;
    return host;
  };

  it('finds a native input with an id', () => {
    const host = makeHost('<input id="email" type="email" />');
    const control = firstMatch(host);
    expect(control).toBeInstanceOf(HTMLInputElement);
    expect(control?.id).toBe('email');
  });

  it('finds a native textarea with an id', () => {
    const host = makeHost('<textarea id="bio"></textarea>');
    const control = firstMatch(host);
    expect(control?.tagName.toLowerCase()).toBe('textarea');
  });

  it('finds a native select with an id', () => {
    const host = makeHost('<select id="country"></select>');
    const control = firstMatch(host);
    expect(control?.tagName.toLowerCase()).toBe('select');
  });

  it('finds a button[type="button"] with an id', () => {
    const host = makeHost('<button type="button" id="toggle"></button>');
    const control = firstMatch(host);
    expect(control?.tagName.toLowerCase()).toBe('button');
  });

  it('finds a non-native combobox trigger with an id', () => {
    const host = makeHost(
      '<div id="framework" role="combobox" aria-expanded="false"></div>',
    );
    const control = firstMatch(host);
    expect(control?.id).toBe('framework');
  });

  it('ignores a submit/reset button even with an id (only type="button" matches)', () => {
    const host = makeHost('<button type="submit" id="submit-btn"></button>');
    expect(firstMatch(host)).toBeNull();
  });

  it('finds a custom element with a static formField attribute', () => {
    const host = makeHost(
      '<ngx-custom-control id="custom" formfield="true"></ngx-custom-control>',
    );
    // A `[formField]="tree.x"` binding renders no attribute, so this branch
    // only matches markup that writes `formField` as a plain attribute.
    // HTML attribute names match case-insensitively.
    const control = firstMatch(host);
    expect(control?.id).toBe('custom');
  });

  it('finds an element carrying [id][data-ngx-signal-form-control] (the stable semantics attribute)', () => {
    const host = makeHost(
      '<div id="wrapped-control" data-ngx-signal-form-control="text"></div>',
    );
    const control = firstMatch(host);
    expect(control?.id).toBe('wrapped-control');
  });

  it('returns null when nothing in the subtree matches', () => {
    const host = makeHost('<span>no control here</span>');
    expect(firstMatch(host)).toBeNull();
  });

  it('returns null for an id-less input (id is required by the selector)', () => {
    const host = makeHost('<input type="text" />');
    expect(firstMatch(host)).toBeNull();
  });

  it('returns the first match in document order, not necessarily the "real" control', () => {
    // Documents the caveat called out in the source: this is one
    // querySelector call, not a tiered resolution order. A `[prefix]`
    // decorative button with an id that happens to satisfy the selector can
    // win over the real control found later in the subtree.
    const host = makeHost(
      '<button type="button" id="decorative-prefix"></button>' +
        '<input id="real-control" type="text" />',
    );
    const control = firstMatch(host);
    expect(control?.id).toBe('decorative-prefix');
  });
});
