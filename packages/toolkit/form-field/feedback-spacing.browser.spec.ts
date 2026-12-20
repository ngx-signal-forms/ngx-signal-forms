import { Component, input, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  form,
  required,
  validate,
} from '@angular/forms/signals';
import {
  type FormFieldAppearance,
  NgxSignalFormToolkit,
  warningError,
} from '@ngx-signal-forms/toolkit';
import { render } from '@testing-library/angular';
import { commands } from 'vitest/browser';
import { afterEach, assert, describe, expect, it } from 'vitest';
import {
  NgxFormFieldCharacterCount,
  NgxFormFieldHint,
} from '@ngx-signal-forms/toolkit/assistive';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import { NgxFormFieldset } from './form-fieldset';

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateReducedMotion: (
      reducedMotion: 'reduce' | 'no-preference' | null,
    ) => Promise<void>;
  }
}

const fieldState = (invalid: boolean) => ({
  invalid: () => invalid,
  valid: () => !invalid,
  touched: () => true,
  dirty: () => false,
  pending: () => false,
  errors: () => (invalid ? [{ kind: 'required', message: 'Required' }] : []),
  errorSummary: () =>
    invalid ? [{ kind: 'required', message: 'Required' }] : [],
});

@Component({
  imports: [
    FormField,
    FormRoot,
    NgxSignalFormToolkit,
    NgxFormFieldWrapper,
    NgxFormFieldHint,
    NgxFormFieldCharacterCount,
  ],
  template: `
    <form
      [formRoot]="testForm"
      ngxSignalForm
      errorStrategy="immediate"
      warningStrategy="immediate"
    >
      @if (selection(); as kind) {
        <ngx-form-field-wrapper
          [formField]="testForm.choice"
          [appearance]="selectionAppearance()"
        >
          <label for="choice">Choice</label>
          <input
            id="choice"
            type="checkbox"
            [attr.role]="kind === 'switch' ? 'switch' : null"
            [formField]="testForm.choice"
          />
          <ngx-form-field-hint>Hint</ngx-form-field-hint>
          @if (showCount()) {
            <ngx-form-field-character-count
              [formField]="testForm.text"
              [maxLength]="20"
            />
          }
        </ngx-form-field-wrapper>
      } @else {
        <ngx-form-field-wrapper
          [formField]="testForm.text"
          [appearance]="appearance()"
        >
          <label for="text">Text</label>
          <input id="text" [formField]="testForm.text" />
          <ngx-form-field-hint>Hint</ngx-form-field-hint>
          @if (showCount()) {
            <ngx-form-field-character-count
              [formField]="testForm.text"
              [maxLength]="20"
            />
          }
        </ngx-form-field-wrapper>
      }
    </form>
  `,
})
class FeedbackHost {
  readonly selection = input<'checkbox' | 'switch'>();
  readonly appearance = input<FormFieldAppearance>('standard');
  readonly selectionAppearance = input<FormFieldAppearance>('outline');
  readonly showCount = input(false);
  readonly testForm = form(signal({ choice: false, text: '' }), (path) => {
    validate(path.choice, () =>
      this.selection() === 'switch'
        ? warningError('choice', 'Select this if possible')
        : { kind: 'required', message: 'Required' },
    );
    required(path.text, { message: 'Required' });
  });
}

