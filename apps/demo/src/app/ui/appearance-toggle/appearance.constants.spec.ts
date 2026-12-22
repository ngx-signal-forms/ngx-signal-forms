import { describe, expect, it } from 'vitest';
import { getAppearanceLabel } from './appearance.constants';

describe('getAppearanceLabel', () => {
  it('returns the label for supported appearances', () => {
    expect(getAppearanceLabel('standard')).toBe('Standard');
    expect(getAppearanceLabel('outline')).toBe('Outline');
    expect(getAppearanceLabel('plain')).toBe('Plain');
  });

  it('falls back to standard when an unresolved appearance like inherit reaches the helper', () => {
    expect(getAppearanceLabel('inherit')).toBe('Standard');
  });
});
