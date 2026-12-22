import { expect, test } from '@ngx-signal-forms/e2e-testing';
/**
 * Cross-Field Validation - E2E Tests
 * Route: /advanced-scenarios/cross-field-validation
 *
 * Tests validation that depends on multiple field values.
 */

test.describe('Advanced Scenarios - Cross-Field Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/advanced-scenarios/cross-field-validation`);
    await page.waitForLoadState('domcontentloaded');
  });

  test('should show error when cross-field validation fails', async ({
    page,
  }) => {
    await test.step('Check-out before check-in shows the date range error', async () => {
      const checkInInput = page.getByLabel('Check-In');
      const checkOutInput = page.getByLabel('Check-Out');

      await checkInInput.fill('2025-01-20');
      await checkOutInput.fill('2025-01-10');
      await checkOutInput.blur();

      const errorText = page.locator(
        'text=/check-out must be after check-in/i',
      );
      await expect(errorText.first()).toBeVisible({ timeout: 3000 });
    });
  });

  test('should clear error when cross-field validation passes', async ({
    page,
  }) => {
    await test.step('A valid date range shows no error', async () => {
      const checkInInput = page.getByLabel('Check-In');
      const checkOutInput = page.getByLabel('Check-Out');

      await checkInInput.fill('2025-01-10');
      await checkOutInput.fill('2025-01-20');
      await checkOutInput.blur();

      const errorText = page.locator('[role="alert"]', {
        hasText: /check-out must be after check-in/iu,
      });
      await expect(errorText).toHaveCount(0);
    });
  });

  test('should show promo-code error when guest count exceeds the offer limit', async ({
    page,
  }) => {
    await test.step('enter a promo code that depends on the guest field', async () => {
      await page.getByLabel('Guests').fill('5');
      await page.getByLabel('Promo Code').fill('SMALLGROUP');
      await page.getByLabel('Promo Code').blur();
    });

    await test.step('verify the dependent promo-code validation message', async () => {
      const errorText = page.locator('[role="alert"]', {
        hasText: /promo valid only for small groups/iu,
      });

      await expect(errorText).toBeVisible();
    });

    await test.step('reduce the group size and verify the error clears', async () => {
      await page.getByLabel('Guests').fill('4');
      await page.getByLabel('Guests').blur();

      const errorText = page.locator('[role="alert"]', {
        hasText: /promo valid only for small groups/iu,
      });

      await expect(errorText).toHaveCount(0);
    });
  });
});
