# Global configuration

Open `/advanced-scenarios/global-configuration` in the demo app.

This example shows how app-wide toolkit defaults in [apps/demo/src/main.ts](../../../main.ts) combine with component-scoped providers and form-level overrides.

## What this example uses

- `provideNgxSignalFormsConfig({ defaultErrorStrategy: 'on-touch' })` in [apps/demo/src/main.ts](../../../main.ts) for app-wide defaults.
- `provideNgxSignalFormControlPresets({ switch: { layout: 'inline-control', ariaMode: 'auto' } })` in [apps/demo/src/main.ts](../../../main.ts) so the `role="switch"` input renders as a selection row with automatic ARIA.
- Component-scoped `provideErrorMessages()` in [global-configuration.form.ts](global-configuration.form.ts) to override the `required` message for this form only.
- Component-scoped `provideFieldLabels()` in [global-configuration.form.ts](global-configuration.form.ts) so `NgxFormFieldErrorSummary` shows readable labels instead of raw field keys.
- Form-level `[errorStrategy]` input on `<form ngxSignalForm>` to override the global default for this form.
- Declarative `form(model, globalConfigSchema, { submission })` with `createOnInvalidHandler()` and `<ngx-form-field-error-summary [autoFocus]="false">` so invalid submits focus the first invalid field without a focus race.

The Current Configuration card inside [global-configuration.form.ts](global-configuration.form.ts) shows static notes plus the local `errorDisplayMode()` input, not a runtime inspector of resolved DI tokens.

## Form model and validation rules

The model is `GlobalConfigModel` (`userEmail`, `userPhone`, `userWebsite`, `acceptTerms`). This example has blocking errors only and no warnings.

- **Email.** Required with no explicit message, so the component `provideErrorMessages()` override appears, and valid email format.
- **Phone.** Required and matches `123-456-7890` (`invalid-phone`).
- **Website.** Optional, must be a valid HTTP or HTTPS URL when filled (`invalid-url`).
- **Accept terms.** Must be checked before submission (`accept-terms`).

## Key files

- [global-configuration.model.ts](global-configuration.model.ts)
- [global-configuration.validations.ts](global-configuration.validations.ts)
- [global-configuration.form.ts](global-configuration.form.ts)
- [global-configuration.page.ts](global-configuration.page.ts)
- [apps/demo/src/main.ts](../../../main.ts)

## Manual checks

1. Focus and blur Email Address while empty. Confirm the component-scoped `required` message appears.
2. Change the error display mode in the page controls and confirm only this form's message timing changes.
3. Blur the Accept terms of service switch and confirm it renders as a selection row with `aria-invalid="true"`.
4. Enter an invalid phone number or URL and confirm the format errors appear.
5. Submit the empty form and confirm the error summary lists readable labels ("Email Address", "Phone Number", "Terms of service") while focus moves to Email Address.

## Related

- [Custom controls](../../04-form-field-wrapper/custom-controls/README.md)
- [Error display modes](../../02-toolkit-core/error-display-modes/README.md)
- [Toolkit configuration reference](../../../../../../packages/toolkit/README.md#configuration)
- [FAQ on app-wide error strategy](../../../../../../docs/FAQ.md#can-i-set-the-error-display-strategy-once-app-wide-and-override-it-per-form-or-per-field)
