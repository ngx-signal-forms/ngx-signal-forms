# `apps/demo-spartan` reference wrapper for Spartan Components

A runnable example that integrates [`@ngx-signal-forms/toolkit`](../../packages/toolkit/README.md) with Spartan Components (`@spartan-ng/brain` and `@spartan-ng/helm`). It satisfies the four contracts in [`docs/CUSTOM_WRAPPERS.md`](../../docs/CUSTOM_WRAPPERS.md) and follows the package shape in [ADR-0002](../../docs/decisions/0002-ngx-mat-forms-package-shape.md) so graduating to `@ngx-signal-forms/spartan` is an import-path swap.

## When to use this wrapper

Spartan's `helm` inputs host `BrnFieldControlDescribedBy` to manage `aria-describedby`, and `BrnField` manages `data-invalid` and `data-touched`. Apps that stay on Reactive Forms (`NgControl`) can use plain Spartan without this wrapper.

Use this wrapper when a Spartan app adopts Angular Signal Forms (`[formField]`) and needs Brain's accessibility service to consume toolkit IDs:

| Toolkit capability                                                              | Plain Spartan + Reactive Forms | This wrapper                              |
| ------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------- |
| Angular Signal Forms (`[formField]`)                                            | No                             | Yes                                       |
| Shared `errorStrategy` (`on-touch`, `on-submit`, `immediate`)                   | No                             | Yes                                       |
| Non-blocking warnings (`warn:*`, `role="status"`)                               | No                             | Yes, rendered through the error outlet    |
| Shared labels and error messages (`provideFieldLabels`, `provideErrorMessages`) | No                             | Yes                                       |
| `submittedStatus` tracking                                                      | No                             | Yes                                       |
| Brain `BrnField` `data-invalid` and `data-touched` attributes                   | Yes                            | Yes, Brain stays the source of truth      |
| Brain `aria-describedby` ownership on helm controls                             | Yes                            | Yes, fed by `createAriaDescribedByBridge` |

## Quick start

Use the aliased `[ngxSpartanFormField]` input so Angular's `FormField` directive (`[formField]`) does not double-bind on the wrapper element. See [common pitfalls](../../docs/CUSTOM_WRAPPERS.md#common-pitfalls).

```html
<form [formRoot]="form" ngxSignalForm>
  <spartan-form-field [ngxSpartanFormField]="form.displayName">
    <label hlmLabel for="display-name">Display name</label>
    <input
      hlmInput
      id="display-name"
      [formField]="form.displayName"
      ngxSignalFormControl="input-like"
    />
    <ngx-form-field-hint>Public name shown on your profile</ngx-form-field-hint>
  </spartan-form-field>
</form>
```

```ts
import { NgxSpartanFormBundle } from './wrapper';

@Component({
  imports: [
    FormField,
    NgxSpartanFormBundle,
    NgxSignalFormToolkit,
    NgxFormFieldHint,
    HlmInput,
    HlmLabel,
  ],
})
export class MyForm {}
```

`NgxSpartanFormBundle` exports `NgxSpartanFormField` and `NgxSignalFormControl`. `NgxSpartanFormFieldError` mounts dynamically through `NGX_FORM_FIELD_ERROR_RENDERER`, so it is not in the bundle.

## Architecture

```text
src/app/
  form/
    account-preferences-form.ts        Account form with input, select, checkbox, and warning
  wrapper/
    index.ts                           provideNgxSpartanForms, ForComponent, and bundle exports
    spartan-form-field.ts              NgxSpartanFormField (BrnField host directive + a11y bridge)
    spartan-form-field-error.ts        Default error and warning renderer (role="alert" and role="status")
    spartan-form-field-hint.ts         Hint renderer for projected descriptions
```

- `NgxSpartanFormField` applies `BrnField` as a host directive and replaces `BrnFieldA11yService` at component scope using `createAriaDescribedByBridge` from `@ngx-signal-forms/toolkit/headless`.
- Real `@spartan-ng/helm` components live in [`packages/demo/spartan-ui`](../../packages/demo/spartan-ui/README.md) (`hlmInput`, `<hlm-select>`, `<hlm-checkbox>`, `[hlmLabel]`).
- `account-preferences-form.ts` includes warning-tolerant submission (`ignoreValidators: 'all'` with `hasOnlyWarnings()`) and a collapsible `<details>` container around the plan select to test layout-visibility gating.

## Customizing the error renderer

