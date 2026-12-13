# Single-model wizard

## Intent

This example builds a three-step wizard for Account, Shipping, and Review on one shared `form()` model using the unmodified `<ngx-wizard>` component. It shows how to gate forward navigation on the active step subtree, run cross-step validation on one model, and submit the whole form once on the final step.

Read this example alongside [Advanced wizard](../advanced-wizard/README.md), which uses one form per step backed by a store, and [Routed steps](../routed-steps/README.md), which puts one `form()` above child routes.

## Toolkit features used

- **One shared `form()`.** `wizardForm` spans every step, and each step template binds its own slice, `wizardForm.account` or `wizardForm.shipping`.
- **Per-step navigation guard.** `<ngx-wizard>` binds `[canNavigate]="guardStep"` to gate every forward transition through both the built-in **Next** button and progress-header clicks. See [wizard.ts](../../shared/wizard/wizard.ts) and [wizard README](../../shared/wizard/README.md).
- **Cross-step validation.** `validate(path.shipping.expressShipping, ctx => ...)` reads step 1's email via `ctx.valueOf(path.account.email)` with no store or manual sync.
- **Whole-form submission.** `confirmOrder()` calls `submit(this.wizardForm, ...)` on the Review step to validate the entire model once.
- **Focus management on invalid state.** `focusFirstInvalid()` runs both when `guardStep` blocks a step and when final `submit()` fails.

## Form model and validation

`SingleModelWizardValue` in `single-model-wizard.model.ts` has two subtrees: `account` with `fullName` and `email`, and `shipping` with `street`, `city`, `postalCode`, and `expressShipping`. One `form(model, singleModelWizardSchema)` call owns all fields and derived values, including `orderTotal`.

### Errors

- **Account.** `fullName` is required, and `email` is required and must match an email address format.
- **Shipping.** `street`, `city`, and `postalCode` are required.
- **Cross-step.** Checking `expressShipping` on step 2 requires `account.email` on step 1 to use a non-free email domain, excluding `gmail.com`, `yahoo.com`, `hotmail.com`, `outlook.com`, and `icloud.com`. Leaving `expressShipping` unchecked needs no work email.

### Warnings

- None.

## How `canNavigate` gates forward steps

`<ngx-wizard>` binds `[canNavigate]="guardStep"` and uses its built-in **Previous**, **Next**, and **Confirm order** buttons unmodified. See [docs/FAQ.md](../../../../../../docs/FAQ.md#complex--dynamic-forms) for the pattern summary.

- Backward navigation, where `event.toIndex <= event.fromIndex`, always returns `true`.
- Forward navigation calls `#validateStep(event.fromStep)`, which calls `stepField().markAsTouched()` to cascade touched state to all descendant fields in that step. If `stepField().invalid()` is true, it calls `focusFirstInvalid(stepField)` and returns `false`.
- **Confirm order** triggers `(wizardSubmit)="confirmOrder()"`, which calls whole-form `submit()` rather than `canNavigate`.

### Known navigation limit

`guardStep` validates only the step being left. Previously visited steps remain selectable in the progress header, so intermediate skipped steps are not revalidated on direct jumps.

To reproduce this limit:

1. Reach Review with valid Account and Shipping data.
2. Return to Shipping and clear **Postal code**.
3. Return to Account, which is still valid, then select the visited **Review** header button.

The Account guard passes while Shipping is invalid. Final whole-form `submit()` still rejects the order and shows the Review alert, but `focusFirstInvalid()` cannot focus an unmounted Shipping control.

## When one model fits

- Cross-step validators need to read another step's field directly with `ctx.valueOf()`.
- Derived values such as `orderTotal` and the Review summary must reflect edits across steps immediately without a commit step.
- The wizard submits once at the end against one source of truth.

## When form-per-step fits better

Choose [Advanced wizard](../advanced-wizard/README.md) instead when:

- Each step must be submitted or persisted independently.
- Draft state must survive navigating away and returning through a store draft and commit workflow.
- Different teams own independently typed or versioned step schemas.

## Keyboard and screen-reader behavior

`<ngx-wizard>` leaves focus management to its host component. `SingleModelWizardComponent` watches `currentStep` with an `effect()` and focuses the active step `h2` with `tabindex="-1"` inside `afterRenderEffect()` on every step transition, whether triggered by **Previous**, **Next**, or a progress-header click. Because each heading includes the step number and title, focus movement announces the step change without a separate `aria-live` region.

## Key files

- [single-model-wizard.model.ts](single-model-wizard.model.ts) defines `SingleModelWizardValue`, initial values, step IDs, and shipping costs.
- [single-model-wizard.validations.ts](single-model-wizard.validations.ts) defines `singleModelWizardSchema`, including the cross-step `expressShipping` rule.
- [single-model-wizard.form.ts](single-model-wizard.form.ts) wires `wizardForm`, `guardStep`, step-heading focus, and `confirmOrder()`.
- [single-model-wizard.form.html](single-model-wizard.form.html) binds each step template to its slice of `wizardForm`.

## How to test

1. Run the demo and go to `/advanced-scenarios/single-model-wizard`.
2. Select **Next** on the empty Account step. Confirm navigation is blocked, errors appear, and focus moves to **Full name**.
3. Enter a free email such as `you@gmail.com`, advance to Shipping, fill the address, and check **Express shipping**. Confirm the cross-step error naming step 1 appears.
4. Go back to Account, change the email to a work domain, and return to Shipping. Confirm the express-shipping error clears without editing the checkbox.
5. Toggle **Express shipping** and confirm the running total in the status row updates immediately.
6. Advance to Review and confirm the summary matches steps 1 and 2 and the progress bar reaches 100%. Review has no fields of its own, so `completedSteps` includes `'review'` once it is active.
7. Select **Confirm order** and confirm the success message appears.

## Related

- [Advanced wizard](../advanced-wizard/README.md) shows the form-per-step and store architecture.
- [Routed steps](../routed-steps/README.md) puts one `form()` above child routes with router error boundaries.
- [Reusable wizard component](../../shared/wizard/README.md) documents `<ngx-wizard>` and `canNavigate`.
- [Cross-field validation](../cross-field-validation/README.md) shows `validate(path, ctx => ...)` on a single screen.
