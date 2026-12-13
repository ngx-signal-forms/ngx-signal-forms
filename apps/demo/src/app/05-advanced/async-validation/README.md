# Async validation

Open `/advanced-scenarios/async-validation` in the demo app.

This example compares two remote validation timings side by side using Angular Signal Forms `validateHttp()`, `debounce()`, and toolkit warning submission.

## What this example uses

- `validateHttp(path, { request, debounce, onSuccess, onError })` on `username` with a 350 ms typing debounce and automatic request cancellation on value change.
- `debounce(path.usernameOnBlur, 'blur')` paired with `validateHttp()` on `usernameOnBlur` so the model updates and validates when focus leaves the control.
- `pending()` to render a `<span suffix>` loading indicator and mark the submit button busy through `BusyButtonDirective`.
- `reloadValidation()` on the "Recheck both" button to re-run async checks on demand.
- `getError()` to read the latest `usernameTaken` and `usernameTakenOnBlur` error messages directly.
- `warningError()` inside `onError` paired with `ignoreValidators: 'all'`, `hasOnlyWarnings()`, and `createOnInvalidHandler()` in declarative `submission`. See [docs/WARNINGS_SUPPORT.md](../../../../../../docs/WARNINGS_SUPPORT.md#form-submission-behavior).

## Form model and validation rules

The model is `Registration` with `username` and `usernameOnBlur`, bound by `form(model, registrationSchema, { submission })`. The MSW handler in [apps/demo/src/mocks/handlers.ts](../../../mocks/handlers.ts) serves `GET fake-api/check-user/:username` with a 450 ms delay and rejects `admin` regardless of case.

- **Errors.** Both fields are required and need at least 3 characters. An unavailable response emits `usernameTaken` on `username` or `usernameTakenOnBlur` on `usernameOnBlur`.
- **Warnings.** Request failures emit `warn:availabilityUnknown`. Submission continues when only warnings remain and no async check is pending.

## Key files

- [async-validation.form.ts](async-validation.form.ts)
- [async-validation.page.ts](async-validation.page.ts)
- [async-validation.form.spec.ts](async-validation.form.spec.ts)

## Manual checks

1. Type `admin` in Username. Confirm the Checking suffix appears and the `usernameTaken` error renders after the response arrives.
2. Type `admin` in Username (blur debounce). Confirm no request starts until focus leaves the input.
3. Change either field to another value of at least 3 characters and confirm the error clears.
4. Click "Recheck both" and confirm both fields run validation again.
5. Submit while a check is pending and confirm the action returns without completing.
6. Block `fake-api/check-user/*` in DevTools, trigger a check, and confirm the warning allows submission when no blocking error exists.
7. Submit with a required or taken username and confirm focus moves to the first invalid field.

## Related

- [Cross-field validation](../cross-field-validation/README.md)
- [Submission patterns](../submission-patterns/README.md)
- [FAQ on debounced async validation](../../../../../../docs/FAQ.md#how-do-i-do-debounced-async-validation-eg-username-availability-and-show-the-pending-state)
