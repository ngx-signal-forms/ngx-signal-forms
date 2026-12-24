# Demo design rules

These rules keep the demo calm and consistent. The form is the hero. The chrome stays quiet.

The tokens live in `src/styles.scss` (`@theme` and `.dark`). The app-chrome tokens are in their own `@theme static` block, because Tailwind does not scan component SCSS and would drop them. Use a token, not a raw hex value. If a token is missing, add it there first.

## Principles

- Use one accent: the brand indigo-to-violet.
- Contrast must pass WCAG 2.2 AA in light **and** dark mode. Measure both before you merge.
- Build every state: hover, pressed, keyboard focus, disabled, loading, empty, error and success.
- Keep one main (primary) button per page.

## Color

| Token                                                 | Light                   | Dark                    | Use                                      |
| ----------------------------------------------------- | ----------------------- | ----------------------- | ---------------------------------------- |
| `--color-bg`                                          | gray-50                 | gray-900                | Page background                          |
| `--color-bg-elevated`                                 | white                   | gray-800                | Cards, inputs, panels                    |
| `--color-text`                                        | gray-900                | gray-100                | Body text                                |
| `--color-text-muted`                                  | gray-600                | gray-400                | Hints, captions, secondary text          |
| `--color-placeholder`                                 | gray-500                | gray-400                | Input placeholders                       |
| `--color-border`                                      | gray-200                | gray-700                | Borders, dividers                        |
| `--color-border-focus`                                | indigo-600              | violet-400              | Focus outlines                           |
| `--color-brand-strong`                                | indigo-600              | —                       | Brand text and links                     |
| `--gradient-brand`                                    | indigo-600 → violet-600 | same                    | Primary button fill (white text ≥ 5.7:1) |
| `--gradient-brand-text`                               | indigo-600 → violet-600 | indigo-400 → violet-300 | Logo and page title only                 |
| `--color-error` / `-soft` / `-border`                 | red-700 on `#fdebeb`    | red-300 on red-900/20   | Error text, alert surface and border     |
| `--color-success`, `--color-warning`, `--color-info`  | 700 shades              | 300 shades              | Status text                              |
| `--color-success-soft`, `-warning-soft`, `-info-soft` | 50 or 100 shades        | 900 shades at 20–30%    | Status surface, under its status text    |
| `--color-success-border`                              | green-300               | green-300 at 40%        | Border of a success message              |
| `--color-info-border`                                 | blue-200                | blue-300 at 35%         | Border of an info note                   |
| `--color-success-fill`                                | green-700               | same                    | Fill under white text                    |

### App chrome

The shell, nav tree, right rail and segmented toggles use the gray family, like the page tokens above. Each token has a light and a dark value, so a component needs no `.dark` rule for its colors.

| Token                                      | Light                     | Dark                          | Use                                    |
| ------------------------------------------ | ------------------------- | ----------------------------- | -------------------------------------- |
| `--color-bg-chrome`                        | white                     | gray-900                      | Nav, mobile bar, rail                  |
| `--color-surface-hover`                    | gray-100                  | gray-800                      | Hover fill, count pill                 |
| `--color-border-strong`                    | gray-300                  | gray-600                      | Hover border                           |
| `--color-icon-muted`                       | gray-400                  | gray-500                      | Chevrons and decorative glyphs only    |
| `--color-accent` / `-text` / `-soft`       | indigo-500 / 700 / 50     | indigo-400 / 200 / 900 at 32% | Active nav item: border, text, fill    |
| `--color-accent-border`                    | indigo-500 at 20%         | indigo-400 at 25%             | Panel borders and dividers             |
| `--color-link` / `-hover`                  | indigo-600 / 800          | violet-300 / indigo-50        | Links in the chrome                    |
| `--color-selected` / `--color-on-selected` | `#e8f4fb` / `#005d96`     | gray-700 / blue-300           | Selected option of a segmented toggle  |
| `--color-on-brand`, `--color-brand-deep`   | white, indigo-700         | same                          | Text on, and end stop of, a brand fill |
| `--color-warning-border`                   | amber-500 at 38%          | amber-400 at 34%              | Dashed warning divider                 |
| `--color-backdrop`, `--color-shadow`       | gray-900 at 40%, gray-900 | same, black                   | Modal scrim; mix into shadows          |

### Custom controls

The switch, the star rating and the datepicker sit inside a toolkit field, so their accent is the toolkit's blue and not the brand indigo.

| Token                     | Light     | Dark      | Use                                         |
| ------------------------- | --------- | --------- | ------------------------------------------- |
| `--color-control`         | `#007bc7` | blue-400  | Focus outline, border of today's date       |
| `--color-control-fill`    | `#007bc7` | same      | Fill under white: switch on, selected day   |
| `--color-control-off`     | gray-500  | same      | Switch track when off, under the white knob |
| `--color-control-border`  | gray-500  | gray-400  | Input and button borders, empty stars (3:1) |
| `--color-control-invalid` | `#db1818` | red-300   | Border of an invalid control                |
| `--color-rating`          | amber-600 | amber-400 | Filled stars                                |

### Color rules

- Use the gradient only on the logo, the page title and the primary button. Use solid colors for everything else.
- In dark mode, use gray-400 or lighter for muted text. gray-500 fails on gray-900.
- On a status surface, write a short message in its status color and a longer note in `--color-text`.
- Don't use `#db1818` as text on `#fdebeb` (4.39:1). Use `--color-error`.

## Type

The font is Inter (`@fontsource-variable/inter`), with a system-ui fallback.

