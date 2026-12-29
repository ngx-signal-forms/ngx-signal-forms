import { expect, test } from '@ngx-signal-forms/e2e-testing';
import { FormFieldWrapperComplexPage } from '../../page-objects/form-field-wrapper-complex.page';

function parseValidationCounts(headerText: string | null): {
  visible: number;
  total: number;
} {
  const match = headerText?.match(/Validation Errors (\d+)\/(\d+)/u);
  expect(match).toBeTruthy();
  if (!match) {
    throw new Error('Expected validation counts in debugger header');
  }

  return {
    visible: Number(match[1]),
    total: Number(match[2]),
  };
}

/**
 * Signal Form Debugger Component Tests
 *
 * Tests the debugger's visibility counts feature:
 * - Form Model section collapsed by default
 * - Shows "visible/total" error counts (e.g., "1/11")
 * - Per-field error visibility based on touched state
 * - Works correctly with on-touch error display strategy
 */
test.describe('Signal Form Debugger - Visibility Counts', () => {
  /**
   * Helper to get the debugger component
   */
  const getDebugger = (page: import('@playwright/test').Page) =>
    page.locator('ngx-signal-form-debugger');

  test.beforeEach(async ({ page }) => {
    const formPage = new FormFieldWrapperComplexPage(page);
    await formPage.goto();
    // The debugger renders in `@defer (on idle)`; wait for it before counting.
    await expect(getDebugger(page)).toBeVisible();
  });

  test.describe('Initial State', () => {
    test('should show Form Model section collapsed by default', async ({
      page,
    }) => {
      const debuggerPanel = getDebugger(page);
      const formModelDetails = debuggerPanel.locator('details').filter({
        has: page.locator('summary', { hasText: 'Form Model' }),
      });

      await expect(formModelDetails).toBeVisible();
      await expect(formModelDetails).not.toHaveAttribute('open');
    });

    test('should show 0/total visible errors on initial load', async ({
      page,
    }) => {
      const debuggerPanel = getDebugger(page);
      const validationErrorsHeader = debuggerPanel.getByText(
        /Validation Errors \d+\/\d+/u,
      );
      await expect(validationErrorsHeader).toBeVisible();

      const headerText = await validationErrorsHeader.textContent();
      const { visible, total } = parseValidationCounts(headerText);
      expect(visible).toBe(0);
      expect(total).toBeGreaterThan(0);
    });

    test('should show all errors as "Hidden by strategy" initially', async ({
      page,
    }) => {
      const debuggerPanel = getDebugger(page);
      const hiddenByStrategyBadges =
        debuggerPanel.getByText('Hidden by strategy');
      await expect(hiddenByStrategyBadges.first()).toBeVisible();

      const count = await hiddenByStrategyBadges.count();
      expect(count).toBeGreaterThanOrEqual(1);
    });
  });

  test.describe('After Touching One Field', () => {
    test('should show 1/total after touching one invalid field', async ({
      page,
    }) => {
      const lastNameInput = page.getByRole('textbox', { name: 'Last Name' });
      await lastNameInput.focus();
      await lastNameInput.blur();

      const debuggerPanel = getDebugger(page);
      const validationErrorsHeader = debuggerPanel.getByText(
        /Validation Errors \d+\/\d+/u,
      );
      await expect(validationErrorsHeader).toContainText(
        /Validation Errors 1\/\d+/u,
      );

      const headerText = await validationErrorsHeader.textContent();
      const { visible, total } = parseValidationCounts(headerText);
      expect(visible).toBe(1);
      expect(total).toBeGreaterThan(1);
    });

    test('should show touched field error without "Hidden by strategy" badge in debugger', async ({
      page,
    }) => {
      const lastNameInput = page.getByRole('textbox', { name: 'Last Name' });
      await lastNameInput.focus();
      await lastNameInput.blur();

      const debuggerPanel = getDebugger(page);

      // Find the error entry div that contains "Last name is required" text
      const lastNameErrorEntry = debuggerPanel
        .getByRole('listitem')
        .filter({ hasText: 'Last name is required' });
      await expect(lastNameErrorEntry).toBeVisible();

      // Should NOT have "Hidden by strategy" badge
      const hiddenBadge = lastNameErrorEntry.getByText('Hidden by strategy');
      await expect(hiddenBadge).toHaveCount(0);
    });

    test('should keep untouched field errors showing "Hidden by strategy"', async ({
      page,
    }) => {
      const lastNameInput = page.getByRole('textbox', { name: 'Last Name' });
      await lastNameInput.focus();
      await lastNameInput.blur();

      const debuggerPanel = getDebugger(page);
      const hiddenByStrategyBadges =
        debuggerPanel.getByText('Hidden by strategy');
      await expect(hiddenByStrategyBadges.first()).toBeVisible();
      const count = await hiddenByStrategyBadges.count();

      // Should have multiple errors still hidden (total - 1)
      expect(count).toBeGreaterThan(0);
    });
  });

  test.describe('After Touching Multiple Fields', () => {
    test('should increment visible count for each touched field', async ({
      page,
    }) => {
      const debuggerPanel = getDebugger(page);

      // Touch Last Name
      const lastNameInput = page.getByRole('textbox', { name: 'Last Name' });
      await lastNameInput.focus();
      await lastNameInput.blur();

      const header = debuggerPanel.getByText(/Validation Errors \d+\/\d+/u);
      await expect(header).toContainText(/Validation Errors 1\/\d+/u);

      // Touch Email (using role to be specific)
      const emailInput = page.getByRole('textbox', {
        name: 'Email',
        exact: true,
      });
      await emailInput.focus();
      await emailInput.blur();
      await expect(header).toContainText(/Validation Errors 2\/\d+/u);

      // Touch Street Address
      const streetInput = page.locator('#street');
      await streetInput.focus();
      await streetInput.blur();
      await expect(header).toContainText(/Validation Errors 3\/\d+/u);
    });
  });

  test.describe('Error Display Strategy Info', () => {
    test('should show error display strategy indicator', async ({ page }) => {
      const debuggerPanel = getDebugger(page);
      await expect(
        debuggerPanel.getByText('Error Display Strategy:', { exact: false }),
      ).toBeVisible();
      await expect(debuggerPanel.getByText('on-touch')).toBeVisible();
    });

    test('should show warning about hidden errors initially', async ({
      page,
    }) => {
      const debuggerPanel = getDebugger(page);
      await expect(
        debuggerPanel.getByText(/Errors hidden until you touch.*fields/iu),
      ).toBeVisible();
    });

    test('should update message after field is touched', async ({ page }) => {
      const lastNameInput = page.getByRole('textbox', { name: 'Last Name' });
      await lastNameInput.focus();
      await lastNameInput.blur();

      const debuggerPanel = getDebugger(page);
      await expect(
        debuggerPanel.getByText(/Errors shown because fields were touched/iu),
      ).toBeVisible();
    });
  });
});

