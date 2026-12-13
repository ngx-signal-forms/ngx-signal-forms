# Toolkit core

This section covers two core behaviors: message timing strategies and non-blocking warnings.

## Examples in this section

- [Error display modes](./error-display-modes/README.md) compares `immediate`, `on-touch`, and `on-submit` timing on a product feedback form with conditional rules and custom visibility helpers.
- [Warning support](./warning-support/README.md) pairs `warn:*` warnings with declarative submission using `ignoreValidators: 'all'` and `hasOnlyWarnings()`.

## Core concepts

- Error strategies (`immediate`, `on-touch`, and `on-submit`) control when blocking errors appear. Binding `[errorStrategy]` on `<form ngxSignalForm>` passes the strategy to descendant wrappers, error components, and `injectFormContext()` callers through dependency injection. See the [toolkit README](../../../../../packages/toolkit/README.md) and [validation strategy guide](../../../../../docs/VALIDATION_STRATEGY.md).
- Warnings are validation errors whose `kind` starts with `warn:`. They do not block submission when paired with `hasOnlyWarnings()` or `submitWithWarnings()`. See [warning support](../../../../../docs/WARNINGS_SUPPORT.md).

## Next steps

- Continue to [Headless](../03-headless/README.md) for renderless directives and signal factories.
- Skip to [Form field wrapper](../04-form-field-wrapper/README.md) for `ngx-form-field-wrapper` and `ngx-form-fieldset`.
