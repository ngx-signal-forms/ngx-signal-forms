# Field state patterns

Open `/advanced-scenarios/field-state-patterns` in the demo app.

This example compares `hidden()`, `disabled()`, and `readonly()` using Angular 22 `{ when }` predicates alongside `NgxFormField` wrappers.

## What this example uses

- `readonly(path.workEmail, { when })` to keep the identity-provider email visible and copyable while blocking edits.
- `disabled(path.mobileNumber, { when })` to keep the mobile field visible and inactive until the user chooses SMS notifications.
- `hidden(path.inviteCode, { when })` to exclude the invite code from validation while inactive. Its value stays in the model, and the template removes the wrapper from the DOM with `@if (!stateForm.inviteCode().hidden())`.
- `required(path, { when, message })` using the same `ctx.valueOf()` predicate shape.
- `ngxSignalFormControl="checkbox"` on the two toggle checkboxes.
- `NgxSignalFormToolkit`, `NgxFormField`, and declarative `form(model, fieldStatePatternsSchema, { submission })` with `createOnInvalidHandler()`.

## Form model and validation rules

The model is `FieldStatePatternsModel` with `workEmail` (initial `'ada@example.com'`), `contactPreference` (`'email' | 'sms'`, initial `'email'`), `mobileNumber`, `inviteOnly`, `inviteCode`, and `managedByIdentityProvider`. This example has blocking errors only and no warnings.

- **Work email.** Required and valid email format. Readonly when `managedByIdentityProvider` is true.
- **Mobile number.** Disabled unless `contactPreference` is `'sms'`. Required when `contactPreference` is `'sms'`.
- **Invite code.** Hidden unless `inviteOnly` is true. Required when `inviteOnly` is true.

## Key files

- [field-state-patterns.form.ts](field-state-patterns.form.ts)
- [field-state-patterns.page.ts](field-state-patterns.page.ts)

## Manual checks

1. Switch Notification preference to SMS. Confirm `mobileNumber.disabled()` becomes `false` and submitting an empty value shows the SMS required error.
2. Check Invite-only onboarding. Confirm the Invite code field appears, `inviteCode.hidden()` becomes `false`, and submitting an empty value shows the invite-code required error.
3. Check Managed by identity provider. Confirm Work email locks and `workEmail.readonly()` becomes `true`.
4. Uncheck it, clear Work email, and confirm the required error renders. Enter `ada@` and confirm the email error renders.
5. Click Reset and confirm all fields return to their initial values and states.

## Related

- [Cross-field validation](../cross-field-validation/README.md)
- [Zod and Vest validation](../zod-vest-validation/README.md)
- [FAQ on hiding or disabling fields](../../../../../../docs/FAQ.md#how-do-i-hidedisable-a-group-of-fields-based-on-another-field-so-hidden-fields-stop-blocking-validity)
