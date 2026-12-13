# Error display modes

Route: `/toolkit-core/error-display-modes`

This example compares `immediate`, `on-touch`, and `on-submit` message timing on a product feedback form. Switching modes in the page controls mounts a fresh form component so each strategy starts untouched.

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
- [error-display-modes.page.ts](error-display-modes.page.ts) renders the strategy selector and form debugger.

## How to verify

1. Open `/toolkit-core/error-display-modes`.
2. Switch between Immediate, On Touch, and On Submit, then edit and blur fields to compare when errors appear.
3. Set Overall Rating to 1, 2, or 3 and verify that the improvement suggestions field appears and becomes required.
4. Type fewer than 10 characters in improvement suggestions and blur to verify the custom minimum-length error.
5. Submit an empty form in each strategy and verify that errors appear and focus moves to the first invalid field.

## Related

- [Toolkit README](../../../../../../packages/toolkit/README.md)
- [Your first form](../../01-getting-started/your-first-form/README.md)
- [Submission patterns](../../05-advanced/submission-patterns/README.md)
