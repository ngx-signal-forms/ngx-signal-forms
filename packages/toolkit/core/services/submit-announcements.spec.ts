import { Component, signal } from '@angular/core';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NgxFormFieldError } from '../../assistive/form-field-error';
import { NgxFormFieldErrorSummary } from '../../assistive/form-field-error-summary';
import { NgxSignalFormToolkit } from '../../index';

function createNameForm() {
  return form(
    signal<{ name: string }>({ name: '' }),
    schema((path) => {
      required(path.name, { message: 'Name is required' });
    }),
  );
}

@Component({
  selector: 'ngx-test-two-forms-announcements',
  imports: [
    FormField,
    NgxSignalFormToolkit,
    NgxFormFieldError,
    NgxFormFieldErrorSummary,
  ],
  template: `
    <form
      id="with-summary"
      [formRoot]="summaryForm"
      ngxSignalForm
      errorStrategy="on-submit"
    >
      <ngx-form-field-error-summary [formTree]="summaryForm" />
      <input id="summary-name" [formField]="summaryForm.name" />
      <ngx-form-field-error
        [formField]="summaryForm.name"
        fieldName="summary-name"
      />
      <button type="submit">Submit first</button>
    </form>
    <form
      id="without-summary"
      [formRoot]="plainForm"
      ngxSignalForm
      errorStrategy="on-submit"
    >
      <input id="plain-name" [formField]="plainForm.name" />
      <ngx-form-field-error
        [formField]="plainForm.name"
        fieldName="plain-name"
      />
      <button type="submit">Submit second</button>
    </form>
  `,
})
class TwoFormsComponent {
  readonly summaryForm = createNameForm();
  readonly plainForm = createNameForm();
}

describe('submit announcements per form', () => {
  it('lets a summary silence only the field errors of its own form', async () => {
    const { container } = await render(TwoFormsComponent);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Submit first' }));
    await user.click(screen.getByRole('button', { name: 'Submit second' }));

    // The summary speaks for its own form, so these errors sit outside a
    // live region.
    const quiet = container.querySelector('#summary-name-error');
    expect(quiet).toHaveTextContent('Name is required');
    expect(quiet).not.toHaveAttribute('role', 'alert');

    // The other form has no summary, so its error must announce itself.
    const live = container.querySelector('#plain-name-error');
    expect(live).toHaveTextContent('Name is required');
    expect(live).toHaveAttribute('role', 'alert');
  });
});
