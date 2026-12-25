# Warning support

Routes:

- `/toolkit-core/warning-support` shows the example overview.
- `/toolkit-core/warning-support/live` shows the live example.

This example pairs blocking validation errors with non-blocking warnings (`warn:*`) on an account signup form. Warnings guide the user without preventing submission.

## What this example uses

- `warn:*` error kinds classify non-blocking warnings. Any `ValidationError` whose `kind` starts with `warn:` renders as a warning.
- `NgxFormField` (`<ngx-form-field-wrapper>`) delegates to `NgxFormFieldError`, which renders blocking errors with `role="alert"` and warnings with `role="status"`.
- Declarative submission combines `ignoreValidators: 'all'` with `hasOnlyWarnings(this.passwordForm().errorSummary())` so warnings do not block submit, while blocking errors call `createOnInvalidHandler()` and stop submit.
- The display controls switch `[errorStrategy]` between `immediate` and `on-touch`. Warning timing stays on the default `on-touch` strategy.

## Form model and rules

The component creates `passwordForm` with `form(this.#formModel, passwordFormSchema, { submission })` from `PasswordFormModel` (`username`, `email`, `password`).

Blocking errors:

- `username` is required and has a minimum length of 3 characters.
- `email` is required and must be a valid email address.
- `password` is required and has a minimum length of 8 characters.

Warnings:

- `warn:short-username` appears when `username` has 3 to 5 characters.
- `warn:disposable-email` appears when `email` uses `tempmail.com`, `throwaway.email`, or `10minutemail.com`.
- `warn:weak-password` appears when `password` has 8 to 11 characters.
- `warn:simple-password` appears when `password` has at least 8 characters and uses fewer than 3 character classes (uppercase, lowercase, digits, symbols).

## Key files

- [warning-support.validations.ts](warning-support.validations.ts) defines `passwordFormSchema` with blocking rules and `warn:*` rules.
- [warning-support.form.ts](warning-support.form.ts) configures warning-tolerant submission and field wrappers.
- [warning-support.model.ts](warning-support.model.ts) defines `PasswordFormModel`.
- [warning-support.example.ts](warning-support.example.ts) is the example definition: the teaching text, the display controls, and the field tree for the debugger.

## How to verify

1. Open `/toolkit-core/warning-support/live`.
2. Enter `abcd` in Username and blur to see the `warn:short-username` warning.
3. Enter `me@tempmail.com` in Email and blur to see `warn:disposable-email`.
4. Enter `password123` in Password and blur to see `warn:weak-password` and `warn:simple-password`.
5. Submit with only warnings present and verify that the form submits and shows the success message.
6. Clear a required field, blur, verify that a blocking error renders with `role="alert"`, and submit to verify that submission stops.

## Related

- [Warning support guide](../../../../../../docs/WARNINGS_SUPPORT.md)
- [Vest validation](../../05-advanced/vest-validation/README.md)
- [Zod and Vest validation](../../05-advanced/zod-vest-validation/README.md)
