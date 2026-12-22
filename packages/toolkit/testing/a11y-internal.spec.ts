import axeCore from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createA11yValidator,
  expectNoA11yViolations,
  WCAG_22_AA_TAGS,
} from './a11y';
import { findAlertContaining } from './a11y-internal';

/**
 * `findAlertContaining` narrows several mounted live regions (some empty, per
 * the WCAG 4.1.3 first-insertion pattern) to the one that carries a message.
 * The specs pin the selection policy that the toolkit's browser specs rely on.
 * It needs no layout, so it runs in jsdom.
 */
let mounted: HTMLElement[] = [];

afterEach(() => {
  for (const el of mounted) {
    el.remove();
  }
  mounted = [];
});

const mount = (innerHtml: string): HTMLElement => {
  const host = document.createElement('div');
  host.innerHTML = innerHtml;
  document.body.append(host);
  mounted.push(host);
  return host;
};

describe('findAlertContaining', () => {
  it('returns the first alert whose text contains the substring', () => {
    const host = mount(`
      <div role="alert"></div>
      <div role="alert" id="first">Email is required</div>
      <div role="alert" id="second">Email is required again</div>
    `);

    expect(findAlertContaining(host, 'is required')?.id).toBe('first');
  });

  it('returns undefined when no alert contains the text', () => {
    const host = mount(`
      <div role="alert"></div>
      <div role="alert">Email is required</div>
      <p>Password is required</p>
    `);

    expect(findAlertContaining(host, 'Password is required')).toBeUndefined();
  });
});

describe('expectNoA11yViolations in jsdom', () => {
  it('runs when the Web Animations API is unavailable', async () => {
    const host = mount('<button type="button">Continue</button>');

    expect(typeof document.getAnimations).toBe('undefined');
    await expectNoA11yViolations(host);
  });
});

describe('a11y helpers without layout (jsdom)', () => {
  it('names the WCAG 2.2 AA baseline in the failure of expectNoA11yViolations', async () => {
    const host = mount('<img src="data:," />');

    await expect(expectNoA11yViolations(host)).rejects.toThrow(
      /WCAG 2\.2 AA accessibility violation\(s\)/u,
    );
  });

  it('names the baseline in the failure of a validator created without tags', async () => {
    const host = mount('<img src="data:," />');

    await expect(createA11yValidator()(host)).rejects.toThrow(
      /WCAG 2\.2 AA accessibility violation\(s\)/u,
    );
  });

  it('names the scoped tags in the failure of a validator created with tags', async () => {
    const host = mount('<img src="data:," />');
    const validator = createA11yValidator({ tags: ['wcag2a', 'wcag2aa'] });

    await expect(validator(host)).rejects.toThrow(
      /for scoped tags wcag2a, wcag2aa:/u,
    );
    await expect(validator(host)).rejects.not.toThrow(/WCAG 2\.2 AA/u);
  });

  it('runs a second axe pass for incomplete results with the same tag baseline', async () => {
    const host = mount('<p>Plain text</p>');
    const runSpy = vi.spyOn(axeCore, 'run');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await expectNoA11yViolations(host, {
        incomplete: 'warn',
        rules: { 'color-contrast': { enabled: false } },
      });

      const [violationsRun, incompleteRun] = runSpy.mock.calls.map(
        ([, options]) => options,
      );
      expect(runSpy).toHaveBeenCalledTimes(2);
      expect(violationsRun?.resultTypes).toEqual(['violations']);
      expect(incompleteRun?.resultTypes).toEqual(['incomplete']);
      for (const options of [violationsRun, incompleteRun]) {
        expect(options?.runOnly).toEqual({
          type: 'tag',
          values: [...WCAG_22_AA_TAGS],
        });
        expect(options?.rules).toEqual({
          'color-contrast': { enabled: false },
        });
      }
    } finally {
      runSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
