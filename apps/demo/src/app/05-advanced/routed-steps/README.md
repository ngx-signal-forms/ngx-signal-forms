# Routed steps

## Intent

This example shows a three-step booking form with Attendee, Time slot, and Review child routes, each with a router error boundary. One `form()` lives above `<router-outlet>`. When a step throws, the router renders a fallback in place of that step only, while the form, step navigation, and entries from the other steps stay intact.

Router error boundaries use `withErrorBoundaries()` and the `errorComponent` route property, which are in developer preview in Angular 22.3. Read the [Angular error boundaries guide](https://angular.dev/guide/routing/error-boundaries) for the full contract.

Compare this example with [Single-model wizard](../single-model-wizard/README.md), which uses the same single-model design without child routes.

## Toolkit features used

- **Form context across `<router-outlet>`.** `[formRoot]` and `ngxSignalForm` sit on the `<form>` element around `<router-outlet>`. Because the router mounts each step below that element, toolkit components inside a step inherit the form context. `<ngx-form-marking-legend />` works without `[formTree]`.
- **State survives step failure.** `ngx-form-field-wrapper` reads values, touched state, and errors from the shared `BookingForm` instance rather than from step components. Recreating a failed step restores the same values and errors.
- **Step gating in a route guard.** `markAsTouched()` on a step subtree displays that step's errors, and `focusFirstInvalid()` moves focus to the first invalid control.

## Form model and validation

`BookingForm` in `routed-steps.booking.ts` holds the `BookingValue` signal with `attendee` and `timeSlot` subtrees, plus one `form(model, bookingSchema, { submission })` call. The parent route provides `BookingForm` and `WorkshopApiService`, so every step shares one instance, and `withAutoCleanupInjectors()` in `apps/demo/src/main.ts` cleans them up when the visitor leaves the example.

During submission, `BookingForm` compares the current form value with the submitted snapshot before setting `confirmed` to `true`, so edits made while the request is in flight do not mark the changed booking as confirmed.

### Errors

- **Attendee.** `fullName` is required, and `email` is required and must be a valid email address.
- **Time slot.** `slot` is required, and `notes` allows at most 200 characters.

### Warnings

- None.

## Routes, failure, and recovery

- **Error boundary setup.** `apps/demo/src/main.ts` calls `provideRouter(appRoutes, ..., withErrorBoundaries({ onError: logRouteError }))`. Routes without `errorComponent` keep falling back to the app shell `@boundary`, which `apps/demo/src/app/app.render-errors.spec.ts` verifies.
- **Triggering a step failure.** `TimeSlotStepComponent` loads slots with `resource()` and reads `timeSlots.value()` without an error branch. When **Fail the time slot list** is checked, `WorkshopApiService.loadTimeSlots()` rejects after 400 ms, `timeSlots.value()` throws, and the router mounts `StepErrorComponent` in the outlet with the thrown error on its `error` input.
- **Recovering from the fallback.** Angular's router has no reset method for an error boundary. `StepErrorComponent.retry()` navigates to `this.#router.url` with `onSameUrlNavigation: 'reload'`, which destroys the fallback and creates a new step instance. Navigating to another step also clears the fallback.

## Step gate

`stepReachable(target)` in `routed-steps.guard.ts` guards the `time-slot` and `review` routes and allows entry only when `BookingForm.firstInvalidStepBefore(target)` returns `null`.

- **Blocked Next click.** When the visitor is already on the blocking step, the guard calls `BookingForm.revealErrors(blocker)` to touch that step's fields and focus the first invalid control, then returns `false`.
- **Deep link or history jump.** When the visitor navigates directly to a later step while an earlier step is invalid, the guard redirects to the first invalid step without touching its fields.
- **Matching step navigation.** `RoutedStepsComponent` renders a step as a link only when all earlier steps are valid, so the visitor cannot skip an invalid step, including through browser history.

## Keyboard and screen-reader behavior

- Each step and `StepErrorComponent` has an `h2` heading with `tabindex="-1"`. `focusHeadingOnStepChange()` focuses that heading after a step change, after **Try again**, and when a step fails, preventing focus from dropping to `<body>`.
- When the visitor arrives from another example, `focusHeadingOnStepChange()` does nothing so the app shell moves focus to the page heading.
- `findPage()` in `apps/demo/src/app/examples/pages.ts` treats step URLs as the same page, so the app shell does not scroll to the top or move focus to the page heading on step changes.
- After a successful submit, `ReviewStepComponent` moves focus to the confirmation message because the submit button disappears.

## What a router error boundary does not catch

- Guard and resolver errors are navigation errors; handle them with `withNavigationErrorHandler()`.
- Errors thrown inside `errorComponent` fall back to the app shell `@boundary`.
- Caught step errors do not go to `ErrorHandler`; use the `onError` option on `withErrorBoundaries()` to log them.

## Key files

- [routed-steps.routes.ts](routed-steps.routes.ts) defines the parent providers, child routes, guards, and `errorComponent` entries.
- [routed-steps.booking.ts](routed-steps.booking.ts) defines `BookingForm`, the shared `form()`, submission handling, and step helpers.
- [routed-steps.guard.ts](routed-steps.guard.ts) defines `stepReachable()` and `stepUrl()`.
- [routed-steps.form.ts](routed-steps.form.ts) and [routed-steps.form.html](routed-steps.form.html) render the outer `<form>`, step navigation, and `<router-outlet>`.
- [steps/time-slot-step.ts](steps/time-slot-step.ts) loads time slots with `resource()` and lets load failures bubble to the boundary.
- [steps/step-error.ts](steps/step-error.ts) renders the error fallback and **Try again** reload.
- [steps/step-focus.ts](steps/step-focus.ts) manages step-heading focus on within-example transitions.

## How to test

1. Run the demo and go to `/advanced-scenarios/routed-steps`.
2. Select **Next: Time slot** on the empty Attendee step. Confirm you stay on Attendee, errors appear, and focus moves to **Full name**.
3. Fill in Attendee, go to **Time slot**, choose a slot, type a note, and select **Back**.
4. Check **Fail the time slot list** in the display controls and go to **Time slot**. Confirm the fallback replaces only the step while the step navigation and form state panel stay visible.
5. Clear **Fail the time slot list** and select **Try again**. Confirm the step returns with your selected slot and note intact.
6. Go to **Review** and select **Confirm booking**.

Automated tests:

- `pnpm nx test demo -- routed-steps`
- `pnpm nx e2e demo-e2e -- src/forms/05-advanced/routed-steps.spec.ts --project=chromium`

## Related

- [Single-model wizard](../single-model-wizard/README.md) shows the same single-model design without child routes.
- [Server integration](../server-integration/README.md) handles a failed `resource()` load in the component template without a router error boundary.
