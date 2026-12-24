# Demo shared utilities

Internal components and route metadata shared by repository demos and `apps/demo-e2e`. This package is private to the workspace; keep consumer-facing APIs in `packages/toolkit`.

## Entry points

- `@ngx-signal-forms/demo-shared` exports the navigation categories, and the route paths of the examples that have no definition yet (`src/lib/routes.metadata.ts`). The full page list is in `apps/demo/src/app/examples/pages.ts`.
- `@ngx-signal-forms/demo-shared/ui` exports `AriaSelectComponent`, `AriaAutocompleteComponent`, and their option types (`src/lib/ui/`).

## Run commands

```bash
pnpm nx test demo-shared   # Vitest unit specs
pnpm nx build demo-shared  # TypeScript build
```
