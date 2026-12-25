import { ApplicationRef, Component, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField, required, validate } from '@angular/forms/signals';
import { NgxSignalFormToolkit, warningError } from '@ngx-signal-forms/toolkit';
import {
  NgxFormFieldError,
  NgxFormFieldHint,
} from '@ngx-signal-forms/toolkit/assistive';
import { NgxFormFieldWrapper } from '@ngx-signal-forms/toolkit/form-field';
import { NgxHeadlessErrorState } from '@ngx-signal-forms/toolkit/headless';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

interface TestForm {
  readonly name: { set(value: string): void };
  readonly showHint: { set(value: boolean): void };
  touch(): void;
  type(value: string): void;
}

/** A form with one required email field, around the given template. */
function host(template: string): Type<TestForm> {
  @Component({
    selector: 'ngx-test-missing-description',
    imports: [
      FormField,
      NgxSignalFormToolkit,
      NgxFormFieldError,
      NgxFormFieldHint,
      NgxFormFieldWrapper,
      NgxHeadlessErrorState,
    ],
    template,
  })
  class TestComponent implements TestForm {
    readonly name = signal('email');
    readonly showHint = signal(true);
    readonly testForm = form(signal({ email: '' }), (path) => {
      required(path.email, { message: 'Email is required' });
      validate(path.email, ({ value }) =>
        value() === 'short' ? warningError('short', 'Check the email') : null,
      );
    });

    touch(): void {
      this.testForm.email().markAsTouched();
    }

    type(value: string): void {
      this.testForm.email().value.set(value);
    }
  }

  return TestComponent;
}

function spyOnWarn() {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  onTestFinished(() => {
    warn.mockRestore();
  });
  return warn;
}

const INPUT = '<input id="email" [formField]="testForm.email" />';

describe('auto-ARIA warns when aria-describedby names a missing element', () => {
  it('warns once, with the field and the id, when nothing renders the error', async () => {
    const warn = spyOnWarn();
    const { container, fixture } = await render(host(INPUT));
    expect(warn).not.toHaveBeenCalled();

    fixture.componentInstance.touch();
    await fixture.whenStable();
    fixture.componentInstance.type('a');
    await fixture.whenStable();
    fixture.componentInstance.type('');
    await fixture.whenStable();

    expect(warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('no element has that id'),
      'email-error',
      'email',
      container.querySelector('#email'),
    );
  });

  it('names the current field when the name changes before the check runs', async () => {
    const warn = spyOnWarn();
    const { container, fixture } = await render(
      host('<input [id]="name()" [formField]="testForm.email" />'),
    );
    const app = TestBed.inject(ApplicationRef);

    fixture.componentInstance.touch();
    app.tick();
    fixture.componentInstance.name.set('contactEmail');
    app.tick();
    app.tick();
    await fixture.whenStable();

    expect(warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('no element has that id'),
      'contactEmail-error',
      'contactEmail',
      container.querySelector('input'),
    );
  });

  it('warns when nothing renders the warning message', async () => {
    const warn = spyOnWarn();
    const { fixture } = await render(host(INPUT));
    fixture.componentInstance.type('short');
    fixture.componentInstance.touch();
    await fixture.whenStable();

    expect(warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('no element has that id'),
      'email-warning',
      'email',
      expect.anything(),
    );
  });

  it.each([
    {
      surface: 'the wrapper',
      describedBy: 'email-hint email-error',
      template: `
        <ngx-form-field-wrapper [formField]="testForm.email">
          <label for="email">Email</label>
          ${INPUT}
          <ngx-form-field-hint>Work email</ngx-form-field-hint>
        </ngx-form-field-wrapper>
      `,
    },
    {
      surface: 'a standalone error component',
      describedBy: 'email-error',
      template: `
        ${INPUT}
        <ngx-form-field-error [formField]="testForm.email" fieldName="email" />
      `,
    },
    {
      surface: 'a headless error state',
      describedBy: 'email-error',
      template: `
        ${INPUT}
        <div
          ngxHeadlessErrorState
          #state="errorState"
          [field]="testForm.email"
          fieldName="email"
        >
          @if (state.errorsVisible()) {
            <p [id]="state.errorId()">Email is required</p>
          }
        </div>
      `,
    },
    {
      surface: 'an error component next to an id that the author wrote',
      describedBy: 'not-on-the-page email-error',
      template: `
        <input
          id="email"
          aria-describedby="not-on-the-page"
          [formField]="testForm.email"
        />
        <ngx-form-field-error [formField]="testForm.email" fieldName="email" />
      `,
    },
  ])('stays silent with $surface', async ({ template, describedBy }) => {
    const warn = spyOnWarn();
    const { container, fixture } = await render(host(template));
    fixture.componentInstance.touch();
    await fixture.whenStable();

    expect(container.querySelector('#email')).toHaveAttribute(
      'aria-describedby',
      describedBy,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays silent when a hint leaves the wrapper', async () => {
    const warn = spyOnWarn();
    const { container, fixture } = await render(
      host(`
        <ngx-form-field-wrapper [formField]="testForm.email" fieldName="email">
          <label for="email">Email</label>
          @if (true) {
            ${INPUT}
          }
          @if (showHint()) {
            <ngx-form-field-hint>Work email</ngx-form-field-hint>
          }
        </ngx-form-field-wrapper>
      `),
    );
    await fixture.whenStable();
    expect(container.querySelector('#email')).toHaveAttribute(
      'aria-describedby',
      'email-hint',
    );

    fixture.componentInstance.showHint.set(false);
    await fixture.whenStable();

    expect(container.querySelector('#email')).not.toHaveAttribute(
      'aria-describedby',
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays silent for a destroyed control whose element is still on the page', async () => {
    // A leave animation keeps the element like this.
    const warn = spyOnWarn();
    const { container, fixture } = await render(host(INPUT));
    const input = container.querySelector<HTMLInputElement>('#email');
    if (!input) throw new Error('Expected the input to render');

    fixture.componentInstance.touch();
    TestBed.inject(ApplicationRef).tick();
    expect(input).toHaveAttribute('aria-describedby', 'email-error');
    fixture.destroy();
    document.body.append(input);
    onTestFinished(() => {
      input.remove();
    });
    await Promise.resolve();

    expect(warn).not.toHaveBeenCalled();
  });
});
