# Fieldset appearance

Routes:

- `/form-field-wrapper/fieldset-appearance`
- `/form-field-wrapper/fieldset-appearance/feedback`
- `/form-field-wrapper/complex-forms/fieldset`

Each route shows an example overview. Add `/live` for the live example.

This folder holds three example definitions for `NgxFormFieldset`. All three render [fieldset.form.ts](../complex-forms/fieldset.form.ts) with a different `example` input. Each definition lists the display controls for its own topic, plus the shared message timing, field appearance and orientation controls.

## Routes and inputs compared

- **Appearance.** `/form-field-wrapper/fieldset-appearance` compares `appearance` (`outline`, `plain`), `surfaceTone` (`default`, `neutral`, `info`, `success`, `warning`, `danger`), and `validationSurface` (`never`, `always`) on the shipping address fieldset.
- **Grouped feedback.** `/form-field-wrapper/fieldset-appearance/feedback` compares `feedbackAppearance` (`auto`, `plain`, `notification`), `listStyle` (`bullets`, `plain`), `errorPlacement` (`top`, `bottom`), and `notificationTitle` across the address fieldset, a delivery-method radio selection group (where `express` emits `warn:express-delivery`), and a single-field preview.
- **Composition.** `/form-field-wrapper/complex-forms/fieldset` adds `includeNestedErrors` (`false` for group-only feedback or `true` to include child errors) on `fieldsetForm`, which includes a conditional billing address fieldset and cross-field password confirmation.

## Key files

- [fieldset-appearance.example.ts](fieldset-appearance.example.ts), [grouped-feedback.example.ts](grouped-feedback.example.ts), and [fieldset-composition.example.ts](fieldset-composition.example.ts) define the overview text and the display controls of each route.
- [fieldset.form.ts](../complex-forms/fieldset.form.ts), [fieldset.form.html](../complex-forms/fieldset.form.html), and [fieldset.form.spec.ts](../complex-forms/fieldset.form.spec.ts) implement and test the underlying fieldset forms.

## How to verify

1. Open `/form-field-wrapper/fieldset-appearance/live`, switch `fieldsetAppearance` between Bordered and Semantic only, test each `surfaceTone`, and toggle `validationSurface` to Tint surface while errors are visible.
2. Open `/form-field-wrapper/fieldset-appearance/feedback/live`, compare `feedbackAppearance` (`auto`, `plain`, `notification`), toggle `listStyle`, `notificationTitle`, and `errorPlacement`, and select Express delivery to verify warning presentation.
3. Open `/form-field-wrapper/complex-forms/fieldset/live`, toggle `includeNestedErrors` between Group only and Include nested, and test mismatched passwords and conditional billing fields.

## Related

- [Complex forms](../complex-forms/README.md)
- [Headless fieldset and utilities](../../03-headless/fieldset-utilities/README.md)
- [Toolkit form-field README](../../../../../../packages/toolkit/form-field/README.md)
- [Theming guide: Fieldset](../../../../../../packages/toolkit/form-field/THEMING.md#fieldset)
