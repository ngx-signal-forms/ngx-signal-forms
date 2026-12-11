# Agent instructions

- Test: `pnpm nx run-many -t test --skip-nx-cache`.
- Browser specs: `pnpm nx run toolkit:test-browser --skip-nx-cache`.
- Lint: `pnpm nx run-many -t lint`.
- The checks that CI runs outside `nx affected`: `pnpm nx run workspace:verify`.
