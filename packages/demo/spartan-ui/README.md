# `ui-helm`

Vendored `@spartan-ng/helm` components for `apps/demo-spartan` (`checkbox`, `icon`, `input`, `label`, `select`, `utils`). They were generated from `@spartan-ng/cli` and live in this repository so `apps/demo-spartan` can own and adapt them locally.

## Intentional divergence from CLI output

The files under `packages/demo/spartan-ui/` are not byte-identical to stock Spartan CLI output. Differences fall into three categories:

- Form-state integration. `hlm-input` (`error: 'auto' | true`), `hlm-checkbox` (`_spartanInvalid` and `_errorStateClass`), and `hlm-select-trigger` (`afterEveryRender` layout-gated `aria-invalid` using `BrnFieldControl.spartanInvalid()`) wire these components to `ngx-signal-forms` field state. Regenerating from the CLI would drop this behavior.
- Restored upstream APIs. `forceInvalid` forwarding on `hlm-input` and `hlm-select-trigger`, `data-slot="input"` on `hlm-input`, and `hlm-select-scroll-up` / `hlm-select-scroll-down` match upstream Spartan where they do not conflict with form-state integration.
- Older Tailwind utility classes. Class strings predate upstream's `spartan-*` semantic class names and stay as-is because this workspace does not vendor Spartan's companion CSS layer.

## Updating from the Spartan CLI

Do not run `nx g @spartan-ng/cli:ui` and overwrite these files directly. Treat any regeneration as a three-way merge between upstream output, the current file, and the form-state integration above.

When proposing changes under `packages/demo/spartan-ui/`, note which category the change belongs to (form-state integration, upstream API alignment, or styling).

## Consumed in-tree only

`apps/demo-spartan` consumes this library directly from source through the `@spartan-ng/helm/*` path aliases in `tsconfig.base.json`. The `build` target (`@nx/angular:ng-packagr-lite`), `package.json` `dependencies`, and `ng-package.json` files are leftover CLI configuration. Revisit the executor (`@nx/angular:package`) and dependency declarations if this library is ever published.
