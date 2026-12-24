# Your first form

Routes:

- `/getting-started/your-first-form` shows the example overview.
- `/getting-started/your-first-form/live` shows the live example.

This example builds a three-field contact form with plain HTML inputs and the core toolkit directives. It adds automatic ARIA attributes and error rendering without adopting the form field wrapper.

## What this example uses

- `NgxSignalFormToolkit` imports `FormRoot`, `NgxSignalForm`, `NgxSignalFormAutoAria`, and `NgxSignalFormControl`.
- `NgxFormFieldError` renders errors with `role="alert"` and resolves messages according to the active strategy.
- `[errorStrategy]` on `<form ngxSignalForm>` switches message timing between `on-touch`, `on-submit`, and `immediate`.
- `createOnInvalidHandler()` moves focus to the first invalid control on a failed submit.

## Form model and rules

The component creates `contactForm` with `form(this.#model, contactFormSchema, { submission })` from `ContactFormModel` (`name`, `email`, `message`).

- `name` is required and has a minimum length of 2 characters.
- `email` is required and must be a valid email address.
- `message` is required and has a minimum length of 10 characters.

This form has no warnings.

## Key files

- [your-first-form.form.ts](your-first-form.form.ts) defines the form component, model signal, and submit handler.
- [your-first-form.validations.ts](your-first-form.validations.ts) defines `contactFormSchema`.
- [your-first-form.model.ts](your-first-form.model.ts) defines `ContactFormModel`.
- [your-first-form.example.ts](your-first-form.example.ts) is the example definition: the teaching text, the display controls, and the field tree for the debugger.

## How to verify

1. Open `/getting-started/your-first-form/live`.
2. Inspect an input in browser developer tools and verify that `aria-required`, `aria-invalid`, and `aria-describedby` update automatically.
3. Switch the timing control between On Touch, On Submit, and Immediate to compare when errors appear.
4. Submit the empty form and verify that focus moves to the Name input.
5. Enter valid values for each field and verify that each error clears.

## Related

- [Toolkit README](../../../../../../packages/toolkit/README.md)
- [Assistive README](../../../../../../packages/toolkit/assistive/README.md)
- [Error display modes](../../02-toolkit-core/error-display-modes/README.md)
- [Complex forms](../../04-form-field-wrapper/complex-forms/README.md)
