# Advanced wizard

Open `/advanced-scenarios/advanced-wizard` in the demo app.

This three-step travel-booking wizard uses one `form()` per step, a route-scoped NgRx SignalStore, Zod 4 validation, cross-step passport checks, `@defer` lazy steps, and draft autosave with resume.

## What this example uses

- `NgxSignalFormToolkit` and `NgxFormField` for form context, wrapper layout, and error display in each step.
- `validateStandardSchema()` with Zod 4 schemas and `requiredFromStandardSchema()` for required metadata and `aria-required`.
- `validate(path.passportExpiry, ...)` in [forms/traveler-step.form.ts](forms/traveler-step.form.ts) for the cross-step passport rule.
- `submitWithWarnings()` and `focusFirstInvalid()` inside each step's `validateAndFocus()` method.
- Local `linkedSignal()` form models that read the store's draft slices and write back through `signalMethod` (`syncTravelerDraft` and `syncDestinationsDraft`).
- `@defer` blocks in [components/wizard-container.html](components/wizard-container.html) coordinated through [wizard-step.interface.ts](wizard-step.interface.ts) and `viewChild`.
- `@ngrx/signals` (`withLinkedState`, `rxMethod`), `@ngrx/signals/resource` (`extendResource`, `withPreviousValueOnLoading`, `withValueOnError`), and `@ngrx-toolkit/core` (`withMutations`, `httpMutation`, `withResource`, `withStorageSync`, `withSessionStorage`).
- MSW handlers in [apps/demo/src/mocks/handlers.ts](../../../mocks/handlers.ts) for draft and booking endpoints.

## Architecture

- **Committed and draft state.** The store keeps committed slices (`traveler`, `destinations`) and live draft slices (`travelerDraft`, `destinationsDraft`). Forward navigation through Next or a later progress-header step validates and commits the active step. Previous and earlier-step clicks keep typed edits in the draft without marking the step complete. Step completion markers (`stepValidation`) and final booking submission read committed state only.
- **No reset loop.** Each step's `linkedSignal()` reads the draft slice and writes the same object reference back through `signalMethod`. Because the reference matches, `linkedSignal()` does not reset the focused control. [forms/trip-step.form.ts](forms/trip-step.form.ts) wraps the array in `{ destinations }` and compares array identity in `computation` for the same reason.
- **Route-scoped store and resume.** [advanced-wizard.routes.ts](advanced-wizard.routes.ts) provides `WizardStore` on the route instead of root, so `withAutoCleanupInjectors()` destroys the store and cancels pending autosaves when the user leaves. `withStorageSync` stores only `draftId` in `sessionStorage`, while MSW stores full `WizardDraft` payloads under its own `sessionStorage` key. On every route visit, `withResource` loads the stored draft through `httpResource`. Fields stay disabled while loading. A confirmed booking or reset clears `draftId`, so the next visit starts empty.
- **Autosave.** `WizardStore` passes `draftSummary`, which holds committed state and `inProgress` draft state, to an `rxMethod` with `debounceTime(2000)` and saves through `httpMutation`. [components/wizard-container.ts](components/wizard-container.ts) uses `effect((onCleanup) => ...)` to delay and hold the saving indicator without flicker.
- **Calendar dates.** All date rules compare `Temporal.PlainDate` values from `temporal-polyfill` through helpers in [schemas/wizard.schemas.ts](schemas/wizard.schemas.ts) so local dates never shift across UTC boundaries. Run `pnpm nx run demo:test-timezones` after changing any date rule. In Vitest, `vi.setSystemTime()` updates `Temporal.Now`. In Playwright, Chromium ships native `Temporal`, so timezone tests delete `globalThis.Temporal` before calling `page.clock.setFixedTime()`.

## Validation rules

This example has blocking errors only and no warnings.

- **Traveler.** `firstName` and `lastName` are required. `email` must be a valid email address. `passportNumber` needs at least 6 characters. `passportExpiry` is required and must be strictly after today, because today counts as expired. `nationality` needs at least 2 characters.
- **Destination.** At least one destination is required. `country` and `city` need at least 2 characters. `arrivalDate` is required and must be today or later. `departureDate` is required and must be after `arrivalDate`. Each destination needs at least one activity.
- **Activity and requirement.** Activity `name` needs at least 2 characters, `date` is required, `duration` is non-negative, optional `cost` is non-negative, and requirement `description` needs at least 3 characters.
- **Cross-field.** `DestinationSchema.superRefine()` requires each activity date to fall within its destination's arrival and departure dates.
- **Cross-step.** Passport expiry must be more than 6 months after the latest departure date. [forms/traveler-step.form.ts](forms/traveler-step.form.ts) validates against the live `destinationsDraft`, [forms/review-step.form.ts](forms/review-step.form.ts) computes `passportStatus` from committed state, and `WizardStore.submit()` blocks booking when the committed passport check fails.

## Key files

- [advanced-wizard.routes.ts](advanced-wizard.routes.ts)
- [schemas/wizard.schemas.ts](schemas/wizard.schemas.ts)
- [forms/traveler-step.form.ts](forms/traveler-step.form.ts), [forms/trip-step.form.ts](forms/trip-step.form.ts), and [forms/review-step.form.ts](forms/review-step.form.ts)
- [stores/wizard.store.ts](stores/wizard.store.ts), [stores/features/navigation.feature.ts](stores/features/navigation.feature.ts), and [stores/features/saved-draft.feature.ts](stores/features/saved-draft.feature.ts)
- [components/wizard-container.ts](components/wizard-container.ts) and `components/*-step.ts`

## Manual checks

1. Leave a required traveler field empty and click Next. Confirm focus moves to the first invalid field.
2. Fill the traveler step and advance. Wait 2 seconds and confirm the autosave timestamp updates.
3. On the trip step, set an activity date outside the destination range and confirm the activity date shows an error.
4. Set a departure date less than 6 months before passport expiry and advance to Review. Confirm Passport Status reports "Not valid for this trip" and Confirm Booking shows an error.
5. Go back to Traveler with that trip draft in place. Confirm the passport expiry field shows the 6-month error.
6. Leave the route and return. Confirm a new `WizardStore` resumes the saved draft from `sessionStorage`.

## Related

- [Single-model wizard](../single-model-wizard/README.md)
- [Cross-field validation](../cross-field-validation/README.md)
- [Submission patterns](../submission-patterns/README.md)
- [Autosave](../autosave/README.md)
- [Validation strategy](../../../../../../docs/VALIDATION_STRATEGY.md)
