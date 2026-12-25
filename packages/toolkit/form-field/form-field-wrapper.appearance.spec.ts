import '@testing-library/jest-dom/vitest';
import { provideNgxSignalFormsConfig } from '@ngx-signal-forms/toolkit';
import { describe, expect, it } from 'vitest';
import { expectConsole } from '../core/utilities/testing/console-guard';
import { getWrapper, renderWrapper } from './testing/wrapper-testing.fixture';

/**
 * `appearance` and `orientation`: input, config default, and what the
 * control kind allows. The per-kind rules (checkbox ignores outline, switch
 * forces vertical, ...) are in `form-field-wrapper.control-semantics.spec.ts`.
 */

const TEXT = `<label for="email">Email</label><input id="email" type="email" />`;
const CHECKBOX = `<label for="consent">Consent</label><input id="consent" type="checkbox" />`;

describe('NgxFormFieldWrapper appearance', () => {
  // The default config appearance is 'standard', so every row that expects
  // "standard" sets another config default or an explicit input, otherwise the
  // row would pass when the input is ignored.
  it.each([
    {
      name: 'inherit, config outline',
      attr: 'appearance="inherit"',
      config: 'outline',
      control: TEXT,
      expected: 'outline',
    },
    {
      name: 'unset, config outline',
      attr: '',
      config: 'outline',
      control: TEXT,
      expected: 'outline',
    },
    {
      name: 'unset, config plain',
      attr: '',
      config: 'plain',
      control: TEXT,
      expected: 'plain',
    },
    {
      name: 'unset, default config',
      attr: '',
      config: undefined,
      control: TEXT,
      expected: 'standard',
    },
    {
      name: 'explicit standard, config outline',
      attr: 'appearance="standard"',
      config: 'outline',
      control: TEXT,
      expected: 'standard',
    },
    {
      name: 'explicit outline, config standard',
      attr: 'appearance="outline"',
      config: 'standard',
      control: TEXT,
      expected: 'outline',
    },
    {
      name: 'explicit plain, default config',
      attr: 'appearance="plain"',
      config: undefined,
      control: TEXT,
      expected: 'plain',
    },
    {
      name: 'unset, config outline, checkbox',
      attr: '',
      config: 'outline',
      control: CHECKBOX,
      expected: 'standard',
    },
  ] as const)(
    '$name -> $expected',
    async ({ attr, config, control, expected }) => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" ${attr}>${control}</ngx-form-field-wrapper>`,
        {
          providers: config
            ? [
                provideNgxSignalFormsConfig({
                  defaultFormFieldAppearance: config,
                }),
              ]
            : [],
        },
      );

      const wrapper = getWrapper(container);
      expect(wrapper.classList.contains('ngx-signal-forms-outline')).toBe(
        expected === 'outline',
      );
      expect(wrapper.hasAttribute('outline')).toBe(expected === 'outline');
      expect(wrapper.classList.contains('ngx-signal-forms-plain')).toBe(
        expected === 'plain',
      );
    },
  );

  it.each([
    { value: 'stacked', message: "'stacked'" },
    { value: 'bare', message: "renamed to 'plain'" },
  ])(
    'falls back to the config default and logs for the legacy "$value" value',
    async ({ value, message }) => {
      expectConsole('error', message);

      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" [appearance]="legacy">${TEXT}</ngx-form-field-wrapper>`,
        {
          componentProperties: { legacy: value },
          providers: [
            provideNgxSignalFormsConfig({
              defaultFormFieldAppearance: 'outline',
            }),
          ],
        },
      );

      expect(getWrapper(container)).toHaveClass('ngx-signal-forms-outline');
    },
  );
});

describe('NgxFormFieldWrapper orientation', () => {
  it('applies the horizontal class and data attribute to a textual control', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" orientation="horizontal">${TEXT}</ngx-form-field-wrapper>`,
    );

    const wrapper = getWrapper(container);
    expect(wrapper).toHaveClass('ngx-signal-form-field-wrapper--horizontal');
    expect(wrapper).toHaveAttribute('data-orientation', 'horizontal');
  });

  it('forces vertical for outline appearance', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" appearance="outline" orientation="horizontal">${TEXT}</ngx-form-field-wrapper>`,
    );

    const wrapper = getWrapper(container);
    expect(wrapper).not.toHaveClass(
      'ngx-signal-form-field-wrapper--horizontal',
    );
    expect(wrapper).toHaveAttribute('data-orientation', 'vertical');
  });

  it.each([
    { config: 'horizontal', expected: 'horizontal' },
    { config: 'vertical', expected: 'vertical' },
  ] as const)(
    'inherit follows a $config config default',
    async ({ config, expected }) => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" orientation="inherit">${TEXT}</ngx-form-field-wrapper>`,
        {
          providers: [
            provideNgxSignalFormsConfig({
              defaultFormFieldOrientation: config,
            }),
          ],
        },
      );

      expect(getWrapper(container)).toHaveAttribute(
        'data-orientation',
        expected,
      );
    },
  );

  it('falls back to the config default and logs for an unknown value', async () => {
    expectConsole('error', 'unknown orientation');

    // A dynamic binding can feed an unknown literal past the type check.
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" [orientation]="invalid">${TEXT}</ngx-form-field-wrapper>`,
      {
        componentProperties: { invalid: 'horizonal' },
        providers: [
          provideNgxSignalFormsConfig({
            defaultFormFieldOrientation: 'horizontal',
          }),
        ],
      },
    );

    expect(getWrapper(container)).toHaveAttribute(
      'data-orientation',
      'horizontal',
    );
  });

  it('reports the configured default, not the requested value, before a control is projected (no flash)', async () => {
    expectConsole('error', 'Could not resolve a deterministic field name');
    expectConsole('warn', 'no field name was published');
    // The configured default ('horizontal') differs from the request
    // ('vertical') and from what a checkbox would force ('vertical'), so the
    // row cannot pass by reading either of those.
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" orientation="vertical">
        <label for="agree">Agree</label>
      </ngx-form-field-wrapper>`,
      {
        providers: [
          provideNgxSignalFormsConfig({
            defaultFormFieldOrientation: 'horizontal',
          }),
        ],
      },
    );

    expect(getWrapper(container)).toHaveAttribute(
      'data-orientation',
      'horizontal',
    );
  });
});
