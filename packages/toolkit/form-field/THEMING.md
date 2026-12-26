---
title: 'Theming guide'
sidebarTitle: 'form-field theming'
---

Style `@ngx-signal-forms/toolkit` components with standard CSS custom properties. Set public `--ngx-*` tokens on `:root`, a layout container, or an individual component host. Custom properties inherit across Angular's view encapsulation, so no `::ng-deep` is needed.

Do not override internal `--_*` variables. They are private implementation details and can change between releases.

Upgrading a release candidate? See the [v1.0.0 theme migration](/docs/migrations/v1-0-0).

## Contents

- [Quick start](#quick-start)
- [Dark mode](#dark-mode)
- [How the token layers work](#how-the-token-layers-work)
- [Shared feedback tokens](#shared-feedback-tokens)
- [Form field wrapper](#form-field-wrapper)
- [Fieldset](#fieldset)
- [Assistive components](#assistive-components)
- [Recipes](#recipes)
- [Browser support](#browser-support)

## Quick start

Start with the parts of the form you want to change. You can leave every other token unset.

| I want to change                               | Start with                                                                  |
| :--------------------------------------------- | :-------------------------------------------------------------------------- |
| Focus, borders and backgrounds                 | [Wrapper colors](#semantic-color-scale)                                     |
| Field height, padding and space between fields | [Layout and spacing](#layout-and-spacing)                                   |
| Label or input typography                      | [Labels](#labels) and [input controls](#input-controls) for your appearance |
| Hint, error and counter text size              | [Shared feedback tokens](#shared-feedback-tokens)                           |
| A group of controls or its messages            | [Fieldset](#fieldset)                                                       |
| The error list at the top of a form            | [Error summary](#error-summary)                                             |

For example, put this rule in your global stylesheet and add `class="checkout"` to one form. It gives the fields a purple focus indicator and rounded corners. The last two declarations keep the error border and inline message the same color.

```css
.checkout {
  --ngx-form-field-color-primary: light-dark(#6d28d9, #a78bfa);
  --ngx-form-field-radius: 0.75rem;
  --ngx-form-field-color-error: light-dark(#be123c, #fda4af);
  --ngx-signal-form-error-color: var(--ngx-form-field-color-error);
}
```

Move the rule to `:root` for an app-wide theme. To change only one field, put the class on its `ngx-form-field-wrapper`. Set tokens on the wrapper or an ancestor. A token on the input cannot reach its parent wrapper or a sibling message.

For a full light and dark brand palette with verified contrast ratios, see the demo's [brand theming example](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/apps/demo/src/app/04-form-field-wrapper/brand-theming/README.md).

<a id="scenario-c-dark-mode"></a>

## Dark mode

The default palette uses `light-dark(<light>, <dark>)` pairs. The browser selects the side that matches the element's `color-scheme`. The toolkit does not look for a `.dark` class or query `prefers-color-scheme` itself.

Set the page theme on `:root`. For a page that supports both schemes, also put `<meta name="color-scheme" content="light dark">` in the document head so the browser knows the available schemes before it loads your CSS.

- **Light only (default).** Declare nothing. `color-scheme: normal` resolves to light even on a dark OS.
- **Follow the OS.** Declare both schemes on `:root`:

```css
:root {
  color-scheme: light dark;
}
```

- **Class toggle (such as Tailwind's `.dark`).** Set `color-scheme` on the same selector that switches your theme:

```css
:root {
  color-scheme: light;
}

:root.dark {
  color-scheme: dark;
}
```

Or toggle `document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'` in TypeScript.

Dark defaults meet WCAG 2.2 AA contrast against the wrapper's dark surface (`#1f2937`). When you scope `color-scheme: dark` to a nested container instead of `:root`, give that container a dark background too so light text stays readable.

Setting a plain color on a `--ngx-*` token replaces both sides of the `light-dark()` default. Use `light-dark()` in your override to keep both modes distinct:

```css
ngx-form-field-wrapper {
  --ngx-form-field-color-surface: light-dark(#ffffff, #0f172a);
}
```

<a id="architecture-semantic-layering"></a>

## How the token layers work

Choose a shared value first. Add a component override only where you need a different result.

- **Wrapper colors** set defaults for the field, its label and its markers. Inline messages use their own text colors. To match warnings as well as errors, pair `--ngx-form-field-color-warning` with `--ngx-signal-form-warning-color`.
- **Shared feedback tokens** supply defaults for several components. For example, set `--ngx-signal-form-feedback-font-size` on the form and `--ngx-form-field-hint-font-size` on a hint that needs a different size.
- **Component tokens** take precedence over their shared fallback. For example, `--ngx-form-field-invalid-color` wins over `--ngx-form-field-color-error`, even if the invalid color comes from `:root` and the error color comes from the field.

A default such as `var(--ngx-form-field-color-error)` in a table describes the toolkit's fallback. The toolkit does not set that public property for you. When you reference it in your own CSS, define it first or supply a fallback, such as `var(--ngx-form-field-color-error, #be123c)`.

If an override has no effect, inspect the component host in DevTools. Check for a more specific token, a value set directly on the host, or a rule on projected content such as a label. A custom property that references another variable resolves where you declare it. If you change the error color on a nested field, repeat the message mapping there too.

## Shared feedback tokens

These defaults apply where the component has no override. [Panel messages](#grouped-panel-feedback) have their own font size and line height. A value that you set on the form or on `:root` also applies inside plain wrappers and checkbox and switch rows.

| Property                                        | Default        | Description                                             |
| :---------------------------------------------- | :------------- | :------------------------------------------------------ |
| `--ngx-signal-form-feedback-font-size`          | `0.75rem`      | Hints, character counts and inline messages             |
| `--ngx-signal-form-feedback-line-height`        | `1rem`         | Hints, inline messages and default assistive row height |
| `--ngx-signal-form-feedback-padding-horizontal` | `0.5rem`       | Plain fieldset messages and character counts            |
| `--ngx-signal-form-feedback-list-style`         | `disc outside` | `list-style` shorthand for bulleted lists               |
| `--ngx-signal-form-feedback-list-indent`        | `1.25rem`      | Start indent (`padding-inline-start`) for bullet lists  |

## Form field wrapper

**Component:** `ngx-form-field-wrapper`

### Appearances

Choose an appearance with the `appearance` input or `defaultFormFieldAppearance` in config:

- **`standard` (default).** Label above a bordered control. Uses `--ngx-form-field-label-*` and `--ngx-form-field-input-*`.
- **`outline`.** Label sits inside the bordered container above the control as a static caption (no floating animation, no `placeholder=" "` hack). Uses `--ngx-form-field-outline-label-*` and `--ngx-form-field-outline-input-*`.
- **`plain`.** Removes border and background chrome while keeping labels, hints, errors, and ARIA. Projected controls keep their native or consumer-defined styling. Uses `--ngx-form-field-label-*` and draws a 2px `:focus-visible` outline (2px offset) on input-like controls using the focus, invalid, or warning color. If your app resets native control styles, keep a visible field boundary and keyboard focus indicator.

### Control-aware styling hooks

`ngx-form-field-wrapper` exposes host attributes you can target in CSS without coupling to internal markup:

- `data-ngx-signal-form-control-kind`: `input-like`, `standalone-field-like`, `switch`, `checkbox`, `radio-group`, `slider`, `composite`
- `data-ngx-signal-form-control-layout`: `stacked`, `inline-control`, `group`, `custom`
- `data-ngx-signal-form-control-aria-mode`: `auto`, `manual`
- `data-orientation`: `vertical`, `horizontal`
- `data-error-placement`: `top`, `bottom`
- `data-marker`: `required`, `optional` (omitted when unmarked)

For custom controls, declare semantics on the `[formField]` host with `ngxSignalFormControl` (for example `ngxSignalFormControl="input-like"` for a field-shaped custom select, or `appearance="plain"` for a widget-shaped `slider` or `composite`).

### Semantic color scale

The standard and outline appearances use these colors for the control and its surroundings. In plain mode, the wrapper still styles labels, markers and focus outlines. The control supplies its own text, background and border styles.

| Property                                | Default                                                         | Used for                                              |
| :-------------------------------------- | :-------------------------------------------------------------- | :---------------------------------------------------- |
| `--ngx-form-field-color-primary`        | `light-dark(#007bc7, #60a5fa)`                                  | Focus outlines, rings, and active borders             |
| `--ngx-form-field-color-error`          | `light-dark(#db1818, #fca5a5)`                                  | Invalid borders, focus outlines, and required markers |
| `--ngx-form-field-color-warning`        | `light-dark(#a16207, #fcd34d)`                                  | Warning borders and focus outlines                    |
| `--ngx-form-field-color-text`           | `light-dark(#324155, #f9fafb)`                                  | Input text                                            |
| `--ngx-form-field-color-text-secondary` | `light-dark(rgba(50, 65, 85, 0.75), rgba(249, 250, 251, 0.75))` | Labels, placeholders, prefixes, suffixes              |
| `--ngx-form-field-color-surface`        | `light-dark(#ffffff, #1f2937)`                                  | Input background                                      |
| `--ngx-form-field-color-border`         | `light-dark(rgba(50, 65, 85, 0.7), rgba(249, 250, 251, 0.4))`   | Default enabled border (3:1+ contrast)                |
| `--ngx-form-field-color-border-hover`   | `light-dark(#324155, #f9fafb)`                                  | Hover border                                          |
| `--ngx-form-field-color-disabled`       | `light-dark(#f3f4f6, #111827)`                                  | Disabled background                                   |

### Layout and spacing

Use horizontal and vertical padding to change both standard and outline fields. Use `--ngx-form-field-input-padding` for a standard field that needs different padding. An outline field calculates its top padding from the label height, label gap and vertical padding.

| Property                              | Default                                                                           | Applies to                  | Description                                         |
| :------------------------------------ | :-------------------------------------------------------------------------------- | :-------------------------- | :-------------------------------------------------- |
| `--ngx-form-field-padding-vertical`   | `0.25rem`                                                                         | `standard`, `outline`       | Vertical padding inside the field border            |
| `--ngx-form-field-padding-horizontal` | `0.5rem`                                                                          | `standard`, `outline`       | Horizontal padding inside the field border          |
| `--ngx-form-field-input-padding`      | `var(--ngx-form-field-padding-vertical) var(--ngx-form-field-padding-horizontal)` | `standard`                  | Shorthand input padding                             |
| `--ngx-form-field-radius`             | `0.25rem`                                                                         | `standard`, `outline`       | Border radius                                       |
| `--ngx-form-field-min-height`         | derived (`2.75rem` by default)                                                    | `outline`                   | Minimum height of the outlined container            |
| `--ngx-form-field-gap`                | `0.125rem`                                                                        | `standard`, `plain`, horiz. | Gap between label and control                       |
| `--ngx-form-field-margin`             | `0`                                                                               | All appearances             | Bottom margin on the wrapper host (container-owned) |

#### Container-owned spacing

Wrappers have no outer bottom margin by default (`--ngx-form-field-margin: 0`). Put spacing between fields on the parent layout with `gap`:

```css
.form-grid {
  display: grid;
  gap: 1rem;
}
```

The gap can be fluid. Make the form a query container and size the gap against it, so a narrow form gets a tighter rhythm than a wide one:

```css
.form-shell {
  container-type: inline-size;
}

.form-grid {
  display: grid;
  /* 16px in a 320px form, 24px from 640px up */
  gap: clamp(1rem, 0.5rem + 2.5cqi, 1.5rem);
}
```

Keep the `rem` part in the middle value, so the gap still grows with the user's text size. Keep control text at a fixed size: an input below 16px makes iOS Safari zoom in on focus.

If a legacy layout has no grid or flex parent, opt the wrapper back into a bottom margin:

```css
.stacked-form ngx-form-field-wrapper {
  --ngx-form-field-margin: 1rem;
}
```

### Prefix and suffix

Applies to `standard` and `outline` appearances:

| Property                        | Default                                      | Description                 |
| :------------------------------ | :------------------------------------------- | :-------------------------- |
| `--ngx-form-field-prefix-gap`   | `0.5rem`                                     | Gap between prefix children |
| `--ngx-form-field-suffix-gap`   | `0.5rem`                                     | Gap between suffix children |
| `--ngx-form-field-prefix-color` | `var(--ngx-form-field-color-text-secondary)` | Prefix color                |
| `--ngx-form-field-suffix-color` | `var(--ngx-form-field-color-text-secondary)` | Suffix color                |

### Labels

**Standard and plain (`appearance="standard"`, `appearance="plain"`), plus checkbox and switch row labels:**

| Property                               | Default                                      | Description         |
| :------------------------------------- | :------------------------------------------- | :------------------ |
| `--ngx-form-field-label-size`          | `0.75rem`                                    | Label font size     |
| `--ngx-form-field-label-weight`        | `400`                                        | Label font weight   |
| `--ngx-form-field-label-font-family`   | `inherit`                                    | Label font family   |
| `--ngx-form-field-label-color`         | `var(--ngx-form-field-color-text-secondary)` | Label text color    |
| `--ngx-form-field-label-line-height`   | `1rem`                                       | Label line height   |
| `--ngx-form-field-label-padding-start` | `0.125rem`                                   | Label start padding |

**Outline (`appearance="outline"`):**

| Property                                     | Default                                      | Description                                          |
| :------------------------------------------- | :------------------------------------------- | :--------------------------------------------------- |
| `--ngx-form-field-outline-label-size`        | `0.75rem`                                    | Outlined label font size                             |
| `--ngx-form-field-outline-label-gap`         | `0rem`                                       | Gap below the outlined label                         |
| `--ngx-form-field-outline-label-weight`      | `400`                                        | Outlined label font weight                           |
| `--ngx-form-field-outline-label-font-family` | `var(--ngx-form-field-label-font-family)`    | Outlined label font family (falls back to `inherit`) |
| `--ngx-form-field-outline-label-color`       | `var(--ngx-form-field-color-text-secondary)` | Outlined label text color                            |
| `--ngx-form-field-outline-label-line-height` | `1rem`                                       | Outlined label line height                           |

A projected `<legend>` does not match the wrapper's label slot (`label, [ngxFormFieldLabel]`), so label tokens do not apply to it unless you add `ngxFormFieldLabel` or style it in app CSS.

### Field markers

Applies across all appearances. Set `showMarkerWhen` (`'required' | 'optional' | 'none'`) in config or on the wrapper.

| Property                                   | Default                             | Description             |
| :----------------------------------------- | :---------------------------------- | :---------------------- |
| `--ngx-form-field-required-marker-color`   | `var(--ngx-form-field-color-error)` | Required marker color   |
| `--ngx-form-field-required-marker-weight`  | `600`                               | Required marker weight  |
| `--ngx-form-field-optional-marker-color`   | `light-dark(#1e293b, currentColor)` | Optional marker color   |
| `--ngx-form-field-optional-marker-weight`  | `400`                               | Optional marker weight  |
| `--ngx-form-field-optional-marker-opacity` | `0.7`                               | Optional marker opacity |

The light-mode optional marker uses `#1e293b` instead of `currentColor` so it stays above 4.5:1 contrast on white at `0.7` opacity. If you set `--ngx-form-field-optional-marker-color: currentColor` with a custom label color, verify contrast at your chosen opacity.

### Input controls

Standard and outline inputs have separate size, weight, line height and text color settings. Only the outline font family falls back to the standard font family. Both appearances use the same placeholder color. A custom select that renders its placeholder as text must [apply the color itself](/docs/CUSTOM_CONTROLS#inherit-public-input-tokens).

**Standard typography and shared placeholder color**

| Property                             | Default                                      | Applies to            | Description       |
| :----------------------------------- | :------------------------------------------- | :-------------------- | :---------------- |
| `--ngx-form-field-input-size`        | `0.875rem`                                   | `standard`            | Input font size   |
| `--ngx-form-field-input-font-family` | `inherit`                                    | `standard`            | Input font family |
| `--ngx-form-field-input-line-height` | `1.25rem`                                    | `standard`            | Input line height |
| `--ngx-form-field-input-weight`      | `400`                                        | `standard`            | Input font weight |
| `--ngx-form-field-input-color`       | `var(--ngx-form-field-color-text)`           | `standard`            | Input text color  |
| `--ngx-form-field-placeholder-color` | `var(--ngx-form-field-color-text-secondary)` | `standard`, `outline` | Placeholder color |

**Outline typography (`appearance="outline"`):**

| Property                                     | Default                                   | Description                                          |
| :------------------------------------------- | :---------------------------------------- | :--------------------------------------------------- |
| `--ngx-form-field-outline-input-size`        | `0.875rem`                                | Outlined input font size                             |
| `--ngx-form-field-outline-input-font-family` | `var(--ngx-form-field-input-font-family)` | Outlined input font family (falls back to `inherit`) |
| `--ngx-form-field-outline-input-line-height` | `1.25rem`                                 | Outlined input line height                           |
| `--ngx-form-field-outline-input-weight`      | `400`                                     | Outlined input font weight                           |
| `--ngx-form-field-outline-input-color`       | `var(--ngx-form-field-color-text)`        | Outlined input text color                            |

<a id="states--focus"></a>

### States and focus

Applies to `standard` and `outline` appearances. In `plain` appearance, the focus, invalid, and warning colors drive the input-level `:focus-visible` outline (fixed `2px` width and `2px` offset).

A focused textual field in `standard` or `outline` draws a solid offset outline on the container when the control matches `:focus-visible`. Valid fields use `--ngx-form-field-color-primary`, invalid fields use `--ngx-form-field-invalid-color`, and warning fields use `--ngx-form-field-warning-color`. Keep custom focus, invalid, and warning colors at 3:1 contrast or higher against your page background (WCAG 2.2 SC 1.4.11).

| Property                                | Default                                                                              | Description                                                                          |
| :-------------------------------------- | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| `--ngx-form-field-focus-box-shadow`     | `0 0 0 4px color-mix(in srgb, var(--ngx-form-field-color-primary) 25%, transparent)` | Soft ring on focus without errors or warnings                                        |
| `--ngx-form-field-focus-outline-width`  | `2px`                                                                                | Solid focus outline width (`standard` and `outline`)                                 |
| `--ngx-form-field-focus-outline-offset` | `2px`                                                                                | Solid focus outline offset (`standard` and `outline`)                                |
| `--ngx-form-field-invalid-color`        | `var(--ngx-form-field-color-error)`                                                  | Invalid border, focus outline, and invalid checkbox/switch label color               |
| `--ngx-form-field-invalid-box-shadow`   | `none`                                                                               | Optional invalid ring (off by default to avoid doubling the solid outline)           |
| `--ngx-form-field-warning-color`        | `var(--ngx-form-field-color-warning)`                                                | Warning border, focus outline and checkbox or switch label color                     |
| `--ngx-form-field-warning-box-shadow`   | `none`                                                                               | Optional warning ring (off by default to avoid doubling the solid outline)           |
| `--ngx-form-field-valid-border-color`   | unset                                                                                | Opt-in border for a touched, valid field without warnings; hidden on hover and focus |
| `--ngx-form-field-disabled-opacity`     | `0.6`                                                                                | Disabled opacity                                                                     |
| `--ngx-form-field-state-ring-opacity`   | `25%`                                                                                | Opacity for the default focus ring (`@property <percentage>`)                        |
| `--ngx-form-field-hover-state-opacity`  | `6%`                                                                                 | Hover tint on interactive prefix/suffix buttons (`@property <percentage>`)           |
| `--ngx-form-field-active-state-opacity` | `10%`                                                                                | Pressed tint on interactive prefix/suffix buttons (`@property <percentage>`)         |

### Assistive row

The wrapper reserves one line below the control by default so showing an error or warning does not shift the form layout.

| Property                                    | Default                                                  | Description                                                     |
| :------------------------------------------ | :------------------------------------------------------- | :-------------------------------------------------------------- |
| `--ngx-form-field-assistive-min-height`     | `var(--ngx-signal-form-feedback-line-height)` (`1rem`)   | Reserved line height below the control                          |
| `--ngx-form-field-assistive-gap`            | `0.5rem`                                                 | Gap between hint/error and character count                      |
| `--ngx-form-field-assistive-margin-top`     | `0`                                                      | Space above the assistive row                                   |
| `--ngx-form-field-assistive-margin-bottom`  | `0`                                                      | Space below the assistive row                                   |
| `--ngx-form-field-assistive-transition`     | `min-height 150ms ease-out, margin-block 150ms ease-out` | Transition for reservation changes (disabled on reduced motion) |
| `--ngx-form-field-assistive-empty-behavior` | `reserve`                                                | `reserve` always reserves height; `collapse` drops empty rows   |

Set `--ngx-form-field-assistive-min-height: 0` to remove reserved space on every field, or `--ngx-form-field-assistive-empty-behavior: collapse` to collapse only fields that have no hint, message, or counter.

Checkbox and switch rows reserve no height by default. A `--ngx-form-field-assistive-min-height` value that you set on the wrapper or an ancestor applies to them too.

### Horizontal layout

Set `orientation="horizontal"` on a wrapper (or `defaultFormFieldOrientation: 'horizontal'` in config) to place the label to the left of the control. Applies to `standard` and `plain` appearances. `outline` and selection controls keep their own layout.

| Property                                   | Default   | Description                                                  |
| :----------------------------------------- | :-------- | :----------------------------------------------------------- |
| `--ngx-form-field-horizontal-gap`          | `0.75rem` | Gap between label column and control column                  |
| `--ngx-form-field-label-width`             | `8rem`    | Width of the label column                                    |
| `--ngx-form-field-horizontal-label-align`  | `start`   | Horizontal alignment of the label (`start`, `center`, `end`) |
| `--ngx-form-field-horizontal-label-valign` | `center`  | Vertical alignment of the label (`start`, `center`, `end`)   |

When a horizontal wrapper is narrower than `20rem`, an internal `@container` query automatically stacks the label above the control so the input stays usable on narrow viewports and at high zoom. Because CSS size queries require literal lengths, `20rem` is not a custom property.

### Wrapper selection groups

Grouped radios and checkboxes inside `ngx-form-field-wrapper` use a tinted surface instead of a field border when invalid or warning:

| Property                                      | Default                                                                    | Description                                               |
| :-------------------------------------------- | :------------------------------------------------------------------------- | :-------------------------------------------------------- |
| `--ngx-form-field-selection-group-gap`        | `0.75rem`                                                                  | Vertical gap between grouped options                      |
| `--ngx-form-field-selection-row-gap`          | `0.75rem`                                                                  | Horizontal gap between one checkbox or switch and label   |
| `--ngx-form-field-selection-group-padding`    | `0.75rem`                                                                  | Inner padding of the grouped control surface              |
| `--ngx-form-field-selection-group-radius`     | `0.25rem`                                                                  | Border radius of the grouped control surface              |
| `--ngx-form-field-selection-group-bg`         | `transparent`                                                              | Base surface background                                   |
| `--ngx-form-field-selection-group-invalid-bg` | `color-mix(in srgb, var(--ngx-form-field-invalid-color) 12%, transparent)` | Invalid surface background                                |
| `--ngx-form-field-selection-group-warning-bg` | `color-mix(in srgb, var(--ngx-form-field-warning-color) 12%, transparent)` | Warning surface background                                |
| `--ngx-form-field-touch-target`               | `2rem`                                                                     | Minimum hit-target height for checkbox/switch rows (32px) |

#### Checkbox and switch row label typography

Checkbox and switch row labels read `--ngx-form-field-label-*`, not `--ngx-form-field-input-*`. While the field is invalid, `--ngx-form-field-invalid-color` overrides the row label color. If you tint the row background, verify that the label keeps at least 4.5:1 contrast.

#### Selection row gap

`--ngx-form-field-selection-row-gap` sets the gap inside a single checkbox or switch row. `--ngx-form-field-selection-group-gap` sets the vertical gap between options in a radio or checkbox group. Inside a selection group, each option row's internal spacing is owned by your projected markup.

#### Selection target size

`--ngx-form-field-touch-target` defaults to `2rem` (32px), above the WCAG 2.2 SC 2.5.8 minimum of 24px (AA). On a touch screen (`pointer: coarse`) the default is `2.75rem` (44px). Set `2.75rem` for 44px AAA targets, or `1.5rem` (24px) for compact forms. Do not go below `1.5rem` if you target WCAG 2.2 AA.

This token applies to wrapper-owned checkbox rows, switch rows, and padded custom controls. Projected radio-group rows and fieldsets own their own row sizing in app CSS.

### Rendering without a label

When no `<label>` or `[ngxFormFieldLabel]` is projected into a textual `standard` or `outline` wrapper, CSS `:has()` collapses the empty label slot automatically. In horizontal mode, the grid collapses to one column.

To keep rows aligned in a multi-column grid while omitting visible text, project an empty `<label for="..."></label>` and give the control an `aria-label` or `aria-labelledby`. Do not rely on `placeholder` alone as a field's visible label, because placeholders disappear once the user types (WCAG 2.2 SC 3.3.2).

## Fieldset

**Component:** `ngx-form-fieldset` (`[ngxFormFieldset]`)

The fieldset separates its host border, its inner tinted surface, and its `<legend>` so tinted validation backgrounds do not obscure the legend. Host data attributes for CSS hooks: `data-appearance`, `data-feedback-appearance`, `data-surface-tone`, `data-validation-surface`, `data-error-placement`, and `data-has-messages`.

### Fieldset layout and surfaces

For the default fieldset background, set `--ngx-signal-form-fieldset-bg`. For secondary text, style your own description directly or use `--ngx-form-field-hint-color` on a hint.

| Property                                             | Default                                                         | Description                                           |
| :--------------------------------------------------- | :-------------------------------------------------------------- | :---------------------------------------------------- |
| `--ngx-signal-form-fieldset-direction`               | `column`                                                        | Flex direction of grouped children (`column` / `row`) |
| `--ngx-signal-form-fieldset-gap`                     | `1rem`                                                          | Spacing between grouped children                      |
| `--ngx-signal-form-fieldset-padding`                 | `1rem`                                                          | Inner padding around the fieldset surface             |
| `--ngx-signal-form-fieldset-content-offset`          | `0`                                                             | Top margin on content below top messages              |
| `--ngx-signal-form-fieldset-border-width`            | `1px`                                                           | Outer fieldset border width                           |
| `--ngx-signal-form-fieldset-border-color`            | `light-dark(rgba(50, 65, 85, 0.25), rgba(249, 250, 251, 0.25))` | Outer fieldset border color                           |
| `--ngx-signal-form-fieldset-border-radius`           | `0.75rem`                                                       | Outer fieldset border radius                          |
| `--ngx-signal-form-fieldset-surface-border-radius`   | `var(--ngx-signal-form-fieldset-border-radius)`                 | Radius before subtracting the border width            |
| `--ngx-signal-form-fieldset-bg`                      | `transparent`                                                   | Base fieldset background                              |
| `--ngx-signal-form-fieldset-color`                   | `light-dark(#324155, #f9fafb)`                                  | Primary text color                                    |
| `--ngx-signal-form-fieldset-neutral-surface-bg`      | subtle neutral tint                                             | Fill for `surfaceTone="neutral"`                      |
| `--ngx-signal-form-fieldset-info-surface-bg`         | subtle info tint                                                | Fill for `surfaceTone="info"`                         |
| `--ngx-signal-form-fieldset-success-surface-bg`      | subtle success tint                                             | Fill for `surfaceTone="success"`                      |
| `--ngx-signal-form-fieldset-warning-surface-base-bg` | `var(--ngx-signal-form-fieldset-notification-warning-bg)`       | Fill for `surfaceTone="warning"`                      |
| `--ngx-signal-form-fieldset-danger-surface-bg`       | `var(--ngx-signal-form-fieldset-notification-error-bg)`         | Fill for `surfaceTone="danger"`                       |

### Fieldset legend

| Property                                               | Default                                 | Description                                   |
| :----------------------------------------------------- | :-------------------------------------- | :-------------------------------------------- |
| `--ngx-signal-form-fieldset-legend-color`              | `var(--ngx-signal-form-fieldset-color)` | Default legend color                          |
| `--ngx-signal-form-fieldset-legend-font-size`          | `0.875rem`                              | Legend font size                              |
| `--ngx-signal-form-fieldset-legend-font-family`        | `inherit`                               | Legend font family                            |
| `--ngx-signal-form-fieldset-legend-line-height`        | `1.25rem`                               | Legend line height                            |
| `--ngx-signal-form-fieldset-legend-font-weight`        | `500`                                   | Legend font weight                            |
| `--ngx-signal-form-fieldset-legend-letter-spacing`     | `0`                                     | Legend letter spacing                         |
| `--ngx-signal-form-fieldset-legend-padding`            | `0 0.375rem`                            | Padding around the projected `<legend>`       |
| `--ngx-signal-form-fieldset-legend-bg`                 | `transparent`                           | Legend background                             |
| `--ngx-signal-form-fieldset-legend-border-radius`      | `0.25rem`                               | Legend background radius                      |
| `--ngx-signal-form-fieldset-legend-inset-inline-start` | `0.5rem`                                | Start-edge inset for the projected `<legend>` |

### Fieldset validation states

Validation tinting is opt-in via `validationSurface="always"` (default is `'never'`). On a tinted danger surface in light mode, the fieldset automatically switches its fallback text tones darker so labels and messages stay above 4.5:1 contrast; explicit public color tokens still win.

| Property                                          | Default                                                | Description                                             |
| :------------------------------------------------ | :----------------------------------------------------- | :------------------------------------------------------ |
| `--ngx-signal-form-fieldset-invalid-border-color` | `light-dark(#db1818, #fca5a5)`                         | Border color when errors show                           |
| `--ngx-signal-form-fieldset-warning-border-color` | `light-dark(#a16207, #fcd34d)`                         | Border color when warnings show                         |
| `--ngx-signal-form-fieldset-invalid-bg`           | `light-dark(#fbdddd, rgb(127 29 29 / 0.45))`           | Background when the invalid tint is active              |
| `--ngx-signal-form-fieldset-warning-bg`           | unset (uses per-layer warning default)                 | Overrides both warning surface and message background   |
| `--ngx-signal-form-fieldset-warning-surface-bg`   | `var(--ngx-signal-form-fieldset-warning-bg)`           | Background when the warning tint is active              |
| `--ngx-signal-form-fieldset-invalid-legend-color` | `var(--ngx-signal-form-fieldset-invalid-border-color)` | Legend color in error state (darker on tinted danger)   |
| `--ngx-signal-form-fieldset-warning-legend-color` | `var(--ngx-signal-form-fieldset-warning-border-color)` | Legend color in warning state (darker on tinted danger) |
| `--ngx-signal-form-fieldset-invalid-legend-bg`    | `var(--ngx-signal-form-fieldset-legend-bg)`            | Optional legend background in error state               |
| `--ngx-signal-form-fieldset-warning-legend-bg`    | `var(--ngx-signal-form-fieldset-legend-bg)`            | Optional legend background in warning state             |

### Fieldset messages and notification cards

The warning border and background tokens affect both the fieldset and its plain warning message. The warning surface falls back to the notification background when neither warning background token is set. If you leave `--ngx-signal-form-fieldset-warning-border-color` unset, the fieldset uses its warning palette and the message uses `--ngx-signal-form-warning-border-color` (transparent by default). Set `--ngx-signal-form-fieldset-message-border-width` above zero to show message borders.

Use these tokens to style grouped messages separately from per-field errors. The fieldset passes them to its own `ngx-form-field-error`. Notification backgrounds and borders use the matching error or warning panel token if you set it and leave the fieldset notification token unset. The table shows the defaults when neither is set.

The error and warning color, background, border color and animation tokens also reach a fieldset message when you leave the fieldset token unset. The error padding, border width, border radius, inline and panel message spacing, and list tokens do not. A fieldset message uses the fieldset value for them. Set the matching `--ngx-signal-form-fieldset-message-*` token. For the list style and indent of notification cards, set `--ngx-signal-form-fieldset-notification-list-style` and `--ngx-signal-form-fieldset-notification-list-padding-inline-start`.

| Property                                                            | Default                                                     | Description                                    |
| :------------------------------------------------------------------ | :---------------------------------------------------------- | :--------------------------------------------- |
| `--ngx-signal-form-fieldset-message-margin-top`                     | `var(--ngx-signal-form-fieldset-gap)`                       | Top margin above the message slot              |
| `--ngx-signal-form-fieldset-message-margin-bottom`                  | `var(--ngx-signal-form-fieldset-gap)`                       | Bottom margin below the message slot           |
| `--ngx-signal-form-fieldset-message-inset-inline-start`             | `0`                                                         | Start inset for plain grouped messages         |
| `--ngx-signal-form-fieldset-message-inset-inline-end`               | `0`                                                         | End inset for plain grouped messages           |
| `--ngx-signal-form-fieldset-message-padding`                        | `0`                                                         | Padding for plain grouped messages             |
| `--ngx-signal-form-fieldset-message-padding-inline-start`           | `var(--ngx-signal-form-feedback-padding-horizontal)`        | Start padding for plain grouped messages       |
| `--ngx-signal-form-fieldset-message-padding-inline-end`             | `var(--ngx-signal-form-feedback-padding-horizontal)`        | End padding for plain grouped messages         |
| `--ngx-signal-form-fieldset-message-border-width`                   | `0`                                                         | Border width for plain grouped messages        |
| `--ngx-signal-form-fieldset-message-border-radius`                  | `0`                                                         | Border radius for plain grouped messages       |
| `--ngx-signal-form-fieldset-message-spacing`                        | `0.25rem`                                                   | Gap between grouped messages                   |
| `--ngx-signal-form-fieldset-message-list-style`                     | `var(--ngx-signal-form-feedback-list-style)`                | `list-style` shorthand for plain grouped lists |
| `--ngx-signal-form-fieldset-message-list-padding-inline-start`      | `var(--ngx-signal-form-feedback-list-indent)`               | List indent for plain grouped lists            |
| `--ngx-signal-form-fieldset-message-animation`                      | `var(--ngx-signal-form-error-animation)`                    | Custom global `animation` shorthand, or `none` |
| `--ngx-signal-form-fieldset-error-color`                            | `var(--ngx-signal-form-error-color)`                        | Plain grouped error text color                 |
| `--ngx-signal-form-fieldset-error-bg`                               | `var(--ngx-signal-form-error-bg)`                           | Plain grouped error background                 |
| `--ngx-signal-form-fieldset-error-border-color`                     | `var(--ngx-signal-form-error-border-color)`                 | Plain grouped error border color               |
| `--ngx-signal-form-fieldset-warning-color`                          | `var(--ngx-signal-form-warning-color)`                      | Plain grouped warning text color               |
| `--ngx-signal-form-fieldset-notification-inset-inline-start`        | `0`                                                         | Start inset for notification cards             |
| `--ngx-signal-form-fieldset-notification-inset-inline-end`          | `0`                                                         | End inset for notification cards               |
| `--ngx-signal-form-fieldset-notification-list-style`                | `var(--ngx-signal-form-feedback-list-style)`                | `list-style` shorthand for notification cards  |
| `--ngx-signal-form-fieldset-notification-list-padding-inline-start` | `var(--ngx-signal-form-feedback-list-indent)`               | List indent for notification cards             |
| `--ngx-signal-form-fieldset-notification-error-bg`                  | `light-dark(#fdebeb, rgb(127 29 29 / 0.32))`                | Notification card error background             |
| `--ngx-signal-form-fieldset-notification-error-border-color`        | `light-dark(rgb(219 24 24 / 0.18), rgb(252 165 165 / 0.3))` | Notification card error border color           |
| `--ngx-signal-form-fieldset-notification-warning-bg`                | `light-dark(#fff6e8, rgb(120 53 15 / 0.28))`                | Notification card warning background           |
| `--ngx-signal-form-fieldset-notification-warning-border-color`      | `light-dark(rgb(161 98 7 / 0.2), rgb(252 211 77 / 0.3))`    | Notification card warning border color         |

Notification card text colors follow `--ngx-signal-form-error-panel-color` and `--ngx-signal-form-warning-panel-color`.

## Assistive components

These components live in `@ngx-signal-forms/toolkit/assistive` and inherit from the [shared feedback tokens](#shared-feedback-tokens).

### Error and warning messages

**Component:** `ngx-form-field-error` (`presentation="inline"`, default)

| Property                                            | Default                                       | Description                                    |
| :-------------------------------------------------- | :-------------------------------------------- | :--------------------------------------------- |
| `--ngx-signal-form-error-color`                     | `light-dark(#db1818, #fca5a5)`                | Error text color                               |
| `--ngx-signal-form-error-bg`                        | `transparent`                                 | Error background color                         |
| `--ngx-signal-form-error-border-color`              | `transparent`                                 | Error border color                             |
| `--ngx-signal-form-warning-color`                   | `light-dark(#a16207, #fcd34d)`                | Warning text color                             |
| `--ngx-signal-form-warning-bg`                      | `transparent`                                 | Warning background color                       |
| `--ngx-signal-form-warning-border-color`            | `transparent`                                 | Warning border color                           |
| `--ngx-signal-form-error-font-size`                 | `var(--ngx-signal-form-feedback-font-size)`   | Text size                                      |
| `--ngx-signal-form-error-line-height`               | `var(--ngx-signal-form-feedback-line-height)` | Line height                                    |
| `--ngx-signal-form-error-margin-top`                | `0`                                           | Space above the message block                  |
| `--ngx-signal-form-error-message-spacing`           | `0.25rem`                                     | Space between multiple messages                |
| `--ngx-signal-form-error-border-width`              | `0`                                           | Border width                                   |
| `--ngx-signal-form-error-border-radius`             | `0`                                           | Border radius                                  |
| `--ngx-signal-form-error-padding`                   | `0`                                           | Vertical padding in inline mode                |
| `--ngx-signal-form-error-padding-inline-start`      | `0`                                           | Start padding for inline errors and warnings   |
| `--ngx-signal-form-error-padding-inline-end`        | `0`                                           | End padding for inline errors and warnings     |
| `--ngx-signal-form-error-animation`                 | unset (built-in 180ms slide-in)               | Custom global `animation` shorthand, or `none` |
| `--ngx-signal-form-error-list-style`                | `var(--ngx-signal-form-feedback-list-style)`  | `list-style` shorthand for bulleted lists      |
| `--ngx-signal-form-error-list-padding-inline-start` | `var(--ngx-signal-form-feedback-list-indent)` | Indent for bulleted lists                      |
| `--ngx-signal-form-error-icon`                      | `none`                                        | CSS `content` for a visible `::before` icon    |
| `--ngx-signal-form-warning-icon`                    | `none`                                        | CSS `content` for a visible `::before` icon    |

Notes:

- **Custom entry animation.** Because the built-in keyframes are encapsulated in the component, a custom `--ngx-signal-form-error-animation` value must reference keyframes defined in a global stylesheet. Set `none` to disable entry motion. Under `prefers-reduced-motion: reduce`, messages fade in without moving.
- **Non-color cues.** Screen readers receive a visually hidden "Error:" or "Warning:" prefix (`errorPrefixText` / `warningPrefixText` in config). To add a decorative visual icon without doubling the announcement, include empty alt text in your value: `--ngx-signal-form-error-icon: '!' / '';`. See [Errors and warnings without color](/packages/toolkit/assistive/README#errors-and-warnings-without-color).
- **Inline horizontal padding.** `presentation="inline"` uses contextual start and end padding. Checkbox and switch rows align messages with their label by default. The two inline padding tokens override that default when you set them on the form, the wrapper or `ngx-form-field-error`. A fieldset message uses the [fieldset message tokens](#fieldset-messages-and-notification-cards) instead. `--ngx-signal-form-error-padding` adds vertical padding in inline mode.

### Grouped panel feedback

**Component:** `ngx-form-field-error` with `presentation="panel"`

Panel tokens apply only when `presentation="panel"`. Title tokens apply to both `inline` and `panel`.

| Property                                        | Default                                                                           | Description                                     |
| :---------------------------------------------- | :-------------------------------------------------------------------------------- | :---------------------------------------------- |
| `--ngx-signal-form-error-panel-padding`         | `1rem`                                                                            | Inner card padding (CSS shorthand)              |
| `--ngx-signal-form-error-panel-border-width`    | `1px`                                                                             | Card border width                               |
| `--ngx-signal-form-error-panel-border-radius`   | `0.5rem`                                                                          | Card corner radius                              |
| `--ngx-signal-form-error-panel-font-size`       | `0.875rem`                                                                        | Panel message font size                         |
| `--ngx-signal-form-error-panel-line-height`     | `1.25rem`                                                                         | Panel message line height                       |
| `--ngx-signal-form-error-panel-message-spacing` | `0.25rem`                                                                         | Gap between panel messages                      |
| `--ngx-signal-form-error-panel-bg`              | `light-dark(#fdebeb, rgb(127 29 29 / 0.32))`                                      | Error card background                           |
| `--ngx-signal-form-error-panel-color`           | `light-dark(#b91c1c, #fca5a5)`                                                    | Error card text color                           |
| `--ngx-signal-form-error-panel-border-color`    | `color-mix(in srgb, var(--ngx-signal-form-error-panel-color) 50%, transparent)`   | Error card border color                         |
| `--ngx-signal-form-warning-panel-bg`            | `light-dark(color-mix(in srgb, #a16207 10%, white), rgb(120 53 15 / 0.28))`       | Warning card background                         |
| `--ngx-signal-form-warning-panel-color`         | `light-dark(#92400e, #fcd34d)`                                                    | Warning card text color                         |
| `--ngx-signal-form-warning-panel-border-color`  | `color-mix(in srgb, var(--ngx-signal-form-warning-panel-color) 50%, transparent)` | Warning card border color                       |
| `--ngx-signal-form-error-title-color`           | `currentColor`                                                                    | Optional title color (both presentations)       |
| `--ngx-signal-form-error-title-font-size`       | `1rem`                                                                            | Optional title font size (both presentations)   |
| `--ngx-signal-form-error-title-line-height`     | `1.5rem`                                                                          | Optional title line height (both presentations) |
| `--ngx-signal-form-error-title-font-weight`     | `500`                                                                             | Optional title font weight (both presentations) |

List style and list indent come from `--ngx-signal-form-error-list-style` and `--ngx-signal-form-error-list-padding-inline-start`.

### Hints

Hints stay visible alongside errors by default (WCAG 2.2 SC 3.3.2). Set `hideHintOnError` on the wrapper or in `provideNgxSignalFormsConfig()` to hide the hint while an error or warning is visible. Screen readers still hear the hint through `aria-describedby`.

The wrapper sets `--ngx-form-field-hint-display` to `none` while it hides the hint. Custom content inside the wrapper but outside the hint slot can read this value to follow the same timing.

```css
.checkout .custom-hint {
  display: var(--ngx-form-field-hint-display, block);
}
```

**Component:** `ngx-form-field-hint`

| Property                                     | Default                                                         | Description                    |
| :------------------------------------------- | :-------------------------------------------------------------- | :----------------------------- |
| `--ngx-form-field-hint-color`                | `light-dark(rgba(50, 65, 85, 0.75), rgba(249, 250, 251, 0.75))` | Hint text color                |
| `--ngx-form-field-hint-font-size`            | `var(--ngx-signal-form-feedback-font-size)`                     | Text size                      |
| `--ngx-form-field-hint-line-height`          | `var(--ngx-signal-form-feedback-line-height)`                   | Line height                    |
| `--ngx-form-field-hint-align`                | `start`                                                         | Text alignment (`start`/`end`) |
| `--ngx-form-field-hint-padding-inline-start` | `0`                                                             | Start-edge padding             |
| `--ngx-form-field-hint-padding-inline-end`   | `0`                                                             | End-edge padding               |

In a checkbox row, both hint paddings default to the row padding. In a switch row, the start padding defaults to the row padding and the end padding stays `0`. A value that you set on the wrapper or an ancestor wins. While a character count shares the row, the wrapper sets `--ngx-form-field-hint-align` to `start`, so the hint and the count do not both sit at the end. Set `position="end"` on a hint to align it to the end anyway.

### Error summary

**Component:** `ngx-form-field-error-summary`

| Property                                   | Default                        | Description                                                   |
| :----------------------------------------- | :----------------------------- | :------------------------------------------------------------ |
| `--ngx-error-summary-border-color`         | `light-dark(#dc2626, #f87171)` | Card border color                                             |
| `--ngx-error-summary-bg`                   | `light-dark(#fef2f2, #450a0a)` | Card background color                                         |
| `--ngx-error-summary-label-color`          | `light-dark(#991b1b, #fecaca)` | Heading text color                                            |
| `--ngx-error-summary-link-color`           | `light-dark(#b91c1c, #fca5a5)` | Entry button text color                                       |
| `--ngx-error-summary-link-hover-color`     | `light-dark(#991b1b, #fecaca)` | Entry button hover color                                      |
| `--ngx-error-summary-link-min-target-size` | `1.5rem`                       | Minimum block and inline target size (24px WCAG 2.2 SC 2.5.8) |
| `--ngx-error-summary-link-padding-inline`  | `0.25rem`                      | Horizontal padding on each entry button                       |
| `--ngx-error-summary-focus-color`          | `light-dark(#2563eb, #60a5fa)` | `:focus-visible` outline color on entry buttons               |

### Character count

**Component:** `ngx-form-field-character-count` (host attribute: `data-limit-state`)

| Property                                           | Default                                                                    | Description                               |
| :------------------------------------------------- | :------------------------------------------------------------------------- | :---------------------------------------- |
| `--ngx-form-field-char-count-font-size`            | `var(--ngx-signal-form-feedback-font-size)`                                | Text size                                 |
| `--ngx-form-field-char-count-line-height`          | `1.25`                                                                     | Line height                               |
| `--ngx-form-field-char-count-color-ok`             | `light-dark(rgba(50, 65, 85, 0.75), rgba(249, 250, 251, 0.75))`            | Neutral state color                       |
| `--ngx-form-field-char-count-color-warning`        | `light-dark(#a16207, #fcd34d)`                                             | Warning threshold color                   |
| `--ngx-form-field-char-count-color-danger`         | `light-dark(#db1818, #fca5a5)`                                             | Danger threshold color                    |
| `--ngx-form-field-char-count-color-exceeded`       | `light-dark(#991b1b, #f87171)`                                             | Exceeded color (over 100%)                |
| `--ngx-form-field-char-count-weight-exceeded`      | `600`                                                                      | Font weight when exceeded                 |
| `--ngx-form-field-char-count-padding-inline-start` | `var(--ngx-signal-form-feedback-padding-horizontal)` (`0` standalone)      | Start-edge padding                        |
| `--ngx-form-field-char-count-padding-inline-end`   | `var(--ngx-signal-form-feedback-padding-horizontal)` (`0.5rem` standalone) | End-edge padding                          |
| `--ngx-form-field-char-count-warning-threshold`    | `80`                                                                       | Warning percentage (plain number, no `%`) |
| `--ngx-form-field-char-count-danger-threshold`     | `95`                                                                       | Danger percentage (plain number, no `%`)  |

Color thresholds are CSS-only. `[liveAnnounce]` always announces at the built-in 80% and 95% transitions.

### Marking legend

**Component:** `ngx-form-marking-legend`

| Property                              | Default                                                         | Description                              |
| :------------------------------------ | :-------------------------------------------------------------- | :--------------------------------------- |
| `--ngx-form-marking-legend-font-size` | `0.875rem`                                                      | Legend font size                         |
| `--ngx-form-marking-legend-color`     | `light-dark(rgba(50, 65, 85, 0.85), rgba(249, 250, 251, 0.85))` | Legend text color (keep 4.5:1+ contrast) |

Configure which marker text shows through `showMarkerWhen`, `requiredMarker`, and `optionalMarker` in config or component inputs. See [NgxFormMarkingLegend](/packages/toolkit/assistive/README#ngxformmarkinglegend).

## Recipes

### Map Bootstrap or Tailwind tokens

For Bootstrap, use the body palette on the wrapper.

```css
ngx-form-field-wrapper {
  --ngx-form-field-color-primary: var(--bs-primary, #0d6efd);
  /* Keep enabled borders >= 3:1 against the surface and page (--bs-border-color is ~1.3:1 on white) */
  --ngx-form-field-color-border: var(--bs-secondary-color, #6c757d);
  --ngx-form-field-color-text: var(--bs-body-color, #212529);
  --ngx-form-field-color-surface: var(--bs-body-bg, #ffffff);

  --ngx-signal-form-feedback-font-size: 0.875rem;
  --ngx-signal-form-error-margin-top: 0.25rem;
}
```

For Tailwind CSS 4, map the theme variables your app includes. The fallback values also work when Tailwind omits an unused variable.

```css
ngx-form-field-wrapper {
  --ngx-form-field-radius: var(--radius-md, 0.375rem);
  --ngx-signal-form-feedback-font-size: var(--text-sm, 0.875rem);
}
```

See [CSS framework integration](/docs/CSS_FRAMEWORK_INTEGRATION) for Bootstrap, Tailwind, and Angular Material patterns.

### Side-by-side fieldset controls

```css
ngx-form-fieldset {
  --ngx-signal-form-fieldset-direction: row;
}
```

### Opt-in valid border

```css
ngx-form-field-wrapper {
  --ngx-form-field-valid-border-color: light-dark(#15803d, #4ade80);
}
```

Pair the border color with text or an icon when success must be communicated without relying on color alone.

### Field-shaped autocomplete and combobox adapters

In standard and outline fields, a custom control with `role="combobox"` or `ngxSignalFormControl="input-like"` gets the wrapper's border, padding, and input typography automatically. Follow these ownership boundaries when adding affixes or a popup:

1. **Shell padding.** Let the wrapper own the outer border and `--ngx-form-field-padding-*`. Use `font: inherit` and `line-height: inherit` on the trigger so wrapper typography tokens apply.
2. **Double-padding escape hatch.** If a third-party trigger cannot have its padding stripped, set `--ngx-form-field-padding-horizontal: 0` on a class-scoped wrapper and match the inset inside the adapter.
3. **Affixes.** Project icons or clear buttons into `[prefix]` and `[suffix]`, and tune spacing between siblings with `--ngx-form-field-prefix-gap` / `--ngx-form-field-suffix-gap`.
4. **Popup positioning.** The wrapper's content shell is `position: relative`. Position an open listbox in the default slot with `inset-inline-start: -1px` to align with the outer 1px border (works in LTR and RTL).
5. **Widget-shaped controls.** Controls that draw their own chrome (sliders, calendars, star ratings) should use `appearance="plain"` instead.

See the [custom controls guide](/docs/CUSTOM_CONTROLS#field-shaped-vs-widget-shaped-custom-controls) and the [custom controls demo](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/apps/demo/src/app/04-form-field-wrapper/custom-controls/README.md).

## Browser support

The toolkit ships native CSS without Sass. The effective browser floor is **Chrome 123, Edge 123, Safari 17.5, and Firefox 121**:

| Feature                                                          | Chrome | Edge | Safari | Firefox |
| :--------------------------------------------------------------- | :----- | :--- | :----- | :------ |
| CSS custom properties                                            | 49     | 15   | 9.1    | 31      |
| `:has(...)` (outline, labelless, focus, disabled, and row rules) | 105    | 105  | 15.4   | 121     |
| `@container` size queries (narrow horizontal stacking)           | 105    | 105  | 16     | 110     |
| `@container style(...)` (optional empty assistive row collapse)  | 111    | 111  | 18     | 151     |
| `@property` (opacity tokens)                                     | 85     | 85   | 15.4   | 128     |
| `color-mix()`                                                    | 111    | 111  | 16.2   | 113     |
| Native CSS nesting (complete, including nested type selectors)   | 120    | 120  | 17.2   | 117     |
| `light-dark()` (color defaults)                                  | 123    | 123  | 17.5   | 120     |

Older browsers ignore `light-dark()`, so default colors resolve as unset. On Firefox 121–127 (before `@property` landed in 128), opacity custom properties remain untyped CSS variables and still resolve cleanly when valid `<percentage>` values are provided. `@container style(...)` only powers the opt-in `--ngx-form-field-assistive-empty-behavior: collapse` mode; browsers without it keep the default reserved height. Media queries for `prefers-reduced-motion`, `prefers-contrast: more`, and `forced-colors: active` apply only where supported.

## For maintainers

Some private tokens cross entry points: a `form-field/` stylesheet sets them on an ancestor, and an `assistive/` component reads them through inheritance. Each reader checks its public token first, so a consumer value still wins. Keep the names stable across these files, or the default is lost without an error.

| Private token                          | Set in                                                       | Read in                                                                                    |
| :------------------------------------- | :----------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| `--_field-feedback-padding-horizontal` | `form-field-wrapper.css`, `form-field-wrapper.selection.css` | `assistive/character-count.ts`                                                             |
| `--_field-hint-padding-inline-start`   | `form-field-wrapper.selection.css`                           | `assistive/hint.ts`                                                                        |
| `--_field-hint-padding-inline-end`     | `form-field-wrapper.selection.css`                           | `assistive/hint.ts`                                                                        |
| `--_field-error-padding-inline-start`  | `form-field-wrapper.selection.css`                           | `assistive/form-field-error.css`                                                           |
| `--_field-error-padding-inline-end`    | `form-field-wrapper.selection.css`                           | `assistive/form-field-error.css`                                                           |
| `--_field-hint-color`                  | `form-field-wrapper.selection.css`                           | `assistive/hint.ts`                                                                        |
| `--_fieldset-message-animation`        | `form-fieldset.css`, on the message slot only                | `assistive/form-field-error.css`                                                           |
| `--_tinted-surface-clr-danger`         | `form-fieldset.css`                                          | `assistive/form-field-error.css`, `assistive/character-count.ts`, `form-field-wrapper.css` |
| `--_tinted-surface-clr-warning`        | `form-fieldset.css`                                          | `assistive/form-field-error.css`, `assistive/character-count.ts`, `form-field-wrapper.css` |
| `--_tinted-surface-clr-text-secondary` | `form-fieldset.css`                                          | `assistive/hint.ts`, `assistive/character-count.ts`, `form-field-wrapper.css`              |

`css-tokens.json` shows a reference to one of these tokens as `var(--_name, fallback)`, because the reading component does not declare it.
