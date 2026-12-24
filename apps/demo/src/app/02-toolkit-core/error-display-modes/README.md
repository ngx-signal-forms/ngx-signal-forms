# Error display modes

Routes:

- `/toolkit-core/error-display-modes` shows the example overview.
- `/toolkit-core/error-display-modes/live` shows the live example.

This example compares `immediate`, `on-touch`, and `on-submit` message timing on a product feedback form. Switching modes in the display controls mounts a fresh form component so each strategy starts untouched.

## What this example uses

- `NgxSignalFormToolkit` and `[errorStrategy]` on `<form ngxSignalForm>` pass the selected timing strategy to every descendant wrapper and helper.
- `NgxFormField` renders `<ngx-form-field-wrapper>`, `<ngx-form-field-hint>`, and `<ngx-form-field-character-count>`.
- `injectFormContext()` and `createErrorVisibility()` power `ErrorDisplayHelpersComponent`, which reads the active strategy, tracks `submittedStatus()`, and computes per-field and section error visibility.
- `createOnInvalidHandler()` focuses the first invalid control on failed submit.

## Form model and rules

The component creates `productForm` with `form(this.#model, productFeedbackSchema, { submission })` from `ProductFeedbackModel`.

- `name` is required, with length between 2 and 50 characters.
- `email` is required and must be a valid email address.
- `company` is optional, with a maximum length of 100 characters.
- `productUsed` is required.
- `overallRating` is required, with a value from 1 to 5.
- `improvementSuggestions` renders when `overallRating` is between 1 and 3. In that range, it is required and has a custom 10-character minimum check. Its maximum length is 500 characters at every rating.
- `detailedFeedback` is optional, with a maximum length of 1000 characters.
- `allowFollowUp` and `newsletter` are optional checkboxes.

This form has no warnings.

## Key files

- [error-display-modes.form.ts](error-display-modes.form.ts) defines `ErrorDisplayModesFormComponent` and `ErrorDisplayHelpersComponent`.
- [error-display-modes.validations.ts](error-display-modes.validations.ts) defines `ProductFeedbackModel` and `productFeedbackSchema`.
- [error-display-modes.live.ts](error-display-modes.live.ts) mounts a new form and debugger for each error mode.
- [error-display-modes.example.ts](error-display-modes.example.ts) is the example definition: the teaching text and the display controls.

## How to verify

1. Open `/toolkit-core/error-display-modes/live`.
2. Switch between Immediate, On Touch, and On Submit, then edit and blur fields to compare when errors appear.
3. Set Overall Rating to 1, 2, or 3 and verify that the improvement suggestions field appears and becomes required.
4. Type fewer than 10 characters in improvement suggestions and blur to verify the custom minimum-length error.
5. Submit an empty form in each strategy and verify that errors appear and focus moves to the first invalid field.

## Related

- [Toolkit README](../../../../../../packages/toolkit/README.md)
- [Your first form](../../01-getting-started/your-first-form/README.md)
- [Submission patterns](../../05-advanced/submission-patterns/README.md)
