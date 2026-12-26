---
title: 'Compatibility'
---

This document describes the compatibility contract for
`@ngx-signal-forms/toolkit`.

Per-version changes ship as [GitHub Releases](https://github.com/ngx-signal-forms/ngx-signal-forms/releases). The project keeps no separate `CHANGELOG.md`.

## Current package contract

- Package: `@ngx-signal-forms/toolkit`
- Current peer dependencies:
  - `@angular/common >=22.0.7 <23.0.0`
  - `@angular/core >=22.0.7 <23.0.0`
  - `@angular/forms >=22.0.7 <23.0.0`
  - `axe-core >=4.13.0 <5` (optional)
  - `vest >=6.3.0 <7.0.0` (optional)

## Angular compatibility

| Toolkit line | Angular range      | Status    | Notes                                                   |
| ------------ | ------------------ | --------- | ------------------------------------------------------- |
| `1.x`        | `>=22.0.7 <23.0.0` | Supported | Current peer dependency range for the published package |

The floor is `22.0.7` because earlier versions throw `NG0992` when the form root
has an async or schema validator, such as `validateVest()` or
`validateStandardSchema()`, and a child field has its own `validateAsync()`.

The `<23.0.0` ceiling is intentional. Even though Signal Forms is stable within
Angular 22, a new Angular **major** can still reshape the Signal Forms API, so the
toolkit validates each major before republishing rather than allowing it silently
through an open peer range.

## Angular Signal Forms status

Angular Signal Forms is **stable** as of Angular 22. Its core symbols carry
`@publicApi 22.0` and follow Angular's normal semver guarantees within the major.
Older posts may still call it "experimental", which reflected the pre-v22
preview rather than the shipped v22 API (`form()`, validators, `markAsTouched()`,
and `submit()`) that the toolkit builds on.

That means:

- Within `>=22.0.7 <23.0.0`, the upstream Signal Forms API is semver-protected;
  the toolkit relies on stable APIs such as `markAsTouched()` and `submit()`.
- A new Angular **major** can still change Signal Forms; toolkit releases treat
  such changes as compatibility constraints, even when the toolkit's own public
  API does not change.
- Consumers should run their own validation suite before adopting a new Angular
  **major**, but routine minors within v22 follow standard Angular stability
  expectations.

## Vest compatibility

The Vest adapter is optional and only required when importing
`@ngx-signal-forms/toolkit/vest`.

| Vest version     | Status      | Notes                                                                                                                                                                                                                                                              |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `<6.3.0`         | Unsupported | `vest` imports named exports from `vest-utils`/`vestjs-runtime` that later releases inside `vest`'s own declared dependency range removed (for example `vest-utils@2.0.17` drops the `tinyState` export `vest` `6.1.x`/`6.2.x` import); the package fails to load. |
| `>=6.3.0 <7.0.0` | Supported   | Compatible with Standard Schema.                                                                                                                                                                                                                                   |
| `>=7.0.0`        | Unsupported | Not yet validated; capped out of range.                                                                                                                                                                                                                            |

## Axe-core compatibility

The axe-core integration is optional and only required when importing
`@ngx-signal-forms/toolkit/testing`, which relies on the `wcag22aa` tag.

| axe-core version | Status      | Notes                                                                                                                                                                                                      |
| ---------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<4.13.0`        | Unsupported | Flags the toolkit's own a11y spec fixtures (for example `aria-prohibited-attr` for `aria-labelledby` on a role-less host); `4.13.0` is the first version that passes the toolkit's browser suite outright. |
| `>=4.13.0 <5`    | Supported   | Includes the `wcag22aa` rule set used by `/testing`.                                                                                                                                                       |
| `>=5.0.0`        | Unsupported | Not yet validated; capped out of range.                                                                                                                                                                    |

## Runtime and tooling baseline

The toolkit's `engines.node` is `^22.23.4 || ^24.22.1 || >=26.12.1`. The
22.x and 24.x floors are the first releases of their lines with the
[October 2026 security fixes](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases).
The 26.x floor is `26.12.1`. Use a current LTS patch release to get the
latest security fixes.
These floors are stricter than `@angular/core@22`'s own `engines` field.
Raising a floor to a Node security release ships as a patch, without a
migration guide, because the releases below the floor have known
vulnerabilities. Consumers should use an active LTS Node version compatible
with Angular 22 and their package manager/tooling stack.

| Use case                        | Version used in automation                                   |
| ------------------------------- | ------------------------------------------------------------ |
| Repository Node                 | [`.node-version`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/.node-version), currently `26.15.0` LTS |
| Workspace package manager       | `packageManager` in `package.json` (`pnpm`)                  |
| npm CLI for CI packaging checks | [`.npm-version`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/.npm-version), currently `12.2.3`        |
| npm CLI for Publish             | Node's bundled npm, currently `11.21.3`                      |

## Browser support

The toolkit targets the **last 2 major versions of the four main evergreen browsers**, matching Angular's own browser support policy. This is codified in [`.browserslistrc`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/.browserslistrc) at the repo root and consumed by ng-packagr (autoprefixer) during library builds.

| Browser | Support policy  | Minimum for default styles                                 |
| ------- | --------------- | ---------------------------------------------------------- |
| Chrome  | Last 2 versions | 123+ (`light-dark()` landed in Chrome 123)                 |
| Edge    | Last 2 versions | 123+ (same Chromium engine as Chrome)                      |
| Firefox | Last 2 versions | 121+ (`:has()` in 121; `@property` opacity tokens in 128+) |
| Safari  | Last 2 versions | 17.5+ (`light-dark()` landed in Safari 17.5)               |

These minimum versions cover the default styles. The optional `--ngx-form-field-assistive-empty-behavior: collapse` setting requires container style queries. Browsers without them keep the reserved space below the field. Older evergreen builds may render a flattened approximation: default colors resolve as if unset without `light-dark()`, and nested selectors, hover/invalid overrides, and the outline appearance degrade. See the [theming guide](/packages/toolkit/form-field/THEMING#browser-support) for the per-feature breakdown.

Toolkit browser specs and the main demo's functional end-to-end tests run in Chromium. CI runs demo accessibility scans in Chromium and Firefox (see [Accessibility](/ACCESSIBILITY#supported-environments)). Run `npx browserslist` in the repo root to see the current resolved browser list.

## For maintainers

A scheduled workflow (`.github/workflows/compat-matrix.yml`) tests the toolkit
against the lowest and highest version of each declared Node, Angular, and
peer-dependency range in 10 cells. It runs weekly, on `workflow_dispatch`, and
on pull requests that change `packages/toolkit/**`, the root `package.json`,
`pnpm-workspace.yaml`, `.node-version`, `tools/scripts/compat-matrix-override.mjs`, or the
workflow itself.

Each cell resolves its target floor or highest compatible version via `npm view`,
writes temporary overrides into `pnpm-workspace.yaml` with
[`compat-matrix-override.mjs`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/tools/scripts/compat-matrix-override.mjs),
and runs `toolkit:test` and `toolkit:test-browser`. Nothing is committed back
to the repository.

| Dimension | Versions tested                                                                    |
| --------- | ---------------------------------------------------------------------------------- |
| Node      | `22.23.4`, `24.22.1`, `26.12.1` (each declared `engines` floor), latest `26.x` LTS |
| Angular   | `22.0.7` (declared floor), latest `22.x`                                           |
| axe-core  | `4.13.0` (declared floor), latest `<5`                                             |
| vest      | `6.3.0` (declared floor), latest `<7.0.0`                                          |
