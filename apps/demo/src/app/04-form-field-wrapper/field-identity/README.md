# Field identity (custom wrapper)

Routes:

- `/form-field-wrapper/field-identity` shows the example overview.
- `/form-field-wrapper/field-identity/live` shows the live example.

This example builds a custom wrapper (`IdentityFieldComponent`) that owns its field name through `NgxFieldIdentityProvider`, independent of the bound control's generated DOM `id`. It also places that wrapper inside a collapsible `<details>` element to show how auto-ARIA clears `aria-invalid` when a control has no layout box.

## What this example uses

- `NgxFieldIdentityProvider` attaches via `hostDirectives` on `IdentityFieldComponent` with `inputs: ['fieldName']`. Host placement is required because projected controls resolve `NgxFieldIdentity` from the wrapper host injector.
- `NGX_SIGNAL_FORM_FIELD_CONTEXT` shares `resolvedFieldName` so projected `<ngx-form-field-hint>` elements generate `${fieldName}-hint` IDs.
- `NGX_SIGNAL_FORM_HINT_REGISTRY` exposes projected hint descriptors to `NgxSignalFormAutoAria` through dependency injection instead of DOM queries.
- `NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY` stays untouched by the wrapper. The rendered `<ngx-form-field-error>` publishes its visibility state there, and auto-ARIA reads it back.
- `GeneratedIdWidgetComponent` generates `demo-widget-N` IDs and imports `NgxSignalFormToolkit` in its own template, where `[formField]` lives.
- `IdentityProbeComponent` reads the rendered DOM and calls `isElementCssVisible()` to display `control id`, `aria-invalid`, `aria-required`, `aria-describedby` token resolution, and layout visibility on the page.

## Implementation notes

- Name the wrapper's field input `field`, not `formField`. Both Angular `FormField` and `NgxSignalFormAutoAria` select on `[formField]`, so reusing that attribute name attaches both directives to the wrapper host.
- Bind `[open]` on `<details>` to a signal and write it back on `(toggle)`. A bare `<details>` toggles in the browser without notifying Angular, so binding `[open]` triggers the render pass that re-probes layout visibility.

## Form model and rules

`identityForm` validates `FieldIdentityModel` (`emailAddress`, `deliveryNote`) with `fieldIdentitySchema` and `createOnInvalidHandler()`. The live example defaults to `immediate` mode so section 2 starts invalid without typing.

- `emailAddress` is required and must match a basic email pattern.
- `deliveryNote` is required.

This form has no warnings.

## Key files

- [field-identity.wrapper.ts](field-identity.wrapper.ts) defines `IdentityFieldComponent` (`ngx-demo-identity-field`).
- [field-identity.widget.ts](field-identity.widget.ts) defines `GeneratedIdWidgetComponent` (`ngx-demo-generated-id-widget`).
- [field-identity.probe.ts](field-identity.probe.ts) defines `IdentityProbeComponent` (`ngx-demo-identity-probe`).
- [field-identity.form.ts](field-identity.form.ts) and [field-identity.html](field-identity.html) wire both sections.
- [field-identity.validations.ts](field-identity.validations.ts) defines `fieldIdentitySchema`.
- [field-identity.example.ts](field-identity.example.ts) defines the overview text and the display controls.

## How to verify

1. Open `/form-field-wrapper/field-identity/live`.
2. In section 1, verify that `control id` is `demo-widget-1` while `aria-describedby` references `emailAddress-hint` and `emailAddress-error`, with every token resolved.
3. In section 2, collapse Delivery instructions and verify that `laid out` becomes `false` and `aria-invalid` is absent.
4. Reopen Delivery instructions and verify that `laid out` returns to `true` and `aria-invalid` returns to `true`.

## Related

- [Custom wrappers guide](../../../../../../docs/CUSTOM_WRAPPERS.md)
- [ADR-0010: Field identity shadows registries per channel](../../../../../../docs/decisions/0010-field-identity-shadows-registries-per-channel.md)
- [ADR-0011: Field identity provider host directive](../../../../../../docs/decisions/0011-field-identity-provider-host-directive.md)
