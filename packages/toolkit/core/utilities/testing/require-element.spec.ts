import { describe, expect, it } from 'vitest';
import { requireElement, requireElementAt } from './require-element';

function createRoot(): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = '<input id="email" /><p>first</p><p>second</p><svg></svg>';
  return root;
}

describe('requireElement', () => {
  it('returns the first match', () => {
    expect(requireElement(createRoot(), 'p').textContent).toBe('first');
  });

  it('throws when no element matches', () => {
    expect(() => requireElement(createRoot(), '#missing')).toThrow(
      'No element matches "#missing".',
    );
  });

  it('throws when the match is not an instance of the given class', () => {
    expect(() =>
      requireElement(createRoot(), '#email', HTMLButtonElement),
    ).toThrow('"#email" matches <input>, not an HTMLButtonElement.');
  });

  it('throws when the match is not an HTMLElement and no class is given', () => {
    expect(() => requireElement(createRoot(), 'svg')).toThrow(
      '"svg" matches <svg>, not an HTMLElement.',
    );
  });
});

describe('requireElementAt', () => {
  it('returns the match at the index', () => {
    expect(requireElementAt(createRoot(), 'p', 1).textContent).toBe('second');
  });

  it('throws when there are too few matches', () => {
    expect(() => requireElementAt(createRoot(), 'p', 2)).toThrow(
      'No HTMLElement at index 2 matches "p" (2 found).',
    );
  });
});
