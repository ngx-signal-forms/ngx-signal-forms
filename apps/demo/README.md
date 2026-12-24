# `@ngx-signal-forms/toolkit` interactive demo

Runnable examples of Angular Signal Forms with `@ngx-signal-forms/toolkit`. Each example pairs an example overview with a live example. Your First Form and the form field wrapper examples have a URL for each: the route in the table shows the overview, and `/live` after it shows the live example. The other examples still show both on one page.

## Demo sections

### 1. Getting started (`01-getting-started/`)

| Example                                                                   | Route                              | Covers                                                                                |
| ------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------- |
| [your-first-form](./src/app/01-getting-started/your-first-form/README.md) | `/getting-started/your-first-form` | Smallest setup with `[formRoot]`, `ngxSignalForm`, auto-ARIA, and `NgxFormFieldError` |

### 2. Toolkit core (`02-toolkit-core/`)

| Example                                                                        | Route                               | Covers                                                      |
| ------------------------------------------------------------------------------ | ----------------------------------- | ----------------------------------------------------------- |
| [error-display-modes](./src/app/02-toolkit-core/error-display-modes/README.md) | `/toolkit-core/error-display-modes` | `immediate`, `on-touch`, and `on-submit` message timing     |
| [warning-support](./src/app/02-toolkit-core/warning-support/README.md)         | `/toolkit-core/warning-support`     | Non-blocking `warn:*` rules and warning-tolerant submission |

### 3. Headless (`03-headless/`)

| Example                                                                      | Route                            | Covers                                                                      |
| ---------------------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------- |
| [fieldset-utilities](./src/app/03-headless/fieldset-utilities/README.md)     | `/headless/fieldset-utilities`   | Headless error summary, fieldset aggregation, and character-count utilities |
| [error-message-signal](./src/app/03-headless/error-message-signal/README.md) | `/headless/error-message-signal` | `createErrorMessageSignal()` across all `includeWarnings` modes             |

### 4. Form field wrapper (`04-form-field-wrapper/`)

| Example                                                                              | Route                                                                                         | Covers                                                                     |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [complex-forms](./src/app/04-form-field-wrapper/complex-forms/README.md)             | `/form-field-wrapper/complex-forms`, `/form-field-wrapper/complex-forms/fieldset`             | Nested objects, dynamic arrays, grouped fieldsets, and mixed controls      |
| [fieldset-appearance](./src/app/04-form-field-wrapper/fieldset-appearance/README.md) | `/form-field-wrapper/fieldset-appearance`, `/form-field-wrapper/fieldset-appearance/feedback` | Fieldset appearances, visual tones, feedback styles, and error placement   |
| [custom-controls](./src/app/04-form-field-wrapper/custom-controls/README.md)         | `/form-field-wrapper/custom-controls`                                                         | `FormValueControl` controls, field-shaped comboboxes, sliders, and presets |
| [labelless-fields](./src/app/04-form-field-wrapper/labelless-fields/README.md)       | `/form-field-wrapper/labelless-fields`                                                        | Wrappers without projected labels and `aria-label` guidance                |
| [field-identity](./src/app/04-form-field-wrapper/field-identity/README.md)           | `/form-field-wrapper/field-identity`                                                          | Custom wrapper composing `NgxFieldIdentityProvider` inside collapsible UI  |
| [field-marking](./src/app/04-form-field-wrapper/field-marking/README.md)             | `/form-field-wrapper/field-marking`                                                           | `showMarkerWhen`, custom markers, and `NgxFormMarkingLegend`               |
| [brand-theming](./src/app/04-form-field-wrapper/brand-theming/README.md)             | `/form-field-wrapper/brand-theming`                                                           | Public tokens, light and dark themes, and contrast checks                  |

### 5. Validation (`/validation/*`, source in `05-advanced/`)

| Example                                                                    | Route                             | Covers                                                                 |
| -------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------- |
| [zod-validation](./src/app/05-advanced/zod-validation/README.md)           | `/validation/zod-validation`      | Standard Schema validation with Zod and `requiredFromStandardSchema()` |
| [vest-validation](./src/app/05-advanced/vest-validation/README.md)         | `/validation/vest-validation`     | Vest 6 suites with blocking rules and warnings                         |
| [zod-vest-validation](./src/app/05-advanced/zod-vest-validation/README.md) | `/validation/zod-vest-validation` | Layering Zod contract rules with Vest business policy                  |

### 6. Advanced scenarios (`05-advanced/`)

