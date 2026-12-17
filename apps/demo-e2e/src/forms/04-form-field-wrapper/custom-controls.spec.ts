import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';

import { ROLE_ALERT_SELECTOR } from '../../fixtures/aria-selectors';
import {
  collectConsoleErrors,
  verifyNoErrorsOnInitialLoad,
} from '../../fixtures/form-validation.fixture';
import { CustomControlsPage } from '../../page-objects/custom-controls.page';

/**
 * Read an element's *visible* border color.
 *
 * A border painted with `border-style: none` or `border-width: 0` renders
 * nothing, so its `border-color` is inert and not observable. Normalizing those
 * to a sentinel keeps border comparisons focused on what the user actually sees
 * (the outline chrome) rather than an invisible color value that can differ
 * without any visual effect.
 */
async function readVisibleBorderColor(content: Locator): Promise<string> {
  return content.evaluate((element) => {
    const styles = window.getComputedStyle(element);
    if (styles.borderStyle === 'none' || styles.borderWidth === '0px') {
      return 'none';
    }
    return styles.borderColor;
  });
}

/**
 * Tests for Custom Controls demo page.
 * Route: /form-field-wrapper/custom-controls
 *
 * Verifies that custom FormValueControl components (RatingControl) work
 * correctly with ngx-form-field-wrapper, including:
 * - Auto-derivation of fieldName from custom control's id attribute
 * - ARIA attributes for accessibility
 * - Error display integration
 * - Keyboard navigation
 */
