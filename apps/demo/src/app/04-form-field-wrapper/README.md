# Form field wrapper

This section covers wrapper-based form composition with `@ngx-signal-forms/toolkit/form-field`. One component (`ngx-form-field-wrapper`) handles labels, field markers, hints, character counts, errors, warnings, and ARIA attributes.

## Examples in this section

- [Complex forms](./complex-forms/README.md) combines nested objects, dynamic arrays, `NgxFormFieldset`, selection rows (`ngxSignalFormControl="checkbox"` and switch), and a radio selection group.
- [Fieldset appearance](./fieldset-appearance/README.md) powers three routes for `NgxFormFieldset` shells, grouped feedback (`feedbackAppearance`, `listStyle`, `errorPlacement`, `notificationTitle`), and nested aggregation (`includeNestedErrors`).
- [Custom controls](./custom-controls/README.md) compares field-shaped controls (`input-like`), widget-shaped `FormValueControl` controls (`slider` with `ariaMode: 'manual'`), a third-party datepicker adapter, and component-scoped presets.
- [Field marking](./field-marking/README.md) compares `showMarkerWhen` (`required`, `optional`, `none`), custom marker text, and `NgxFormMarkingLegend`.
- [Labelless fields](./labelless-fields/README.md) omits projected `<label>` elements with `aria-label`, `role="group"` headings, and narrow wrappers.
- [Brand theming](./brand-theming/README.md) re-themes the wrapper in light and dark mode using only public tokens.
- [Field identity](./field-identity/README.md) builds a custom wrapper with `NgxFieldIdentityProvider` inside a collapsible `<details>` container.

## Core concepts

- `ngx-form-field-wrapper` projects labels, controls, prefixes, suffixes, hints, and character counters into `standard`, `outline`, or `plain` layouts. See the [form-field README](../../../../../packages/toolkit/form-field/README.md) and [theming guide](../../../../../packages/toolkit/form-field/THEMING.md).
- Control semantics declare `ngxSignalFormControl` when native inference does not cover a control. Native checkboxes with `role="switch"` infer automatically, while third-party switches (`mat-slide-toggle`, `p-toggleswitch`, Spartan switch) place `role="switch"` on an inner element and need `ngxSignalFormControl="switch"`. See [ADR-0001](../../../../../docs/decisions/0001-control-semantics-architecture.md) and [custom controls](../../../../../docs/CUSTOM_CONTROLS.md).
- `<ngx-form-fieldset>` groups related fields and aggregates group-level and optional nested errors. See [complex nested forms](../../../../../docs/COMPLEX_NESTED_FORMS.md).

## Next steps

- Continue to [Advanced scenarios](../05-advanced/README.md) for submission patterns, async validation, server errors, and multi-step forms.
- Use [Headless](../03-headless/README.md) if your design system owns all field markup.
- Revisit [Toolkit core](../02-toolkit-core/README.md) to compare message timing strategies.