| Role                    | Size    | Token                  | Weight  |
| ----------------------- | ------- | ---------------------- | ------- |
| Page title (h1)         | 24–30px | `--text-title` (fluid) | 700     |
| Section (h2)            | 20px    | `--text-xl`            | 600     |
| Card title (h3)         | 18px    | `--text-lg`            | 600     |
| Body, inputs, buttons   | 16px    | `--text-base`          | 400/500 |
| Labels, hints, nav, UI  | 14px    | `--text-sm`            | 500/400 |
| Caption, badge, eyebrow | 12px    | `--text-xs`            | 600     |

- Use a step from this table: the Tailwind class (`text-sm`) in a template, the token (`var(--text-sm)`) in SCSS. Don't write a raw `font-size` for text. A glyph that is not text, such as the rating star, sets its own size. No text is smaller than 12px.
- Only the page title is fluid. Body text, labels and inputs keep one size at every width: the form is the hero, and an input below 16px makes iOS zoom in on focus.
- Don't change the toolkit's `--ngx-*` size tokens to make the demo fluid. The demo shows the toolkit's defaults.
- Heading levels go in order. Never skip a level to get a smaller size. Change the size with a class instead.
- Long API names in headings must wrap (`overflow-wrap: anywhere`). Headings use `text-balance`.
- Don't put emoji in headings or legends. An icon, when you need one, is a monochrome SVG in `currentColor`.

## Spacing

Use the 4px grid, with the Tailwind steps 1, 2, 3, 4, 6 and 8. Tailwind computes each step from `--spacing` (0.25rem).

Three spacings are fluid. Each is a token, and Tailwind builds utilities from it (`p-card`, `gap-section`, `mb-section`).

| Token               | Range   | Use                                    |
| ------------------- | ------- | -------------------------------------- |
| `--spacing-gutter`  | 16–40px | Page padding, left and right           |
| `--spacing-section` | 24–32px | Space under the page header, split gap |
| `--spacing-card`    | 16–24px | Card padding                           |

- Space between fields: 1rem to 1.5rem. Keep hints inside the field block.
- Space between sections inside a form: 1.5rem.

## Fluid sizes and containers

The main column is not as wide as the window: the nav and the rail take a changing share. So a page sizes itself against its container, not the viewport.

- `.shell__container` is the query container for every page. Each column of `ngx-split-layout` is a container too.
- In a page, use container variants (`@md:grid-cols-2`, `@lg:grid-cols-2`), not viewport variants (`md:`, `lg:`). A pair of fields then stacks when its own column is narrow.
- A fluid token is `clamp(min, rem + cqi, max)`. `cqi` is 1% of the container width. Keep the `rem` part, and keep the maximum below 2.5 times the minimum, so zoom to 200% still works (WCAG 1.4.4).
- To make a new fluid value, choose the size at a 320px and at a 640px container. The slope is `(max − min) / 3.2` in `cqi`, and the `rem` part is `min − slope × 3.2`, both in px.
- A container anchors its `position: fixed` children. Put an overlay in the top layer (`popover`, `<dialog>`), not in a fixed box inside a page.
- The shell breakpoints are in `rem` (56.25rem, 80rem), so they follow the user's text size like the Tailwind ones.

## Reflow and zoom

- Every route must fit a 320px viewport with no sideways scrolling (WCAG 1.4.10).
- Every route must fit 200% text at a 640px viewport. That equals 200% browser zoom on a 1280px window, which is what WCAG 1.4.4 tests.
- 200% text at 320px is not a WCAG requirement. Some wide examples, such as code and the debugger, don't fit it, and that is accepted.

## Radius and elevation

- Controls (inputs, buttons, badges): 6px (`rounded-md`).
- Cards and panels: 8–12px (`rounded-lg` / `rounded-xl`).
- Pills: full.
- Segmented toggles: 16px outer radius (`rounded-2xl`) and 12px option radius
  (`rounded-xl`). Use `corner-shape: squircle` directly on both. Bounded radii
  keep wrapped rows inside a calm rectangular border. Browsers without
  `corner-shape` support keep the rounded-corner fallback.
- Do not clip segmented toggles with `overflow: hidden`; focus outlines must
  stay visible.
- `shadow-sm` for cards and buttons. `shadow-lg` only for overlays (drawer, slide-over, pin).

## Example screens

Every example with a definition has two screens. The generic components in `src/app/example-screens/` render both, so an example supplies text and a form, not layout.

- **Header, both screens:** a left-aligned `h1`, links to the two screens styled as a segmented toggle, and one line that says what the example is for. The links take the full width in a narrow container.
- **Overview:** the reasons for the example with one primary button on the left, the toolkit features on the right. It has no controls panel and no pin.
- **Live example:** the guide, then the form beside the debugger. The guide is a `<details>` element. It starts open, and one stored choice applies to all examples.
- **Teaching text:** plain strings. Backticks mark code. Don't use `[innerHTML]`.

## Components

- **Buttons:** use `.btn-primary` or `.btn-secondary`. They are at least 44px tall. Don't define local `.btn-*` classes in a component.
- **Touch targets:** at least 44×44px for shell controls. Never smaller than 24×24px.
- **Form fields:** use the toolkit wrapper. Don't hard-code a required `*` in a label, because the wrapper adds it.
- **Lists:** every `@for` that a user can empty has an `@empty` block.
- **Deferred content:** every `@defer` has a `@placeholder` (with a fixed min-height, so the layout doesn't jump) and an `@error`.
- **Status messages:** keep the `role="status"` or `role="alert"` container in the DOM. Change only its content, so screen readers announce it.
- **Motion:** use native CSS and `animate.enter` / `animate.leave`. The global `prefers-reduced-motion` rule turns it off.
