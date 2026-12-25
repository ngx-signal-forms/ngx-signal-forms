# Labelless form fields

Routes:

- `/form-field-wrapper/labelless-fields` shows the example overview.
- `/form-field-wrapper/labelless-fields/live` shows the live example.

This example shows five layouts where `ngx-form-field-wrapper` omits a projected `<label>` and collapses reserved label space across `standard`, `outline`, and `plain` appearances and vertical or horizontal orientation. Every labelless input still carries an accessible name through `aria-label`, and grouped phone inputs sit inside `role="group"` with `aria-labelledby`.

## What this example uses

- **Section 1 (Search).** Pairs an icon `[prefix]` with `aria-label="Search"` on `<input type="search">`.
- **Section 2 (Phone number).** Places three labelless wrappers (`phoneCountry`, `phoneNumber`, `phoneExtension`) inside `role="group" aria-labelledby="phone-heading"`.
- **Section 3 (Amount).** Uses a card heading with hardcoded `appearance="outline"`, a `$` `[prefix]`, and a `.00` `[suffix]`.
- **Section 4 (Comparison).** Renders two wrappers bound to `labellessForm.comparison`, one with `<label>` and one without, to compare collapsed label space in vertical and horizontal orientation.
- **Section 5 (Narrow inputs).** Applies `inline-size: fit-content` to `ngx-form-field-wrapper` inside `.narrow-age` and `.narrow-zip`, alongside `max-width: 5ch` (`age`) and `max-width: 9ch` (`zipCode`), so the wrapper and its error text wrap inside the narrowed column. The `otp` wrapper stays full width for comparison.
- `createOnInvalidHandler()` focuses the first invalid control on failed submit.

## Form model and rules

`labellessForm` validates `LabellessFieldsModel` (`searchQuery`, `phoneCountry`, `phoneNumber`, `phoneExtension`, `amount`, `comparison`, `age`, `zipCode`, `otp`) with `labellessFieldsSchema`:

- `phoneCountry` is required (`Country code is required`).
- `phoneNumber` has a minimum length of 7 (`Phone number must be at least 7 digits`).
- `amount` has a minimum of 1 (`Amount must be greater than 0`).
- `age` is required, with minimum 18 and maximum 120 (`Age is required`, `Must be 18 or older`, `Invalid age`). It initializes to `0`.
- `zipCode` matches `12345` or `12345-6789` (`Format: 12345 or 12345-6789`).
- `otp` matches exactly 6 digits (`Enter all six digits`).
- `searchQuery`, `phoneExtension`, and `comparison` have no validation rules.

This form has no warnings.

## Key files

- [labelless-fields.form.ts](labelless-fields.form.ts) defines `LabellessFieldsFormComponent` and the narrow-wrapper CSS rules.
- [labelless-fields.html](labelless-fields.html) defines all five labelless sections.
- [labelless-fields.validations.ts](labelless-fields.validations.ts) defines `labellessFieldsSchema`.
- [labelless-fields.model.ts](labelless-fields.model.ts) defines `LabellessFieldsModel`.
- [labelless-fields.example.ts](labelless-fields.example.ts) defines the overview text and the display controls.

## How to verify

1. Open `/form-field-wrapper/labelless-fields/live`.
2. Inspect the Search input in the browser accessibility pane and verify that its accessible name is `Search` from `aria-label`.
3. Leave Country code empty and type `555` in Phone number, then blur both to verify their errors.
4. Focus and blur Amount (`0`) and Age (`0`) to see `Amount must be greater than 0` (full width) and `Must be 18 or older` (wrapped inside the narrowed wrapper).
5. Enter `1234` in Zip and `12345` in One-time passcode, then blur to verify the pattern errors and compare the narrowed `zipCode` wrapper against the full-width `otp` wrapper.
6. Switch orientation to Horizontal and compare the labelled and labelless wrappers in section 4.

## Related

- [Theming guide: Rendering without a label](../../../../../../packages/toolkit/form-field/THEMING.md#rendering-without-a-label)
- [Field marking](../field-marking/README.md)
- [Submission patterns](../../05-advanced/submission-patterns/README.md)
