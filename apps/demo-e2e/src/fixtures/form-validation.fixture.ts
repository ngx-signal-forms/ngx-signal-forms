import { Page, expect } from '@playwright/test';

import { ROLE_ALERT_SELECTOR } from './aria-selectors';

/**
 * Reusable form validation test patterns
 */

/**
 * Verifies that NO error messages are visible on initial page load.
 * This is critical for 'on-touch' error display strategy.
 *
 * @param page - Playwright page object
 * @param options - Optional configuration
 */
export async function verifyNoErrorsOnInitialLoad(
  page: Page,
  options: {
    waitForLoadState?: 'load' | 'domcontentloaded' | 'networkidle';
    visibleFieldSelectors?: string[];
  } = {},
) {
  const { waitForLoadState = 'domcontentloaded', visibleFieldSelectors = [] } =
    options;

  // Wait for the main document to be ready
  await page.waitForLoadState(waitForLoadState);

  // Ensure at least one form control is visible to avoid racing Angular init
  const firstControl = page
    .locator('form input, form select, form textarea')
    .first();
  await firstControl.waitFor({ state: 'visible' });

  // Optionally ensure caller-specified fields are visible (e.g., for specific pages)
  for (const selector of visibleFieldSelectors) {
    await page.locator(selector).waitFor({ state: 'visible' });
  }

  /// Verify NO error messages are visible (allow brief stabilization window).
  /// A pre-rendered `role="alert"` shell (e.g. the submission-error banner)
  /// may legitimately be attached but hidden — filter to only visible
  /// alerts so this stays a check on what a user would actually perceive.
  const alerts = page.locator(ROLE_ALERT_SELECTOR).locator('visible=true');
  await expect(alerts).toHaveCount(0, { timeout: 2000 });
}

/**
 * Verifies that errors appear after blur event (on-touch strategy)
 *
 * @param page - Playwright page object
 * @param fieldSelector - CSS selector for the input field
 * @param expectedErrorPattern - Regex pattern to match error message
 */
export async function verifyErrorsAfterBlur(
  page: Page,
  fieldSelector: string,
  expectedErrorPattern?: RegExp,
) {
  const field = page.locator(fieldSelector);

  await field.focus();
  await field.blur();

  const alerts = page.locator(ROLE_ALERT_SELECTOR);
  await expect(alerts.first()).toBeVisible();

  if (expectedErrorPattern) {
    await expect(alerts.first()).toContainText(expectedErrorPattern);
  }
}

/**
 * Verifies error display mode switching behavior
 *
 * @param page - Playwright page object
 * @param modeName - Name of the error mode radio button
 */
export async function switchErrorMode(page: Page, modeName: string) {
  const modeRadio = page.getByRole('radio', { name: modeName });
  await expect(modeRadio).toBeVisible();
  await modeRadio.check();
  await expect(modeRadio).toBeChecked();
}
