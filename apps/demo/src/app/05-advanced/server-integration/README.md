# Server integration

## Intent

This example loads a profile record from an in-memory API with `resource()`, lets the user edit it, and maps server validation errors back onto the form using Angular's native `TreeValidationResult`.

## Toolkit features used

- **`resource({ loader })` prefill.** `ProfileApiService.loadProfile()` returns the in-memory profile after a 400 ms delay with no `HttpClient` or MSW. An `effect()` checks `profileResource.hasValue()` before reading `value()`, updates the model signal, and calls `profileForm().reset(record)` so the loaded record starts pristine.
- **Declarative submission.** `form(model, profileSchema, { submission })` with `[formRoot]` manages submission state and runs `createOnInvalidHandler()` on client-invalid submit attempts.
- **Server error mapping.** `action` maps a rejected `{ fieldErrors, formError }` payload into a `TreeValidationResult` array. It iterates over the typed `PROFILE_FIELD_KEYS` list to attach field errors with `fieldTree: formData[key]`, and appends `{ kind: 'server-error', message: result.formError }` without `fieldTree` for the form-level banner.
- **Standard wrapper rendering.** `ngx-form-field-wrapper` renders server field errors with no special markup.
- **Load failure recovery.** When `loadProfile()` fails, a persistent `role="alert"` region announces the error, a **Retry** button replaces the form and calls `profileResource.reload()`, and focus moves to **Retry** on user-triggered reload failures and to **Name** on recovery without stealing focus on initial page load.

## Form model and validation

`ProfileFormModel` has `name` and `email`. `profileSchema` validates client rules:

- `name` is required and must be at least 2 characters.
- `email` is required and must be a valid email address.
- Server validation in `ProfileApiService.saveProfile()` rejects `taken@example.com` with field error `This email is already taken.` and form error `Please fix the errors below.`.
- No warnings.

## Server errors and auto-clear behavior

When `action` returns `undefined`, submission succeeds. When it returns one or more validation errors, Angular attaches each error based on `fieldTree`. See [docs/FAQ.md](../../../../../../docs/FAQ.md#validation).

- **Field error with `fieldTree`.** Returning `{ kind: 'server-field-error', message, fieldTree: formData.email }` attaches the error to `profileForm.email().errors()`. Angular clears that submission error when `email` changes. Editing **Name** does not clear it.
- **Form error without `fieldTree`.** Returning `{ kind: 'server-error', message }` without `fieldTree` attaches the error to the submitted root field, exposed on `profileForm().errors()`. Because the root value changes on any field edit, editing **Name** clears the form-level banner even though **Email** did not change.

Steps 5 and 6 in **How to test** demonstrate this difference.

## Reset and reload behavior

- **After a successful save**, `action` calls `formData().reset(formData().value())` to clear `dirty()` and `touched()` while keeping the displayed values. Because this reads the live form value instead of the submitted snapshot and inputs stay editable during the 400 ms save, an edit typed while the save is in flight can be marked pristine without being saved. Use [Autosave](../autosave/README.md) as the reference when you need snapshot-compared resets.
- **Reset** calls `profileForm().reset()` with no argument, clearing `dirty()` and `touched()` without changing field values.
- **Reload from server** calls `profileResource.reload()`, and the prefill `effect()` resets the reloaded record to pristine.
- **Fail the next profile load** sets `ProfileApiService.failNextLoad` to `true` for the next `loadProfile()` call. The flag clears when the request starts, so **Retry** succeeds and restores a pristine form.

## Key files

- [server-integration.api.ts](server-integration.api.ts) simulates `loadProfile()` and `saveProfile()` in memory.
- [server-integration.model.ts](server-integration.model.ts) defines `ProfileFormModel` and `createEmptyProfileFormModel()`.
- [server-integration.validations.ts](server-integration.validations.ts) defines `profileSchema`.
- [server-integration.form.ts](server-integration.form.ts) wires `resource()` prefill, load-failure recovery, declarative submission, and `TreeValidationResult` mapping.
- [server-integration.page.ts](server-integration.page.ts) renders display controls, the form, and the state debugger.

## How to test

1. Run the demo and go to `/advanced-scenarios/server-integration`.
2. Wait for the loading indicator to finish and confirm the form prefills with **Grace Hopper** and `grace@example.com`.
3. Clear **Name** and confirm **Save profile** is disabled because `profileForm().invalid()` is `true`.
4. Restore **Name**, set **Email** to `taken@example.com`, and submit. Confirm the button shows **Saving...**, then both the form-level error banner and the **Email** field error appear.
5. Edit **Email** and confirm the **Email** field error clears before resubmitting.
6. Trigger the rejected submit again, then edit **Name** instead of **Email**. Confirm the form-level banner clears while the **Email** field error remains.
7. Enter a valid non-taken email and submit. Confirm the success banner appears and `dirty()` reads `false`.
8. Select **Reload from server** and confirm the form reloads the saved record from memory.
9. Check **Fail the next profile load** and select **Reload from server**. Confirm the **Could not load profile** alert and **Retry** button replace the form, then select **Retry** and confirm the prefilled form returns with `dirty()` and `touched()` both `false`.

## Related

- [Submission patterns](../submission-patterns/README.md) covers declarative submission and `NgxFormFieldErrorSummary`.
- [Field state patterns](../field-state-patterns/README.md) shows the same `reset()` semantics.
- [Async validation](../async-validation/README.md) routes through MSW and real HTTP, contrasting with this example's in-memory API.
- [Autosave](../autosave/README.md) compares each field against its request snapshot before resetting it.
