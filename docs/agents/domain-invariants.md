# Domain invariants

Implementation traps behind the terms in [GLOSSARY.md](../../GLOSSARY.md). Mechanically enforced rules (visibility seams, `instanceof` validation checks, root services, dark-mode triggers, `OnPush`, `Temporal.PlainDate`) live in `oxlint.config.mts` and `tools/oxlint/domain-invariants.mjs`.

## Validation and visibility

- Classify warnings per error with the `warn:` prefix on `kind`. A single field can carry both blocking errors and warnings, so a field-level severity flag cannot replace the prefix. Keep built-in error-kind handling exhaustive. Deduplicate 3-tier error message resolution through the private helper in `packages/toolkit/headless` ([ADR-0003](../decisions/0003-deduplicate-error-message-resolution.md)).
- Keep error and warning timing cascades separate ([ADR-0006](../decisions/0006-one-cascade-seam.md), [ADR-0007](../decisions/0007-warning-display-timing-cascade.md)). Resolve warning timing in order: explicit input, form `warningStrategy()`, `defaultWarningStrategy`, then `on-touch`. Gate warnings on warning presence, not Angular `invalid()`.
- A visible blocking error hides a warning on the same field, never on a sibling field. Aggregate surfaces gate warning presence during aggregation and must not pass one member's blocking error into the warning cascade. `createFieldPresentation()` passes visible blocking errors, not raw error timing, because raw timing can stay open on a warning-only field.
- Keep `showErrors` and `showWarnings` separate in fieldset and error-summary pipelines. Keep direct `errors()` reads distinct from aggregated `errorSummary()` reads and keep their focus-first-invalid policies distinct.

## Accessibility and ARIA

- Toolkit browser specs enforce WCAG 2.2 AA as a hard gate ([ADR-0004](../decisions/0004-wcag22-testing-strategy.md)). Demo apps track accepted axe violations in versioned `a11y-baseline.json` files; a new violation fails a pull request ([ADR-0013](../decisions/0013-block-pr-on-new-demo-a11y-violations.md)).
- `aria-describedby` must name only rendered message regions. Resolve each channel (hints, error visibility, warning visibility) independently: published `NgxFieldIdentity` wins, then per-form registry, then ambient form context ([ADR-0010](../decisions/0010-field-identity-shadows-registries-per-channel.md), [ADR-0011](../decisions/0011-field-identity-provider-host-directive.md)). A name-only identity leaves visibility to the registry; a `null` field name stays unresolved and never falls back to control id.
- Keep the two description orders separate ([ADR-0017](../decisions/0017-feedback-id-composition-stays-internal.md)): auto-ARIA orders authored ids, hints (including character-count limit), then visible error or warning; `createAriaDescribedByBridge` puts toolkit ids first, then registered ids.
- Keep hints visible while an error shows by default ([ADR-0015](../decisions/0015-hints-stay-visible-while-an-error-shows.md)).
- Keep visible character counts exposed to assistive technology unless a managed limit id is confirmed on the control.
- Keep control-kind inference separate from auto-ARIA eligibility ([ADR-0001](../decisions/0001-control-semantics-architecture.md)). In a selection group, the group owns ARIA state. Native checkboxes and radios opt into auto-ARIA explicitly; a checkbox with `role="switch"` is eligible automatically.
- When an error summary announces a submit, render revealed field errors in a non-live region while keeping the empty field alert mounted for later edits ([ADR-0012](../decisions/0012-error-summary-announces-alone.md)). Move content rather than toggling `role`.

## Styling ownership

- Public tokens (`--ngx-form-field-*`, `--ngx-signal-form-*`) and their defaults are public API. Name gap tokens after their layout area (such as `selection-group-gap`). Private `--_` tokens are internal.
- A selection row pairs one checkbox or switch with its label. Radios belong to a selection group whose wrapper owns group spacing; consumers own option-row spacing.
- Parent layouts own spacing between fields (`--ngx-form-field-margin` defaults to `0`).
- The horizontal form-field grid lives on its structural child (`display: contents` outside horizontal mode; grid with `container-type: inline-size` in horizontal mode), never on `:host`. A container size query cannot restyle its own container, and host containment breaks intrinsic sizing. The `20rem` stack threshold is a literal length because CSS size queries reject custom properties (see [the theming guide](../../packages/toolkit/form-field/THEMING.md)).

## Package boundaries, Vest, and demo routes

- `packages/toolkit/core` is a build-time-only entry point stripped from published exports. Public exports are enumerated by `packages/toolkit/index.ts`.
- A Vest suite receives the value at its bound path, and its field names are relative to that value ([ADR-0008](../decisions/0008-vest-suite-input-is-the-bound-path.md), [ADR-0009](../decisions/0009-vest-run-coordination-is-its-own-seam.md)). A non-matching first segment can name a virtual Vest field; per-field focus stays at the form root.
- Demo examples are definitions with an overview route and a live route ([ADR-0016](../decisions/0016-demo-examples-are-definitions-with-overview-and-live-routes.md)).
