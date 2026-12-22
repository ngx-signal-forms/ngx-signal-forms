import { describe, expect, it } from 'vitest';
import {
  blendOverSurface,
  contrastRatio,
  parseColor,
  toRgbString,
} from './contrast-internal';

describe('parseColor', () => {
  it('reads rgb, rgba and color(srgb) as 0-255 channels with alpha', () => {
    expect(parseColor('rgb(10, 20, 30)')).toEqual([10, 20, 30, 1]);
    expect(parseColor('rgba(50, 65, 85, 0.7)')).toEqual([50, 65, 85, 0.7]);
    expect(parseColor('color(srgb 1 0 0.5 / 0.25)')).toEqual([
      255, 0, 127.5, 0.25,
    ]);
  });

  it('throws on a syntax it does not read, instead of measuring a wrong color', () => {
    expect(() => parseColor('oklch(0.5 0.1 200)')).toThrow(/Cannot parse/u);
  });
});

describe('contrastRatio', () => {
  it('gives the WCAG extremes and a published mid value', () => {
    expect(contrastRatio('rgb(0, 0, 0)', 'rgb(255, 255, 255)')).toBeCloseTo(
      21,
      5,
    );
    expect(contrastRatio('rgb(255, 255, 255)', 'rgb(255, 255, 255)')).toBe(1);
    // #767676 on white is the lightest gray that reaches 4.5:1.
    expect(
      contrastRatio('rgb(118, 118, 118)', 'rgb(255, 255, 255)'),
    ).toBeCloseTo(4.54, 2);
  });

  it('does not depend on which color is the foreground', () => {
    expect(contrastRatio('rgb(255, 255, 255)', 'rgb(0, 0, 0)')).toBeCloseTo(
      21,
      5,
    );
  });

  it('blends a translucent foreground over the background before measuring', () => {
    const half = contrastRatio('rgba(0, 0, 0, 0.5)', 'rgb(255, 255, 255)');
    expect(half).toBeGreaterThan(3.9);
    expect(half).toBeLessThan(4.1);
  });

  it('fades the foreground by the element opacity', () => {
    expect(
      contrastRatio('rgb(0, 0, 0)', 'rgb(255, 255, 255)', 0.5),
    ).toBeCloseTo(contrastRatio('rgba(0, 0, 0, 0.5)', 'rgb(255, 255, 255)'), 5);
  });
});

describe('blendOverSurface', () => {
  it('returns the rounded pixel color of a translucent border on its surface', () => {
    expect(
      blendOverSurface('rgba(50, 65, 85, 0.7)', 'rgb(255, 255, 255)'),
    ).toBe('rgb(112, 122, 136)');
  });
});

describe('toRgbString', () => {
  it('normalizes a color(srgb) value to rgb()', () => {
    expect(toRgbString('color(srgb 0.9 0.5 0.1)')).toBe('rgb(230, 128, 26)');
  });
});
