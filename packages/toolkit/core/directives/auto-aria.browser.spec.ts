import {
  ApplicationRef,
  Component,
  Directive,
  input as signalInput,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FORM_FIELD } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { NgxSignalFormAutoAria } from './auto-aria';
import { NgxFormField } from '../../form-field';

@Directive({
  selector: '[formField]',
  providers: [{ provide: FORM_FIELD, useExisting: MockFormFieldDirective }],
})
class MockFormFieldDirective {
  readonly field = signalInput<unknown>(undefined, { alias: 'formField' });
  readonly state = signal<unknown>(undefined);
}

function createMockControl(
  invalid = false,
  touched = false,
  errors: unknown[] = [],
) {
  const fieldState = {
    invalid: signal(invalid),
    touched: signal(touched),
    errors: signal(errors),
    valid: signal(!invalid),
    dirty: signal(touched),
    value: signal(''),
    required: signal(false),
    focusBoundControl: vi.fn(),
  };

  return signal(() => fieldState);
}

describe('NgxSignalFormAutoAria browser mode', () => {
  it('combines projected hint and error ids inside the real wrapper DOM', async () => {
    @Component({
      selector: 'ngx-test-auto-aria-browser-wrapper',
      imports: [MockFormFieldDirective, NgxSignalFormAutoAria, NgxFormField],

      template: `
        <ngx-form-field-wrapper [formField]="emailControl()">
          <label for="email">Email</label>
          <input id="email" [formField]="emailControl()" />
          <ngx-form-field-hint id="email-hint"> Help text </ngx-form-field-hint>
        </ngx-form-field-wrapper>
      `,
    })
    class TestComponent {
      readonly emailControl = createMockControl(true, true, [
        { kind: 'required', message: 'Required' },
      ]);
    }

    await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    await expect
      .element(page.getByRole('textbox', { name: 'Email' }))
      .toHaveAttribute('aria-describedby', 'email-hint email-error');
  });

  it('clears aria-invalid when the wrapper hides the bound control and restores it when shown again', async () => {
    // User Story 2: aria-invalid must not go stale on collapsed/hidden
    // controls. Auto-aria probes its own host with `isElementCssVisible()`
    // in its `earlyRead` phase. Its `ariaInvalid` computed returns null while
    // the host has no layout box, so hiding the input via the `hidden`
    // attribute removes the attribute.
    @Component({
      selector: 'ngx-test-auto-aria-browser-visibility',
      imports: [MockFormFieldDirective, NgxSignalFormAutoAria, NgxFormField],

      template: `
        <ngx-form-field-wrapper [formField]="emailControl()">
          <label for="email">Email</label>
          <input id="email" [formField]="emailControl()" [hidden]="hidden()" />
        </ngx-form-field-wrapper>
        <button type="button" (click)="toggle()">Toggle</button>
      `,
    })
    class TestComponent {
      readonly emailControl = createMockControl(true, true, [
        { kind: 'required', message: 'Required' },
      ]);
      readonly hidden = signal(false);

      protected toggle(): void {
        this.hidden.update((value) => !value);
      }
    }

    await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    const emailInput = page.getByRole('textbox', {
      name: 'Email',
      includeHidden: true,
    });
    await expect.element(emailInput).toHaveAttribute('aria-invalid', 'true');

    // Hide the control. Auto-aria's next read phase sees
    // `checkVisibility() === false`, so its `ariaInvalid` computed returns
    // null.
    await page.getByRole('button', { name: 'Toggle' }).click();
    await TestBed.inject(ApplicationRef).whenStable();
    await expect.element(emailInput).not.toHaveAttribute('aria-invalid');
    await expect
      .element(emailInput)
      .toHaveAttribute('aria-describedby', 'email-error');

    // Show again — visibility flips back, auto-aria restores the attribute
    // based on the field's strategy outcome.
    await page.getByRole('button', { name: 'Toggle' }).click();
    await TestBed.inject(ApplicationRef).whenStable();
    await expect.element(emailInput).toHaveAttribute('aria-invalid', 'true');
  });
});
