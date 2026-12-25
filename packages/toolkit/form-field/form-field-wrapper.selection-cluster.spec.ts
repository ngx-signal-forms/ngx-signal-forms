import '@testing-library/jest-dom/vitest';
import { provideNgxSignalFormsConfig } from '@ngx-signal-forms/toolkit';
import { describe, expect, it } from 'vitest';
import { allowConsole } from '../core/utilities/testing/console-guard';
import {
  createInvalidField,
  createWrapperField,
  getWrapper,
  renderWrapper,
} from './testing/wrapper-testing.fixture';

/**
 * Selection clusters: a radio group or two or more checkboxes in one wrapper.
 * The wrapper host takes `role`, `aria-labelledby` and `aria-describedby`
 * (`resolveClusterAriaAttrs`; the pure function has its own spec).
 */

const RADIOS = `
  <span ngxFormFieldLabel>Delivery option</span>
  <div>
    <label><input id="delivery-standard" type="radio" value="standard" /> Standard</label>
    <label><input id="delivery-express" type="radio" value="express" /> Express</label>
  </div>`;

const requiredCheckboxes = (required: boolean) => `
  <span ngxFormFieldLabel>Consent</span>
  <div>
    <label><input id="consent-read" type="checkbox" ${required ? 'required' : ''} /> I have read the terms</label>
    <label><input id="consent-agree" type="checkbox" ${required ? 'required' : ''} /> I agree to the terms</label>
  </div>`;

