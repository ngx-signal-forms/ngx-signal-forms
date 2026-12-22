import { expect, test } from '@ngx-signal-forms/e2e-testing';
import type { Page } from '@playwright/test';

import { ROLE_ALERT_SELECTOR } from '../../fixtures/aria-selectors';
/**
 * Async Validation - E2E Tests
 * Route: /advanced-scenarios/async-validation
 *
 * Tests async server-side validation with deterministic network mocking.
 */

test.describe('Advanced Scenarios - Async Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/advanced-scenarios/async-validation`);
    await page.waitForLoadState('domcontentloaded');
  });

  const typingUsernameInput = (page: Page) =>
    page.getByRole('textbox', { name: /^Username$/u });
  const blurUsernameInput = (page: Page) =>
    page.getByRole('textbox', { name: /^Username \(blur debounce\)$/u });

  test('should trigger typed debounce while typing and blur debounce only after blur', async ({
    page,
  }) => {
    await page.route('**/fake-api/check-user/**', async (route) => {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 300);
      });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'probe', available: true }),
      });
    });

    await test.step('Typing-debounce field issues request without blur', async () => {
      await typingUsernameInput(page).fill('probe');

      await expect(
        page.getByText('Typing-debounce pending: true'),
      ).toBeVisible();
      await expect(
        page.getByText('Typing-debounce pending: false'),
      ).toBeVisible();
    });

    await test.step('Blur-debounce field waits for blur before requesting', async () => {
      await blurUsernameInput(page).fill('probe');

      await expect(
        page.getByText('Blur-debounce pending: false'),
      ).toBeVisible();

      await blurUsernameInput(page).blur();
      await expect(page.getByText('Blur-debounce pending: true')).toBeVisible();
      await expect(
        page.getByText('Blur-debounce pending: false'),
      ).toBeVisible();
    });
  });

  test('should show loading state during async validation', async ({
    page,
  }) => {
    await page.route('**/fake-api/check-user/*', async (route) => {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 800);
      });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'testuser', available: true }),
      });
    });

    await test.step('Type in username field', async () => {
      const checkingIndicator = page.getByText('Checking…', { exact: true });

      await typingUsernameInput(page).fill('testuser');

      await expect(checkingIndicator).toBeVisible();
      await expect(
        page.getByText('Typing-debounce pending: true'),
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: /Validating/iu }),
      ).toBeEnabled();

      await expect(checkingIndicator).toBeHidden({ timeout: 5000 });
      await expect(
        page.getByText('Typing-debounce pending: false'),
      ).toBeVisible();
    });
  });

  test('should show error for "admin" username', async ({ page }) => {
    await page.route('**/fake-api/check-user/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'admin', available: false }),
      });
    });

    await test.step('Type "admin" username', async () => {
      await typingUsernameInput(page).fill('admin');
      await typingUsernameInput(page).blur();

      const errorMessage = page.locator('[role="status"]', {
        hasText: /already taken/iu,
      });
      await expect(errorMessage).toContainText(
        'The username "admin" is already taken',
      );
      await expect(typingUsernameInput(page)).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      await expect(
        page.getByText('Typing-debounce pending: false'),
      ).toBeVisible();
    });
  });

  test('should show success for unique username', async ({ page }) => {
    await page.route('**/fake-api/check-user/*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'uniqueUser123', available: true }),
      });
    });

    await test.step('Type unique username', async () => {
      // The check is debounced, so wait for its response and for the pending
      // flag to clear. Only then can an error still be missing.
      const checked = page.waitForResponse((response) =>
        response.url().includes('/fake-api/check-user/'),
      );
      await typingUsernameInput(page).fill('uniqueUser123');
      await checked;
      await expect(
        page.getByText('Typing-debounce pending: false'),
      ).toBeVisible();

      await expect(
        page.locator('[role="alert"]', {
          hasText: /already taken|unavailable/iu,
        }),
      ).toHaveCount(0);
      await expect(typingUsernameInput(page)).not.toHaveAttribute(
        'aria-invalid',
        'true',
      );
      await expect(page.getByText('Typing-debounce errors: []')).toBeVisible();
    });
  });

  test('should reset field state after Reset button click', async ({
    page,
  }) => {
    // Deterministic: "admin" always reports unavailable.
    await page.route('**/fake-api/check-user/admin', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'admin', available: false }),
      });
    });

    const usernameInput = typingUsernameInput(page);
    const resetButton = page.getByRole('button', { name: /^Reset$/u });

    // Seed the field with a value that fails async validation.
    await usernameInput.fill('admin');
    await usernameInput.blur();

    const errorAlert = page.locator(ROLE_ALERT_SELECTOR, {
      hasText: /already taken/iu,
    });
    await expect(errorAlert).toBeVisible();
    await expect(usernameInput).toHaveAttribute('aria-invalid', 'true');
    await expect(errorAlert).toContainText('already taken');

    // Reset clears the model and the field tree state.
    await resetButton.click();

    // Field is empty, no lingering async error alert, not marked invalid
    // (untouched field under on-touch strategy), and the async pipeline is
    // idle. The sync `required` validator will still populate errors() with
    // a required entry, so we assert the async-specific state specifically:
    // the `usernameTaken` kind is gone.
    await expect(usernameInput).toHaveValue('');
    await expect(errorAlert).toHaveCount(0);
    await expect(usernameInput).not.toHaveAttribute('aria-invalid', 'true');
    await expect(
      page.getByText('Typing-debounce pending: false'),
    ).toBeVisible();
    await expect(page.getByText(/usernameTaken/u)).toHaveCount(0);
  });

  test('should allow form submission after async validation passes', async ({
    page,
  }) => {
    await page.route('**/fake-api/check-user/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'user_approved', available: true }),
      });
    });

    await test.step('Fill valid unique username', async () => {
      const usernameInput = typingUsernameInput(page);
      const blurUsername = blurUsernameInput(page);

      await usernameInput.fill('user_approved');
      await usernameInput.blur();
      await blurUsername.fill('user_approved_blur');
      await blurUsername.blur();

      const submitButton = page.getByRole('button', { name: /register/iu });
      await expect(submitButton).toBeEnabled();
      await submitButton.click();

      await expect(page.getByText('Registration submitted.')).toBeVisible();
      await expect(page.locator(ROLE_ALERT_SELECTOR)).toHaveCount(0);
    });
  });

  test('should finish a submit made while a check is pending', async ({
    page,
  }) => {
    await page.route('**/fake-api/check-user/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'free', available: true }),
      });
    });

    await typingUsernameInput(page).fill('free_typing');
    await blurUsernameInput(page).fill('free_blur');
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByText('Registration submitted.')).toBeVisible();
  });
});
