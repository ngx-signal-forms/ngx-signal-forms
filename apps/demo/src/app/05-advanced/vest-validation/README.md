# Vest-only validation

## Intent

This example wires `vestOnlyAccountSuite` to a Signal Form through `validateVest()`. One suite run produces both blocking errors and `warn:*` warnings, and `ngx-form-field-wrapper` renders both through the same assistive components.

## Toolkit features used

- **`validateVest()` adapter.** `validateVest(path, vestOnlyAccountSuite, { includeWarnings: true, resetOnDestroy: true })` from `@ngx-signal-forms/toolkit/vest` attaches the suite to the form's bound path and maps both errors and warnings from one run onto matching fields. See [Vest integration README](../../../../../../packages/toolkit/vest/README.md).
- **Uniform error and warning display.** `ngx-form-field-wrapper` renders Vest blocking errors and warnings through `ngx-form-field-error`.
- **Warning-tolerant declarative submission.** `[formRoot]` pairs with `ignoreValidators: 'all'`, `hasOnlyWarnings()`, and `createOnInvalidHandler()` so warnings do not block submission while blocking errors focus the first invalid field. See [docs/WARNINGS_SUPPORT.md](../../../../../../docs/WARNINGS_SUPPORT.md).

## Form model and validation

`createVestValidationModel()` initializes `VestValidationModel` with `accountType`, `country`, `companyName`, `workEmail`, `teamSize` set to `'1'`, `vatNumber`, and `referralCode`. `vestValidationSchema` passes the bound path to `validateVest()`.

### Errors

- `accountType`, `country`, and `workEmail` are required, and `workEmail` must match an email address format.
- `teamSize` must be a whole number from 1 to 200.
- `companyName` is required for `business` accounts.
- `teamSize` allows at most 10 seats for `personal` accounts.
- `vatNumber` is required for `business` accounts in `DE`, `NL`, or `BE`.
- `referralCode` set to `STARTER100` is valid only for `personal` accounts with 3 or fewer seats.

### Warnings

- `workEmail` on `gmail.com`, `outlook.com`, or `yahoo.com` suggests using a company email.
- `teamSize` above 50 suggests an annual billing review.

## Key files

- [vest-validation.model.ts](vest-validation.model.ts) defines `VestValidationModel` and `createVestValidationModel()`.
- [vest-validation.validations.ts](vest-validation.validations.ts) defines `vestOnlyAccountSuite` with blocking rules and `warn()` calls.
- [vest-validation.form.ts](vest-validation.form.ts) wires `vestValidationSchema`, warning-tolerant submission, and field wrappers.
- [vest-validation.page.ts](vest-validation.page.ts) renders display controls, the form, and the state debugger.

## How to test

1. Run the demo and go to `/validation/vest-validation`.
2. Choose **Business** and select `DE`, `NL`, or `BE` while leaving **VAT number** empty. Confirm a blocking error appears.
3. Choose **Personal** and enter a team size above `10`. Confirm a blocking error appears.
4. Enter `STARTER100` as the referral code with more than 3 seats. Confirm a blocking error appears.
5. Enter a `gmail.com` work email and confirm a warning appears without blocking submission.
6. Enter a team size above `50` on a business account and confirm a warning appears without blocking submission.
7. Submit while only warnings remain and confirm **Create account** completes through `hasOnlyWarnings()`.

## Migration

If you are migrating from `ngx-vest-forms`, see [docs/MIGRATING_FROM_NGX_VEST_FORMS.md](../../../../../../docs/MIGRATING_FROM_NGX_VEST_FORMS.md).

## Related

- [Validation strategy](../../../../../../docs/VALIDATION_STRATEGY.md) compares Angular validators, Zod, and Vest.
- [Zod and Vest validation](../zod-vest-validation/README.md) combines Zod structural rules with Vest policy rules.
- [Zod-only validation](../zod-validation/README.md) shows the Zod structural baseline without Vest.
- [Warning support](../../02-toolkit-core/warning-support/README.md) explains the `warn:` convention without Vest.
