# Demo end-to-end tests

Playwright tests for `apps/demo`.

## Test organization

- `ui/` tests the app shell and UI behavior (`example-screens.spec.ts`, `navigation.spec.ts`, `page-chrome-content.spec.ts`, `responsive.spec.ts`, `route-focus.spec.ts`).
- `forms/` tests toolkit behavior grouped by demo section (`01-getting-started/`, `02-toolkit-core/`, `03-headless/`, `04-form-field-wrapper/`, `05-advanced/`) plus `route-sweep.spec.ts`, which checks every demo route renders with no browser errors.
- `accessibility.spec.ts` runs the WCAG 2.2 AA route sweep against the a11y baseline. `demo-e2e:a11y` runs it, and `playwright.config.ts` excludes it from functional `e2e` runs.
- `fixtures/` holds shared ARIA selectors (`aria-selectors.ts`) and form validation helpers (`form-validation.fixture.ts`).
- `page-objects/` holds Page Object Model classes for demo examples.

## Run tests

```bash
# Functional specs (excludes accessibility.spec.ts)
pnpm nx run demo-e2e:e2e

# Toolkit form behavior only (forms/, excludes @layout)
pnpm nx run demo-e2e:e2e-toolkit

# Demo app UI only (ui/)
pnpm nx run demo-e2e:e2e-demo-app

# Layout-sensitive checks (ui/ and forms/ tests tagged @layout)
pnpm nx run demo-e2e:e2e-layout

# Production build and preview check
pnpm nx run demo-e2e:e2e-production

# WCAG 2.2 AA route sweep
pnpm nx run demo-e2e:a11y
```

Run a single spec or headed mode by forwarding arguments to Playwright:

```bash
pnpm nx run demo-e2e:e2e -- forms/02-toolkit-core/error-display-modes.spec.ts
pnpm nx run demo-e2e:e2e -- --headed
```

## Authoring conventions

- Import `test` from `@ngx-signal-forms/e2e-testing`. It fails on an uncaught page error, a `console.error` or a toolkit dev warning.
- If a message belongs to the case, expect it with the `expectConsole` fixture.
- Tag assertions on measured layout (sizes and positions) with `@layout` in the test title so `demo-e2e:e2e-toolkit` skips them during visual refactors. Screenshot specs are not tagged and run in every target.
- Keep `forms/` specs focused on toolkit behavior (validation, submission, ARIA, debugger state, and display controls) rather than example overview copy.
- Keep `ui/` specs focused on app shell navigation, focus management, theme switching, and responsive layout.
