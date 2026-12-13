# Cross-field validation

Open `/advanced-scenarios/cross-field-validation` in the demo app.

This example validates rules that depend on sibling fields using `validate()` and `ctx.valueOf()`. Errors attach to the dependent field (`checkOut` and `promoCode`) instead of the form root.

## What this example uses

- `validate(path, (ctx) => ...)` with `ctx.valueOf(path.sibling)` to re-run when either side of a relationship changes.
- `Temporal.PlainDate` from `temporal-polyfill` to compare `checkOut` and `checkIn` by calendar date without UTC time-zone shifts.
- Inline error objects with custom `kind` values (`dateRange`, `invalidPromo`) and explicit `message` strings.
- `NgxFormField` (`ngx-form-field-wrapper` and `ngx-form-field-hint`) for layout and inline rule hints.
- Declarative `form(model, bookingSchema, { submission })` with `createOnInvalidHandler()` for focus on invalid submit.

## Form model and validation rules

The model is `Booking` (`checkIn`, `checkOut`, `guests`, `promoCode`), bound with `form(model, bookingSchema, { submission })`. This example has blocking errors only and no warnings.

- **Check-in.** Required.
- **Check-out.** Required, and strictly after `checkIn` (`dateRange`).
- **Guests.** Required, minimum 1, maximum 10.
- **Promo code.** `SMALLGROUP` requires 4 or fewer guests (`invalidPromo`).

## Key files

- [cross-field-validation.form.ts](cross-field-validation.form.ts)
- [cross-field-validation.page.ts](cross-field-validation.page.ts)

## Manual checks

1. Pick a check-out date on or before the check-in date. Confirm the `dateRange` error appears on Check-Out.
2. Move the check-in date earlier so the range is valid. Confirm the error clears without editing Check-Out.
3. Enter `SMALLGROUP` with 4 or fewer guests and confirm no error appears.
4. Increase Guests to 5 or higher and confirm Promo Code shows the `invalidPromo` error.
5. Submit an invalid form and confirm focus lands on the first invalid field.

## Related

- [Async validation](../async-validation/README.md)
- [Advanced wizard](../advanced-wizard/README.md)
- [Field state patterns](../field-state-patterns/README.md)
