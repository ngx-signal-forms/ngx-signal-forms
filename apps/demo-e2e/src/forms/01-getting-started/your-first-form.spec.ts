import { expect, test } from '@ngx-signal-forms/e2e-testing';
import {
  switchErrorMode,
  verifyErrorsAfterBlur,
  verifyNoErrorsOnInitialLoad,
} from '../../fixtures/form-validation.fixture';
import { YourFirstFormPage } from '../../page-objects/your-first-form.page';

/**
 * Tests for "Your First Form with Toolkit" demo
 * Route: /getting-started/your-first-form/live
 *
 * This example demonstrates the POM (Page Object Model) pattern with fixtures
 * for reusable test logic across the demo application.
 */
test.describe('Your First Form with Toolkit (POM Example)', () => {
  let formPage: YourFirstFormPage;

  test.beforeEach(async ({ page }) => {
    formPage = new YourFirstFormPage(page);
    await formPage.goto();
  });

  test('should NOT show errors on initial page load with on-touch strategy', async ({
    page,
  }) => {
    await verifyNoErrorsOnInitialLoad(page, {
      visibleFieldSelectors: ['input#contact-name', 'input#contact-email'],
    });

    /// Verify error mode selector is visible
    await expect(formPage.errorModeRadios.onTouch).toBeVisible();
  });

  test('should apply "immediate" error strategy and show errors', async () => {
    await test.step('Switch to immediate mode', async () => {
      await formPage.selectErrorMode('immediate');

      /// Errors should appear immediately for empty required fields
      await expect(formPage.errorAlerts.first()).toBeVisible();
    });
  });

  test('should apply "on-submit" error strategy', async ({ page }) => {
    await switchErrorMode(page, 'On Submit');
    await expect(formPage.errorModeRadios.onSubmit).toBeChecked();

    await formPage.nameInput.focus();
    await formPage.nameInput.blur();
    await expect(formPage.errorAlerts).toHaveCount(0);

    await formPage.submit();
    await expect(formPage.errorAlerts.first()).toBeVisible();
  });

  test('should show validation errors after blur (on-touch mode)', async ({
    page,
  }) => {
    await verifyErrorsAfterBlur(page, 'input#contact-name', /required/iu);
    await expect(formPage.errorAlerts.first()).toBeVisible();
  });

  test('tabs through the form and submits valid data with Enter', async ({
    page,
  }) => {
    await formPage.fillValidData();
    await formPage.nameInput.focus();

    await page.keyboard.press('Tab');
    await expect(formPage.emailInput).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(formPage.messageInput).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(formPage.submitButton).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(formPage.messageInput).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(formPage.submitButton).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(formPage.nameInput).toHaveValue('');
    await expect(formPage.emailInput).toHaveValue('');
    await expect(formPage.messageInput).toHaveValue('');
  });

  test('should prevent submission with invalid data', async () => {
    await formPage.nameInput.fill('John Doe');
    await formPage.submit();

    /// A successful submit resets the form, so the kept value shows it did not submit.
    await expect(formPage.errorAlerts.first()).toBeVisible();
    await expect(formPage.nameInput).toHaveValue('John Doe');
  });

  test('should validate email format', async () => {
    await test.step('Enter invalid email and verify error', async () => {
      await formPage.emailInput.fill('not-an-email');
      await formPage.emailInput.blur();

      /// Get the error associated with the email field specifically
      const emailError = formPage.page.locator('#contact-email-error');
      await expect(emailError).toBeVisible();
      await expect(emailError).toContainText(/email|valid/iu);
    });
  });

  test('should clear error when valid data is entered', async () => {
    await test.step('Fix validation error with valid input', async () => {
      /// First trigger error
      await formPage.nameInput.focus();
      await formPage.nameInput.blur();
      await expect(formPage.errorAlerts.first()).toBeVisible();

      /// Then fix it
      await formPage.nameInput.fill('John Doe');
      await formPage.nameInput.blur();

      /// Field should not have aria-invalid
      await expect(formPage.nameInput).not.toHaveAttribute(
        'aria-invalid',
        'true',
      );
    });
  });

  test('should handle multiple field errors after user interaction', async () => {
    await test.step('Interact with fields to trigger validation', async () => {
      /// Touch each field (click and blur) to trigger on-touch error display
      await formPage.nameInput.focus();
      await formPage.nameInput.blur();

      await formPage.emailInput.focus();
      await formPage.emailInput.blur();

      /// Now with on-touch strategy, errors should be visible
      await expect
        .poll(() => formPage.errorAlerts.count())
        .toBeGreaterThanOrEqual(2); /// At least name and email errors
    });
  });
});
