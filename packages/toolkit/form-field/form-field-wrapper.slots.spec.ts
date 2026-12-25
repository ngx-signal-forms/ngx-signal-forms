import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import {
  NgxFormFieldCharacterCount,
  NgxFormFieldHint,
} from '@ngx-signal-forms/toolkit/assistive';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import { getWrapper, renderWrapper } from './testing/wrapper-testing.fixture';

/**
 * Content projection slots of the wrapper template: label, prefix, suffix,
 * hint and character count. Each test checks which container received the
 * element, not only that the element exists.
 */

const SLOT = 'ngx-signal-form-field-wrapper__';

describe('NgxFormFieldWrapper slots', () => {
  it('projects ngxFormFieldLabel into the label slot as a non-<label> element', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" fieldName="delivery-method">
        <span ngxFormFieldLabel>Delivery option</span>
        <div><input id="delivery-standard" type="radio" value="standard" /></div>
      </ngx-form-field-wrapper>`,
    );

    const slotted = getWrapper(container).querySelector(
      `.${SLOT}label [ngxformfieldlabel]`,
    );
    expect(slotted).toHaveTextContent('Delivery option');
    expect(slotted).not.toBeInstanceOf(HTMLLabelElement);
  });

  it('projects [prefix] and [suffix] into their own slots and leaves the empty ones empty', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field">
        <span prefix aria-hidden="true">$</span>
        <label for="amount">Amount</label>
        <input id="amount" type="number" />
        <button suffix type="button">Clear</button>
      </ngx-form-field-wrapper>
      <ngx-form-field-wrapper [formField]="field">
        <label for="plain">Plain</label>
        <input id="plain" type="text" />
      </ngx-form-field-wrapper>`,
    );

    const [affixed, bare] = container.querySelectorAll(
      'ngx-form-field-wrapper',
    );
    expect(
      affixed?.querySelector(`.${SLOT}prefix > [prefix]`),
    ).toHaveTextContent('$');
    expect(
      affixed?.querySelector(`.${SLOT}suffix > button[suffix]`),
    ).toHaveTextContent('Clear');
    expect(
      affixed?.querySelector(`.${SLOT}main [prefix], .${SLOT}main [suffix]`),
    ).toBeNull();
    expect(affixed?.querySelector(`.${SLOT}main input#amount`)).not.toBeNull();
    expect(bare?.querySelector(`.${SLOT}prefix`)?.children).toHaveLength(0);
    expect(bare?.querySelector(`.${SLOT}suffix`)?.children).toHaveLength(0);
  });

  describe('assistive row', () => {
    it('projects ngx-form-field-hint into the left slot and character-count into the right slot', async () => {
      @Component({
        selector: 'ngx-test-assistive-projection',
        imports: [
          FormField,
          NgxFormFieldWrapper,
          NgxFormFieldHint,
          NgxFormFieldCharacterCount,
        ],
        template: `
          <ngx-form-field-wrapper [formField]="testForm.bio">
            <label for="bio">Bio</label>
            <textarea id="bio" [formField]="testForm.bio"></textarea>
            <ngx-form-field-hint data-testid="bio-hint"
              >Up to 10 chars</ngx-form-field-hint
            >
            <ngx-form-field-character-count
              [formField]="testForm.bio"
              [maxLength]="10"
              data-testid="bio-count"
            />
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        protected readonly testForm = form(signal({ bio: '' }));
      }

      const { container } = await render(Host);

      const left = container.querySelector(
        '.ngx-signal-form-field-wrapper__assistive-left',
      );
      const right = container.querySelector(
        '.ngx-signal-form-field-wrapper__assistive-right',
      );

      expect(left?.querySelector('[data-testid="bio-hint"]')).toHaveTextContent(
        'Up to 10 chars',
      );
      expect(
        right?.querySelector('[data-testid="bio-count"]'),
      ).toHaveTextContent('0/10');
      // Character count must NOT fall through into the left slot — that would
      // mean the `<ng-content select="ngx-form-field-character-count, [characterCount]">`
      // slot selector regressed and the catch-all `<ng-content />` (used for the
      // control itself) is sweeping it up instead.
      expect(left?.querySelector('[data-testid="bio-count"]')).toBeNull();
    });

    it('projects [characterCount] attribute into the right slot (not just the dedicated component)', async () => {
      @Component({
        selector: 'ngx-test-assistive-attr-slot',
        imports: [FormField, NgxFormFieldWrapper, NgxFormFieldHint],
        template: `
          <ngx-form-field-wrapper [formField]="testForm.bio">
            <label for="bio">Bio</label>
            <textarea id="bio" [formField]="testForm.bio"></textarea>
            <ngx-form-field-hint data-testid="left-hint"
              >Hint</ngx-form-field-hint
            >
            <span characterCount data-testid="right-custom">3 / 10</span>
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        protected readonly testForm = form(signal({ bio: '' }));
      }

      const { container } = await render(Host);

      const left = container.querySelector(
        '.ngx-signal-form-field-wrapper__assistive-left',
      );
      const right = container.querySelector(
        '.ngx-signal-form-field-wrapper__assistive-right',
      );

      expect(
        right?.querySelector('[data-testid="right-custom"]'),
      ).toHaveTextContent('3 / 10');
      expect(left?.querySelector('[data-testid="right-custom"]')).toBeNull();
      expect(
        left?.querySelector('[data-testid="left-hint"]'),
      ).toHaveTextContent('Hint');
    });
  });
});
