import { expect, test } from '@ngx-signal-forms/e2e-testing';
import type { Locator } from '@playwright/test';

/**
 * Every display control that only some examples have, in the rail of a wide
 * window and in the dialog of a phone. Each case changes a control and checks
 * its chip and its effect on the live example.
 */

interface ControlCase {
  readonly name: string;
  readonly path: string;
  /** Opens the state that the control changes, such as a visible message. */
  readonly prepare?: (main: Locator) => Promise<void>;
  readonly change: (panel: Locator) => Promise<void>;
  readonly chip: string;
  readonly effect: (main: Locator) => Promise<void>;
}

const choose = (group: string, option: string) => (panel: Locator) =>
  panel
    .getByRole('group', { name: group, exact: true })
    .getByRole('button', { name: option, exact: true })
    .click();

const COMPLEX = '/form-field-wrapper/complex-forms/live';
const COMPOSITION = '/form-field-wrapper/complex-forms/fieldset/live';
const APPEARANCE = '/form-field-wrapper/fieldset-appearance/live';
const FEEDBACK = '/form-field-wrapper/fieldset-appearance/feedback/live';
const MARKING = '/form-field-wrapper/field-marking/live';
const BRAND = '/form-field-wrapper/brand-theming/live';

const address = (main: Locator) =>
  main.locator('[fieldsetid="placement-preview-address"]');
const shipping = (main: Locator) =>
  main.locator('[fieldsetid="shipping-address"]');
const showErrors = (main: Locator) =>
  main.getByRole('button', { name: 'Validate preview' }).click();
const legend = (main: Locator) => main.locator('ngx-form-marking-legend');

const CASES: readonly ControlCase[] = [
  {
    name: 'brand theme',
    path: BRAND,
    change: choose('Brand theme', 'Stock theme'),
    chip: 'Theme: Stock',
    effect: (main) =>
      expect(main.locator('[data-brand-theme]')).toHaveCSS(
        'background-color',
        'rgba(0, 0, 0, 0)',
      ),
  },
  {
    name: 'grouped message placement',
    path: COMPLEX,
    change: choose('Grouped message placement', 'Top'),
    chip: 'Placement: Top',
    effect: (main) =>
      expect(main.locator('[fieldsetid="credentials"]')).toHaveAttribute(
        'data-error-placement',
        'top',
      ),
  },
  {
    name: 'marking mode',
    path: MARKING,
    change: choose('Marking mode', 'Mark optional'),
    chip: 'Marking: Optional',
    effect: (main) => expect(legend(main)).toContainText('(optional)'),
  },
  {
    name: 'required marker',
    path: MARKING,
    change: (panel) =>
      panel.getByRole('textbox', { name: 'Required marker' }).fill(' (must)'),
    chip: 'Required marker: (must)',
    effect: (main) => expect(legend(main)).toContainText('(must)'),
  },
  {
    name: 'optional marker',
    path: MARKING,
    change: async (panel) => {
      await choose('Marking mode', 'Mark optional')(panel);
      await panel
        .getByRole('textbox', { name: 'Optional marker' })
        .fill(' (free)');
    },
    chip: 'Optional marker: (free)',
    effect: (main) => expect(legend(main)).toContainText('(free)'),
  },
  {
    name: 'legend text',
    path: MARKING,
    change: (panel) =>
      panel
        .getByRole('textbox', { name: 'Legend text override' })
        .fill('Fill in each {marker} field'),
    chip: 'Legend: Fill in each {marker} field',
    effect: (main) => expect(legend(main)).toContainText('Fill in each'),
  },
  {
    name: 'conditional required',
    path: MARKING,
    change: (panel) =>
      panel
        .getByRole('checkbox', { name: 'Make the phone field required' })
        .check(),
    chip: 'Phone: Required',
    effect: (main) =>
      expect(main.locator('#phone')).toHaveAttribute('aria-required', 'true'),
  },
  {
    name: 'fieldset appearance',
    path: APPEARANCE,
    change: choose('Fieldset appearance', 'Semantic only'),
    chip: 'Shell: Semantic only',
    effect: (main) =>
      expect(address(main)).toHaveAttribute('data-appearance', 'plain'),
  },
  {
    name: 'surface tone',
    path: APPEARANCE,
    change: choose('Fieldset surface tone', 'Info'),
    chip: 'Tone: Info',
    effect: (main) =>
      expect(address(main)).toHaveAttribute('data-surface-tone', 'info'),
  },
  {
    name: 'validation surface',
    path: APPEARANCE,
    prepare: showErrors,
    change: choose('Validation surface behavior', 'Tint surface'),
    chip: 'Validation surface: Tint surface',
    effect: (main) =>
      expect(address(main)).toHaveClass(
        /ngx-signal-form-fieldset--surface-invalid/u,
      ),
  },
  {
    name: 'grouped feedback',
    path: FEEDBACK,
    change: choose('Grouped feedback appearance', 'Plain'),
    chip: 'Feedback: Plain',
    effect: (main) =>
      expect(address(main)).toHaveAttribute(
        'data-feedback-appearance',
        'plain',
      ),
  },
  {
    name: 'notification title',
    path: FEEDBACK,
    prepare: async (main) => {
      await showErrors(main);
      await expect(address(main)).toContainText(
        'Review the grouped fields below',
      );
    },
    change: choose('Notification title visibility', 'Title off'),
    chip: 'Title: Off',
    effect: (main) =>
      expect(address(main)).not.toContainText(
        'Review the grouped fields below',
      ),
  },
  {
    name: 'summary list style',
    path: FEEDBACK,
    prepare: async (main) => {
      await showErrors(main);
      await expect(address(main).locator('li')).toHaveCount(2);
    },
    change: choose('Grouped summary list style', 'Plain text'),
    chip: 'List: Plain text',
    effect: (main) => expect(address(main).locator('li')).toHaveCount(0),
  },
  {
    name: 'aggregation mode',
    path: COMPOSITION,
    prepare: async (main) => {
      await main.locator('#shippingStreet').focus();
      await main.locator('#shippingStreet').blur();
      await expect(shipping(main).locator('li')).toHaveCount(4);
    },
    change: choose('Grouped error aggregation mode', 'Group only'),
    chip: 'Aggregation: Group only',
    effect: (main) => expect(shipping(main).locator('li')).toHaveCount(0),
  },
];

test.describe('Display controls', () => {
  for (const { name, path, prepare, change, chip, effect } of CASES) {
    test(`${name} works in the rail`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      const main = page.getByRole('main');
      const panel = page.getByRole('complementary', {
        name: 'Page configuration',
      });

      await prepare?.(main);
      await change(panel);
      await expect(panel.getByText(chip, { exact: true })).toBeVisible();
      await effect(main);
    });

    test(`${name} works in the phone dialog`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      const main = page.getByRole('main');
      const panel = page.getByRole('dialog', { name: 'Display controls' });

      await prepare?.(main);
      await page.getByRole('button', { name: 'Open display controls' }).click();
      await change(panel);
      await expect(panel.getByText(chip, { exact: true })).toBeVisible();

      await page
        .getByRole('button', { name: 'Close configuration panel' })
        .click();
      await effect(main);
    });
  }
});
