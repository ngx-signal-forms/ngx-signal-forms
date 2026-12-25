import { Component, signal } from '@angular/core';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { NgxFormFieldError } from '../../assistive/form-field-error';
import { NgxSignalFormToolkit } from '../../index';

function createEmailForm() {
  return form(
    signal<{ email: string }>({ email: '' }),
    schema((path) => {
      required(path.email, { message: 'Email is required' });
    }),
  );
}

/**
 * #566: a standalone `<ngx-form-field-error [formField]>` matches the
 * `[formField]` catch-all. It is feedback, not a control, so auto-ARIA must
 * leave its host alone.
 */
describe('NgxSignalFormAutoAria — standalone ngx-form-field-error (#566)', () => {
  @Component({
    selector: 'ngx-test-standalone-error-host',
    imports: [FormField, NgxSignalFormToolkit, NgxFormFieldError],
    template: `
      <form [formRoot]="contactForm" ngxSignalForm>
        <label for="email">Email</label>
        <input id="email" [formField]="contactForm.email" />
        <ngx-form-field-error
          [formField]="contactForm.email"
          fieldName="email"
        />
      </form>
    `,
  })
  class TestComponent {
    readonly contactForm = createEmailForm();
  }

  it('writes no ARIA to the error host and logs no role warning', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { container, fixture } = await render(TestComponent);
    fixture.componentInstance.contactForm.email().markAsTouched();
    await fixture.whenStable();

    const input = container.querySelector('input#email');
    expect(input).toHaveAttribute('aria-invalid', 'true');

    const errorHost = container.querySelector('ngx-form-field-error');
    expect(errorHost).not.toHaveAttribute('aria-invalid');
    expect(errorHost).not.toHaveAttribute('aria-required');
    expect(errorHost).not.toHaveAttribute('aria-describedby');
    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining('NgxSignalFormAutoAria'),
      expect.anything(),
    );

    warnSpy.mockRestore();
  });
});

describe('NgxSignalFormAutoAria — standalone error that mounts later', () => {
  @Component({
    selector: 'ngx-test-late-error-host',
    imports: [FormField, NgxSignalFormToolkit, NgxFormFieldError],
    template: `
      <form [formRoot]="contactForm" ngxSignalForm>
        <input id="email" [formField]="contactForm.email" />
        @if (showError()) {
          <ngx-form-field-error
            [formField]="contactForm.email"
            fieldName="email"
            strategy="immediate"
          />
        }
      </form>
    `,
  })
  class TestComponent {
    readonly contactForm = createEmailForm();
    readonly showError = signal(false);
  }

  it('follows the error component as it mounts and unmounts', async () => {
    const { container, fixture } = await render(TestComponent);
    const input = container.querySelector('input#email');
    expect(input).not.toHaveAttribute('aria-describedby');

    fixture.componentInstance.showError.set(true);
    await fixture.whenStable();
    expect(input).toHaveAttribute('aria-describedby', 'email-error');
    expect(container.querySelector('#email-error')).toHaveTextContent(
      'Email is required',
    );

    fixture.componentInstance.showError.set(false);
    await fixture.whenStable();
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});

describe('NgxSignalFormAutoAria — two forms on one page', () => {
  @Component({
    selector: 'ngx-test-two-forms-host',
    imports: [FormField, NgxSignalFormToolkit, NgxFormFieldError],
    template: `
      <form id="first" [formRoot]="firstForm" ngxSignalForm>
        <input id="email" [formField]="firstForm.email" />
        <ngx-form-field-error
          [formField]="firstForm.email"
          fieldName="email"
          strategy="immediate"
        />
      </form>
      <form id="second" [formRoot]="secondForm" ngxSignalForm>
        <input id="email" [formField]="secondForm.email" />
      </form>
    `,
  })
  class TestComponent {
    readonly firstForm = createEmailForm();
    readonly secondForm = createEmailForm();
  }

  it('does not let one form message surface publish its visibility to a field of the same name in the other form', async () => {
    const { container } = await render(TestComponent);

    expect(container.querySelector('#first input')).toHaveAttribute(
      'aria-describedby',
      'email-error',
    );
    expect(container.querySelector('#second input')).not.toHaveAttribute(
      'aria-describedby',
    );
  });
});
