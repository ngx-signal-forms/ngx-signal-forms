# Reusable wizard component

`<ngx-wizard>` is a shared demo component that renders only the active step using `<ng-template ngxWizardStep>` and `NgTemplateOutlet`.

## Why template projection

Unlike `<ng-content>`, which instantiates projected children eagerly even inside conditional blocks, `<ng-template>` with `NgTemplateOutlet` creates only the active step. Lazy instantiation avoids running data loaders for unvisited steps and works with `@defer` inside step templates for code splitting.

## Usage

```html
<ngx-wizard
  [(currentStep)]="currentStep"
  [completedSteps]="completedSteps()"
  [canNavigate]="guardStep"
  (wizardSubmit)="onSubmit($event)"
>
  <ng-template ngxWizardStep="account" label="Account">
    <app-account-step />
  </ng-template>

  <ng-template ngxWizardStep="shipping" label="Shipping">
    @defer {
    <app-shipping-step />
    } @placeholder {
    <p>Loading step...</p>
    }
  </ng-template>

  <ng-template ngxWizardStep="review" label="Review">
    <app-review-step />
  </ng-template>
</ngx-wizard>
```

## Navigation, guards, and keyboard behavior

- **Direct versus sequential navigation.** `goToStep()` checks `canNavigateToStep()` first, allowing direct jumps only to the current, already-visited, or completed step when `allowStepClick` is `true`. `next()` and `previous()` skip `canNavigateToStep()`.
- **Synchronous and async guards.** `goToStep()`, `next()`, and `previous()` all emit `stepChange` first, check `event.defaultPrevented` synchronously, and then await `canNavigate(event)` before updating `currentStep`. Use `canNavigate` for any guard that awaits async validation.
- **Enter key handling.** Pressing Enter inside a `text`, `email`, `password`, `search`, `tel`, or `url` `<input>` calls `next()`, or `submit()` on the last step, when `showNavigation` is `true`. When `showNavigation` is `false`, it emits `enterPress` so a host with custom buttons can handle it. Enter is ignored during IME composition or inside an expanded `role="combobox"`.
- **Focus management.** `<ngx-wizard>` does not move focus on step changes. Host components own step-heading focus.

## API reference

### `WizardComponent` inputs

| Input            | Type                        | Default      | Description                                                                   |
| ---------------- | --------------------------- | ------------ | ----------------------------------------------------------------------------- |
| `currentStep`    | `string`                    | `''`         | Active step ID, two-way bound via `model()`.                                  |
| `completedSteps` | `string[]`                  | `[]`         | Completed step IDs used for progress and `canNavigateToStep()`.               |
| `showNavigation` | `boolean`                   | `true`       | Renders the built-in Previous, Next, and Submit buttons.                      |
| `previousLabel`  | `string`                    | `'Previous'` | Previous button label.                                                        |
| `nextLabel`      | `string`                    | `'Next'`     | Next button label.                                                            |
| `submitLabel`    | `string`                    | `'Submit'`   | Submit button label on the last step.                                         |
| `allowStepClick` | `boolean`                   | `true`       | Enables clicking progress-header step buttons.                                |
| `canNavigate`    | `WizardCanNavigate \| null` | `null`       | Guard awaited before navigation; return `false` or `Promise<false>` to block. |

### `WizardComponent` outputs

| Output         | Type                    | Description                                                                 |
| -------------- | ----------------------- | --------------------------------------------------------------------------- |
| `stepChange`   | `WizardNavigationEvent` | Emitted before navigation. Call `preventDefault()` synchronously to cancel. |
| `wizardSubmit` | `WizardSubmitEvent`     | Emitted when Submit is clicked or Enter is pressed on the last step.        |
| `enterPress`   | `void`                  | Emitted on Enter in a text-like input when `showNavigation` is `false`.     |

### `WizardComponent` methods

| Method                              | Return type     | Description                                                               |
| ----------------------------------- | --------------- | ------------------------------------------------------------------------- |
| `goToStep(stepId: string)`          | `Promise<void>` | Navigates to `stepId` if `canNavigateToStep(stepId)` and guards allow it. |
| `next()`                            | `Promise<void>` | Navigates to the next step if guards allow it.                            |
| `previous()`                        | `Promise<void>` | Navigates to the previous step if guards allow it.                        |
| `submit()`                          | `void`          | Emits `wizardSubmit`.                                                     |
| `isStepCompleted(stepId: string)`   | `boolean`       | Returns whether `stepId` is in `completedSteps()`.                        |
| `canNavigateToStep(stepId: string)` | `boolean`       | Returns whether header navigation to `stepId` is enabled.                 |

### `WizardStepDirective` inputs

Applied to `<ng-template>` elements inside `<ngx-wizard>`.

| Input           | Type      | Required | Description                                                                         |
| --------------- | --------- | -------- | ----------------------------------------------------------------------------------- |
| `ngxWizardStep` | `string`  | Yes      | Unique step ID.                                                                     |
| `label`         | `string`  | Yes      | Label shown in the step indicator.                                                  |
| `optional`      | `boolean` | No       | Optional step flag, default `false`. Stored as metadata and not read by the wizard. |
| `icon`          | `string`  | No       | Text or symbol shown in place of the step number.                                   |

### `WizardStepContext`

Available in step templates via `let-` bindings, for example `let-stepNumber="stepNumber"`.

| Property      | Type      | Description                                             |
| ------------- | --------- | ------------------------------------------------------- |
| `$implicit`   | `number`  | Zero-based index of the active step.                    |
| `stepNumber`  | `number`  | One-based number of the active step.                    |
| `isActive`    | `boolean` | Always `true` because only the active template renders. |
| `isCompleted` | `boolean` | Result of `isStepCompleted()` for the active step.      |
| `canNavigate` | `boolean` | Always `true` for the active step.                      |

## Styling

`wizard.scss` reads two CSS custom properties with fallbacks to the demo theme tokens:

- `--wizard-color-primary` falls back to `--color-brand-strong` for active step badges and `--gradient-brand` for the progress bar.
- `--wizard-color-success` falls back to `#15803d` for completed step badges.

## Examples using this component

- [Single-model wizard](../../05-advanced/single-model-wizard/README.md) uses `<ngx-wizard>` with built-in navigation and `[canNavigate]`.
- [Advanced wizard](../../05-advanced/advanced-wizard/README.md) uses `<ngx-wizard>` with custom navigation, `enterPress`, and `@defer` step content.
