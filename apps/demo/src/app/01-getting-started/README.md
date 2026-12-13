# Getting started

This section introduces `@ngx-signal-forms/toolkit` with the smallest setup for auto-ARIA, strategy-aware message timing, and `NgxFormFieldError`. It does not use the form field wrapper.

## Examples in this section

- [Your first form](./your-first-form/README.md) builds a contact form with `NgxSignalFormToolkit`, `NgxFormFieldError`, and a message timing switcher (`immediate`, `on-touch`, `on-submit`).

## Core concepts

- Auto-ARIA binds to eligible `[formField]` hosts when imported in the component template. Adding `ngxSignalForm` supplies optional form context, and auto-ARIA works without it. See the [toolkit README](../../../../../packages/toolkit/README.md).
- Message timing controls when validation errors appear, with `on-touch` as the default. See [error display modes](../02-toolkit-core/error-display-modes/README.md).
- `NgxFormFieldError` renders field errors with message resolution and ARIA wiring, without per-field `@if` blocks. See the [assistive README](../../../../../packages/toolkit/assistive/README.md).

## Next steps

- Continue to [Toolkit core](../02-toolkit-core/README.md) for message timing strategies and non-blocking warnings.
- Skip to [Form field wrapper](../04-form-field-wrapper/README.md) if you want `ngx-form-field-wrapper` with built-in labels, hints, and character counts.