`src/main.ts` calls `provideNgxSpartanForms()` to register `NgxSpartanFormFieldError` and `NgxSpartanFormFieldHint`. Override the error renderer per app with `provideNgxSpartanForms({ errorRenderer })` or `provideFormFieldErrorRenderer(...)`, or per component with `provideNgxSpartanFormsForComponent(...)` or `provideFormFieldErrorRendererForComponent(...)`. See [the renderer interface](../../docs/CUSTOM_WRAPPERS.md#the-renderer-interface).

## Spartan-specific behavior

### Host directives and `BrnFieldControl`

`BrnField` sits on `<spartan-form-field>` as a host directive so `data-invalid` and `data-touched` stay on the wrapper element, while `[formField]` stays on the inner control.

`@spartan-ng/brain` detects Angular Signal Forms' interop `NgControl` through `SignalStateTracker`, so `BrnFieldControl` tracks field state live on `[hlmInput]`, `[brnSelect]`, and `brn-checkbox` with no Reactive Forms `FormControl`.

### `aria-describedby` bridge and checkbox wiring

`BrnFieldControlDescribedBy` owns `aria-describedby` on helm controls through `BrnFieldA11yService`. `NgxSpartanFormField` provides a component-scoped `BrnFieldA11yService` factory backed by `createAriaDescribedByBridge`. It merges toolkit IDs with any IDs registered through Brain's `register*` methods, preventing duplicate writes. A compile-time type check in `spartan-form-field.ts` fails the build if Brain adds new public members to `BrnFieldA11yService`.

`<hlm-checkbox>` uses `display: contents` on its host, so neither Brain's host directive nor auto-ARIA reaches the inner `role="checkbox"` button. Bind `toolkitAriaDescribedBy()` directly to `<hlm-checkbox [aria-describedby]>`:

```html
<spartan-form-field
  [ngxSpartanFormField]="form.newsletter"
  #newsletterField="ngxSpartanFormField"
>
  <hlm-checkbox
    ngxSignalFormControl="checkbox"
    inputId="newsletter"
    [formField]="form.newsletter"
    [aria-describedby]="newsletterField.toolkitAriaDescribedBy()"
  />
</spartan-form-field>
```

### `aria-invalid` ownership per control

`BrnInput`, `BrnSelectTrigger`, and `BrnCheckbox` each bind `aria-invalid` from Brain's raw, ungated `invalid` signal:

- Text input. `[formField]` sits on the same `<input>` element, so `NgxSignalFormAutoAria` runs in `afterEveryRender` after Brain's binding and writes the strategy-gated value.
- Select. `[formField]` sits on `<hlm-select>`, above the inner `role="combobox"` button in `<hlm-select-trigger>`. `packages/demo/spartan-ui/select/src/lib/hlm-select-trigger.ts` writes `BrnFieldControl.spartanInvalid()` gated on `checkVisibility()` onto the button in `afterEveryRender`.
- Checkbox. `newsletter` has no validators in this demo. A required checkbox would need the same trigger-level fix as select.

`aria-required` stays owned by `NgxSignalFormAutoAria` because Brain does not write it.

### Pin `fieldName` on `<hlm-select>`

`<hlm-select>` hosts `[formField]` while `<hlm-select-trigger>` hosts the focusable button and `<label for="plan-trigger">` target. Set `fieldName="plan"` explicitly on `<spartan-form-field>` instead of relying on the control-id fallback.

### Out of scope

This demo omits custom Spartan `ErrorStateMatcher` overrides (Brain's default `invalid && touched` matches this demo's `on-touch` strategy), async submission and server errors, floating labels, and a dark-mode toggle button. Toggle `<html class="dark">` in DevTools to inspect dark mode.

## Tailwind CSS and dark mode

`src/styles.css` loads Tailwind CSS v4, `tw-animate-css`, and `@source '../../../packages/demo/spartan-ui'`. That `@source` directive is required because Nx runs Vite with `cwd: apps/demo-spartan`, so Tailwind otherwise skips `packages/demo/spartan-ui` and emits unstyled helm components without error. After changing `@source`, verify the production CSS contains a helm-only selector:

```bash
pnpm nx build demo-spartan
grep -c 'data-highlighted' dist/apps/demo-spartan/assets/*.css
```

The toolkit resolves light and dark colors from `color-scheme`, not `.dark`. `src/styles.css` sets `color-scheme: dark` inside `.dark` so toolkit colors follow the theme automatically.

## Pinned versions

The `spartan` catalog in `pnpm-workspace.yaml` pins all Spartan and icon versions.

| Package             | Declared in                                     |
| ------------------- | ----------------------------------------------- |
| `@spartan-ng/brain` | `apps/demo-spartan`, `packages/demo/spartan-ui` |
| `@spartan-ng/cli`   | root `package.json`                             |
| `@ng-icons/core`    | `packages/demo/spartan-ui`                      |
| `@ng-icons/lucide`  | `packages/demo/spartan-ui`                      |
| `tw-animate-css`    | `apps/demo-spartan` (devDependencies)           |

## Verification

- Unit specs (`pnpm nx run demo-spartan:test`). `spartan-form-field.spec.ts` checks independent warning timing, warning-only fields, `toolkitAriaDescribedBy` warning tracking, and blocking-error precedence. `vendored-helm-force-invalid.spec.ts` checks `forceInvalid` on vendored helm controls.
- Playwright spec (`pnpm nx run demo-spartan-e2e:e2e`). [`../demo-spartan-e2e/src/account-preferences.spec.ts`](../demo-spartan-e2e/src/account-preferences.spec.ts) checks untouched `aria-invalid`, checkbox hint wiring and keyboard toggle, display-name error and warning paths, warning-tolerant submission, plan select errors, and keyboard-only select operation.

## Run commands

```bash
pnpm nx serve demo-spartan          # dev server on http://127.0.0.1:4621
pnpm nx run demo-spartan:build      # production build
pnpm nx run demo-spartan:test       # Vitest unit specs
pnpm nx run demo-spartan-e2e:e2e    # Playwright spec
pnpm nx run demo-spartan-e2e:a11y   # WCAG 2.2 AA scan
```