| Example                                                                          | Route                                        | Covers                                                                                                 |
| -------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [global-configuration](./src/app/05-advanced/global-configuration/README.md)     | `/advanced-scenarios/global-configuration`   | `provideNgxSignalFormsConfig()`, `provideErrorMessages()`, `provideFieldLabels()`, and local overrides |
| [submission-patterns](./src/app/05-advanced/submission-patterns/README.md)       | `/advanced-scenarios/submission-patterns`    | Declarative `submission`, `createOnInvalidHandler()`, and error summaries                              |
| [advanced-wizard](./src/app/05-advanced/advanced-wizard/README.md)               | `/advanced-scenarios/advanced-wizard`        | Multi-step wizard with NgRx SignalStore, Zod, and lazy steps                                           |
| [single-model-wizard](./src/app/05-advanced/single-model-wizard/README.md)       | `/advanced-scenarios/single-model-wizard`    | Multi-step wizard backed by one shared `form()` model                                                  |
| [routed-steps](./src/app/05-advanced/routed-steps/README.md)                     | `/advanced-scenarios/routed-steps`           | Routed multi-step form with router error boundaries (`withErrorBoundaries()`)                          |
| [async-validation](./src/app/05-advanced/async-validation/README.md)             | `/advanced-scenarios/async-validation`       | `validateHttp()` with debounce, cancellation, and `pending()` indicators                               |
| [field-state-patterns](./src/app/05-advanced/field-state-patterns/README.md)     | `/advanced-scenarios/field-state-patterns`   | Conditional `hidden()`, `disabled()`, and `readonly()` rules                                           |
| [cross-field-validation](./src/app/05-advanced/cross-field-validation/README.md) | `/advanced-scenarios/cross-field-validation` | Sibling-aware rules with `ctx.valueOf()` and group errors                                              |
| [store-binding](./src/app/05-advanced/store-binding/README.md)                   | `/advanced-scenarios/store-binding`          | Two-way sync between a Signal Form and an NgRx SignalStore via `linkedSignal`                          |
| [server-integration](./src/app/05-advanced/server-integration/README.md)         | `/advanced-scenarios/server-integration`     | `resource()` prefill, submit, server `TreeValidationResult`, and `reset()`                             |
| [autosave](./src/app/05-advanced/autosave/README.md)                             | `/advanced-scenarios/autosave`               | Debounced field-level PATCH saves with `debounce()` and live status                                    |
| [i18n](./src/app/05-advanced/i18n/README.md)                                     | `/advanced-scenarios/i18n`                   | Runtime language switching with `provideErrorMessages()` and `provideFieldLabels()`                    |

## Add an example

An example is a form component plus a definition. The generic screens in [`example-screens/`](./src/app/example-screens/) render both URLs from it: the overview at the example path, and the live example at `<path>/live`.

1. Write the form component with an input for each display control it supports, such as `errorDisplayMode`, `appearance` or `orientation`. [`examples/controls.ts`](./src/app/examples/controls.ts) lists every control and the input it sets. For a new control, add its value type to `ControlValues` and one entry to `CONTROLS`.
2. Write `<name>.example.ts` next to it with `defineExample()`. [your-first-form.example.ts](./src/app/01-getting-started/your-first-form/your-first-form.example.ts) is a complete one. A control without a matching form input does not compile. To give the form a fixed input value, set `inputs`. In the text, backticks mark code, and no other markup works.
3. Add it to [`examples/examples.ts`](./src/app/examples/examples.ts). The routes, navigation, page titles, and the e2e and a11y route lists follow from that list. The first example of a section also needs `...exampleRoutes('<section>')` in `app.routes.ts`.

A definition must not import Angular code at the top level, because Playwright loads it in Node. Use `import type` and lazy `import()`.

When the form and debugger layout does not fit, set `loadLiveArea` instead of `loadForm` and `fieldTree`. The component then fills that part of the live example and gets the same control inputs.

The older examples still have their own page component and an entry in `packages/demo/shared/src/lib/routes.metadata.ts`. See [ADR-0016](../../docs/decisions/0016-demo-examples-are-definitions-with-overview-and-live-routes.md).

## Run the demo

```bash
# Development server (http://127.0.0.1:4600)
pnpm nx serve demo

# Production build
pnpm nx build demo

# Unit tests
pnpm nx test demo

# End-to-end tests
pnpm nx run demo-e2e:e2e-toolkit
pnpm nx run demo-e2e:e2e-demo-app
```

Use `demo-e2e:e2e-toolkit` for the toolkit forms suite or `demo-e2e:e2e-demo-app` for the demo UI suite. Playwright reuses an existing server on port 4600 when one responds.

## Copy a working example

Use the [root quick start](../../README.md#quick-start) for a full component with labels, imports, validation, and a submit action. For assistive-only rendering without the wrapper, start with [your-first-form](./src/app/01-getting-started/your-first-form/README.md).

Angular owns form state and submission. Toolkit directives and components add feedback, ARIA wiring, and layout. Test finished pages with a keyboard, a screen reader, and contrast checks.

## Technology stack

- Angular 22.3 with Signal Forms
- TypeScript 6.0 in strict mode
- `@ngx-signal-forms/toolkit`
- Tailwind CSS 4
- Vitest for unit tests and Playwright for end-to-end tests

Read exact pinned versions in `pnpm-workspace.yaml`.

## Troubleshooting

- Signal Forms type errors. Confirm Angular 22 or newer is installed, import from `@angular/forms/signals`, and run `pnpm nx build toolkit` if workspace types are stale.
- Toolkit directives have no effect. Import `NgxSignalFormToolkit` from `@ngx-signal-forms/toolkit`, and `NgxFormField` when you use wrappers, in the component `imports` array.
- Missing ARIA attributes. Give each bound control a stable `id`, or set `fieldName` on the wrapper, and import `NgxSignalFormAutoAria` in the template that renders `[formField]`.
- Page shows "This page could not be shown". The app shell wraps the routed page and right-rail controls in Angular `@boundary` blocks. Open the browser console for the `DemoErrorHandler.onViewError` log. Errors thrown inside `effect()` bypass `@boundary` and reach the global `ErrorHandler`.
