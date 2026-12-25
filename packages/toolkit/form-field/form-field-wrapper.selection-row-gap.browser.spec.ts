import { type Signal, signal } from '@angular/core';
import { render } from '@testing-library/angular';
import { assert, describe, expect, it } from 'vitest';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import {
  requireElement,
  requireElementAt,
} from '../core/utilities/testing/require-element';

/**
 * Regression coverage for #473: the checkbox and switch rows fed their
 * `column-gap` from the private `--_field-space-sm` / `--_field-space-md`
 * tokens directly, so a consumer could not retune the control-to-label gap
 * without overriding an implementation-private variable. This locks in the
 * public override — `--ngx-form-field-selection-row-gap`, shared default
 * `0.75rem` (12px) for both rows — and confirms it does not reach the
 * `--ngx-form-field-selection-group-gap` consumer (the gap between options
 * in a grouped selection surface), and that the logical row layout keeps
 * the configured gap and the control-then-label order under `dir="rtl"`.
 */
describe('NgxFormFieldWrapper — selection row gap (#473)', () => {
  type MockField = Signal<{
    invalid: () => boolean;
    touched: () => boolean;
    errors: () => { kind: string; message: string }[];
  }>;

  const validField = (): MockField =>
    signal({
      invalid: () => false,
      touched: () => false,
      errors: () => [],
    });

  /** Renders `controlHtml` inside a wrapper bound to `field` and locates the host row. */
  const renderRow = async (field: MockField, controlHtml: string) => {
    const { container } = await render(
      `<ngx-form-field-wrapper [formField]="field">${controlHtml}</ngx-form-field-wrapper>`,
      {
        imports: [NgxFormFieldWrapper],
        componentProperties: { field },
      },
    );

    return requireElement(container, 'ngx-form-field-wrapper');
  };

  const selectionRows = [
    {
      name: 'checkbox',
      html: `<label for="agree-gap">I agree to the terms</label>
        <input id="agree-gap" type="checkbox" />`,
    },
    {
      name: 'switch',
      html: `<label for="notify-gap">Enable notifications</label>
        <input id="notify-gap" type="checkbox" role="switch" />`,
    },
  ];

  describe.each(selectionRows)('$name row', ({ html }) => {
    it('defaults the column gap to 0.75rem (12px)', async () => {
      const wrapper = await renderRow(validField(), html);

      expect(getComputedStyle(wrapper).columnGap).toBe('12px');
    });

    it('resizes when --ngx-form-field-selection-row-gap is overridden on an ancestor', async () => {
      const wrapper = await renderRow(validField(), html);
      const ancestor = wrapper.parentElement;
      assert(ancestor !== null, 'expected the wrapper to have a parent');
      ancestor.style.setProperty(
        '--ngx-form-field-selection-row-gap',
        '0.5rem',
      );

      expect(getComputedStyle(wrapper).columnGap).toBe('8px');
    });

    it('keeps the configured gap and mirrors the control and label order under dir="rtl"', async () => {
      // Distinct ids, so both rows resolve their own control.
      const rtlHtml = html.replaceAll(/\b(id|for)="([^"]+)"/gu, '$1="$2-rtl"');
      const field = validField();
      const { container } = await render(
        `<ngx-form-field-wrapper [formField]="field">${html}</ngx-form-field-wrapper>
        <div dir="rtl"><ngx-form-field-wrapper [formField]="field">${rtlHtml}</ngx-form-field-wrapper></div>`,
        {
          imports: [NgxFormFieldWrapper],
          componentProperties: { field },
        },
      );
      const ltr = requireElementAt(container, 'ngx-form-field-wrapper', 0);
      const rtl = requireElementAt(container, 'ngx-form-field-wrapper', 1);
      // 1 when the label starts after the control on screen, -1 before it.
      const labelSide = (wrapper: HTMLElement): number => {
        const input = requireElement(wrapper, 'input', HTMLInputElement);
        const label = requireElement(wrapper, 'label', HTMLLabelElement);
        return Math.sign(
          label.getBoundingClientRect().left -
            input.getBoundingClientRect().left,
        );
      };

      expect(getComputedStyle(rtl).columnGap).toBe('12px');
      expect(labelSide(ltr)).not.toBe(0);
      expect(labelSide(rtl)).toBe(-labelSide(ltr));
    });
  });

  it("leaves a grouped radio wrapper's option spacing (--ngx-form-field-selection-group-gap) unchanged when the row-gap token is overridden", async () => {
    const wrapper = await renderRow(
      validField(),
      `<span>Delivery method</span>
      <div class="delivery-options">
        <label>
          <input id="delivery-standard-gap" type="radio" name="deliveryMethod" value="standard" />
          Standard
        </label>
        <label>
          <input id="delivery-express-gap" type="radio" name="deliveryMethod" value="express" />
          Express
        </label>
      </div>`,
    );
    const main = requireElement(
      wrapper,
      '.ngx-signal-form-field-wrapper__main',
    );
    // Guard: the fixture must engage selection-group mode, or the
    // assertions below would pass for the wrong reason.
    expect(wrapper).toHaveClass(
      'ngx-signal-form-field-wrapper--selection-group',
    );
    const before = getComputedStyle(main).rowGap;

    wrapper.style.setProperty('--ngx-form-field-selection-row-gap', '0.5rem');

    expect(getComputedStyle(main).rowGap).toBe(before);
    expect(getComputedStyle(main).rowGap).toBe('12px');
  });
});
