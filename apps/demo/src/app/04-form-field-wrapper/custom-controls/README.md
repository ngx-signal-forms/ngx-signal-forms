# Custom controls

Routes:

- `/form-field-wrapper/custom-controls` shows the example overview.
- `/form-field-wrapper/custom-controls/live` shows the live example.

This example integrates custom controls with `ngx-form-field-wrapper` using Angular Signal Forms `FormValueControl` instead of `ControlValueAccessor`. It compares field-shaped controls (where the wrapper owns border, focus, and typography) against widget-shaped controls (which keep their own visuals inside `appearance="plain"`).

## What this example uses

- Field-shaped controls (`input-like`):
  - `AriaAutocompleteComponent` (`framework`) infers `input-like` from its inner `role="combobox"`.
  - `AriaSelectComponent` (`frameworkSelect`) declares `ngxSignalFormControl="input-like"` on its host.
  - `MockAutocompleteComponent` (`country`, forced to `appearance="outline"`) receives `[field]="reviewForm.country"`, binds `[formField]` on its own inner `role="combobox"` input, and imports `NgxSignalFormToolkit` in its own template. The consuming template projects `[prefix]` and `[suffix]` slots while the popup anchors to the wrapper border. See [padding ownership recipe](../../../../../../docs/CUSTOM_CONTROLS.md#padding-and-popup-layout-for-field-shaped-adapters).
- Widget-shaped controls and manual ARIA:
  - `RatingControlComponent` (`rating`, `serviceRating`, `wouldRecommend`, `accessibilityAudit`) renders inside `appearance="plain"` with `ngxSignalFormControl="slider"`. A component-scoped preset (`provideNgxSignalFormControlPresetsForComponent({ slider: { layout: 'custom', ariaMode: 'manual' } })`) lets the component own `aria-describedby` via `buildAriaDescribedBy()`, `createErrorVisibility()`, and `createSubmittedStatusTracker()`. `accessibilityAudit` also places errors on top with `errorPlacement="top"`.
  - `LegacyDatepickerAdapterComponent` (`birthDate`) wraps a third-party-style datepicker (`LegacyDatepickerComponent`) as a `FormValueControl<Date | null>` with `ngxSignalFormControlAria="manual"` and Angular `transformedValue()` for parsing and formatting. See [adapting an existing third-party widget](../../../../../../docs/CUSTOM_CONTROLS.md#adapting-an-existing-third-party-widget).
- Selection controls:
  - `SwitchControlComponent` (`emailUpdates`) renders a native `input[type="checkbox"][role="switch"]` that infers switch semantics automatically (using the `switch` preset in [main.ts](../../../main.ts), which matches the toolkit default selection row).
  - `shareReviewPublicly` is a native checkbox that opts into `ngxSignalFormControl="checkbox"`.

## Form model and rules

`reviewForm` validates `CustomControlsModel` (`productName`, `framework`, `frameworkSelect`, `rating`, `serviceRating`, `wouldRecommend`, `emailUpdates`, `shareReviewPublicly`, `accessibilityAudit`, `feedback`, `birthDate`, `country`) with `customControlsSchema`:

- `productName` is required.
- `framework` and `frameworkSelect` are required and must be one of `angular`, `react`, `svelte`, `vue`, or `solid`.
- `rating`, `serviceRating`, and `accessibilityAudit` are required with a minimum value of 1.
- `emailUpdates` and `shareReviewPublicly` are required (`true`).
- `country` is required.
- `wouldRecommend` and `feedback` are optional.
- `birthDate` is optional; invalid text triggers a `parse` error from `LegacyDatepickerAdapterComponent`.

This form has no warnings.

## Key files

- [custom-controls.form.ts](custom-controls.form.ts) registers the component-scoped `slider` preset and builds manual `aria-describedby` signals.
- [custom-controls.html](custom-controls.html) wires all field-shaped, widget-shaped, and selection controls.
- [custom-controls.example.ts](custom-controls.example.ts) defines the overview text and the display controls.
- [custom-controls.model.ts](custom-controls.model.ts) defines `CustomControlsModel`.
- [custom-controls.validations.ts](custom-controls.validations.ts) defines `customControlsSchema`.
- [mock-autocomplete.ts](mock-autocomplete.ts) implements the mocked autocomplete for the padding ownership recipe.
- [custom-controls.legacy-datepicker.spec.ts](custom-controls.legacy-datepicker.spec.ts) and [mock-autocomplete.spec.ts](mock-autocomplete.spec.ts) unit-test the datepicker adapter and mocked autocomplete.
- Shared controls live in `apps/demo/src/app/shared/controls/` (`rating-control`, `switch-control`, `legacy-datepicker-widget`, `legacy-datepicker-adapter`).

## How to verify

1. Open `/form-field-wrapper/custom-controls/live`.
2. Switch appearance to Outline and verify that Product Name, Preferred framework, and Preferred framework (select) share font size, line height, placeholder color, and content height.
3. Tab into a star rating control, change the value with arrow keys, blur, and verify touched state and error rendering.
4. Blur the Share this review publicly checkbox unchecked and verify the wrapper error appears.
5. Blur the Accessibility Audit control empty and verify that it keeps its own `aria-describedby` chain while showing the top error.
6. Type `not-a-date` in Date of Birth and blur to see the `parse` error, then pick a valid date from the calendar button and click Reset to verify both-way sync.
7. Filter Country, pick an option with arrow keys and Enter, then click the clear button and verify that the required error returns.

## Related

- [Custom controls guide](../../../../../../docs/CUSTOM_CONTROLS.md#field-shaped-vs-widget-shaped-custom-controls)
- [Complex forms](../complex-forms/README.md)
- [Global configuration](../../05-advanced/global-configuration/README.md)
