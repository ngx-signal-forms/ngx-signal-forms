# Fieldset appearance

Routes:

- `/form-field-wrapper/fieldset-appearance` (`example: 'appearance'`)
- `/form-field-wrapper/fieldset-appearance/feedback` (`example: 'feedback'`)
- `/form-field-wrapper/complex-forms/fieldset` (`example: 'composition'`)

This folder backs three focused `NgxFormFieldset` routes that share one page shell and render [fieldset.form.ts](../complex-forms/fieldset.form.ts). Each route exposes only the display controls relevant to its topic, alongside shared `errorStrategy`, wrapper `appearance`, and `orientation` controls.

## Routes and inputs compared

- **Appearance.** `/form-field-wrapper/fieldset-appearance` compares `appearance` (`outline`, `plain`), `surfaceTone` (`default`, `neutral`, `info`, `success`, `warning`, `danger`), and `validationSurface` (`never`, `always`) on the shipping address fieldset.
- **Grouped feedback.** `/form-field-wrapper/fieldset-appearance/feedback` compares `feedbackAppearance` (`auto`, `plain`, `notification`), `listStyle` (`bullets`, `plain`), `errorPlacement` (`top`, `bottom`), and `notificationTitle` across the address fieldset, a delivery-method radio selection group (where `express` emits `warn:express-delivery`), and a single-field preview.
- **Composition.** `/form-field-wrapper/complex-forms/fieldset` adds `includeNestedErrors` (`false` for group-only feedback or `true` to include child errors) on `fieldsetForm`, which includes a conditional billing address fieldset and cross-field password confirmation.

## Key files

- [fieldset-appearance.page.ts](fieldset-appearance.page.ts) switches page title, learning copy, and sub-navigation from the route `example` input.
- [fieldset-appearance.form.ts](fieldset-appearance.form.ts) and [fieldset-appearance.form.html](fieldset-appearance.form.html) own the interactive control panel and form debugger.
- [fieldset.form.ts](../complex-forms/fieldset.form.ts), [fieldset.form.html](../complex-forms/fieldset.form.html), and [fieldset.form.spec.ts](../complex-forms/fieldset.form.spec.ts) implement and test the underlying fieldset forms.

## How to verify

1. Open `/form-field-wrapper/fieldset-appearance`, switch `fieldsetAppearance` between Bordered and Semantic only, test each `surfaceTone`, and toggle `validationSurface` to Tint surface while errors are visible.
2. Open `/form-field-wrapper/fieldset-appearance/feedback`, compare `feedbackAppearance` (`auto`, `plain`, `notification`), toggle `listStyle`, `notificationTitle`, and `errorPlacement`, and select Express delivery to verify warning presentation.
3. Open `/form-field-wrapper/complex-forms/fieldset`, toggle `includeNestedErrors` between Group only and Include nested, and test mismatched passwords and conditional billing fields.

## Related

- [Complex forms](../complex-forms/README.md)
- [Headless fieldset and utilities](../../03-headless/fieldset-utilities/README.md)
- [Toolkit form-field README](../../../../../../packages/toolkit/form-field/README.md)
- [Theming guide: Fieldset](../../../../../../packages/toolkit/form-field/THEMING.md#fieldset)
