# Demo shared utilities

Internal components and route metadata shared by repository demos and `apps/demo-e2e`. This package is private to the workspace; keep consumer-facing APIs in `packages/toolkit`.

## Entry points

- `@ngx-signal-forms/demo-shared` exports route paths, categories, and page titles (`src/lib/routes.metadata.ts`).
- `@ngx-signal-forms/demo-shared/ui` exports `AriaSelectComponent`, `AriaAutocompleteComponent`, and their option types (`src/lib/ui/`).

## Run commands

```bash
pnpm nx test demo-shared   # Vitest unit specs
pnpm nx build demo-shared  # TypeScript build
```
