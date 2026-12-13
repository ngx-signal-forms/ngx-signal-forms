# Headless

This section covers renderless directives and signal factories from `@ngx-signal-forms/toolkit/headless` for teams that own their field markup and design system.

## Examples in this section

- [Fieldset utilities](./fieldset-utilities/README.md) combines `NgxHeadlessToolkit` directives with `createErrorState()`, `createCharacterCount()`, and `createFieldStateFlags()`.
- [Error message signal](./error-message-signal/README.md) runs `createErrorMessageSignal()` in all three `includeWarnings` modes with a reactive error-message registry and manual `aria-describedby` wiring.

## Core concepts

- Renderless directives (`ngxHeadlessErrorSummary`, `ngxHeadlessFieldset`, `ngxHeadlessErrorState`, `ngxHeadlessFieldName`) export reactive state to your template while you own every DOM node. See the [headless README](../../../../../packages/toolkit/headless/README.md).
- Signal factories (`createErrorState()`, `createCharacterCount()`, `createFieldStateFlags()`, `createErrorMessageSignal()`) compute visibility, resolved messages, counts, and flags as plain signals.
- For `provideFieldLabels()`, see [Global configuration](../05-advanced/global-configuration/README.md).

## Next steps

- Continue to [Form field wrapper](../04-form-field-wrapper/README.md) to compare the styled wrapper path.
- Skip to [Advanced scenarios](../05-advanced/README.md) for async validation, server errors, and multi-step forms.
