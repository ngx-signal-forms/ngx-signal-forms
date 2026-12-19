import { describe, expect, it } from 'vitest';
import {
  buildCssTokenSnapshotFromScopes,
  classifyCustomProperty,
  componentStyleScopes,
  diffCssTokens,
  normalizeCssValue,
  parseCssTokens,
  serializeCssTokens,
} from './css-tokens.mjs';

// The CSS token report of `check-published-package.mjs` (#841). These specs
// feed CSS to the pure functions. `check-published-package.spec.ts` runs the
// CLI against a fixture build.

const snapshot = (...css: string[]) =>
  buildCssTokenSnapshotFromScopes([{ name: 'ngx-test', css }]);

describe('classifyCustomProperty', () => {
  it('splits names into public, private, hook and unclassified', () => {
    expect(classifyCustomProperty('--ngx-form-field-gap')).toBe('public');
    expect(classifyCustomProperty('--ngx-signal-form-error-color')).toBe(
      'public',
    );
    expect(classifyCustomProperty('--_field-gap')).toBe('private');
    expect(classifyCustomProperty('--ngx-form-field-hint-display')).toBe(
      'hook',
    );
    expect(classifyCustomProperty('--brand-color')).toBe('unclassified');
  });
});

describe('buildCssTokenSnapshotFromScopes', () => {
  it('records the fallback of a public read and leaves private tokens out', () => {
    const result = snapshot(
      ':host{--_gap: .5rem}.a{gap: var(--ngx-form-field-gap, 1rem);margin: var(--_gap)}',
    );
    expect(result.tokens).toEqual({
      '--ngx-form-field-gap': { default: '1rem' },
    });
    expect(result.unclassified).toEqual([]);
  });

  it('replaces a private reference with its :host value, so a changed private default shows', () => {
    const css = (value: string) =>
      `:host{--_radius: ${value}}.a{border-radius: var(--ngx-form-field-radius, var(--_radius))}`;
    expect(snapshot(css('.25rem')).tokens['--ngx-form-field-radius']).toEqual({
      default: '.25rem',
    });
    expect(snapshot(css('.5rem')).tokens['--ngx-form-field-radius']).toEqual({
      default: '.5rem',
    });
  });

  it('takes the cascade winner among :host declarations and ignores variants', () => {
    const result = snapshot(
      ':host{--_a: 1px}',
      ':host{--_a: 2px}:host(.plain){--_a: 9px}@media (forced-colors: active){:host{--_a: 8px}}',
      ':host{--_b: 3px !important}:host{--_b: 4px}',
      '.x{width: var(--ngx-a, var(--_a));height: var(--ngx-b, var(--_b))}',
    );
    expect(result.tokens['--ngx-a']).toEqual({ default: '2px' });
    expect(result.tokens['--ngx-b']).toEqual({ default: '3px' });
  });

  it('uses a variant-only private value when every declaration agrees, and keeps var() when they do not', () => {
    const result = snapshot(
      ':host(.panel){--_bg: red}:host(.panel.dense){--_bg: red}',
      ':host(.a){--_pad: 1px}:host(.b){--_pad: 2px}',
      '.x{background: var(--ngx-bg, var(--_bg));padding: var(--ngx-pad, var(--_pad, 0))}',
    );
    expect(result.tokens['--ngx-bg']).toEqual({ default: 'red' });
    expect(result.tokens['--ngx-pad']).toEqual({ default: 'var(--_pad, 0)' });
  });

  it('records each distinct default once, null for a read without a fallback, and sorts them', () => {
    const result = snapshot(
      '.a{gap: var(--ngx-gap, 2rem)}.b{gap: var(--ngx-gap, 1rem)}.c{gap: var(--ngx-gap, 1rem)}.d{gap: var(--ngx-gap)}',
      '.e{color: var(--ngx-color, red)}.f{outline-color: var(--ngx-color,  red )}',
    );
    expect(result.tokens['--ngx-gap']).toEqual({
      default: [null, '1rem', '2rem'],
    });
    expect(result.tokens['--ngx-color']).toEqual({ default: 'red' });
  });

  it('records both tokens of a nested fallback', () => {
    const result = snapshot(
      '.a{font-size: var(--ngx-hint-font-size, var(--ngx-feedback-font-size, .75rem))}',
    );
    expect(result.tokens).toEqual({
      '--ngx-feedback-font-size': { default: '.75rem' },
      '--ngx-hint-font-size': {
        default: 'var(--ngx-feedback-font-size, .75rem)',
      },
    });
  });

  it('records @property initial values and toolkit declarations with their context', () => {
    const result = buildCssTokenSnapshotFromScopes([
      {
        name: 'ngx-wrapper',
        css: [
          '@property --ngx-ring-opacity{syntax: "<percentage>"; inherits: true; initial-value: 25%;}',
          ':host{--ngx-pad: 1rem}@media (prefers-contrast: more){:host(.plain) .row{--ngx-pad: 0}}',
        ],
      },
      { name: 'ngx-fieldset', css: [':host{--ngx-pad: 2rem}'] },
    ]);
    expect(result.tokens).toEqual({
      '--ngx-pad': {
        set: {
          'ngx-fieldset :host': '2rem',
          'ngx-wrapper :host': '1rem',
          'ngx-wrapper @media (prefers-contrast: more) :host(.plain) .row': '0',
        },
      },
      '--ngx-ring-opacity': { initial: '25%' },
    });
  });

  it('records a coordination hook by name only', () => {
    const result = snapshot(
      ':host(.hide){--ngx-form-field-hint-display: none}.h{display: var(--ngx-form-field-hint-display, block)}',
    );
    expect(result.tokens).toEqual({});
    expect(result.hooks).toEqual(['--ngx-form-field-hint-display']);
  });

  it('reports a name without a known prefix, also in an at-rule condition', () => {
    const result = snapshot(
      '.a{color: var(--brand, red)}@container style(--layout: wide){.b{--ngx-c: 1px}}',
    );
    expect(result.unclassified).toEqual(['--brand', '--layout']);
  });

  it('ignores var() inside comments and strings', () => {
    const result = snapshot(
      '/* var(--ngx-old, 1px) */.a{content: "var(--ngx-text, 1px)";gap: var(--ngx-gap, 1px)}',
    );
    expect(Object.keys(result.tokens)).toEqual(['--ngx-gap']);
  });
});

