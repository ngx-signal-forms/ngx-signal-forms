# `apps/demo-material` reference wrapper for Angular Material

A runnable example that integrates [`@ngx-signal-forms/toolkit`](../../packages/toolkit/README.md) with Angular Material 22. The `angular-material` and `angular` catalogs in `pnpm-workspace.yaml` pin the exact versions.

For the general wrapper contracts, read [`docs/CUSTOM_WRAPPERS.md`](../../docs/CUSTOM_WRAPPERS.md). This README covers Material-specific wiring and trade-offs.

## When to use this wrapper

Angular Material already provides `ErrorStateMatcher`, and `MatFormField` aggregates `<mat-error>` and `<mat-hint>` IDs into the projected control's `aria-describedby`. Material-only apps with simple forms should use plain Material and Signal Forms. This wrapper disables toolkit auto-ARIA because Material owns `aria-describedby`.

Use this wrapper when one app mixes Material forms with non-Material forms and needs shared message timing, warnings, and message DI:

| Toolkit capability                                                              | Plain Material + Signal Forms | This wrapper                          |
| ------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------- |
| Shared `errorStrategy` (`on-touch`, `on-submit`, `immediate`)                   | No                            | Yes                                   |
| Non-blocking warnings (`warn:*`)                                                | No                            | Yes, rendered inside `<mat-hint>`     |
| Shared labels and error messages (`provideFieldLabels`, `provideErrorMessages`) | No                            | Yes                                   |
| `submittedStatus` tracking                                                      | No                            | Yes                                   |
| `<mat-error>` aggregation and Material `aria-describedby`                       | Yes                           | Yes, Material stays the single writer |

## Architecture

The demo wires a contact form (`src/app/contact-form/`) to a Material wrapper (`src/app/wrapper/`) that follows [`docs/CUSTOM_WRAPPERS.md`](../../docs/CUSTOM_WRAPPERS.md) and [ADR-0002](../../docs/decisions/0002-ngx-mat-forms-package-shape.md). If the wrapper graduates to `@ngx-signal-forms/material`, consumers only change the import path.

```text
src/app/
  contact-form/                          Contact form, schema, and smoke spec
  wrapper/
    mat-form-field-wrapper.ts            [ngxMatFormField] directive on <mat-form-field>
    control-directives.ts                ngxMat*Control per-control directives
    slot-directives.ts                   *ngxMatErrorSlot and *ngxMatHintSlot
    feedback-directive.ts                *ngxMatFeedback for non-form-field controls
    material-error-renderer.ts           MaterialFeedbackRenderer and NgxMatFeedbackOutlet
    material-hint-renderer.ts            MaterialHintRenderer for <ngx-form-field-hint>
    warning-aware-error-state-matcher.ts ErrorStateMatcher that ignores warn:* errors
    index.ts                             provideNgxMatForms and bundle exports
```

### Per-control directives

```html
<input matInput [formField]="form.email" ngxMatTextControl />
<mat-select [formField]="form.topic" ngxMatSelectControl>...</mat-select>
<mat-checkbox [formField]="form.agree" ngxMatCheckboxControl>...</mat-checkbox>
<mat-slide-toggle [formField]="form.live" ngxMatSlideToggleControl
  >...</mat-slide-toggle
>
```

Each directive extends `NgxMatBoundControl`, provides `NGX_SIGNAL_FORM_ARIA_MODE` as `'manual'`, and registers itself for `contentChildren(NgxMatBoundControl)` on `MatFormFieldWrapper`. `NgxMatBoundControl` also removes `aria-invalid` when a control loses its layout box, such as inside a collapsed `<details>`, and restores it when the control becomes visible again.

### Structural slot directives

```html
<mat-form-field [ngxMatFormField]="contactForm.name" fieldName="contact-name">
  <mat-label>Name</mat-label>
  <input
    matInput
    id="contact-name"
    [formField]="contactForm.name"
    ngxMatTextControl
  />
  <mat-hint *ngxMatHintSlot="contactForm.name; let warning">
    @if (warning) {
    <ngx-mat-feedback-outlet [message]="warning" severity="warning" />
    } @else { What should we call you? }
  </mat-hint>
  <mat-error *ngxMatErrorSlot="contactForm.name; let message">
    <ngx-mat-feedback-outlet [message]="message" severity="error" />
  </mat-error>
</mat-form-field>
```

- `*ngxMatErrorSlot` stamps one `<mat-error>` per visible blocking error message. Material adds each ID to `aria-describedby`.
- `*ngxMatHintSlot` always stamps one `<mat-hint>`. Branch on `let warning` to switch between neutral hint text and a warning message.
- `<ngx-mat-feedback-outlet>` mounts the registered feedback renderer with `{ message, severity }`.

### `*ngxMatFeedback` for controls outside `<mat-form-field>`

Controls such as `<mat-checkbox>`, `<mat-slide-toggle>`, `<mat-radio-group>`, and `<mat-chip-grid>` do not implement `MatFormFieldControl`. Place `*ngxMatFeedback` next to the control and bind its `describedByIds()` signal to the control's `aria-describedby` input.

```html
<div class="demo-form__row demo-form__row--agree">
  <ng-container
    *ngxMatFeedback="
      contactForm.agree;
      fieldName: 'contact-agree';
      let messages;
      severity as severity;
      id as id
    "
  >
    <p [id]="id" [attr.role]="severity === 'error' ? 'alert' : 'status'">
      @for (message of messages; track message) {
      <ngx-mat-feedback-outlet [message]="message" [severity]="severity" />
      }
    </p>
  </ng-container>

  <mat-checkbox
    id="contact-agree"
    [formField]="contactForm.agree"
    ngxMatCheckboxControl
    [aria-describedby]="$any(agreeFeedback()?.describedByIds() ?? null)"
  >
    I agree to be contacted
  </mat-checkbox>
</div>
```

