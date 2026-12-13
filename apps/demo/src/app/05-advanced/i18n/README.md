# i18n runtime language switch

Open `/advanced-scenarios/i18n` in the demo app.

This example switches error messages, field labels, and form controls at runtime across English (`en`), Dutch (`nl`), and Japanese (`ja`) with no page reload and no re-submit. It uses a bare `signal<DemoLang>` in [i18n.language.ts](i18n.language.ts) instead of adding a third-party translation library, so the toolkit contract stays visible.

## Runtime switch and build-time `$localize`

`@angular/localize` resolves tagged strings once at build time (`ng build --localize`). Switching language with `$localize` loads another locale bundle rather than updating state in place.

| Aspect           | Runtime switch (this example)                     | Build-time `$localize`               |
| ---------------- | ------------------------------------------------- | ------------------------------------ |
| Language change  | In-app signal update without navigation           | Load another locale bundle           |
| Registry entries | Functions that read a reactive language signal    | Plain strings resolved at build time |
| Fit              | In-app language menus and user locale preferences | One-locale-per-deployment builds     |

## What this example uses

- `provideErrorMessages(() => ...)` in [i18n.form.ts](i18n.form.ts) where every entry (`required`, `email`, `minLength`) is a function that reads `langService.lang()`. Plain string entries freeze at injection time; function entries re-run only when they read a reactive signal. See [docs/WARNINGS_SUPPORT.md](../../../../../../docs/WARNINGS_SUPPORT.md#runtime-language-changes).
- Parameterized translation in `minLength`, forwarding `{ minLength }` into the translated sentence.
- `provideFieldLabels(() => ...)` returning a resolver that reads `langService.lang()` so `<ngx-form-field-error-summary>` relabels fields live. Visible `<label>` elements use `fieldLabel()` directly.
- `provideNgxSignalFormsConfigForComponent({ errorPrefixText: '' })` so the default English `"Error:"` visually hidden prefix does not mix into Dutch or Japanese error text.
- Declarative `form(model, i18nDemoSchema, { submission })` with `createOnInvalidHandler()` and a translated `<ngx-submit-status>` confirmation.

## Document lang and region lang

WCAG 2.2 SC 3.1.2 (Language of Parts) requires passages in another language to declare their own `lang` attribute. Because the demo app shell stays in English (`<html lang="en">`), [i18n.form.ts](i18n.form.ts) applies `[attr.lang]="langService.lang()"` to the `<div>` wrapping only the language switcher, form fields, error summary, and submit status.

- **Switcher labels keep their own language.** Each button sets `[attr.lang]="lang"` so "English", "Nederlands", and "日本語" keep their own language code instead of inheriting the active selection.
- **Form buttons and status messages translate too.** [i18n.translations.ts](i18n.translations.ts) supplies `UI_STRINGS` for Submit, Saving, Reset, the summary heading, and the submit confirmation so no untranslated English remains inside the `[attr.lang]` region.

## Live-region updates

In [packages/toolkit/assistive/form-field-error.ts](../../../../../../packages/toolkit/assistive/form-field-error.ts), the `role="alert"` container stays mounted and the `@for` loop tracks by `${error.kind}:${$index}`. Switching language updates text content in place without recreating the DOM node. Automated tests verify DOM text changes only; screen reader announcement timing across NVDA, JAWS, and VoiceOver requires manual testing.

## Form model and validation rules

The model is `I18nDemoModel` (`fullName`, `email`). Validators in [i18n.validations.ts](i18n.validations.ts) omit `{ message }` so every message comes from `provideErrorMessages()`. This example has blocking errors only and no warnings.

- **Full name.** Required and `minLength(3)`.
- **Email.** Required and `email` format.

## Key files

- [i18n.language.ts](i18n.language.ts)
- [i18n.translations.ts](i18n.translations.ts)
- [i18n.model.ts](i18n.model.ts)
- [i18n.validations.ts](i18n.validations.ts)
- [i18n.form.ts](i18n.form.ts) and [i18n.form.spec.ts](i18n.form.spec.ts)
- [i18n.page.ts](i18n.page.ts)

## Manual checks

1. Focus and blur Full name while empty. Confirm the required error appears in English.
2. Click Nederlands and Japanese. Confirm the visible error and `<label>` text update in place without reload or re-submit.
3. Type `a` in Full name and switch languages. Confirm the `minLength` message translates while keeping `3`.
4. Submit the empty form. Confirm the error summary shows translated field labels and updates in place when switching languages.
5. Submit valid values and switch languages. Confirm the submit confirmation translates in place.

## Related

- [Warnings support on runtime language changes](../../../../../../docs/WARNINGS_SUPPORT.md#runtime-language-changes)
- [FAQ on translating error messages and field labels](../../../../../../docs/FAQ.md#how-do-i-translate-error-messages-and-field-labels-with-translocolocalize)
- [Global configuration](../global-configuration/README.md)
