# Autosave

Open `/advanced-scenarios/autosave` in the demo app.

This example persists valid, dirty field edits as the user types without a submit button. It uses Angular Signal Forms `debounce()`, a settled-value patch gate, sequential `HttpClient.patch()` requests, per-field reconciliation, and two fixed-role live regions.

## What this example uses

- `debounce(path, 500)` on `displayName` and `bio` in [autosave.validations.ts](autosave.validations.ts) so each field settles independently 500 ms after typing stops.
- A computed `dirtyValidPatch` gate in [autosave.form.ts](autosave.form.ts) that includes a field only when `dirty()`, `valid()`, and `untracked(controlValue) === value()` all hold.
- Sequential `HttpClient.patch()` calls triggered by an `effect()` against `PATCH /api/autosave/profile` in [apps/demo/src/mocks/handlers.ts](../../../mocks/handlers.ts) with a 400 ms delay.
- Per-field no-argument `reset()` after a resolved save to clear `dirty()` and `touched()` only on fields whose values did not change while the request was in flight.
- `NgxFormField` for the two inputs. Save-status announcements stay local to this example until issue #267 adds a toolkit helper.

## Key mechanics

- **Three-part patch gate.** `dirty()` excludes pristine fields, and `valid()` excludes invalid fields. Writing to a control sets `dirty()` immediately while `debounce()` delays `value()`. Checking `untracked(field.controlValue) === field.value()` confirms the control buffer and model match before sending a PATCH, so the form never saves a stale value (issue #366). Peeking with `untracked()` keeps keystrokes from re-running the computed signal until `dirty()`, `valid()`, or `value()` changes.
- **Sequential writes instead of `httpResource`.** A save is a write, not a read. `httpResource` aborts an in-flight request when its input changes, which can leave server state and client state out of sync. Instead, `#requestSave()` runs one PATCH at a time and sets a queued flag when another patch arrives mid-flight. When the active save settles, it reads `dirtyValidPatch()` fresh and sends one follow-up request.
- **Lost-update guard.** `#save()` passes the exact sent patch snapshot to `#reconcileAfterSave()`. `fieldsSafeToMarkSaved()` in [autosave.save-reconciliation.ts](autosave.save-reconciliation.ts) returns only fields present in the snapshot whose current `value()` still matches what was sent. Before calling `field.reset()`, `#reconcileAfterSave()` also checks `field.controlValue() === field.value()` because `reset()` aborts an unelapsed debounce buffer. Any field edited mid-flight stays dirty and saves on the next cycle.
- **Accessible save status.** Two always-mounted live regions announce state transitions: `role="status"` for saving and saved text, and `role="alert"` for failures with a Retry save button. Only the inner `@if` content toggles, matching the live-region pattern in [packages/toolkit/assistive/form-field-error.ts](../../../../../../packages/toolkit/assistive/form-field-error.ts).
- **Retry and reset.** A failed save leaves edited fields dirty; Retry save sends the current `dirtyValidPatch()`. Reset demo calls `profileForm().reset(createInitialAutosaveProfile())`, increments `#resetGeneration` so any in-flight save that settles later is ignored, and sets status to `idle`.

## Validation rules

This example has blocking errors only and no warnings.

- **Display name.** Required, at least 2 characters.
- **Bio.** At most 280 characters. Including `FAIL_SAVE` makes the mock handler return HTTP 500 so you can test retries.

## Out of scope

- Server-side conflict detection or optimistic concurrency tokens.
- Automatic retry with backoff or saving on page unload.
- Offline queueing or `localStorage` persistence.

## Key files

- [autosave.model.ts](autosave.model.ts)
- [autosave.validations.ts](autosave.validations.ts)
- [autosave.api.ts](autosave.api.ts)
- [autosave.save-reconciliation.ts](autosave.save-reconciliation.ts) and [autosave.save-reconciliation.spec.ts](autosave.save-reconciliation.spec.ts)
- [autosave.form.ts](autosave.form.ts) and [autosave.form.spec.ts](autosave.form.spec.ts)
- [autosave.page.ts](autosave.page.ts)

## Manual checks

1. Edit Display name and pause for 500 ms. Confirm the status updates to saving, then saved, and `displayName` returns to `dirty()=false`.
2. Enter `FAIL_SAVE` in Bio and pause. Confirm the alert shows a Retry save button and `bio` stays dirty.
3. Click Retry save and confirm it fails again while the marker remains. Remove `FAIL_SAVE` and confirm the next save succeeds.
4. Clear Display name. Confirm the required error renders and the pending PATCH body omits `displayName`.
5. Edit Display name, wait for saving to start, and edit Bio while the request is in flight. Confirm both edits save without losing the second edit.
6. Click Reset demo and confirm both fields restore their initial values with `dirty()=false`.

## Related

- [Server integration](../server-integration/README.md)
- [Advanced wizard](../advanced-wizard/README.md)
- [Store binding](../store-binding/README.md)