describe('NgxFormFieldWrapper selection cluster', () => {
  it('turns a radio group into a labelled radiogroup with wrapper-owned feedback', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" fieldName="delivery-method">${RADIOS}</ngx-form-field-wrapper>`,
      { field: createInvalidField('Preferred contact method is required') },
    );

    const wrapper = getWrapper(container);
    const heading = container.querySelector(
      '[ngxformfieldlabel][id="delivery-method-label"]',
    );
    expect(wrapper).toHaveAttribute(
      'data-ngx-signal-form-control-kind',
      'radio-group',
    );
    expect(wrapper).toHaveClass(
      'ngx-signal-form-field-wrapper--selection-group',
      'ngx-signal-form-field-wrapper--selection-cluster',
      'ngx-signal-form-field-wrapper--invalid',
    );
    expect(wrapper).toHaveAttribute('role', 'radiogroup');
    expect(wrapper).toHaveAttribute('aria-labelledby', 'delivery-method-label');
    expect(wrapper).toHaveAttribute(
      'aria-describedby',
      'delivery-method-error',
    );
    expect(
      container.querySelector('[id="delivery-method-error"]'),
    ).toHaveTextContent('Preferred contact method is required');
    // A <label> names one control; the group heading must not be one.
    expect(heading).toHaveTextContent('Delivery option');
    expect(heading).not.toBeInstanceOf(HTMLLabelElement);
  });

  it('keeps a real <label> for a single control and a neutral heading for the group', async () => {
    const { container } = await renderWrapper(
      `<div>
        <ngx-form-field-wrapper [formField]="field">
          <label for="email">Email</label>
          <input id="email" type="email" />
        </ngx-form-field-wrapper>
        <ngx-form-field-wrapper [formField]="radioField" fieldName="delivery-method">${RADIOS}</ngx-form-field-wrapper>
      </div>`,
      { componentProperties: { radioField: createInvalidField().tree } },
    );

    const [single, group] = container.querySelectorAll(
      'ngx-form-field-wrapper',
    );
    expect(container.querySelector('label[for="email"]')).toBeInstanceOf(
      HTMLLabelElement,
    );
    expect(single).not.toHaveAttribute('aria-labelledby');
    expect(group).toHaveAttribute('aria-labelledby', 'delivery-method-label');
  });

  describe('required checkbox group (#300)', () => {
    // `role="group"` does not support `aria-required`, so required-ness moves
    // into a visually hidden node referenced from `aria-describedby`.
    it('relocates required-ness into a hidden aria-describedby hint', async () => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" fieldName="consent">${requiredCheckboxes(true)}</ngx-form-field-wrapper>`,
      );

      const wrapper = getWrapper(container);
      const hint = container.querySelector('#consent-required-hint');
      expect(wrapper).toHaveAttribute('role', 'group');
      expect(wrapper).not.toHaveAttribute('aria-required');
      expect(wrapper).toHaveAttribute(
        'aria-describedby',
        'consent-required-hint',
      );
      expect(hint).toHaveTextContent('required');
      expect(hint).not.toHaveAttribute('aria-hidden');
    });

    it('renders the hint text from the config for localization', async () => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" fieldName="consent">${requiredCheckboxes(true)}</ngx-form-field-wrapper>`,
        {
          providers: [
            provideNgxSignalFormsConfig({ requiredHintText: 'obligatoire' }),
          ],
        },
      );

      expect(
        container.querySelector('#consent-required-hint'),
      ).toHaveTextContent('obligatoire');
    });

    it('adds no hint for a group that is not required', async () => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" fieldName="consent">${requiredCheckboxes(false)}</ngx-form-field-wrapper>`,
      );

      const wrapper = getWrapper(container);
      expect(wrapper).toHaveAttribute('role', 'group');
      expect(wrapper).not.toHaveAttribute('aria-describedby');
      expect(container.querySelector('#consent-required-hint')).toBeNull();
    });
  });

  describe('author-supplied ARIA on the wrapper host', () => {
    it('merges the author aria-describedby with the cluster error id instead of replacing it', async () => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper
          [formField]="field"
          fieldName="delivery-method"
          aria-describedby="delivery-hint"
        >${RADIOS}</ngx-form-field-wrapper>`,
        { field: createInvalidField() },
      );

      expect(getWrapper(container)).toHaveAttribute(
        'aria-describedby',
        'delivery-hint delivery-method-error',
      );
    });

    it.each(['aria-describedby="email-hint"', 'aria-labelledby="email-label"'])(
      'keeps %s on a wrapper that is not a cluster',
      async (attribute) => {
        const { container } = await renderWrapper(
          `<ngx-form-field-wrapper [formField]="field" fieldName="email" ${attribute}>
            <label for="email">Email</label>
            <input id="email" type="email" />
          </ngx-form-field-wrapper>`,
        );

        const [name, value] = attribute.replaceAll('"', '').split('=');
        expect(getWrapper(container)).toHaveAttribute(name ?? '', value ?? '');
      },
    );
  });

  it('keeps every aria-labelledby and aria-describedby token whitespace-free and resolvable (#505)', async () => {
    allowConsole('warn', 'field name contains inner whitespace');
    // Cluster path of the #505 regression: the wrapper writes
    // `${fieldName}-label` onto the legend and reads the same name for the
    // error id, so a raw space would split each reference into two tokens.
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" fieldName="x other-id">${RADIOS}</ngx-form-field-wrapper>`,
      { field: createInvalidField('Pick a delivery option') },
    );

    const wrapper = getWrapper(container);
    const labelledBy = wrapper.getAttribute('aria-labelledby');
    const describedBy = wrapper.getAttribute('aria-describedby');
    expect(labelledBy).toBe('x-other-id-label');
    expect(describedBy).toBe('x-other-id-error');
    expect(container.querySelector(`[id="${labelledBy}"]`)).toHaveTextContent(
      'Delivery option',
    );
    expect(container.querySelector(`[id="${describedBy}"]`)).toHaveTextContent(
      'Pick a delivery option',
    );
  });

  it('does not make a cluster of a single checkbox', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" fieldName="agree">
        <label><input id="agree" type="checkbox" /> I agree</label>
      </ngx-form-field-wrapper>`,
      { field: createWrapperField() },
    );

    const wrapper = getWrapper(container);
    expect(wrapper).not.toHaveAttribute('role');
    expect(wrapper).not.toHaveClass(
      'ngx-signal-form-field-wrapper--selection-cluster',
    );
  });
});