test.describe('Custom Signal Forms Controls', () => {
  let page: CustomControlsPage;

  test.beforeEach(async ({ page: playwrightPage }) => {
    page = new CustomControlsPage(playwrightPage);
    await page.goto();
  });

  test('should NOT show errors on initial page load', async ({
    page: playwrightPage,
  }) => {
    await verifyNoErrorsOnInitialLoad(playwrightPage);
    await expect(page.form).toBeVisible();
  });

  // Regression test for #166 finding #1: this page follows the documented,
  // recommended id-derivation path for every wrapper (explicit fieldName is
  // never set) and projects ngx-form-field-hint under several of them —
  // exactly the trigger condition audit #145 identified for a false-positive
  // "Could not resolve a deterministic field name for ngx-form-field-wrapper"
  // dev console.error firing on first render, one render before the id
  // resolves. The toolkit's form-field-wrapper.ts (afterEveryRender write
  // phase, see #warnedUnresolvedFieldName there) already gates this
  // diagnostic on the post-render snapshot rather than the pre-render
  // computed, so this should never fire — this test pins that down.
  test('should not log the "could not resolve a deterministic field name" dev warning', async ({
    page: playwrightPage,
  }) => {
    const consoleErrors = collectConsoleErrors(playwrightPage);
    const freshPage = new CustomControlsPage(playwrightPage);
    await freshPage.goto();
    await expect(freshPage.form).toBeVisible();

    // Interact with a couple of hint-bearing custom controls to exercise
    // more than just the very first render pass.
    await freshPage.ratingControl.focus();
    await freshPage.ratingControl.blur();

    const fieldNameWarnings = consoleErrors.filter((message) =>
      message.includes('Could not resolve a deterministic field name'),
    );
    expect(fieldNameWarnings).toEqual([]);
  });

  test.describe('Rating Control Rendering', () => {
    test('should render custom rating controls', async () => {
      await test.step('Verify rating control is visible', async () => {
        await expect(page.ratingControl).toBeVisible();
        await expect(page.serviceRatingControl).toBeVisible();
        await expect(page.wouldRecommendControl).toBeVisible();
        await expect(page.emailUpdatesSwitch).toBeVisible();
        await expect(page.shareReviewPubliclyCheckbox).toBeVisible();
        await expect(page.accessibilityAuditControl).toBeVisible();
      });

      await test.step('Verify rating control has correct number of stars', async () => {
        // Product rating has 5 stars
        const productStars = page.getStars(page.ratingControl);
        await expect(productStars).toHaveCount(5);

        // Service rating has 5 stars
        const serviceStars = page.getStars(page.serviceRatingControl);
        await expect(serviceStars).toHaveCount(5);

        // Would recommend has 2 stars
        const recommendStars = page.getStars(page.wouldRecommendControl);
        await expect(recommendStars).toHaveCount(2);
      });
    });

    test('should have correct ARIA attributes on rating controls', async () => {
      await test.step('Verify role="slider" on rating control', async () => {
        await expect(page.ratingControl).toHaveAttribute('role', 'slider');
        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'role',
          'slider',
        );
      });

      await test.step('Verify aria-valuemin and aria-valuemax', async () => {
        await expect(page.ratingControl).toHaveAttribute('aria-valuemin', '0');
        await expect(page.ratingControl).toHaveAttribute('aria-valuemax', '5');
      });

      await test.step('Verify initial aria-valuenow is 0', async () => {
        await expect(page.ratingControl).toHaveAttribute('aria-valuenow', '0');
        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'aria-valuenow',
          '0',
        );
      });
    });

    test('keeps a visible keyboard focus indicator on the plain-wrapped rating control', async ({
      page: playwrightPage,
    }) => {
      await page.ratingControl.focus();
      await playwrightPage.keyboard.press('Tab');
      await playwrightPage.keyboard.press('Shift+Tab');

      await expect(page.ratingControl).toBeFocused();
      await expect
        .poll(() =>
          page.ratingControl.evaluate(
            (element) => getComputedStyle(element).boxShadow,
          ),
        )
        .not.toBe('none');
    });
  });

  test.describe('Rating Control Interaction', () => {
    test('should update rating value on click', async () => {
      await test.step('Click 4th star', async () => {
        await page.selectStar(page.ratingControl, 4);
      });

      await test.step('Verify aria-valuenow updated', async () => {
        await expect(page.ratingControl).toHaveAttribute('aria-valuenow', '4');
      });

      await test.step('Verify rating value updated', async () => {
        const value = await page.getRatingValue(page.ratingControl);
        expect(value).toBe(4);
      });

      await test.step('Verify 4 stars are filled', async () => {
        const filledStars = page.getFilledStars(page.ratingControl);
        await expect(filledStars).toHaveCount(4);
      });
    });

    test('should support keyboard navigation', async () => {
      await test.step('Focus rating control', async () => {
        await page.ratingControl.focus();
      });

      await test.step('Press ArrowRight to increase rating', async () => {
        await page.ratingControl.press('ArrowRight');
        await expect(page.ratingControl).toHaveAttribute('aria-valuenow', '1');
      });

      await test.step('Press ArrowRight again', async () => {
        await page.ratingControl.press('ArrowRight');
        await expect(page.ratingControl).toHaveAttribute('aria-valuenow', '2');
      });

      await test.step('Press ArrowLeft to decrease rating', async () => {
        await page.ratingControl.press('ArrowLeft');
        await expect(page.ratingControl).toHaveAttribute('aria-valuenow', '1');
      });

      await test.step('Press End to go to max rating', async () => {
        await page.ratingControl.press('End');
        await expect(page.ratingControl).toHaveAttribute('aria-valuenow', '5');
      });

      await test.step('Press Home to go to min rating', async () => {
        await page.ratingControl.press('Home');
        await expect(page.ratingControl).toHaveAttribute('aria-valuenow', '0');
      });
    });

    test('should toggle the switch control with the expected accessibility label', async () => {
      await test.step('Verify the switch starts unchecked with an accessible name', async () => {
        await expect(page.emailUpdatesSwitch).not.toBeChecked();
        await expect(page.emailUpdatesSwitch).toHaveAccessibleName(
          /email updates/iu,
        );
      });

      await test.step('Toggle the switch on and off', async () => {
        await page.emailUpdatesSwitch.click();
        await expect(page.emailUpdatesSwitch).toBeChecked();

        await page.emailUpdatesSwitch.press('Space');
        await expect(page.emailUpdatesSwitch).not.toBeChecked();
      });
    });

    test('should show and clear switch errors within the form-field wrapper', async () => {
      await test.step('Touch the switch without enabling it', async () => {
        await page.emailUpdatesSwitch.focus();
        await page.emailUpdatesSwitch.blur();
      });

      await test.step('Verify the wrapper exposes the switch error state', async () => {
        const switchError = page.getErrorById('emailUpdates');
        const switchWrapper = page.getWrapperByControlId('emailUpdates');

        await expect(switchError).toBeVisible();
        await expect(switchError).toContainText(
          'Enable email updates to complete this demo',
        );
        await expect(page.emailUpdatesSwitch).toHaveAttribute(
          'aria-invalid',
          'true',
        );
        await expect(page.emailUpdatesSwitch).toHaveAttribute(
          'aria-describedby',
          /emailUpdates-error/u,
        );
        await expect(switchWrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--invalid/u,
        );
      });

      await test.step('Verify enabling the switch clears the error', async () => {
        await page.emailUpdatesSwitch.click();

        await expect(page.emailUpdatesSwitch).toBeChecked();
        await expect(page.getErrorById('emailUpdates')).toHaveCount(0);
        await expect(page.emailUpdatesSwitch).toHaveAttribute(
          'aria-invalid',
          'false',
        );
        await expect(page.emailUpdatesSwitch).not.toHaveAttribute(
          'aria-describedby',
          /emailUpdates-error/u,
        );
      });
    });

    test('should opt a standard checkbox into toolkit checkbox ARIA and wrapper state', async () => {
      await test.step('Touch the checkbox without enabling it', async () => {
        await page.shareReviewPubliclyCheckbox.focus();
        await page.shareReviewPubliclyCheckbox.blur();
      });

      await test.step('Verify checkbox wrapper metadata and ARIA wiring', async () => {
        const checkboxError = page.getErrorById('shareReviewPublicly');
        const checkboxWrapper = page.getWrapperByControlId(
          'shareReviewPublicly',
        );

        await expect(checkboxError).toBeVisible();
        await expect(checkboxError).toContainText(
          'Please confirm that this review can be shared publicly',
        );
        await expect(page.shareReviewPubliclyCheckbox).toHaveAttribute(
          'aria-invalid',
          'true',
        );
        await expect(page.shareReviewPubliclyCheckbox).toHaveAttribute(
          'aria-describedby',
          /shareReviewPublicly-error/u,
        );
        await expect(checkboxWrapper).toHaveAttribute(
          'data-ngx-signal-form-control-kind',
          'checkbox',
        );
        await expect(checkboxWrapper).toHaveAttribute(
          'data-ngx-signal-form-control-layout',
          'group',
        );
      });

      await test.step('Verify checking the checkbox clears the error', async () => {
        await page.shareReviewPubliclyCheckbox.click();

        await expect(page.shareReviewPubliclyCheckbox).toBeChecked();
        await expect(page.getErrorById('shareReviewPublicly')).toHaveCount(0);
        await expect(page.shareReviewPubliclyCheckbox).toHaveAttribute(
          'aria-invalid',
          'false',
        );
        await expect(page.shareReviewPubliclyCheckbox).not.toHaveAttribute(
          'aria-describedby',
          /shareReviewPublicly-error/u,
        );
      });
    });

    test('should preserve manual ARIA ownership for the preset-driven slider example', async () => {
      await test.step('Verify the slider starts with its hint-only described-by chain', async () => {
        const sliderWrapper = page.getWrapperByControlId('accessibilityAudit');

        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'aria-describedby',
          'accessibilityAudit-hint',
        );
        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'aria-required',
          'true',
        );
        await expect(sliderWrapper).toHaveAttribute(
          'data-ngx-signal-form-control-kind',
          'slider',
        );
        await expect(sliderWrapper).toHaveAttribute(
          'data-ngx-signal-form-control-layout',
          'custom',
        );
        await expect(sliderWrapper).toHaveAttribute(
          'data-ngx-signal-form-control-aria-mode',
          'manual',
        );
      });

      await test.step('Touch the slider without selecting a rating', async () => {
        await page.accessibilityAuditControl.focus();
        await page.accessibilityAuditControl.blur();
      });

      await test.step('Verify the control keeps its own described-by chain when the wrapper error appears', async () => {
        const sliderError = page.getErrorById('accessibilityAudit');

        await expect(sliderError).toBeVisible();
        await expect(sliderError).toContainText(
          'Accessibility audit must be at least 1 star',
        );
        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'aria-describedby',
          'accessibilityAudit-hint accessibilityAudit-error',
        );
        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'aria-invalid',
          'true',
        );
      });

      await test.step('Verify selecting a rating restores the hint-only described-by chain', async () => {
        await page.selectStar(page.accessibilityAuditControl, 4);

        await expect(page.getErrorById('accessibilityAudit')).toHaveCount(0);
        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'aria-describedby',
          'accessibilityAudit-hint',
        );
        await expect(page.accessibilityAuditControl).toHaveAttribute(
          'aria-invalid',
          'false',
        );
      });
    });

    // Regression test for the "audit #218" consistency fix: every
    // ngx-rating-control usage owns its own ARIA (aria-invalid, aria-required,
    // aria-valuenow/valuetext, aria-describedby) via host bindings, so every
    // usage — not just accessibilityAudit — now runs in manual ARIA mode via
    // ngxSignalFormControl="slider". This pins down that rating, serviceRating,
    // and wouldRecommend all resolve the same manual preset and compute their
    // own hint/error described-by chain the parent form provides.
    test('should preserve manual ARIA ownership for the rating, service rating, and would-recommend controls', async () => {
      await test.step('Verify each wrapper opts into the manual slider preset', async () => {
        for (const controlId of ['rating', 'serviceRating', 'wouldRecommend']) {
          const wrapper = page.getWrapperByControlId(controlId);

          await expect(wrapper).toHaveAttribute(
            'data-ngx-signal-form-control-kind',
            'slider',
          );
          await expect(wrapper).toHaveAttribute(
            'data-ngx-signal-form-control-layout',
            'custom',
          );
          await expect(wrapper).toHaveAttribute(
            'data-ngx-signal-form-control-aria-mode',
            'manual',
          );
        }
      });

      // The component no longer hand-authors this marker in its host
      // metadata (#369); it reaches the DOM only via the
      // ngxSignalFormControl directive applied at the call sites.
      await test.step('Verify the rating control host carries the semantics marker', async () => {
        await expect(page.ratingControl).toHaveAttribute(
          'data-ngx-signal-form-control',
          '',
        );
      });

      await test.step('Verify the rating control starts with its hint-only described-by chain', async () => {
        await expect(page.ratingControl).toHaveAttribute(
          'aria-describedby',
          'rating-hint',
        );
        await expect(page.ratingControl).toHaveAttribute(
          'aria-required',
          'true',
        );
      });

      await test.step('Verify serviceRating has no hint, so its described-by chain starts empty', async () => {
        await expect(page.serviceRatingControl).not.toHaveAttribute(
          'aria-describedby',
        );
      });

      await test.step('Touch rating and serviceRating without selecting a value', async () => {
        await page.ratingControl.focus();
        await page.ratingControl.blur();

        await page.serviceRatingControl.focus();
        await page.serviceRatingControl.blur();
      });

      await test.step('Verify each control keeps its own described-by chain when its wrapper error appears', async () => {
        await expect(page.getErrorById('rating')).toBeVisible();
        await expect(page.ratingControl).toHaveAttribute(
          'aria-describedby',
          'rating-hint rating-error',
        );
        await expect(page.ratingControl).toHaveAttribute(
          'aria-invalid',
          'true',
        );

        await expect(page.getErrorById('serviceRating')).toBeVisible();
        await expect(page.serviceRatingControl).toHaveAttribute(
          'aria-describedby',
          'serviceRating-error',
        );
        await expect(page.serviceRatingControl).toHaveAttribute(
          'aria-invalid',
          'true',
        );
      });

      await test.step('Verify selecting a rating restores the hint-only (or empty) described-by chain', async () => {
        await page.selectStar(page.ratingControl, 4);
        await page.selectStar(page.serviceRatingControl, 5);

        await expect(page.getErrorById('rating')).toHaveCount(0);
        await expect(page.ratingControl).toHaveAttribute(
          'aria-describedby',
          'rating-hint',
        );
        await expect(page.ratingControl).toHaveAttribute(
          'aria-invalid',
          'false',
        );

        await expect(page.getErrorById('serviceRating')).toHaveCount(0);
        await expect(page.serviceRatingControl).not.toHaveAttribute(
          'aria-describedby',
        );
        await expect(page.serviceRatingControl).toHaveAttribute(
          'aria-invalid',
          'false',
        );
      });
    });
  });

  test.describe('Form Field Wrapper Integration', () => {
    test('should auto-derive fieldName from custom control id', async () => {
      await test.step('Focus and blur rating control to trigger touched state', async () => {
        await page.ratingControl.focus();
        await page.ratingControl.blur();
      });

      await test.step('Verify error has correct id derived from rating control id', async () => {
        // Error should have id="rating-error" (from control id="rating")
        const errorElement = page.getErrorById('rating');
        await expect(errorElement).toBeVisible();
      });

      await test.step('Verify error contains validation message', async () => {
        const errorElement = page.getErrorById('rating');
        await expect(errorElement).toContainText('Rating');
      });
    });

    test('should link custom control to error via aria-describedby', async () => {
      await test.step('Trigger validation by touching and leaving rating empty', async () => {
        await page.ratingControl.focus();
        await page.ratingControl.blur();
      });

      await test.step('Verify aria-describedby points to error element', async () => {
        // The autoAria directive should add aria-describedby
        await expect(page.ratingControl).toHaveAttribute(
          'aria-describedby',
          /rating-error/u,
        );
      });
    });

    test('should show aria-invalid on invalid custom control', async () => {
      await test.step('Touch the rating control without selecting a value', async () => {
        await page.ratingControl.focus();
        await page.ratingControl.blur();
      });

      await test.step('Verify aria-invalid is set', async () => {
        await expect(page.ratingControl).toHaveAttribute(
          'aria-invalid',
          'true',
        );
      });
    });

    test('should work for multiple custom controls independently', async () => {
      await test.step('Touch both rating controls', async () => {
        await page.ratingControl.focus();
        await page.ratingControl.blur();

        await page.serviceRatingControl.focus();
        await page.serviceRatingControl.blur();
      });

      await test.step('Verify each has its own error with correct id', async () => {
        // rating-error for first control
        const ratingError = page.getErrorById('rating');
        await expect(ratingError).toBeVisible();

        // serviceRating-error for second control
        const serviceError = page.getErrorById('serviceRating');
        await expect(serviceError).toBeVisible();
      });
    });
  });

  test.describe('Form Submission', () => {
    test('should validate custom controls on submission', async () => {
      await test.step('Submit form without filling required fields', async () => {
        await page.submitButton.click();
      });

      await test.step('Verify rating error is shown', async () => {
        const ratingError = page.getErrorById('rating');
        await expect(ratingError).toBeVisible();
      });

      await test.step('Verify product name error is shown', async () => {
        const productNameError = page.getErrorById('productName');
        await expect(productNameError).toBeVisible();
      });

      await test.step('Verify switch error is shown', async () => {
        const switchError = page.getErrorById('emailUpdates');
        await expect(switchError).toBeVisible();
      });

      await test.step('Verify checkbox opt-in error is shown', async () => {
        const checkboxError = page.getErrorById('shareReviewPublicly');
        await expect(checkboxError).toBeVisible();
      });

      await test.step('Verify manual slider error is shown', async () => {
        const sliderError = page.getErrorById('accessibilityAudit');
        await expect(sliderError).toBeVisible();
      });
    });

    test('should submit successfully with valid custom control values', async () => {
      await test.step('Fill form with valid data', async () => {
        await page.fillValidForm();
      });

      await test.step('Verify form is valid', async () => {
        // Check that no errors are visible
        const errors = page.form.locator(ROLE_ALERT_SELECTOR);
        await expect(errors).toHaveCount(0);
      });

      await test.step('Submit form', async () => {
        await page.submitButton.click();
      });

      await test.step('Verify no errors after submission', async () => {
        const errors = page.form.locator(ROLE_ALERT_SELECTOR);
        await expect(errors).toHaveCount(0);
      });
    });
  });

  test.describe('Field-shaped custom controls', () => {
    test('should infer input-like from the autocomplete combobox', async () => {
      const wrapper = page.getWrapperByControlId('framework');

      await test.step('Verify the inner trigger is a combobox with an id', async () => {
        await expect(page.frameworkInput).toHaveAttribute('role', 'combobox');
        await expect(page.frameworkInput).toHaveAttribute('id', 'framework');
      });

      await test.step('Verify the wrapper treats the control as a text field', async () => {
        await expect(wrapper).toHaveAttribute(
          'data-ngx-signal-form-control-kind',
          'input-like',
        );
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--textual/u,
        );
        await expect(wrapper).not.toHaveClass(
          /ngx-signal-form-field-wrapper--padded-control/u,
        );
      });

      await test.step('Verify the inner trigger stays naked', async () => {
        await expect(page.frameworkInput).toHaveCSS('border-width', '0px');
        await expect(page.frameworkChevron).toBeVisible();
      });

      await test.step('Verify auto-ARIA and the required marker target the combobox', async () => {
        const autocompleteHost = wrapper.locator('ngx-aria-autocomplete');

        await expect(page.frameworkInput).toHaveAttribute(
          'aria-required',
          'true',
        );
        await expect(autocompleteHost).not.toHaveAttribute('aria-required');
        await expect(autocompleteHost).not.toHaveAttribute('aria-invalid');
        await expect(autocompleteHost).not.toHaveAttribute('aria-describedby');
        await expect(
          wrapper.locator('.ngx-signal-form-field-wrapper__required-marker'),
        ).toHaveCount(1);
      });
    });

    test('should treat the closed select as input-like without a combobox role', async () => {
      const wrapper = page.getWrapperByControlId('frameworkSelect');

      await test.step('Verify the host is a button listbox trigger, not a combobox', async () => {
        await expect(page.frameworkSelectTrigger).toHaveAttribute(
          'role',
          'button',
        );
        await expect(page.frameworkSelectTrigger).toHaveAttribute(
          'aria-haspopup',
          'listbox',
        );
        await expect(page.frameworkSelectTrigger).not.toHaveAttribute(
          'role',
          'combobox',
        );
        await expect(page.frameworkSelectTrigger).toHaveAttribute(
          'ngxsignalformcontrol',
          'input-like',
        );
      });

      await test.step('Verify the wrapper treats the control as a text field', async () => {
        await expect(wrapper).toHaveAttribute(
          'data-ngx-signal-form-control-kind',
          'input-like',
        );
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--textual/u,
        );
      });
    });

    test('should use the same form-field input type scale as the native text field', async () => {
      await page.showOutlineAppearance();

      await test.step('Verify custom controls inherit wrapper input tokens', async () => {
        const metrics = await page.productNameInput.evaluate((nativeEl) => {
          const read = (el: Element | null) => {
            if (!el) {
              return null;
            }
            const style = getComputedStyle(el);
            return {
              fontSize: style.fontSize,
              lineHeight: style.lineHeight,
              fontWeight: style.fontWeight,
              fontFamily: style.fontFamily,
            };
          };

          const wrapper = nativeEl.closest('ngx-form-field-wrapper');
          const probe = document.createElement('span');
          probe.style.fontSize = 'var(--_input-outline-size)';
          probe.style.lineHeight = 'var(--_input-outline-line-height)';
          probe.style.color = 'var(--_placeholder-color)';
          (wrapper ?? document.body).append(probe);
          const probeStyle = getComputedStyle(probe);
          const tokenFontSize = probeStyle.fontSize;
          const tokenLineHeight = probeStyle.lineHeight;
          const tokenPlaceholderColor = probeStyle.color;
          probe.remove();

          return {
            tokenFontSize,
            tokenLineHeight,
            tokenPlaceholderColor,
            productName: read(nativeEl),
            productNamePlaceholder: getComputedStyle(nativeEl, '::placeholder')
              .color,
            framework: read(document.querySelector('#framework')),
            frameworkPlaceholder: getComputedStyle(
              document.querySelector('#framework') as Element,
              '::placeholder',
            ).color,
            frameworkSelect: read(document.querySelector('#frameworkSelect')),
            frameworkSelectPlaceholder: getComputedStyle(
              document.querySelector(
                '#frameworkSelect .select__value--placeholder',
              ) as Element,
            ).color,
          };
        });

        expect(metrics.productName).not.toBeNull();
        expect(metrics.productName?.fontSize).toBe(metrics.tokenFontSize);
        expect(metrics.productName?.lineHeight).toBe(metrics.tokenLineHeight);
        expect(metrics.framework).toEqual(metrics.productName);
        expect(metrics.frameworkSelect).toEqual(metrics.productName);
        expect(metrics.productNamePlaceholder).toBe(
          metrics.tokenPlaceholderColor,
        );
        expect(metrics.frameworkPlaceholder).toBe(
          metrics.tokenPlaceholderColor,
        );
        expect(metrics.frameworkSelectPlaceholder).toBe(
          metrics.tokenPlaceholderColor,
        );
      });

      await test.step('Verify outline field shells share the same content height', async () => {
        const nativeHeight = await page
          .getWrapperContentByControlId('productName')
          .evaluate((el) => el.getBoundingClientRect().height);
        const autocompleteHeight = await page
          .getWrapperContentByControlId('framework')
          .evaluate((el) => el.getBoundingClientRect().height);
        const selectHeight = await page
          .getWrapperContentByControlId('frameworkSelect')
          .evaluate((el) => el.getBoundingClientRect().height);

        expect(autocompleteHeight).toBe(nativeHeight);
        expect(selectHeight).toBe(nativeHeight);
      });
    });

    test('should pick an autocomplete option and close the popup', async () => {
      await page.frameworkInput.fill('Ang');
      await page.page.getByRole('option', { name: 'Angular' }).click();

      await expect(page.frameworkInput).toHaveValue('Angular');
      await expect(page.frameworkInput).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    test('should clear the picked value when the text no longer matches it', async () => {
      await page.frameworkInput.fill('Ang');
      await page.page.getByRole('option', { name: 'Angular' }).click();
      await page.frameworkInput.fill('zzz');
      await expect(page.frameworkInput).toHaveValue('zzz');

      await page.frameworkInput.blur();

      await expect(page.frameworkInput).toHaveValue('');
      await expect(page.frameworkInput).toHaveAttribute('aria-invalid', 'true');
    });

    test('should name the open listbox of each popup', async () => {
      await page.frameworkInput.click();
      await expect(
        page.page.getByRole('listbox', { name: 'Frameworks' }),
      ).toBeVisible();
      await page.frameworkInput.blur();

      await page.frameworkSelectTrigger.click();
      await expect(
        page.page.getByRole('listbox', { name: 'Frameworks' }),
      ).toBeVisible();
    });

    test('should pick a select option and close the popup', async () => {
      await expect(page.frameworkSelectTrigger).toHaveAccessibleName(
        'Preferred framework (select) Select a framework',
      );

      await page.frameworkSelectTrigger.click();
      await page.page.getByRole('option', { name: 'Angular' }).click();

      await expect(page.frameworkSelectTrigger).toContainText('Angular');
      await expect(page.frameworkSelectTrigger).toHaveAccessibleName(
        'Preferred framework (select) Angular',
      );
      await expect(page.frameworkSelectTrigger).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    test('should support keyboard navigation and selection for the closed select', async () => {
      const listbox = page.page.locator('ul.select__list');

      await page.frameworkSelectTrigger.focus();
      await page.frameworkSelectTrigger.press('ArrowDown');

      await expect(listbox).toBeVisible();
      await expect(listbox).toBeFocused();

      await page.page.keyboard.press('ArrowDown');
      await page.page.keyboard.press('Enter');

      await expect(page.frameworkSelectTrigger).toContainText('React');
      await expect(page.frameworkSelectTrigger).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      await expect(page.frameworkSelectTrigger).toBeFocused();

      await page.frameworkSelectTrigger.press('ArrowDown');
      await expect(listbox).toBeFocused();
      await page.page.keyboard.press('Escape');

      await expect(page.frameworkSelectTrigger).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      await expect(page.frameworkSelectTrigger).toBeFocused();
    });

    test('should keep the popup outside the form-field outline', async () => {
      const autocompleteContent =
        page.getWrapperContentByControlId('framework');

      await test.step('Verify outline contains only the trigger field', async () => {
        await page.showOutlineAppearance();
        await page.frameworkInput.fill('Ang');

        const option = page.page.getByRole('option', { name: 'Angular' });
        await expect(option).toBeVisible();
        await expect(autocompleteContent).toHaveCSS('border-style', 'solid');
        await expect(autocompleteContent).toHaveCSS('border-width', '1px');
        await expect(page.frameworkInput).toHaveCSS('border-width', '0px');

        const optionInsideWrapper = await option.evaluate((element) => {
          return Boolean(element.closest('ngx-form-field-wrapper'));
        });
        expect(optionInsideWrapper).toBe(false);

        const inputFont = await page.frameworkInput.evaluate((el) => {
          const style = getComputedStyle(el);
          return {
            fontSize: style.fontSize,
            fontFamily: style.fontFamily,
            fontWeight: style.fontWeight,
          };
        });
        await expect(option).toHaveCSS('font-size', inputFont.fontSize);
        await expect(option).toHaveCSS('font-family', inputFont.fontFamily);
        await expect(option).toHaveCSS('font-weight', inputFont.fontWeight);
      });
    });
  });

  test.describe('Outline appearance integration', () => {
    test('should apply horizontal orientation only to eligible wrappers in standard mode', async () => {
      await test.step('Switch the demo to horizontal orientation', async () => {
        await page.showStandardAppearance();
        await page.showHorizontalOrientation();

        await expect(page.horizontalOrientationButton).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      });

      await test.step('Verify textual and custom plain wrappers resolve to horizontal', async () => {
        for (const controlId of [
          'productName',
          'framework',
          'frameworkSelect',
          'feedback',
          'rating',
          'serviceRating',
          'wouldRecommend',
          'accessibilityAudit',
        ]) {
          const wrapper = page.getWrapperByControlId(controlId);

          await expect(wrapper).toHaveAttribute(
            'data-orientation',
            'horizontal',
          );
          await expect(wrapper).toHaveClass(
            /ngx-signal-form-field-wrapper--horizontal/u,
          );
        }
      });

      await test.step('Verify selection rows keep their vertical layout semantics', async () => {
        for (const controlId of ['emailUpdates', 'shareReviewPublicly']) {
          const wrapper = page.getWrapperByControlId(controlId);

          await expect(wrapper).toHaveAttribute('data-orientation', 'vertical');
          await expect(wrapper).not.toHaveClass(
            /ngx-signal-form-field-wrapper--horizontal/u,
          );
        }
      });
    });

    test('should disable horizontal orientation when the page switches to outline mode', async () => {
      await test.step('Switch to horizontal first so the page has to resolve back to vertical', async () => {
        await page.showStandardAppearance();
        await page.showHorizontalOrientation();
        await expect(page.horizontalOrientationButton).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      });

      await test.step('Switch to outline mode', async () => {
        await page.showOutlineAppearance();

        await expect(page.outlineAppearanceButton).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await expect(page.horizontalOrientationButton).toBeDisabled();
        await expect(page.verticalOrientationButton).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      });

      await test.step('Verify wrappers resolve back to vertical orientation', async () => {
        for (const controlId of [
          'productName',
          'framework',
          'frameworkSelect',
          'feedback',
          'rating',
        ]) {
          const wrapper = page.getWrapperByControlId(controlId);

          await expect(wrapper).toHaveAttribute('data-orientation', 'vertical');
          await expect(wrapper).not.toHaveClass(
            /ngx-signal-form-field-wrapper--horizontal/u,
          );
        }
      });
    });

    test('should apply outline only to native textual wrappers while custom plain and selection rows keep their own layouts', async () => {
      await test.step('Switch the demo to outline mode', async () => {
        await page.showOutlineAppearance();
        await expect(page.outlineAppearanceButton).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      });

      await test.step('Verify native textual wrappers receive outline styling hooks', async () => {
        for (const controlId of ['productName', 'feedback']) {
          const wrapper = page.getWrapperByControlId(controlId);
          await expect(wrapper).toHaveAttribute('outline', '');
          await expect(wrapper).toHaveClass(/ngx-signal-forms-outline/u);
        }
      });

      await test.step('Verify the field-shaped autocomplete uses the shared outline shell', async () => {
        const wrapper = page.getWrapperByControlId('framework');
        const content = page.getWrapperContentByControlId('framework');

        await expect(wrapper).toHaveAttribute('outline', '');
        await expect(wrapper).toHaveClass(/ngx-signal-forms-outline/u);
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--textual/u,
        );
        await expect(wrapper).toHaveAttribute(
          'data-ngx-signal-form-control-kind',
          'input-like',
        );
        await expect(content).toHaveCSS('border-style', 'solid');
        await expect(content).toHaveCSS('border-width', '1px');
        await expect(page.frameworkInput).toHaveCSS('border-width', '0px');
        await expect(page.frameworkChevron).toBeVisible();

        await page.frameworkInput.focus();
        await expect(content).not.toHaveCSS('box-shadow', 'none');
      });

      await test.step('Verify the field-shaped select uses the shared outline shell', async () => {
        const wrapper = page.getWrapperByControlId('frameworkSelect');
        const content = page.getWrapperContentByControlId('frameworkSelect');

        await expect(wrapper).toHaveClass(/ngx-signal-forms-outline/u);
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--textual/u,
        );
        await expect(wrapper).toHaveAttribute(
          'data-ngx-signal-form-control-kind',
          'input-like',
        );
        await expect(content).toHaveCSS('border-style', 'solid');
        await expect(page.frameworkSelectTrigger).toHaveCSS(
          'border-width',
          '0px',
        );
        await expect(page.frameworkSelectChevron).toBeVisible();
      });

      await test.step('Verify custom rating and slider wrappers stay plain even when the demo toggles to outline mode', async () => {
        for (const controlId of [
          'rating',
          'serviceRating',
          'wouldRecommend',
          'accessibilityAudit',
        ]) {
          const wrapper = page.getWrapperByControlId(controlId);
          await expect(wrapper).not.toHaveAttribute('outline', '');
          await expect(wrapper).toHaveClass(/ngx-signal-forms-plain/u);
          await expect(wrapper).not.toHaveClass(/ngx-signal-forms-outline/u);
        }
      });

      await test.step('Verify switch and checkbox rows keep their semantic layouts without text-field outline chrome', async () => {
        for (const controlId of ['emailUpdates', 'shareReviewPublicly']) {
          const wrapper = page.getWrapperByControlId(controlId);
          await expect(wrapper).not.toHaveAttribute('outline', '');
          await expect(wrapper).not.toHaveClass(/ngx-signal-forms-outline/u);
        }

        await expect(
          page.getWrapperByControlId('emailUpdates'),
        ).toHaveAttribute(
          'data-ngx-signal-form-control-layout',
          'inline-control',
        );
        await expect(
          page.getWrapperByControlId('shareReviewPublicly'),
        ).toHaveAttribute('data-ngx-signal-form-control-layout', 'group');
      });
    });

    test('should keep invalid outline borders only for outlined native textual required fields', async () => {
      const outlinedControlIds = [
        'productName',
        'framework',
        'frameworkSelect',
      ] as const;
      const plainControlIds = [
        'rating',
        'serviceRating',
        'accessibilityAudit',
      ] as const;
      const rowControlIds = ['emailUpdates', 'shareReviewPublicly'] as const;
      const initialBorderColors = new Map<string, string>();

      await test.step('Switch to outline mode and submit the empty form', async () => {
        await page.showOutlineAppearance();
        await expect(page.outlineAppearanceButton).toHaveAttribute(
          'aria-pressed',
          'true',
        );

        for (const controlId of [
          ...outlinedControlIds,
          ...plainControlIds,
          ...rowControlIds,
        ]) {
          const content = page.getWrapperContentByControlId(controlId);
          initialBorderColors.set(
            controlId,
            await readVisibleBorderColor(content),
          );
        }

        await page.submitButton.click();
      });

      await test.step('Verify outlined native wrappers render the shared error border', async () => {
        for (const controlId of outlinedControlIds) {
          const wrapper = page.getWrapperByControlId(controlId);
          const content = page.getWrapperContentByControlId(controlId);
          const initialBorderColor = initialBorderColors.get(controlId);

          await expect(wrapper).toHaveClass(
            /ngx-signal-form-field-wrapper--invalid/u,
          );
          expect(initialBorderColor).toBeDefined();

          await expect
            .poll(() => readVisibleBorderColor(content))
            .not.toBe(initialBorderColor);
        }
      });

      await test.step('Verify plain custom wrappers still report invalid state without outline chrome', async () => {
        for (const controlId of plainControlIds) {
          const wrapper = page.getWrapperByControlId(controlId);
          const initialBorderColor = initialBorderColors.get(controlId);
          const content = page.getWrapperContentByControlId(controlId);

          await expect(wrapper).toHaveClass(
            /ngx-signal-form-field-wrapper--invalid/u,
          );
          await expect(wrapper).toHaveClass(/ngx-signal-forms-plain/u);
          await expect(wrapper).not.toHaveClass(/ngx-signal-forms-outline/u);
          expect(initialBorderColor).toBeDefined();

          await expect
            .poll(() => readVisibleBorderColor(content))
            .toBe(initialBorderColor);
        }
      });

      await test.step('Verify row-based controls stay non-outlined even when invalid', async () => {
        for (const controlId of rowControlIds) {
          const wrapper = page.getWrapperByControlId(controlId);
          const content = page.getWrapperContentByControlId(controlId);
          const initialBorderColor = initialBorderColors.get(controlId);

          await expect(wrapper).toHaveClass(
            /ngx-signal-form-field-wrapper--invalid/u,
          );
          await expect(wrapper).not.toHaveClass(/ngx-signal-forms-outline/u);
          await expect(wrapper).not.toHaveAttribute('outline', '');
          expect(initialBorderColor).toBeDefined();

          await expect
            .poll(() => readVisibleBorderColor(content))
            .toBe(initialBorderColor);
        }
      });
    });

    test('should keep plain rating controls aligned with shared wrapper padding when the page switches to outline mode', async () => {
      await test.step('Switch to outline mode', async () => {
        await page.showOutlineAppearance();
        await expect(page.outlineAppearanceButton).toHaveAttribute(
          'aria-pressed',
          'true',
        );

        await expect(page.getWrapperByControlId('productName')).toHaveClass(
          /ngx-signal-forms-outline/u,
        );

        for (const controlId of ['rating', 'serviceRating', 'wouldRecommend']) {
          await expect(page.getWrapperByControlId(controlId)).toHaveClass(
            /ngx-signal-forms-plain/u,
          );
          await expect(page.getWrapperByControlId(controlId)).not.toHaveClass(
            /ngx-signal-forms-outline/u,
          );
        }
      });

      await test.step('Verify plain rating wrappers keep the shared horizontal padding', async () => {
        const productNamePadding = await page
          .getWrapperContentByControlId('productName')
          .evaluate((element) => {
            const styles = window.getComputedStyle(element);

            return {
              paddingLeft: styles.paddingLeft,
              paddingRight: styles.paddingRight,
            };
          });

        for (const controlId of ['rating', 'serviceRating', 'wouldRecommend']) {
          const padding = await page
            .getWrapperContentByControlId(controlId)
            .evaluate((element) => {
              const styles = window.getComputedStyle(element);

              return {
                paddingLeft: styles.paddingLeft,
                paddingRight: styles.paddingRight,
              };
            });

          expect(padding).toEqual(productNamePadding);
        }
      });

      await test.step('Verify plain rating controls stay flush-left inside their wrapper layout', async () => {
        for (const controlId of ['rating', 'serviceRating', 'wouldRecommend']) {
          const control = page.form.locator(`#${controlId}`);

          const geometry = await control.evaluate((element) => {
            const controlRect = element.getBoundingClientRect();
            const parentRect = element.parentElement?.getBoundingClientRect();

            return {
              offsetFromParentLeft: parentRect
                ? Math.round(controlRect.left - parentRect.left)
                : null,
            };
          });

          expect(geometry.offsetFromParentLeft).toBe(0);
        }
      });
    });
  });

  test.describe('Visual regression', () => {
    test('should match the standard vertical wrapper baseline', async () => {
      await test.step('Show the standard vertical state', async () => {
        await page.showStandardAppearance();
        await page.showVerticalOrientation();
      });

      await test.step('Verify native textual wrappers resolve to standard + vertical', async () => {
        const wrapper = page.getWrapperByControlId('productName');

        await expect(wrapper).toHaveAttribute('data-orientation', 'vertical');
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--textual/u,
        );
        await expect(wrapper).not.toHaveClass(/ngx-signal-forms-plain/u);
        await expect(wrapper).not.toHaveClass(
          /ngx-signal-form-field-wrapper--horizontal/u,
        );
      });
    });

    test('should match the standard horizontal wrapper baseline', async () => {
      await test.step('Show the standard horizontal state', async () => {
        await page.showStandardAppearance();
        await page.showHorizontalOrientation();
      });

      await test.step('Verify native textual wrappers resolve to standard + horizontal', async () => {
        const wrapper = page.getWrapperByControlId('productName');

        await expect(wrapper).toHaveAttribute('data-orientation', 'horizontal');
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--textual/u,
        );
        await expect(wrapper).not.toHaveClass(/ngx-signal-forms-plain/u);
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--horizontal/u,
        );
      });
    });

    test('should keep outline vertical wrapper layout contracts stable', async () => {
      await test.step('Show the outline state', async () => {
        await page.showOutlineAppearance();
      });

      await test.step('Verify outlined textual wrappers and plain custom wrappers keep expected classes', async () => {
        const outlinedWrapper = page.getWrapperByControlId('productName');
        await expect(outlinedWrapper).toHaveClass(/ngx-signal-forms-outline/u);

        for (const controlId of ['rating', 'serviceRating', 'wouldRecommend']) {
          const wrapper = page.getWrapperByControlId(controlId);
          await expect(wrapper).toHaveClass(/ngx-signal-forms-plain/u);
          await expect(wrapper).not.toHaveClass(/ngx-signal-forms-outline/u);
        }
      });

      await test.step('Verify plain custom wrappers keep horizontal padding parity with outlined textual wrappers', async () => {
        const outlinedPadding = await page
          .getWrapperContentByControlId('productName')
          .evaluate((element) => {
            const styles = window.getComputedStyle(element);

            return {
              paddingLeft: styles.paddingLeft,
              paddingRight: styles.paddingRight,
            };
          });

        for (const controlId of ['rating', 'serviceRating', 'wouldRecommend']) {
          const padding = await page
            .getWrapperContentByControlId(controlId)
            .evaluate((element) => {
              const styles = window.getComputedStyle(element);

              return {
                paddingLeft: styles.paddingLeft,
                paddingRight: styles.paddingRight,
              };
            });

          expect(padding).toEqual(outlinedPadding);
        }
      });
    });

    test('should match the plain horizontal wrapper baseline', async () => {
      await test.step('Show the plain horizontal state', async () => {
        await page.showPlainAppearance();
        await page.showHorizontalOrientation();
      });

      await test.step('Verify native textual wrappers resolve to plain + horizontal', async () => {
        const wrapper = page.getWrapperByControlId('productName');

        await expect(wrapper).toHaveAttribute('data-orientation', 'horizontal');
        await expect(wrapper).toHaveClass(/ngx-signal-forms-plain/u);
        await expect(wrapper).toHaveClass(
          /ngx-signal-form-field-wrapper--horizontal/u,
        );
      });
    });
  });

  test.describe('Mixed Native and Custom Controls', () => {
    test('should handle mix of native inputs and custom controls', async () => {
      await test.step('Fill native input', async () => {
        await page.productNameInput.fill('Test Product');
        await page.productNameInput.blur();
      });

      await test.step('Select custom rating', async () => {
        await page.selectStar(page.ratingControl, 5);
      });

      await test.step('Fill textarea', async () => {
        await page.feedbackTextarea.fill('Great experience!');
      });

      await test.step('Verify native input error id is correct', async () => {
        // Clear and blur to trigger error
        await page.productNameInput.clear();
        await page.productNameInput.blur();

        const productNameError = page.getErrorById('productName');
        await expect(productNameError).toBeVisible();
      });

      await test.step('Verify custom control maintains its error id', async () => {
        // Clear rating and blur
        await page.ratingControl.focus();
        await page.ratingControl.press('Home'); // Set to 0
        await page.ratingControl.blur();

        const ratingError = page.getErrorById('rating');
        await expect(ratingError).toBeVisible();
      });
    });
  });

  // Regression coverage for issue #272: LegacyDatepickerAdapterComponent, a
  // FormValueControl<Date | null> adapter around a self-contained fake
  // "legacy" third-party datepicker widget. See
  // apps/demo/src/app/shared/controls/legacy-datepicker-adapter.ts for the
  // full design writeup this pins down.
  test.describe('Legacy Datepicker Adapter', () => {
    test('should anchor the calendar popup next to its trigger', async () => {
      await expect(page.birthDateTrigger).toHaveAttribute(
        'popovertarget',
        'birthDate-popup',
      );
      await expect(page.birthDatePopup).toHaveAttribute(
        'id',
        'birthDate-popup',
      );

      await page.birthDateTrigger.click();
      await expect(page.birthDatePopup).toBeVisible();

      const [popupBox, triggerBox] = await Promise.all([
        page.birthDatePopup.boundingBox(),
        page.birthDateTrigger.boundingBox(),
      ]);

      expect(popupBox).not.toBeNull();
      expect(triggerBox).not.toBeNull();

      const inlineOverlap =
        Math.min(
          popupBox!.x + popupBox!.width,
          triggerBox!.x + triggerBox!.width,
        ) - Math.max(popupBox!.x, triggerBox!.x);
      const blockGap = Math.max(
        popupBox!.y - (triggerBox!.y + triggerBox!.height),
        triggerBox!.y - (popupBox!.y + popupBox!.height),
        0,
      );

      expect(inlineOverlap).toBeGreaterThan(0);
      expect(blockGap).toBeLessThanOrEqual(8);
    });

    test('should return focus to the trigger when Escape closes the popup', async () => {
      await page.birthDateTrigger.click();
      const day = page.birthDatePopup
        .locator('.legacy-datepicker__day')
        .first();
      await day.focus();

      await page.birthDatePopup.press('Escape');

      await expect(page.birthDatePopup).not.toBeVisible();
      await expect(page.birthDateTrigger).toBeFocused();
    });

    test('should place the calendar trigger outside standard chrome and inside outline chrome', async () => {
      const wrapper = page.getWrapperByControlId('birthDate');
      const content = page.getWrapperContentByControlId('birthDate');

      await test.step('Verify the standard trigger is a separate trailing action', async () => {
        await page.showStandardAppearance();
        await expect(wrapper).not.toHaveClass(/ngx-signal-forms-outline/u);

        const [contentBox, triggerBox, wrapperBox] = await Promise.all([
          content.boundingBox(),
          page.birthDateTrigger.boundingBox(),
          wrapper.boundingBox(),
        ]);

        expect(contentBox).not.toBeNull();
        expect(triggerBox).not.toBeNull();
        expect(wrapperBox).not.toBeNull();
        expect(triggerBox!.x).toBeGreaterThan(
          contentBox!.x + contentBox!.width,
        );
        expect(
          Math.abs(
            triggerBox!.x +
              triggerBox!.width -
              (wrapperBox!.x + wrapperBox!.width),
          ),
        ).toBeLessThanOrEqual(4);
      });

      await test.step('Verify the outline trigger is the integrated trailing action', async () => {
        await page.showOutlineAppearance();
        await expect(wrapper).toHaveClass(/ngx-signal-forms-outline/u);

        const [contentBox, inputBox, triggerBox] = await Promise.all([
          content.boundingBox(),
          page.birthDateInput.boundingBox(),
          page.birthDateTrigger.boundingBox(),
        ]);

        expect(contentBox).not.toBeNull();
        expect(inputBox).not.toBeNull();
        expect(triggerBox).not.toBeNull();
        expect(triggerBox!.x).toBeGreaterThanOrEqual(
          inputBox!.x + inputBox!.width,
        );
        expect(triggerBox!.x + triggerBox!.width).toBeLessThanOrEqual(
          contentBox!.x + contentBox!.width,
        );
      });
    });

    test('should render the widget with manual ARIA ownership and no wrapper-owned aria-invalid on load', async () => {
      await expect(page.birthDateInput).toBeVisible();
      await expect(page.birthDateInput).toHaveAttribute(
        'aria-invalid',
        'false',
      );

      // Manual ARIA mode: the adapter host (not the wrapper, and not the
      // widget's internal input) carries the semantics marker, matching the
      // `ngxSignalFormControlAria="manual"` declared in the template.
      await expect(page.birthDateAdapterHost).toHaveAttribute(
        'data-ngx-signal-form-control-aria-mode',
        'manual',
      );
    });

    test('should forward aria-describedby/aria-invalid onto the widget internal input, not the adapter host', async () => {
      await test.step('Touch the field with unparseable text to trigger a parse error', async () => {
        await page.birthDateInput.fill('not-a-date');
        await page.birthDateInput.blur();
      });

      await test.step('Verify the described-by/invalid attributes land on the real input', async () => {
        await expect(page.birthDateInput).toHaveAttribute(
          'aria-invalid',
          'true',
        );
        await expect(page.birthDateInput).toHaveAttribute(
          'aria-describedby',
          /birthDate-error/u,
        );
      });

      await test.step('Verify the error message renders as a parse error', async () => {
        const error = page.getErrorById('birthDate');
        await expect(error).toBeVisible();
        await expect(error).toContainText(/not a date in yyyy-mm-dd format/iu);
      });
    });

    test('should surface an impossible calendar date as a parse error', async () => {
      await page.birthDateInput.fill('2026-02-30');
      await page.birthDateInput.blur();

      const error = page.getErrorById('birthDate');
      await expect(error).toBeVisible();
      await expect(error).toContainText(/not a real calendar date/iu);
    });

    test('should clear the parse error once the typed text becomes a real date', async () => {
      await test.step('Trigger the parse error', async () => {
        await page.birthDateInput.fill('garbage');
        await page.birthDateInput.blur();
        await expect(page.getErrorById('birthDate')).toBeVisible();
      });

      await test.step('Replace it with a real date', async () => {
        await page.birthDateInput.fill('');
        await page.birthDateInput.fill('1990-05-17');
        await page.birthDateInput.blur();
      });

      await test.step('Verify the error clears and aria-invalid resets', async () => {
        await expect(page.getErrorById('birthDate')).toHaveCount(0);
        await expect(page.birthDateInput).toHaveAttribute(
          'aria-invalid',
          'false',
        );
      });
    });

    test('should not mark the field touched while focus moves within the widget, but does once focus truly leaves', async () => {
      await test.step('Seed invalid text, then move focus from the input to the widget trigger button', async () => {
        // Invalid text first: a false-positive touch (e.g. from a naive
        // (blur) on the input, which the composite focusout +
        // relatedTarget hook exists to avoid) must be observable as a
        // rendered `parse` error below. An empty, valid field would pass
        // this assertion even with a plain (blur) adapter.
        await page.birthDateInput.fill('bad-date');
        await page.birthDateInput.focus();
        await page.birthDateTrigger.focus();
      });

      await test.step('Verify no error renders yet — the internal hop did not touch the field', async () => {
        // aria-invalid mirrors the field's raw validity unconditionally
        // (same convention as the rating controls elsewhere on this page),
        // so it is not gated by touched and is not the discriminating
        // signal here. The rendered error message is what the wrapper's
        // 'on-touch' strategy actually gates.
        await expect(page.getErrorById('birthDate')).toHaveCount(0);
      });

      await test.step('Verify leaving the whole widget does mark it touched', async () => {
        await page.productNameInput.focus();

        await expect(page.getErrorById('birthDate')).toBeVisible();
        await expect(page.birthDateInput).toHaveAttribute(
          'aria-invalid',
          'true',
        );
      });
    });

    test('should round-trip a value picked from the popup calendar and clear it on reset', async () => {
      await test.step('Pick a date from the popup', async () => {
        await page.pickTodayInBirthDatePopup();
      });

      await test.step('Verify the text input reflects the picked date and the popup closed', async () => {
        await expect(page.birthDatePopup).toBeHidden();
        await expect(page.birthDateInput).not.toHaveValue('');
      });

      await test.step('Reset the form and verify the widget clears back to empty', async () => {
        await page.getSubmitButton(/reset/iu).click();
        await expect(page.birthDateInput).toHaveValue('');
      });
    });
  });
});
