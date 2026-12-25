# Field marking

Routes:

- `/form-field-wrapper/field-marking` shows the example overview.
- `/form-field-wrapper/field-marking/live` shows the live example.

This example compares the three `showMarkerWhen` modes (`required`, `optional`, `none`), custom marker strings, and `NgxFormMarkingLegend` across all wrapper appearances.

## What this example uses

- `showMarkerWhen` on `<ngx-form-field-wrapper>` and `<ngx-form-marking-legend>` switches between marking required fields, marking optional fields, and hiding all markers.
- `requiredMarker` and `optionalMarker` update every wrapper and the legend together using `{marker}` placeholder substitution.
- `NgxFormMarkingLegend` inspects `[formTree]="markingForm"`, hides when no relevant field exists, and accepts an optional `[text]` override (passing `undefined` when empty to keep the mode default).
- `appearance` switches between `standard`, `outline`, and `plain` to verify that markers render in every appearance.
- Conditional `required(path.phone, { when: () => this.phoneRequired() })` toggles the Phone field between optional and required at runtime. Because `fullName` and `email` stay required while `company` and `bio` stay optional, toggling `phone` updates only the phone marker and does not hide the legend.

## Form model and rules

`markingForm` validates `FieldMarkingModel` (`fullName`, `email`, `phone`, `company`, `bio`):

- `fullName` is always required.
- `email` is always required and must be a valid email address.
- `phone` is required when `phoneRequired()` is `true`.
- `company` and `bio` are always optional.

This form has no warnings.

## Key files

- [field-marking.form.ts](field-marking.form.ts) and [field-marking.html](field-marking.html) define the form schema, wrappers, and legend.
- [field-marking.model.ts](field-marking.model.ts) defines `FieldMarkingModel`.
- [field-marking.example.ts](field-marking.example.ts) defines the overview text and the display controls.

## How to verify

1. Open `/form-field-wrapper/field-marking/live`.
2. In the default `required` mode, verify that Full name and Email show `*` and the legend reads `* indicates a required field`.
3. Switch to `optional` and verify that Phone, Company, and Short bio show `(optional)` while required fields have no marker.
4. Switch to `none` and verify that markers and the legend disappear.
5. Edit Required marker or Optional marker and verify that field labels and the legend update together.
6. Toggle Make the phone field required and verify that the Phone marker adds or clears in both `required` and `optional` modes.
7. Switch appearance to `outline` and `plain` and verify that markers still render.

## Related

- [Toolkit form-field README](../../../../../../packages/toolkit/form-field/README.md)
- [Toolkit assistive README](../../../../../../packages/toolkit/assistive/README.md)
- [Labelless fields](../labelless-fields/README.md)