describe('feedback spacing', () => {
  it('collapses an empty top message slot and restores its configured margin', async () => {
    const field = signal(fieldState(false));
    const emptyField = signal(fieldState(false));
    const { container, fixture } = await render(
      `
        <ngx-form-fieldset
          id="outer"
          [field]="field"
          errorPlacement="top"
          style="--ngx-signal-form-fieldset-message-margin-bottom: 23px; --ngx-signal-form-fieldset-transition-spacing: none"
        >
          <ngx-form-fieldset id="inner" [field]="emptyField" errorPlacement="top">
            Content
          </ngx-form-fieldset>
        </ngx-form-fieldset>
      `,
      {
        imports: [NgxFormFieldset],
        componentProperties: { field, emptyField },
      },
    );
    const slot = container.querySelector<HTMLElement>(
      '#outer > .ngx-signal-form-fieldset__surface > .ngx-signal-form-fieldset__messages',
    )!;
    const innerSlot = container.querySelector<HTMLElement>(
      '#inner .ngx-signal-form-fieldset__messages',
    )!;
    expect(getComputedStyle(slot).marginTop).toBe('0px');
    expect(getComputedStyle(slot).marginBottom).toBe('0px');
    field.set(fieldState(true));
    fixture.detectChanges();
    await expect.poll(() => getComputedStyle(slot).marginBottom).toBe('23px');
    expect(getComputedStyle(innerSlot).marginBottom).toBe('0px');
  });

  it('applies fieldset padding tokens to plain grouped messages', async () => {
    const field = signal(fieldState(true));
    const { container } = await render(
      `<ngx-form-fieldset [field]="field" feedbackAppearance="plain" style="--ngx-signal-form-fieldset-message-padding-inline-start: 13px; --ngx-signal-form-fieldset-message-padding-inline-end: 17px"><div>Content</div></ngx-form-fieldset>`,
      { imports: [NgxFormFieldset], componentProperties: { field } },
    );
    const error = container.querySelector<HTMLElement>(
      '.ngx-form-field-error--error',
    )!;
    expect(error.textContent).toContain('Required');
    expect(getComputedStyle(error).paddingInlineStart).toBe('13px');
    expect(getComputedStyle(error).paddingInlineEnd).toBe('17px');
  });

  it.each([
    { selection: 'checkbox', role: 'alert', message: 'Required' },
    { selection: 'switch', role: 'status', message: 'Select this if possible' },
  ] as const)(
    'aligns inline feedback with the hint in a $selection row',
    async ({ selection, role, message }) => {
      const rendered = await render(FeedbackHost, {
        inputs: { selection },
      });
      const hint = rendered.container.querySelector('ngx-form-field-hint')!;
      const feedback = rendered.getByRole(role);
      expect(feedback.textContent).toContain(message);
      expect(getComputedStyle(hint).paddingInlineStart).toBe('8px');
      expect(getComputedStyle(feedback).paddingInlineStart).toBe(
        getComputedStyle(hint).paddingInlineStart,
      );
      expect(getComputedStyle(feedback).paddingInlineEnd).toBe(
        getComputedStyle(hint).paddingInlineEnd,
      );
    },
  );

  it('lets a theme override selection row padding on the warning host', async () => {
    const rendered = await render(FeedbackHost, {
      inputs: { selection: 'switch' },
    });
    const warning = rendered.getByRole('status');
    const host = warning.closest('ngx-form-field-error');
    assert.instanceOf(host, HTMLElement);
    host.style.setProperty(
      '--ngx-signal-form-error-padding-inline-start',
      '12px',
    );
    expect(getComputedStyle(warning).paddingInlineStart).toBe('12px');
  });

  it('inherits inline error padding from the form in RTL', async () => {
    const rendered = await render(FeedbackHost);
    const formElement = rendered.container.querySelector('form');
    assert.isNotNull(formElement);
    formElement.dir = 'rtl';
    formElement.style.setProperty(
      '--ngx-signal-form-error-padding-inline-start',
      '11px',
    );
    formElement.style.setProperty(
      '--ngx-signal-form-error-padding-inline-end',
      '7px',
    );

    const style = getComputedStyle(rendered.getByRole('alert'));
    expect(style.paddingRight).toBe('11px');
    expect(style.paddingLeft).toBe('7px');
  });

  it.each(['standard', 'outline', 'plain'] as const)(
    'keeps inline errors flush in a %s text field',
    async (appearance) => {
      const rendered = await render(FeedbackHost, {
        inputs: { appearance },
      });
      const feedback = rendered.getByRole('alert');
      expect(feedback.textContent).toContain('Required');
      expect(getComputedStyle(feedback).paddingInlineStart).toBe('0px');
      expect(getComputedStyle(feedback).paddingInlineEnd).toBe('0px');
    },
  );
});

