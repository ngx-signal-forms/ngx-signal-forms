# Headless fieldset and utilities

Routes:

- `/headless/fieldset-utilities` shows the example overview.
- `/headless/fieldset-utilities/live` shows the live example.

This example builds a delivery form without `ngx-form-field-wrapper`. It combines renderless directives for form summaries, fieldsets, and field names with plain signal factories for a fully custom textarea section.

## What this example uses

- `NgxHeadlessToolkit` imports `ngxHeadlessErrorSummary`, `ngxHeadlessFieldset`, `ngxHeadlessErrorState`, and `ngxHeadlessFieldName`.
- `ngxHeadlessErrorSummary` renders a clickable summary of form errors. Clicking an entry calls `entry.focus()`.
- `ngxHeadlessFieldset` wraps the shipping address group with `[includeNestedErrors]="true"` and exposes group state (`isTouched`, `isDirty`, `isInvalid`, `isPending`) and aggregated errors and warnings.
- `ngxHeadlessFieldName` resolves field identity and feedback IDs. For display labels in summaries, see [Global configuration](../../05-advanced/global-configuration/README.md).
- `createErrorState()`, `createCharacterCount()`, and `createFieldStateFlags()` drive the delivery notes field directly as plain signals, paired with `NgxFormFieldCharacterCount` (`[liveAnnounce]="true"`) for comparison.
- `NgxSignalForm` (`[errorStrategy]`) shares the active message timing across the headless directives, while `createErrorState()` receives `this.errorDisplayMode` explicitly because it runs in the component injector above `<form>`.
- `createOnInvalidHandler()` focuses the first invalid control on failed submit.

## Form model and rules

`deliveryForm` validates `HeadlessDeliveryModel` (`contactEmail`, `address.street`, `address.city`, `address.postalCode`, `deliveryNotes`) with `deliverySchema`. This form sets `ignoreValidators: 'all'` and checks `hasOnlyWarnings()` in its submit action, so a warning does not block submit.

Blocking errors:

- `contactEmail` is required and must be a valid email address.
- `address.street` is required and has a minimum length of 3 characters.
- `address.city` is required and has a minimum length of 2 characters.
- `address.postalCode` is required and has a minimum length of 5 characters.
- `deliveryNotes` has a maximum length of 200 characters.

Warnings:

- `warn:postal-format` appears when `address.postalCode` does not match the 5-digit or 5-plus-4 ZIP pattern.
- `warn:short-notes` appears when `deliveryNotes` has 1 to 19 characters.

## Key files

- [fieldset-utilities.form.ts](fieldset-utilities.form.ts) defines `deliverySchema`, the headless utility signals, and submit handling.
- [fieldset-utilities.form.html](fieldset-utilities.form.html) renders the headless summary, address fieldset, and delivery notes field.
- [fieldset-utilities.example.ts](fieldset-utilities.example.ts) is the example definition: the teaching text with the wrapper-versus-headless guidance, the display controls, and the field tree for the debugger.

## How to verify

1. Open `/headless/fieldset-utilities/live`.
2. Submit the empty form, verify that the summary lists every error, and click an entry to verify focus moves to that input.
3. Enter `1234` in Postal code and blur to see the blocking minimum-length error hide the `warn:postal-format` warning on that field, then enter `ABCDE` to see the warning alone.
4. Type fewer than 20 characters in Delivery notes and blur to trigger `warn:short-notes`, and verify that both character counters update as you type.
5. Check the shipping address fieldset summary to verify aggregated child errors and warnings.

## Related

- [Toolkit headless API reference](../../../../../../packages/toolkit/headless/README.md)
- [Complex forms](../../04-form-field-wrapper/complex-forms/README.md)
- [Submission patterns](../../05-advanced/submission-patterns/README.md)
