# Submission patterns

## Intent

This example shows declarative form submission with `form(..., { submission })` and `[formRoot]`, warning-tolerant submission gating, and an accessible error summary.

## Toolkit features used

- **Declarative submission with warning tolerance.** `form(model, submissionSchema, { submission: { ignoreValidators: 'all', action } })` pairs with `[formRoot]` to manage `preventDefault`, `novalidate`, and `submitting()`. Because Angular's native `submit()` treats `warn:*` entries as blocking, `ignoreValidators: 'all'` hands validation gating to `action`. Inside `action`, `hasOnlyWarnings(this.registrationForm().errorSummary())` lets warning-only forms submit, while blocking errors invoke `createOnInvalidHandler()` to focus the first invalid field. See [docs/WARNINGS_SUPPORT.md](../../../../../../docs/WARNINGS_SUPPORT.md).
- **Warning-aware submit state.** `canSubmitWithWarnings(this.registrationForm)` computes whether the form has no blocking errors, is not submitting, and has no pending async validators.
- **Clickable error summary.** `<ngx-form-field-error-summary>` lists errors in a `role="alert"` region, humanizes field paths automatically, and focuses the target control via `focusBoundControl()` when an entry is clicked. It sets `[autoFocus]="false"` so it does not compete with `createOnInvalidHandler()` for focus on submit. See [assistive README](../../../../../../packages/toolkit/assistive/README.md).
- **Form context and explicit status binding.** `SubmissionStateIndicatorComponent` renders inside `<form ngxSignalForm>` so `injectFormContext()` reads `submittedStatus()`, and passes `[submittedStatus]` into `<ngx-form-field-error-summary>`.
- **Focus-preserving busy button.** `BusyButtonDirective` with `[ngxBusy]="isFormSubmitting()"` sets `aria-disabled="true"` and ignores clicks during submission while keeping focus on the submit button.

## Form model and validation

`SubmissionModel` in `submission-patterns.model.ts` has `username`, `password`, `confirmPassword`, and `simulateServerError`.

### Errors

- `username` is required, must be at least 3 characters, and emits `invalid-username` when it does not match `/^[a-zA-Z0-9_]+$/u`.
- `password` is required and must be at least 8 characters.
- `confirmPassword` is required.
- A root validator emits `password-mismatch` when `password` and `confirmPassword` differ.
- Checking **Simulate server error (for testing)** makes `action` return a `TreeValidationResult` with `kind: 'usernameTaken'` attached to `formData.username` and focuses `#username`.

### Warnings

- `warn:weak-password` appears when `password` has at least 8 characters and no digit. It does not block submission.

## Key files

- [submission-patterns.model.ts](submission-patterns.model.ts) defines `SubmissionModel`.
- [submission-patterns.validations.ts](submission-patterns.validations.ts) defines `submissionSchema`, including `warn:weak-password` and `password-mismatch`.
- [submission-patterns.form.ts](submission-patterns.form.ts) defines `SubmissionPatternsComponent`, `SubmissionStateIndicatorComponent`, declarative submission, and the server-error checkbox.
- [submission-patterns.page.ts](submission-patterns.page.ts) renders display controls, the form, and the state debugger.

## How to test

1. Run the demo and go to `/advanced-scenarios/submission-patterns`.
2. Submit the empty form and confirm the error summary appears with one entry per invalid field and focus moves to **Username**.
3. Select any summary entry and confirm focus jumps to the matching control.
4. Enter a valid username and an 8-character password with letters only. Confirm the weak-password warning appears and **Create Account** still submits.
5. Check **Simulate server error (for testing)** and submit valid data. Confirm the button stays focusable with `aria-disabled="true"` and shows **Submitting...**, then the `usernameTaken` error appears on **Username** and in the error summary.
6. Switch the error display mode to `on-submit` and confirm errors stay hidden until the first submit attempt.
7. Fix errors one at a time and confirm the summary shrinks and disappears.

## Related

- [Error display modes](../../02-toolkit-core/error-display-modes/README.md) explains the error display strategies.
- [Headless fieldset and utilities](../../03-headless/fieldset-utilities/README.md) builds a custom error summary with headless helpers.
- [Server integration](../server-integration/README.md) maps both field and form-level server errors from an API response.
