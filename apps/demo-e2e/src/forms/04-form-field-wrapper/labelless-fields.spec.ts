import { expect, test } from '@ngx-signal-forms/e2e-testing';
import { LabellessFieldsPage } from '../../page-objects/labelless-fields.page';

test.describe('Labelless Form Fields', () => {
  let page: LabellessFieldsPage;

  test.beforeEach(async ({ page: playwrightPage }) => {
    page = new LabellessFieldsPage(playwrightPage);
    await page.goto();
  });

  test('hides the label slot when no <label> is projected (standard)', async () => {
    const labelSlot = page.labellessSearchWrapper.locator(
      '.ngx-signal-form-field-wrapper__label',
    );

    await expect(labelSlot).toHaveCSS('display', 'none');
  });

  test('outline appearance shrinks when label is absent @layout', async () => {
    await page.outlineAppearanceButton.click();

    // Amount wrapper is labelless outline; compare it to the labelled
    // comparison wrapper (also outline once the toggle is set).
    const labellessHeight = await page.comparisonLabellessWrapper.evaluate(
      (el: HTMLElement) => el.offsetHeight,
    );
    const labelledHeight = await page.comparisonLabelledWrapper.evaluate(
      (el: HTMLElement) => el.offsetHeight,
    );

    // Labelled must be taller — at least the label's line-height worth.
    expect(labelledHeight).toBeGreaterThan(labellessHeight + 8);
  });

  test('horizontal orientation collapses the label column @layout', async () => {
    await page.horizontalOrientationButton.click();

    const { wrapperLeft, inputLeft } =
      await page.labellessSearchWrapper.evaluate((el) => {
        const wrapperRect = el.getBoundingClientRect();
        const input = el.querySelector('input');
        if (input === null) {
          throw new Error('No input in the wrapper');
        }
        const inputRect = input.getBoundingClientRect();
        return {
          wrapperLeft: wrapperRect.left,
          inputLeft: inputRect.left,
        };
      });

    // Prefix icon is 16px + padding; input should still start within
    // a tight offset of the wrapper — nothing like an 8rem reserved
    // label column (128px).
    expect(inputLeft - wrapperLeft).toBeLessThan(64);
  });

  test('errors render wider than narrow inputs @layout', async () => {
    const fields = page.narrowInputsSection.locator('ngx-form-field-wrapper');
    const fullWidthField = fields.filter({
      has: page.page.getByRole('textbox', { name: 'One-time passcode' }),
    });
    await expect(fullWidthField).toBeVisible();
    const fullWidth = await fullWidthField.evaluate(
      (element) => element.getBoundingClientRect().width,
    );

    for (const { input, value, message } of [
      { input: page.ageInput, value: '5', message: 'Must be 18 or older' },
      {
        input: page.zipInput,
        value: 'abc',
        message: 'Format: 12345 or 12345-6789',
      },
    ]) {
      await input.fill(value);
      await input.blur();

      const field = fields.filter({ has: input });
      const error = field.getByText(message);
      await expect(error).toBeVisible();

      const inputWidth = await input.evaluate(
        (element) => element.getBoundingClientRect().width,
      );
      const fieldWidth = await field.evaluate(
        (element) => element.getBoundingClientRect().width,
      );
      const { width, scrollWidth, clientWidth } = await error.evaluate(
        (element) => ({
          width: element.getBoundingClientRect().width,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
        }),
      );

      expect(fieldWidth, message).toBeLessThan(fullWidth);
      expect(width, message).toBeGreaterThan(inputWidth);
      expect(scrollWidth, message).toBeLessThanOrEqual(clientWidth);
    }
  });

  test('gives the phone number most of the phone row @layout', async () => {
    const phoneNumber = page.form.getByRole('textbox', {
      name: 'Phone number',
    });
    const countryCode = page.form.getByRole('textbox', {
      name: 'Country code',
    });
    const extension = page.form.getByRole('textbox', { name: 'Extension' });
    const countryError = page.form.getByText('Country code is required');
    const widths = async (field: typeof phoneNumber) =>
      field.evaluate((element) => ({
        width: element.getBoundingClientRect().width,
        overflow: element.scrollWidth - element.clientWidth,
      }));

    await countryCode.fill('');
    await countryCode.blur();
    await expect(countryError).toBeVisible();
    expect((await widths(countryError)).overflow).toBeLessThanOrEqual(0);
    await countryCode.fill('+31');
    await extension.fill('123');

    for (const width of [1440, 390]) {
      await page.page.setViewportSize({ width, height: 900 });

      const number = await widths(phoneNumber);
      const country = await widths(countryCode);
      expect(number.width, `${width}px`).toBeGreaterThan(100);
      expect(number.width, `${width}px`).toBeGreaterThan(country.width);
      expect(country.overflow, `${width}px`).toBeLessThanOrEqual(0);
      expect(
        (await widths(extension)).overflow,
        `${width}px`,
      ).toBeLessThanOrEqual(0);
    }
  });

  test('provides a submit action for validating the labelless fields', async () => {
    const submit = page.form.getByRole('button', { name: 'Validate fields' });

    await expect(submit).toBeVisible();
    await submit.click();
    await expect(page.form.getByText('Country code is required')).toBeVisible();
  });

  test('keeps comparison wrappers present and accessible across appearance/orientation variants', async () => {
    await expect(page.comparisonSection).toBeVisible();
    await expect(page.comparisonLabelledWrapper).toBeVisible();
    await expect(page.comparisonLabellessWrapper).toBeVisible();

    const standardHeights = await Promise.all([
      page.comparisonLabelledWrapper.evaluate((el: HTMLElement) =>
        Math.round(el.offsetHeight),
      ),
      page.comparisonLabellessWrapper.evaluate((el: HTMLElement) =>
        Math.round(el.offsetHeight),
      ),
    ]);
    expect(standardHeights[0]).toBeGreaterThan(standardHeights[1]);

    await page.horizontalOrientationButton.click();
    await expect(page.comparisonSection).toBeVisible();

    const horizontalOffset = await page.comparisonLabellessWrapper.evaluate(
      (el) => {
        const wrapperRect = el.getBoundingClientRect();
        const input = el.querySelector('input');
        const inputRect = input?.getBoundingClientRect();

        return inputRect ? inputRect.left - wrapperRect.left : null;
      },
    );

    expect(horizontalOffset).not.toBeNull();
    expect(horizontalOffset ?? 0).toBeLessThan(64);

    await page.outlineAppearanceButton.click();
    await expect(page.comparisonSection).toBeVisible();
    await expect(page.outlineAppearanceButton).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const outlineHeights = await Promise.all([
      page.comparisonLabelledWrapper.evaluate((el: HTMLElement) =>
        Math.round(el.offsetHeight),
      ),
      page.comparisonLabellessWrapper.evaluate((el: HTMLElement) =>
        Math.round(el.offsetHeight),
      ),
    ]);
    expect(outlineHeights[0]).toBeGreaterThanOrEqual(outlineHeights[1]);

    await page.ageInput.fill('5');
    await page.ageInput.blur();
    await expect(page.form.getByText('Must be 18 or older')).toBeVisible();
    await expect(page.narrowInputsSection).toBeVisible();
  });
});
