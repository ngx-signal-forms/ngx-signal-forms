# Complex forms

Routes:

- `/form-field-wrapper/complex-forms` shows the example overview.
- `/form-field-wrapper/complex-forms/live` shows the live example.

This example builds an application form with nested objects, dynamic arrays, grouped fieldsets, selection rows, and a radio selection group using `NgxFormField`.

## What this example uses

- `NgxSignalFormToolkit` provides auto-ARIA and form context, while `NgxFormField` provides `<ngx-form-field-wrapper>` and `<ngx-form-fieldset>`.
- `NgxFormFieldset` groups each section and shows the cross-field `Passwords must match` error on `complexForm.credentials`. Leaf errors stay on their field wrappers.
- Dynamic arrays (`skills` and `contacts`) add and remove rows by updating `#model` immutably, with `#focusAfterRemoval()` moving focus to the next row or the Add button when a row leaves the DOM.
- Explicit `ngxSignalFormControl="checkbox"` opts the notifications checkbox into the wrapper selection row layout. `SwitchControlComponent` renders a native `role="switch"` checkbox that the wrapper recognizes automatically.
- The contact-method radio selection group sets `fieldName="contact-method"` and `showMarkerWhen="none"` on `<ngx-form-field-wrapper>` so the wrapper owns grouped error and warning feedback.
- `createOnInvalidHandler()` focuses the first invalid control on failed submit.

This folder also contains [fieldset.form.ts](fieldset.form.ts), which powers the three fieldset routes documented in [Fieldset appearance](../fieldset-appearance/README.md).

## Form model and rules

`complexForm` validates `ComplexFormModel` (`personalInfo`, `addressInfo`, `skills[]`, `contacts[]`, `credentials`, `preferences`) with `complexFormSchema`. This form sets `ignoreValidators: 'all'` and checks `hasOnlyWarnings()` in its submit action, so a warning does not block submit.

Blocking errors:

- In `personalInfo`, `firstName` and `lastName` are required (minimum length 2), `email` is required and valid, and `age` is required (18 to 120).
- In `addressInfo`, `street`, `city`, `zipCode`, and `country` are required, and `zipCode` matches `12345` or `12345-6789`.
- In `skills`, each row requires `name` (minimum length 2) and `level` (1 to 10).
- In `contacts`, each row requires `type` and `value` (minimum length 3).
- In `credentials`, `password` is required (minimum length 8), `confirmPassword` is required, and `validateTree()` checks that both match.
- In `preferences`, `contactMethod` is required.

Warnings:

- `warn:sms-rate` appears when `preferences.contactMethod` is `sms`.

## Key files

- [complex-forms.form.ts](complex-forms.form.ts) defines `ComplexFormsComponent`, array helpers, and focus recovery.
- [complex-forms.form.html](complex-forms.form.html) defines the wrapper, fieldset, prefix, and suffix layout.
- [complex-forms.validations.ts](complex-forms.validations.ts) defines `complexFormSchema`.
- [complex-forms.model.ts](complex-forms.model.ts) defines `ComplexFormModel`.
- [complex-forms.example.ts](complex-forms.example.ts) defines the overview text and the display controls.

## How to verify

1. Open `/form-field-wrapper/complex-forms/live`.
2. Add and remove rows in Skills and Contact Methods and verify per-row validation and focus recovery after removal.
3. Enter an age outside 18 to 120 or an invalid ZIP code to check field-level errors.
4. Enter mismatched values in Password and Confirm Password to verify the `Passwords must match` message on the credentials fieldset.
5. Blur the Preferred contact method radio group with no choice selected to check the grouped error, then select SMS to trigger `warn:sms-rate`.
6. Toggle the newsletter switch and notifications checkbox to verify their selection row layout and ARIA attributes.
7. Submit with errors and verify that leaf errors appear in wrappers while fieldsets keep group-only aggregation.

## Related

- [Complex nested forms guide](../../../../../../docs/COMPLEX_NESTED_FORMS.md)
- [Fieldset appearance](../fieldset-appearance/README.md)
- [Custom controls](../custom-controls/README.md)
- [Headless fieldset and utilities](../../03-headless/fieldset-utilities/README.md)