/** Sets public tokens on the form, an ancestor of every wrapper. */
const setOnForm = (container: Element, tokens: Record<string, string>) => {
  const formElement = container.querySelector('form');
  assert.instanceOf(formElement, HTMLElement);
  for (const [name, value] of Object.entries(tokens)) {
    formElement.style.setProperty(name, value);
  }
};

// A wrapper variant gives its default through a private token. A public
// token on an ancestor must win over that default in every variant.
describe('wrapper variant defaults yield to ancestor tokens', () => {
  it.each([
    { appearance: 'standard', countPadding: '8px' },
    { appearance: 'outline', countPadding: '8px' },
    { appearance: 'plain', countPadding: '0px' },
  ] as const)(
    'keeps the default feedback padding and font size in a $appearance wrapper',
    async ({ appearance, countPadding }) => {
      const rendered = await render(FeedbackHost, {
        inputs: { appearance, showCount: true },
      });
      const hint = rendered.container.querySelector('ngx-form-field-hint');
      const count = rendered.container.querySelector(
        'ngx-form-field-character-count',
      );
      assert.instanceOf(hint, HTMLElement);
      assert.instanceOf(count, HTMLElement);
      const alert = rendered.getByRole('alert');
      expect(alert.textContent).toContain('Required');

      const expected = [
        { element: alert, padding: '0px' },
        { element: hint, padding: '0px' },
        { element: count, padding: countPadding },
      ];
      for (const { element, padding } of expected) {
        const style = getComputedStyle(element);
        expect(style.paddingInlineStart).toBe(padding);
        expect(style.paddingInlineEnd).toBe(padding);
        expect(style.fontSize).toBe('12px');
      }
    },
  );

  it.each(['standard', 'outline', 'plain'] as const)(
    'applies the feedback padding from the form to the character count in a %s wrapper',
    async (appearance) => {
      const { container } = await render(FeedbackHost, {
        inputs: { appearance, showCount: true },
      });
      setOnForm(container, {
        '--ngx-signal-form-feedback-padding-horizontal': '3px',
      });
      const count = container.querySelector('ngx-form-field-character-count');
      assert.instanceOf(count, HTMLElement);
      expect(getComputedStyle(count).paddingInlineStart).toBe('3px');
      expect(getComputedStyle(count).paddingInlineEnd).toBe('3px');
    },
  );

  it('pads the character count like the control in a plain switch row', async () => {
    const { container } = await render(FeedbackHost, {
      inputs: {
        selection: 'switch',
        selectionAppearance: 'plain',
        showCount: true,
      },
    });
    const count = container.querySelector('ngx-form-field-character-count');
    assert.instanceOf(count, HTMLElement);
    expect(getComputedStyle(count).paddingInlineStart).toBe('8px');
    expect(getComputedStyle(count).paddingInlineEnd).toBe('8px');

    setOnForm(container, {
      '--ngx-signal-form-feedback-padding-horizontal': '3px',
    });
    expect(getComputedStyle(count).paddingInlineStart).toBe('3px');
    expect(getComputedStyle(count).paddingInlineEnd).toBe('3px');
  });

  it('applies the feedback font size from the form in a plain wrapper', async () => {
    const rendered = await render(FeedbackHost, {
      inputs: { appearance: 'plain' },
    });
    const hint = rendered.container.querySelector('ngx-form-field-hint');
    assert.instanceOf(hint, HTMLElement);
    const alert = rendered.getByRole('alert');
    expect(getComputedStyle(hint).fontSize).toBe('12px');
    expect(getComputedStyle(alert).fontSize).toBe('12px');

    setOnForm(rendered.container, {
      '--ngx-signal-form-feedback-font-size': '15px',
    });
    expect(getComputedStyle(hint).fontSize).toBe('15px');
    expect(getComputedStyle(alert).fontSize).toBe('15px');
  });

  it.each([
    { selection: 'checkbox', role: 'alert' },
    { selection: 'switch', role: 'status' },
  ] as const)(
    'applies hint and message padding from the form in a $selection row',
    async ({ selection, role }) => {
      const rendered = await render(FeedbackHost, { inputs: { selection } });
      setOnForm(rendered.container, {
        '--ngx-form-field-hint-padding-inline-start': '5px',
        '--ngx-form-field-hint-padding-inline-end': '3px',
        '--ngx-signal-form-error-padding-inline-start': '5px',
        '--ngx-signal-form-error-padding-inline-end': '3px',
      });
      const hint = rendered.container.querySelector('ngx-form-field-hint');
      assert.instanceOf(hint, HTMLElement);
      const feedback = rendered.getByRole(role);
      for (const element of [hint, feedback]) {
        expect(getComputedStyle(element).paddingInlineStart).toBe('5px');
        expect(getComputedStyle(element).paddingInlineEnd).toBe('3px');
      }
    },
  );

  it.each(['checkbox', 'switch'] as const)(
    'reserves no assistive height in a %s row unless the form sets it',
    async (selection) => {
      const rendered = await render(FeedbackHost, { inputs: { selection } });
      setOnForm(rendered.container, {
        '--ngx-form-field-assistive-transition': 'none',
      });
      const row = rendered.container.querySelector(
        '.ngx-signal-form-field-wrapper__assistive',
      );
      assert.instanceOf(row, HTMLElement);
      expect(getComputedStyle(row).minHeight).toBe('0px');
      expect(getComputedStyle(row).marginTop).toBe('0px');
      expect(getComputedStyle(row).marginBottom).toBe('0px');

      setOnForm(rendered.container, {
        '--ngx-form-field-assistive-min-height': '20px',
        '--ngx-form-field-assistive-margin-top': '4px',
        '--ngx-form-field-assistive-margin-bottom': '6px',
      });
      expect(getComputedStyle(row).minHeight).toBe('20px');
      expect(getComputedStyle(row).marginTop).toBe('4px');
      expect(getComputedStyle(row).marginBottom).toBe('6px');
    },
  );
});

