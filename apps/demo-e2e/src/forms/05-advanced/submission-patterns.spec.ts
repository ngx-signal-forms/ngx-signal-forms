import { expect, test } from '@ngx-signal-forms/e2e-testing';
import { SubmissionPatternsPage } from '../../page-objects/submission-patterns.page';

test.describe('Advanced - Submission Patterns', () => {
  let page: SubmissionPatternsPage;

  test.beforeEach(async ({ page: playwrightPage }) => {
    page = new SubmissionPatternsPage(playwrightPage);
    await page.goto();
  });

  test.describe('Page Structure', () => {
    test('should display form', async () => {
      await expect(page.form).toBeVisible();
    });

    test('should display submission state indicator', async () => {
      await expect(page.stateIndicator).toBeVisible();
    });

    test('should have submit button', async () => {
      await expect(page.submitButton).toBeVisible();
    });
  });

  test.describe('Submission State Indicator', () => {
    // Regression test for #166 finding #2: the indicator's badge used to be
    // permanently stuck on the red "Unhandled submittedStatus: undefined"
    // fallback because the page injected NGX_SIGNAL_FORM_CONTEXT at the
    // wrong DI level (host component instead of a child rendered inside the
    // ngxSignalForm-provided <form>). This asserts the badge actually
    // reflects the live submission lifecycle instead.
    test('should cycle through Ready to Submit -> Submitting -> back to Ready without ever showing the unhandled fallback', async () => {
      await test.step('Initial state reads Ready to Submit', async () => {
        await expect(page.stateBadge).toContainText('Ready to Submit');
        await expect(page.stateBadge).not.toContainText(
          'Unhandled submittedStatus',
        );
      });

      await test.step('Fill valid data and submit', async () => {
        await page.fillField('username', 'valid_user');
        await page.fillField('password', 'password123');
        await page.fillField('confirmPassword', 'password123');
        await page.submitButton.click();
      });

      await test.step('Badge flips to Submitting while the action is pending', async () => {
        await expect(page.stateBadge).toContainText('Submitting…');
        await expect(page.stateBadge).not.toContainText(
          'Unhandled submittedStatus',
        );
      });

      await test.step('Badge settles back to a valid state once the action resolves', async () => {
        await expect(page.stateBadge).not.toContainText('Submitting…', {
          timeout: 5000,
        });
        await expect(page.stateBadge).not.toContainText(
          'Unhandled submittedStatus',
        );
      });
    });
  });

  test.describe('Submission Failures', () => {
    test('should show validation errors on submit of empty form', async () => {
      // Trigger validation by trying to submit the empty form
      await page.submitButton.click();

      // After submit, the field error should be visible. This page renders
      // an error summary, so the submit-revealed field error sits outside
      // its role="alert" region (ADR-0012). Find it by the id the input's
      // aria-describedby points to, not by role, which would also match the
      // summary.
      const errorMessage = page.page.locator('#username-error');
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText('Username is required');
    });

    test('should focus first invalid field on submit (WCAG 2.2 focus order)', async () => {
      await page.submitButton.click();

      await expect(page.page.locator('#username')).toBeFocused({
        timeout: 3000,
      });
    });

    test('should focus second field when first is valid', async () => {
      await page.fillField('username', 'valid_user');
      await page.submitButton.click();

      await expect(page.page.locator('#password')).toBeFocused({
        timeout: 3000,
      });
    });

    test('should not focus any field when form is valid', async () => {
      await page.fillField('username', 'valid_user');
      await page.fillField('password', 'password123');
      await page.fillField('confirmPassword', 'password123');

      const usernameInput = page.page.locator('#username');
      const passwordInput = page.page.locator('#password');
      const confirmInput = page.page.locator('#confirmPassword');

      await page.submitButton.click();

      // None of the inputs should receive error-driven focus
      await expect(usernameInput).not.toBeFocused();
      await expect(passwordInput).not.toBeFocused();
      await expect(confirmInput).not.toBeFocused();
    });
  });

  test.describe('Successful Submission', () => {
    test('should show success message on valid submission', async () => {
      // Fill form with valid data
      await page.fillField('username', 'valid_user');
      await page.fillField('password', 'password123');
      await page.fillField('confirmPassword', 'password123');

      // Submit
      await page.submit();

      // Should show "Submitting..." state then success
      // We can wait for success message
      const successMessage = page.page.locator('[role="status"]', {
        hasText: 'Registration Successful',
      });
      await expect(successMessage).toBeVisible({ timeout: 5000 }); // simulate delay
    });
  });

  // Regression coverage for the "audit #218" consistency fix: this page's
  // password field carries a genuine warn:weak-password rule, and the
  // submission action actually honors it (ignoreValidators: 'all' +
  // hasOnlyWarnings()), unlike a plain [formRoot] whose native submit() would
  // still block on any ValidationError including warn:* ones.
  test.describe('Warning-Tolerant Submission', () => {
    test('should submit successfully while a non-blocking password warning is visible', async () => {
      await test.step('Fill valid data with a warning-triggering password', async () => {
        await page.fillField('username', 'valid_user');
        await page.fillField('password', 'longpassword');
        await page.fillField('confirmPassword', 'longpassword');
      });

      await test.step('Verify the non-blocking warning is visible', async () => {
        const warning = page.page
          .locator('[role="alert"], [role="status"]')
          .filter({ hasText: 'Consider adding a number' });
        await expect(warning).toBeVisible();
      });

      await test.step('Submit and verify the warning does not block success', async () => {
        await page.submit();

        const successMessage = page.page.locator('[role="status"]', {
          hasText: 'Registration Successful',
        });
        await expect(successMessage).toBeVisible({ timeout: 5000 });
      });
    });
  });

  test.describe('Server Error Simulation', () => {
    test('should show server error when simulated', async () => {
      // Fill form
      await page.fillField('username', 'taken_user');
      await page.fillField('password', 'password123');
      await page.fillField('confirmPassword', 'password123');

      // Check simulate server error checkbox
      // Label: "Simulate server error (for testing)"
      const checkbox = page.page.getByLabel('Simulate server error');
      await checkbox.check();

      // Submit
      await page.submit();

      // Server error is returned as a native TreeValidationResult attached to
      // the username field — it renders through the field's error display and
      // the error summary (no separate banner).
      await expect(page.errorSummary).toBeVisible({ timeout: 5000 });
      await expect(page.errorSummary).toContainText('already taken');
    });

    // Regression coverage for #194: the submission action's server-error
    // branch (submission-patterns.form.ts) returns a field-level error
    // WITHOUT calling `formData().reset()` — unlike the success branch,
    // which resets immediately and drives `submittedStatus` straight back to
    // 'unsubmitted'. That means the green "Submitted" badge (the
    // @case('submitted') branch of the state indicator's @switch) should
    // stay visible at the same time as the error summary. No existing test
    // ever asserted the badge for this branch — only `errorSummary` was
    // checked.
    test('badge shows the "Submitted" state alongside a simulated server error, not "Ready to Submit"', async () => {
      await page.fillField('username', 'taken_user');
      await page.fillField('password', 'password123');
      await page.fillField('confirmPassword', 'password123');
      await page.page.getByLabel('Simulate server error').check();

      await page.submit();

      await expect(page.errorSummary).toBeVisible({ timeout: 5000 });
      await expect(page.stateBadge).toContainText('Submitted');
      await expect(page.stateBadge).not.toContainText('Ready to Submit');
      await expect(page.stateBadge).not.toContainText(
        'Unhandled submittedStatus',
      );
    });
  });

  test.describe('Error Summary (GOV.UK Pattern)', () => {
    test('should NOT display error summary on initial page load', async () => {
      await expect(page.errorSummary).not.toBeVisible();
    });

    test('should display error summary after submitting empty form', async () => {
      await test.step('Submit empty form', async () => {
        await page.submit();
      });

      await test.step('Verify error summary is visible', async () => {
        await expect(page.errorSummary).toBeVisible();
      });
    });

    test('should display configured summary label', async () => {
      await page.submit();

      await expect(page.errorSummary).toContainText(
        'Please fix the following errors before submitting:',
      );
    });

    test('should list field errors as clickable entries', async () => {
      await page.submit();

      await expect(page.errorSummaryEntries).not.toHaveCount(0);

      // Each required field error should be present
      await expect(page.errorSummary).toContainText('Username is required');
      await expect(page.errorSummary).toContainText('Password is required');
      await expect(page.errorSummary).toContainText(
        'Please confirm your password',
      );
    });

    test('should focus the corresponding field when an entry is clicked', async () => {
      await test.step('Trigger errors', async () => {
        await page.submit();
        await expect(page.errorSummary).toBeVisible();
      });

      await test.step('Click username error entry', async () => {
        const usernameEntry = page.errorSummaryEntries.filter({
          hasText: 'Username is required',
        });
        await usernameEntry.click();
      });

      await test.step('Username input should be focused', async () => {
        await expect(page.page.locator('#username')).toBeFocused();
      });
    });

    test('should hide error summary once all errors are resolved', async () => {
      await test.step('Trigger errors via submit', async () => {
        await page.submit();
        await expect(page.errorSummary).toBeVisible();
      });

      await test.step('Fill in valid data', async () => {
        await page.fillField('username', 'valid_user');
        await page.fillField('password', 'password123');
        await page.fillField('confirmPassword', 'password123');
      });

      await test.step('Error summary should disappear', async () => {
        await expect(page.errorSummary).not.toBeVisible();
      });
    });

    test('should respect on-submit strategy — hidden until submit attempt', async () => {
      await test.step('Switch to on-submit strategy', async () => {
        await page.selectErrorMode('onSubmit');
      });

      await test.step('Blur fields without submitting', async () => {
        await page.page.locator('#username').focus();
        await page.page.locator('#username').blur();
        await page.page.locator('#password').focus();
        await page.page.locator('#password').blur();
      });

      await test.step('Error summary should still be hidden', async () => {
        await expect(page.errorSummary).not.toBeVisible();
      });

      await test.step('Submit to trigger errors', async () => {
        await page.submit();
      });

      await test.step('Error summary should now be visible', async () => {
        await expect(page.errorSummary).toBeVisible();
      });
    });

    test('should respect immediate strategy — visible as soon as field is touched', async () => {
      await test.step('Switch to immediate strategy', async () => {
        await page.selectErrorMode('immediate');
      });

      await test.step('Error summary visible immediately (no submit needed)', async () => {
        // With immediate strategy, errors show without any interaction required
        await expect(page.errorSummary).toBeVisible();
      });
    });
  });
});
