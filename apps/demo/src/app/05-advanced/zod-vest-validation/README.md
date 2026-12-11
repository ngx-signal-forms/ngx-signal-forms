# Zod and Vest validation

## Intent

This example layers Zod for structural rules such as types, required values, format, and length with Vest for business policy and advisory warnings on one `form()`. Both layers render through the same `ngx-form-field-wrapper` components and display controls.

## Toolkit features used

- **Layered schema validators.** `zodVestValidationSchema` registers `validateStandardSchema(path, zodVestAccountSchema)` and `validateVest(path, zodVestBusinessSuite, { includeWarnings: true, resetOnDestroy: true })` on the same bound path. Both validators run independently; Vest does not wait for Zod to pass.
- **Required field metadata.** `requiredFromStandardSchema()` wires `aria-required` and required markers for the 6 structurally required fields: `firstName`, `lastName`, `email`, `password`, `accountType`, and `country`. `companyName` and `vatNumber` are conditionally required by Vest instead.
- **Uniform error and warning display.** `ngx-form-field-wrapper` renders Zod errors, Vest blocking errors, and Vest warnings through `ngx-form-field-error`.
- **Warning-tolerant submission.** `[formRoot]` with `ignoreValidators: 'all'`, `hasOnlyWarnings()`, and `createOnInvalidHandler()` lets warning-only forms submit while focusing the first invalid control on blocking errors. See [docs/WARNINGS_SUPPORT.md](../../../../../../docs/WARNINGS_SUPPORT.md).

## Form model and validation

`ZodVestValidationModel` is typed as `z.input<typeof zodVestAccountSchema>` and initialized by `createZodVestValidationModel()`.

### Errors from Zod

- `firstName` and `lastName` are required.
- `email` is required and must be a valid email address.
- `password` must be at least 12 characters.
- `accountType` and `country` must be selected.

### Errors from Vest

- `companyName` is required for `business` accounts.
- `vatNumber` is required for `business` accounts in `DE`, `NL`, or `BE`, and must remain empty for `personal` accounts.
- `email` cannot use `gmail.com`, `outlook.com`, or `yahoo.com` for `business` accounts.
- `password` cannot contain the user's `firstName` or `lastName`.

### Warnings from Vest

- Any non-empty `password` without a symbol from `!@#$%^&*` emits a warning. Error precedence hides the warning whenever a blocking error is visible on `password`.
- A non-empty `vatNumber` on a `business` account that does not start with the selected country code emits a warning.

## Key files

- [zod-vest-validation.schemas.ts](zod-vest-validation.schemas.ts) defines `zodVestAccountSchema`, `ZodVestValidationModel`, and `createZodVestValidationModel()`.
- [zod-vest-validation.rules.ts](zod-vest-validation.rules.ts) defines `zodVestBusinessSuite` with policy errors and `warn()` calls.
- [zod-vest-validation.form.ts](zod-vest-validation.form.ts) defines `zodVestValidationSchema`, warning-tolerant submission, and field wrappers.
- [zod-vest-validation.page.ts](zod-vest-validation.page.ts) renders display controls, the form, the state debugger, and the baseline comparison panel.

## How to test

1. Run the demo and go to `/validation/zod-vest-validation`.
2. Submit the empty form and inspect the Zod structural errors.
3. Fill the fields, choose **Business**, and enter a `gmail.com` email. Confirm Vest reports the business-email policy error.
4. Include your first or last name in **Password** and confirm Vest reports the password policy error.
5. Choose **Business** with `DE`, `NL`, or `BE` and leave **VAT number** empty. Confirm the blocking error appears.
6. Switch to **Personal** with a non-empty **VAT number** and confirm the blocking error appears.
7. Enter a 12-character password with letters only, or a business VAT number without the country prefix. Confirm warnings appear without blocking submission.
8. Select **Provision account** while only warnings remain and confirm submission succeeds via `hasOnlyWarnings()`.

## Related

- [Validation strategy](../../../../../../docs/VALIDATION_STRATEGY.md) explains when to choose Angular validators, Zod, Vest, or a layered setup.
- [Vest integration README](../../../../../../packages/toolkit/vest/README.md) documents `validateVest()` options and suite lifecycle.
- [Zod-only validation](../zod-validation/README.md) shows the structural baseline alone.
- [Vest-only validation](../vest-validation/README.md) uses Vest without Zod.
- [Warning support](../../02-toolkit-core/warning-support/README.md) explains the `warn:` convention.
