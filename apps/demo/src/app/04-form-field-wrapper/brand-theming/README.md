# Brand theming

Routes:

- `/form-field-wrapper/brand-theming` shows the example overview.
- `/form-field-wrapper/brand-theming/live` shows the live example.

This example re-themes `ngx-form-field-wrapper` in light and dark mode using only public tokens (`--ngx-form-field-*` and `--ngx-signal-form-*`). It never references private `--_*` tokens.

## What this example uses

- Scoped public token overrides live on `:host([data-brand-theme='true'])` in [brand-theming.theme.css](brand-theming.theme.css), so switching between Brand theme and Stock theme affects only the live area. The host is [`ngx-brand-theme-area`](brand-theme-area.ts), which the live example screen puts around the form and sets from the `brandTheme` display control. Dark mode values attach to `:host-context(.dark)[data-brand-theme='true']` and follow the theme switcher at the bottom of the navigation (`NgxThemeSwitcherComponent`).
- Semantic color tokens (`--ngx-form-field-color-primary`, `-error`, `-warning`, `-text`, `-text-secondary`, `-surface`, `-border`, `-border-hover`, `-disabled`) and `--ngx-form-field-radius: 0.75rem`.
- Feedback tokens kept in sync with the semantic colors: `--ngx-signal-form-error-color`, `--ngx-signal-form-warning-color`, and `--ngx-form-field-hint-color`.
- Four workspace fields (`BrandThemingModel`) exercise every stateful color:
  - `teamName` (required, minimum length 2) and `workspaceSlug` (required, lowercase hyphen pattern) show blocking errors on load because the form sets `errorStrategy="immediate"`.
  - `monthlyBudget` emits a non-blocking `warn:high-budget` warning via `warningError()` when the value exceeds `5000`. Warning timing uses the default `on-touch` strategy, so the warning appears after you blur the field.
  - `legacyWorkspaceId` is always disabled via `disabled(path.legacyWorkspaceId, { when: () => true })`.
  - Tab to an enabled field to see its focus outline. The outline uses the error or warning color when that message is visible. Otherwise it uses the primary color.

This form has no submission action or submit button.

## Palette and contrast

| Token                                                                     | Light                    | Dark                        |
| :------------------------------------------------------------------------ | :----------------------- | :-------------------------- |
| `--ngx-form-field-color-primary`                                          | `#6d28d9`                | `#a78bfa`                   |
| `--ngx-form-field-color-error` and `--ngx-signal-form-error-color`        | `#be123c`                | `#fda4af`                   |
| `--ngx-form-field-color-warning` and `--ngx-signal-form-warning-color`    | `#92400e`                | `#fcd34d`                   |
| `--ngx-form-field-color-text`                                             | `#1e1b4b`                | `#f5f3ff`                   |
| `--ngx-form-field-color-text-secondary` and `--ngx-form-field-hint-color` | `rgba(30, 27, 75, 0.75)` | `rgba(245, 243, 255, 0.75)` |
| `--ngx-form-field-color-surface`                                          | `#fdfaf6`                | `#1e1b3a`                   |
| `--ngx-form-field-color-border`                                           | `rgba(30, 27, 75, 0.5)`  | `rgba(245, 243, 255, 0.4)`  |
| `--ngx-form-field-color-border-hover`                                     | `#1e1b4b`                | `#f5f3ff`                   |
| `--ngx-form-field-color-disabled`                                         | `#ede9f9`                | `#14112a`                   |
| Panel background                                                          | `#f5f0ff`                | `#120f24`                   |

Every pair clears WCAG 2.2 AA against both the input background (`--ngx-form-field-color-surface`) and the panel background (`#f5f0ff` light, `#120f24` dark), with alpha colors pre-blended against each background. Disabled colors are exempt under WCAG 1.4.3 and 1.4.11.

| Pair                     | Light (input / panel) | Dark (input / panel) | Requirement |
| :----------------------- | :-------------------- | :------------------- | :---------- |
| Text                     | 15.36:1 / 14.30:1     | 15.04:1 / 17.10:1    | >= 4.5:1    |
| Error text               | 6.04:1 / 5.62:1       | 8.72:1 / 9.92:1      | >= 4.5:1    |
| Warning text             | 6.81:1 / 6.34:1       | 11.44:1 / 13.01:1    | >= 4.5:1    |
| Secondary text (blended) | 6.97:1 / 6.72:1       | 8.94:1 / 9.82:1      | >= 4.5:1    |
| Primary border and focus | 6.83:1 / 6.36:1       | 6.06:1 / 6.89:1      | >= 3:1      |
| Border (blended)         | 3.17:1 / 3.11:1       | 3.51:1 / 3.58:1      | >= 3:1      |

## Key files

- [brand-theme-area.ts](brand-theme-area.ts) puts the palette on the live area.
- [brand-theming.theme.css](brand-theming.theme.css) defines the scoped public token overrides.
- [brand-theming.example.ts](brand-theming.example.ts) defines the overview text and the display controls.
- [brand-theming.form.ts](brand-theming.form.ts) defines `brandThemingSchema` and `BrandThemingFormComponent`.
- [brand-theming.form.html](brand-theming.form.html) renders the four wrapped fields with `errorStrategy="immediate"`.
- [brand-theming.model.ts](brand-theming.model.ts) defines `BrandThemingModel` and `initialBrandThemingModel`.

## How to verify

1. Open `/form-field-wrapper/brand-theming/live`.
2. Verify that Team name and Workspace URL show the brand error color on load.
3. Type `12345678` into Monthly budget and blur to see the `role="status"` warning in the brand warning color.
4. Verify that Legacy workspace ID is disabled and uses the brand disabled background.
5. Tab to the empty Team name field to see the error outline. Enter a valid name to see the primary outline.
6. Switch between Brand theme and Stock theme, then toggle dark mode from the switcher at the bottom of the navigation to verify both palettes.

## Related

- [Theming guide](../../../../../../packages/toolkit/form-field/THEMING.md) ([Semantic color scale](../../../../../../packages/toolkit/form-field/THEMING.md#semantic-color-scale), [Error and warning messages](../../../../../../packages/toolkit/form-field/THEMING.md#error-and-warning-messages), [Hints](../../../../../../packages/toolkit/form-field/THEMING.md#hints), [How the token layers work](../../../../../../packages/toolkit/form-field/THEMING.md#how-the-token-layers-work))
- [FAQ: Theme the built-in wrapper with brand tokens](../../../../../../docs/FAQ.md#how-do-i-theme-the-built-in-wrapper-with-our-brand-tokens)
- [Fieldset appearance](../fieldset-appearance/README.md)