Declare `*ngxMatFeedback` before `<mat-checkbox>` because Angular evaluates template property bindings in source order. CSS `order` restores checkbox-first visual order in `styles.css`. `MatCheckbox` types `aria-describedby` as `string`, so `$any(...)` lets `null` remove the attribute when no message is visible. `*ngxMatFeedback` resolves messages with `createErrorMessageSignal`, so `provideErrorMessages()` applies automatically.

### Renderer registration

```ts
bootstrapApplication(AppComponent, {
  providers: [
    provideZonelessChangeDetection(),
    provideNgxSignalFormsConfig({ defaultErrorStrategy: 'on-touch' }),
    provideNgxMatForms(),
  ],
});
```

Call `provideNgxMatForms()` even when you keep the default renderers because it also registers `NgxMatWarningAwareErrorStateMatcher`. Override renderers per app with `provideNgxMatForms({ feedbackRenderer, hintRenderer })` or per component with `provideNgxMatFormsForComponent(...)`. The feedback renderer accepts `{ message, severity }` per [ADR-0002](../../docs/decisions/0002-ngx-mat-forms-package-shape.md).

## Material-specific behavior

### `aria-describedby` ownership

Material owns `aria-describedby` on projected `MatFormFieldControl` elements. Because every `ngxMat*Control` directive sets `NGX_SIGNAL_FORM_ARIA_MODE` to `'manual'`, `NgxSignalFormAutoAria` leaves `aria-invalid`, `aria-required`, and `aria-describedby` to Material.

To append non-Material assistive IDs, such as a projected `<ngx-form-field-hint>`, bind `toolkitAriaDescribedBy()` from `MatFormFieldWrapper` to `<mat-form-field [userAriaDescribedBy]>`. The wrapper watches Material's `aria-describedby` updates with a `MutationObserver` and preserves every Material ID.

### Warnings under `submission.action`

Angular's `submit()` blocks `submission.action` on any validation error, including `warn:*` warnings. Read [warning support](../../packages/toolkit/README.md#warning-support) and [`apps/demo/src/app/05-advanced/README.md`](../demo/src/app/05-advanced/README.md) for the toolkit pattern. The contact form sets `ignoreValidators: 'all'` and checks `hasOnlyWarnings(this.contactForm().errorSummary())` inside `action`, calling `createOnInvalidHandler()` when blocking errors remain.

### Warnings and Material's `ErrorStateMatcher`

Signal Forms' `InteropNgControl` reports `invalid` as `true` for warnings as well as blocking errors. Material's default `ErrorStateMatcher` would therefore mark a warning-only field as `aria-invalid="true"` and apply `mat-form-field-invalid`.

`provideNgxMatForms()` and `provideNgxMatFormsForComponent()` replace `ErrorStateMatcher` with `NgxMatWarningAwareErrorStateMatcher`. It checks `control.errors` with `isBlockingError()` so a warning-only field always reports `errorState: false`.

Every `ngxMat*Control` directive also provides its own matcher instance. It uses `createErrorVisibility()`, so the red outline and `aria-invalid` appear together with the `<mat-error>` text for each error strategy. A `strategy` set on a single `*ngxMatErrorSlot` does not reach the matcher. Set the strategy on the form instead.

### Default `<mat-form-field>` options

`src/main.ts` sets `MAT_FORM_FIELD_DEFAULT_OPTIONS` (`appearance: 'outline'`, `floatLabel: 'always'`, `subscriptSizing: 'dynamic'`) once for the demo. This is a visual preference, not a toolkit requirement.

## Extending the error slot

If you need custom markup inside `<mat-error>`, bypass `*ngxMatErrorSlot` and read `errorVisible()` or `warningVisible()` from `#wrap="ngxMatFormField"`:

```html
<mat-form-field
  [ngxMatFormField]="form.email"
  fieldName="contact-email"
  #wrap="ngxMatFormField"
>
  @if (wrap.errorVisible()) {
  <mat-error>
    <mat-icon>error</mat-icon>
    <ngx-mat-feedback-outlet [message]="customMessage()" severity="error" />
  </mat-error>
  }
</mat-form-field>
```

## Verification

- Unit specs (`pnpm nx run demo-material:test`). `contact-form.spec.ts` checks `<mat-error>` rendering, Material `aria-describedby` links, warning rendering in `<mat-hint>` with `aria-invalid="false"`, checkbox `aria-describedby` wiring, layout-visibility removal of `aria-invalid`, and warning-tolerant submission. Wrapper specs cover `mat-form-field-wrapper.spec.ts`, `slot-directives.spec.ts`, `feedback-directive.spec.ts`, and `warning-aware-error-state-matcher.spec.ts`.
- Playwright spec (`pnpm nx run demo-material-e2e:e2e`). [`../demo-material-e2e/src/contact-form.spec.ts`](../demo-material-e2e/src/contact-form.spec.ts) checks blur, submit, warning, checkbox, select, reset, and zero WCAG 2.2 AA axe violations under blocking errors.

## Run commands

```bash
pnpm nx serve demo-material           # dev server on http://127.0.0.1:4601
pnpm nx run demo-material:build       # production build in dist/apps/demo-material
pnpm nx run demo-material:test        # Vitest unit specs (depends on toolkit:build)
pnpm nx run demo-material-e2e:e2e     # Playwright spec
pnpm nx run demo-material-e2e:a11y    # WCAG 2.2 AA scan
```
