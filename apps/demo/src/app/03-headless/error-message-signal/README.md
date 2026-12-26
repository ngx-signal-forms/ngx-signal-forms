# Error message signal

Routes:

- `/headless/error-message-signal` shows the example overview.
- `/headless/error-message-signal/live` shows the live example.

This example binds one password field to three `createErrorMessageSignal()` instances, one per `includeWarnings` mode, and swaps an error-message registry at runtime. The form uses Angular `FormRoot` and `FormField` directly and owns `aria-invalid` and `aria-describedby` manually.

## What this example uses

- `createErrorMessageSignal()` combines visibility gating, three-tier message resolution, and stable per-message IDs in one signal. When message timing hides errors, the signal returns `[]`, so the template iterates with `@for` without an outer `@if`.
- Three `includeWarnings` modes run side by side:
  - The default mode (`blockingErrors`, `fieldName: 'password'`) returns blocking errors (`required`, `minLength`).
  - `includeWarnings: true` (`allErrors`, `fieldName: 'password-all'`) returns blocking errors first, then warnings.
  - `includeWarnings: 'only'` (`warningsOnly`, `fieldName: 'password-warnings'`) returns `warn:*` entries inside an `<aside>`.
- `activeRegistry` toggles between `REGISTRY_VERBOSE` and `REGISTRY_TERSE`. All three signals re-resolve messages automatically when the registry signal changes.
- `ariaDescribedByBlocking` builds `aria-describedby` from `blockingErrors().map((e) => e.id)`. These are per-message IDs, unlike `ngx-form-field-wrapper`, which uses `{fieldName}-error` and `{fieldName}-warning` containers. If a field can emit repeated error kinds, use unique track keys and IDs per entry.
- `createOnInvalidHandler()` focuses the invalid input on failed submit.

## Form model and rules

`passwordForm` validates `PasswordModel` (`password`) with `passwordSchema`:

- Blocking errors: `required` and `minLength(8)`.
- Warnings: `warn:weak-password` for non-empty values shorter than 12 characters, and `warn:no-special-chars` when the value has no non-alphanumeric symbol.

This form sets `ignoreValidators: 'all'` and checks `hasOnlyWarnings()` in its submit action, so a warning does not block submit.

## Key files

- [error-message-signal.form.ts](error-message-signal.form.ts) defines the schema, registries, three `createErrorMessageSignal()` calls, and `ariaDescribedByBlocking`.
- [error-message-signal.form.html](error-message-signal.form.html) renders the registry toggle, password input, and three output sections.
- [error-message-signal.example.ts](error-message-signal.example.ts) is the example definition: the teaching text and the field tree for the debugger.

## How to verify

1. Open `/headless/error-message-signal/live`.
2. Focus and blur the empty password input to see the `required` error in modes 1 and 2, while mode 3 stays empty.
3. Type `abcdefgh` and blur to see `warn:weak-password` and `warn:no-special-chars` in modes 2 and 3, while mode 1 stays empty. Submit and verify that the form accepts the password.
4. Click Swap registry and verify that all visible messages switch between verbose and terse copy.
5. Inspect the password input to verify that `aria-describedby` lists the rendered blocking error IDs.

## Related

- [Headless README](../README.md)
- [Toolkit headless API reference](../../../../../../packages/toolkit/headless/README.md)