describe('normalizeCssValue', () => {
  it('collapses white space outside strings', () => {
    expect(normalizeCssValue('var( --_x )')).toBe('var(--_x)');
    expect(normalizeCssValue('light-dark( #fff ,\n  #000 )')).toBe(
      'light-dark(#fff, #000)',
    );
    expect(normalizeCssValue(' calc( 1px + ( 2px * 3 ) ) ')).toBe(
      'calc(1px + (2px * 3))',
    );
    expect(normalizeCssValue('url( "a  b" )')).toBe('url("a  b")');
  });
});

describe('componentStyleScopes', () => {
  it('reads the selector and styles of each ɵɵngDeclareComponent call', () => {
    const source = [
      'class A {}',
      'A.ɵcmp = i0.ɵɵngDeclareComponent({ minVersion: "14.0.0", type: A, selector: "ngx-a", styles: [":host{--ngx-a: 1px}\\n", `.b{}`] });',
      'B.ɵcmp = i0.ɵɵngDeclareComponent({ type: B, selector: "ngx-b", template: "" });',
    ].join('\n');
    expect(componentStyleScopes(source, 'fesm2022/a.mjs')).toEqual([
      { name: 'ngx-a', css: [':host{--ngx-a: 1px}\n', '.b{}'] },
    ]);
  });

  it('throws on styles that are not string literals', () => {
    const source =
      'A.ɵcmp = i0.ɵɵngDeclareComponent({ selector: "ngx-a", styles: [css] });';
    expect(() => componentStyleScopes(source, 'a.mjs')).toThrow(
      /expected a string literal/u,
    );
  });
});

describe('serializeCssTokens + diffCssTokens', () => {
  it('writes the same text for the same CSS in a different order', () => {
    const one = snapshot('.a{a: var(--ngx-b, 1px)}.b{b: var(--ngx-a, 2px)}');
    const two = snapshot('.b{b: var(--ngx-a, 2px)}.a{a: var(--ngx-b, 1px)}');
    expect(serializeCssTokens(one)).toBe(serializeCssTokens(two));
    expect(parseCssTokens(serializeCssTokens(one))).toEqual({
      tokens: one.tokens,
      hooks: one.hooks,
    });
  });

  it('reports added, removed and changed tokens and hooks', () => {
    const baseline = {
      tokens: { '--ngx-a': { default: '1px' }, '--ngx-gone': { default: '0' } },
      hooks: ['--ngx-form-field-hint-display'],
    };
    const current = {
      tokens: { '--ngx-a': { default: '2px' }, '--ngx-new': { default: '0' } },
      hooks: [],
    };
    expect(diffCssTokens(current, baseline)).toEqual({
      added: ['--ngx-new'],
      removed: ['--ngx-form-field-hint-display', '--ngx-gone'],
      changed: ['--ngx-a'],
    });
    expect(diffCssTokens(baseline, baseline)).toEqual({
      added: [],
      removed: [],
      changed: [],
    });
  });
});
