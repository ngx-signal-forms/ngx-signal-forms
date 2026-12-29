# `@ngx-signal-forms/toolkit` PrimeNG reference

A runnable example that integrates [`@ngx-signal-forms/toolkit`](../../packages/toolkit/README.md) with [PrimeNG](https://primeng.org). Compare it with the sibling [Material](../demo-material/README.md) and [Spartan](../demo-spartan/README.md) references to see what is shared and what belongs to each design system.

For the general wrapper contracts, read [`docs/CUSTOM_WRAPPERS.md`](../../docs/CUSTOM_WRAPPERS.md). This README covers PrimeNG-specific wiring and compatibility shims.

## Architecture

`src/app/form-field/` implements the wrapper and renderers. `src/app/controls/` holds thin `FormValueControl` shims for PrimeNG host components. `src/app/profile-form/` binds a profile form with text input, select, checkbox, a collapsible `<details>` section, and an email warning.

- `PrimeFormFieldComponent` (`prime-form-field[ngxPrimeFormField]`) satisfies the four contracts in [`docs/CUSTOM_WRAPPERS.md`](../../docs/CUSTOM_WRAPPERS.md) using `createFieldPresentation` ([ADR-0006](../../docs/decisions/0006-one-cascade-seam.md)) and the toolkit ARIA factories.
- `NgxPrimeFormBundle` exports `PrimeFormFieldComponent` and `NgxSignalFormControl` for component `imports`, matching the shape in [ADR-0002](../../docs/decisions/0002-ngx-mat-forms-package-shape.md).
- `provideNgxPrimeForms()` and `provideNgxPrimeFormsForComponent()` register `PrimeFieldErrorComponent` and `PrimeFieldHintComponent` in one call.
- `PrimeFieldErrorComponent` renders blocking errors as `<small class="p-error">` (PrimeNG's class) and warnings as `<small class="p-warn">` (a wrapper-local class styled in `prime-field-error.ts`).
- `PrimeSelectControlComponent` and `PrimeCheckboxControlComponent` adapt `<p-select>` and `<p-checkbox>` to Signal Forms and forward ARIA attributes to PrimeNG's inner focusable elements.

The `primeng` catalog in `pnpm-workspace.yaml` pins `primeng`, `@primeuix/themes`, and `primeicons`. `packages/toolkit/package.json` has no PrimeNG dependencies.

## Quick start

```ts
// main.ts
bootstrapApplication(AppComponent, {
  providers: [
    providePrimeNG({ theme: { preset: Aura } }),
    provideNgxSignalFormsConfig({
      defaultErrorStrategy: 'on-touch',
      defaultWarningStrategy: 'immediate',
    }),
    provideNgxPrimeForms(),
  ],
});
```

```ts
// my-form.component.ts
@Component({
  imports: [
    FormField,
    NgxSignalFormToolkit,
    NgxFormFieldHint,
    NgxPrimeFormBundle,
    InputTextModule,
  ],
  template: `
    <prime-form-field [ngxPrimeFormField]="form.email" fieldName="email">
      <label for="email">Email</label>
      <input
        id="email"
        pInputText
        [formField]="form.email"
        ngxSignalFormControl="input-like"
      />
    </prime-form-field>
  `,
})
export class MyFormComponent {}
```

The aliased input `[ngxPrimeFormField]` prevents Angular's `FormField` directive (`[formField]`) from double-binding on the wrapper element. Declare `ngxSignalFormControl` on every control (`"input-like"`, `"standalone-field-like"`, or `"checkbox"`) so the wrapper can discover the control through `contentChildren` without DOM queries.

## PrimeNG-specific behavior

### Why `<p-select>` and `<p-checkbox>` use thin shims

PrimeNG 22 supports Angular's `ControlValueAccessor` forms, but direct `[formField]` bindings on `<p-select>` and `<p-checkbox>` conflict with Signal Forms' input contract. In addition, both components render their real focusable element inside the host tag, so `NgxSignalFormAutoAria` on the outer host never reaches the element assistive technology reads.

Both shims in `src/app/controls/` implement `FormValueControl`, provide `NGX_SIGNAL_FORM_ARIA_MODE` as `'manual'` so auto-ARIA leaves the outer host alone, and compose `createAriaDescribedBySignal`, `createAriaInvalidSignal`, and `createAriaRequiredSignal`:

- `PrimeSelectControlComponent` forwards `ariaLabelledBy` to `<p-select>` so the inner `[role="combobox"]` takes its accessible name from the visible `<label>`, passes `[required]` for PrimeNG's own `aria-required` binding, and writes `aria-describedby` and layout-gated `aria-invalid` onto the inner `[role="combobox"]` element in `afterEveryRender`.
- `PrimeCheckboxControlComponent` writes `aria-describedby`, layout-gated `aria-invalid`, and `aria-required` onto the inner native `<input type="checkbox">` reached through `Checkbox.inputViewChild` in `afterEveryRender`.

Direct native controls such as `<input pInputText [formField]>` need no shim because the bound element is already the focusable control. Keep these shims until PrimeNG adds native Signal Forms bindings that preserve ARIA wiring on inner focusable elements.

### Floating-label modes

This demo places a plain `<label>` above each control. Because `PrimeFormFieldComponent` projects labels through `<ng-content select="label" />`, you can apply PrimeNG's `pFloatLabel` or `<p-floatlabel>` patterns in your own templates without changing the wrapper.

### Theme-token interplay

PrimeNG themes expose their own CSS custom properties, independent of the toolkit's `--ngx-form-field-*` and `--ngx-signal-form-*` tokens. This demo uses `@primeuix/themes/aura` with `prefix: 'p'`, `darkModeSelector: 'system'`, and `cssLayer: false`.

`src/styles.css` includes one contrast override for WCAG 2.2 AA. In light mode, it darkens Aura's primary button tokens from emerald-500 (`#10b981`, about 2.5:1 with white text) to emerald-700 and emerald-800 so the white label clears 4.5:1. All other Aura tokens stay unmodified. The page background, card, text and borders use Aura's `--p-*` tokens, so they follow the same light and dark scheme as the controls. Invalid border styling uses `prime-form-field[data-invalid='true']` in `src/styles.css` instead of `::ng-deep`. Angular's `FormField` writes the raw invalid state to `pInputText`, so PrimeNG adds `p-invalid` before the user touches the field. `src/styles.css` keeps the normal border and placeholder colors until the wrapper shows the error.

### "Invalid PrimeUI License" badge

The page shows an "Invalid PrimeUI License" badge because this repository configures no PrimeUI license. The badge comes from PrimeNG, not from the toolkit. It does not affect the form.

### Out of scope

This demo omits floating-label variants, custom theme builders, a manual dark-mode toggle (Aura follows the system color scheme), extra PrimeNG host controls (`p-multiselect`, `p-autocomplete`, `p-calendar`), and a submission backend.

## Verification

- Unit specs (`pnpm nx run demo-primeng:test`). `profile-form.smoke.spec.ts`, `profile-form.behavior.spec.ts`, and `prime-form-field.spec.ts` check Prime error rendering, fallback to `NgxFormFieldError`, implicit field-name resolution, and form behavior.
- Playwright spec (`pnpm nx run demo-primeng-e2e:e2e`). [`../demo-primeng-e2e/src/profile-form.spec.ts`](../demo-primeng-e2e/src/profile-form.spec.ts) checks blur validation, personal-email warnings, select combobox accessible naming and ARIA, checkbox native-input ARIA, invalid-submit focus order, keyboard select operation, and reset.

## Run commands

```bash
pnpm nx serve demo-primeng        # dev server on http://127.0.0.1:4620
pnpm nx run demo-primeng:build    # production build
pnpm nx run demo-primeng:test     # Vitest unit specs
pnpm nx run demo-primeng-e2e:e2e  # Playwright spec
pnpm nx run demo-primeng-e2e:a11y # WCAG 2.2 AA scan
pnpm nx lint demo-primeng         # oxlint
```
