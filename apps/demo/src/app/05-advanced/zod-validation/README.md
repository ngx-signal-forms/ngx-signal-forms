# Zod-only validation

## Intent

This example is the minimal Zod baseline for Angular Signal Forms. It validates structural contract rules with `validateStandardSchema()` and adds no business-policy layer.

## Toolkit features used

- **`validateStandardSchema()` integration.** `zodValidationSchema` attaches the Zod 4 schema `zodBaselineAccountSchema` to the form path.
- **Required field metadata.** `requiredFromStandardSchema()` runs for each of the 6 fields because `validateStandardSchema()` produces tree-level errors without exposing static required metadata for `aria-required` and automatic required markers. See [docs/VALIDATION_STRATEGY.md](../../../../../../docs/VALIDATION_STRATEGY.md#required-fields-with-standard-schema).
- **Declarative submission.** `form(model, zodValidationSchema, { submission })` pairs with `[formRoot]` and `createOnInvalidHandler()` to handle submit state and focus the first invalid field.
- **Display controls.** `ngx-form-field-wrapper` renders Zod errors across error display modes, wrapper appearances, and label orientations.

## Form model and validation

`ZodValidationModel` is typed as `z.input<typeof zodBaselineAccountSchema>` and initialized by `createZodValidationModel()`.

### Errors

- `firstName` and `lastName` are required.
- `email` is required and must be a valid email address.
- `password` must be at least 12 characters.
- `accountType` must be `personal` or `business`, and `country` must be `US`, `DE`, `NL`, or `BE`.

### Warnings

- None.

## Key files

- [zod-validation.schemas.ts](zod-validation.schemas.ts) defines `zodBaselineAccountSchema`, `ZodValidationModel`, and `createZodValidationModel()`.
- [zod-validation.form.ts](zod-validation.form.ts) wires `zodValidationSchema`, `requiredFromStandardSchema()`, declarative submission, and field wrappers.
- [zod-validation.page.ts](zod-validation.page.ts) renders display controls, the form, and the state debugger.
- [zod-validation.content.ts](zod-validation.content.ts) defines the example overview cards.

## How to test

1. Run the demo and go to `/validation/zod-validation`.
2. Select **Save baseline form** while the form is empty. Confirm structural errors appear for all 6 fields and focus moves to **First name**.
3. Enter a malformed email and confirm the email format error appears.
4. Fill all fields with valid data, including a 12-character password, and select **Save baseline form**. Confirm the success status banner appears.
5. Switch error display mode, wrapper appearance, and label orientation in the page controls to compare how errors render.

## Related

- [Validation strategy](../../../../../../docs/VALIDATION_STRATEGY.md) compares Angular validators, Zod, and Vest.
- [Vest-only validation](../vest-validation/README.md) shows policy-focused validation with Vest alone.
- [Zod and Vest validation](../zod-vest-validation/README.md) layers Vest policy rules and warnings on top of this baseline.