/**
 * The debugger is outside the form, so each page must pass it the strategy that
 * the form uses. Without that, the debugger falls back to `on-touch` and marks
 * errors that the user can see as hidden.
 */
test.describe('Signal Form Debugger - Strategy of the page', () => {
  for (const route of [
    '/validation/zod-validation',
    '/validation/vest-validation',
    '/validation/zod-vest-validation',
    '/advanced-scenarios/global-configuration',
    '/advanced-scenarios/submission-patterns',
    '/advanced-scenarios/async-validation',
    '/advanced-scenarios/field-state-patterns',
    '/advanced-scenarios/cross-field-validation',
    '/advanced-scenarios/server-integration',
    '/advanced-scenarios/autosave',
    '/advanced-scenarios/i18n',
  ]) {
    test(`follows the error display mode on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const strategy = page
        .locator('ngx-signal-form-debugger')
        .locator('.ngx-debugger__strategy-label');

      await page.getByRole('radio', { name: 'Immediate' }).check();
      await expect(strategy).toContainText('immediate');

      await page.getByRole('radio', { name: 'On Submit' }).check();
      await expect(strategy).toContainText('on-submit');
    });
  }

  test('shows the strategy that the brand theming form sets itself', async ({
    page,
  }) => {
    await page.goto('/form-field-wrapper/brand-theming/live', {
      waitUntil: 'domcontentloaded',
    });

    await expect(
      page
        .locator('ngx-signal-form-debugger')
        .locator('.ngx-debugger__strategy-label'),
    ).toContainText('immediate');
  });
});
