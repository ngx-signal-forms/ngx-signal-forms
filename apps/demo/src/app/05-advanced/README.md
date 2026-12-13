# Advanced scenarios

These examples cover app-wide configuration, declarative submission, async validation, server errors, store binding, autosave, runtime language switching, routed steps, and multi-step wizards.

This folder also holds the source for the three `/validation/*` examples: [zod-validation](./zod-validation/README.md), [vest-validation](./vest-validation/README.md), and [zod-vest-validation](./zod-vest-validation/README.md).

Read [02-toolkit-core](../02-toolkit-core/README.md) and [04-form-field-wrapper](../04-form-field-wrapper/README.md) first.

## Examples in this section

- **[global-configuration](./global-configuration/README.md).** App defaults from `provideNgxSignalFormsConfig()` and `provideNgxSignalFormControlPresets()`, component overrides with `provideErrorMessages()` and `provideFieldLabels()`, and form-level `[errorStrategy]`.
- **[submission-patterns](./submission-patterns/README.md).** Declarative `form(..., { submission })` with `[formRoot]`, `createOnInvalidHandler()`, `submitting()` state, and `NgxFormFieldErrorSummary`.
- **[advanced-wizard](./advanced-wizard/README.md).** Three-step wizard with one form per step, a route-scoped NgRx SignalStore draft and commit flow, Zod schemas, and `@defer` lazy steps.
- **[single-model-wizard](./single-model-wizard/README.md).** Three-step wizard backed by one shared `form()` model with per-step validation guards.
- **[routed-steps](./routed-steps/README.md).** One `form()` above three step routes using `withErrorBoundaries()`, per-step `errorComponent`, `canActivate` guards, and reload retry.
- **[async-validation](./async-validation/README.md).** `validateHttp()` with request cancellation, typing and blur debounce, `pending()` indicators, `reloadValidation()`, `getError()`, and network-failure warnings.
- **[field-state-patterns](./field-state-patterns/README.md).** Conditional `hidden()`, `disabled()`, and `readonly()` rules using Angular's `{ when }` option.
- **[cross-field-validation](./cross-field-validation/README.md).** Sibling validation with `ctx.valueOf()`, `Temporal.PlainDate` date comparison, and field-level error placement.
- **[server-integration](./server-integration/README.md).** `resource()` prefill, declarative submission, server `TreeValidationResult` errors, and `reset(value)` after save.
- **[store-binding](./store-binding/README.md).** Two-way binding between a Signal Form and an `@ngrx/signals` store through `linkedSignal()`.
- **[autosave](./autosave/README.md).** Debounced field-level saves through `debounce(path, 500)` and `HttpClient.patch()`, gated on `dirty()`, `valid()`, and settled `controlValue()`.
- **[i18n](./i18n/README.md).** `provideErrorMessages()` and `provideFieldLabels()` factories that read a runtime language signal.

## Reference docs

- [Toolkit reference](../../../../../packages/toolkit/README.md)
- [Form field wrapper](../../../../../packages/toolkit/form-field/README.md)
- [Headless utilities](../../../../../packages/toolkit/headless/README.md)
- [Vest integration](../../../../../packages/toolkit/vest/README.md)
- [Validation strategy](../../../../../docs/VALIDATION_STRATEGY.md)
- [Warnings support](../../../../../docs/WARNINGS_SUPPORT.md)
- [Root README](../../../../../README.md)