describe('fieldset message animation', () => {
  afterEach(async () => {
    await commands.emulateReducedMotion(null);
  });

  const renderFieldset = async (style: string) => {
    const field = signal(fieldState(true));
    const { container } = await render(
      `<div style="${style}"><ngx-form-fieldset [field]="field" feedbackAppearance="plain"><div>Content</div></ngx-form-fieldset></div>`,
      { imports: [NgxFormFieldset], componentProperties: { field } },
    );
    const error = container.querySelector('.ngx-form-field-error--error');
    assert.instanceOf(error, HTMLElement);
    expect(error.textContent).toContain('Required');
    return error;
  };

  it('keeps the built-in animation when no token is set', async () => {
    const error = await renderFieldset('');
    expect(getComputedStyle(error).animationName).not.toBe('none');
  });

  it('applies the error animation from an ancestor', async () => {
    const error = await renderFieldset(
      '--ngx-signal-form-error-animation: none',
    );
    expect(getComputedStyle(error).animationName).toBe('none');
  });

  it('prefers the fieldset message animation over the error animation', async () => {
    const error = await renderFieldset(
      '--ngx-signal-form-error-animation: none; --ngx-signal-form-fieldset-message-animation: test-fade 1s',
    );
    expect(getComputedStyle(error).animationName).toBe('test-fade');
  });

  it('fades in under reduced motion when no token is set', async () => {
    await commands.emulateReducedMotion('reduce');
    const error = await renderFieldset('');
    expect(getComputedStyle(error).animationName).toContain(
      'ngx-status-fade-in',
    );
  });

  it('applies the error animation from an ancestor under reduced motion', async () => {
    await commands.emulateReducedMotion('reduce');
    const error = await renderFieldset(
      '--ngx-signal-form-error-animation: none',
    );
    expect(getComputedStyle(error).animationName).toBe('none');
  });
});
