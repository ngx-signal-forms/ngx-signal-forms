import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@ngx-signal-forms/e2e-testing';
import { WCAG_22_AA_TAGS } from '@ngx-signal-forms/toolkit/testing';

/**
 * Scans the page after an invalid submit, in light and dark mode.
 *
 * The route sweep only scans pristine pages, so it never sees the error
 * colors. Reduced motion stops axe from reading a color mid-transition.
 */
export function testNoAxeViolationsAfterInvalidSubmit(
  submitName: string | RegExp,
): void {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`has no WCAG 2.2 AA axe violations after an invalid submit (${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.getByRole('button', { name: submitName }).click();
      await expect(page.getByRole('alert').first()).not.toBeEmpty();

      const results = await new AxeBuilder({ page })
        .withTags([...WCAG_22_AA_TAGS])
        .analyze();
      expect(results.violations).toEqual([]);
    });
  }
}
