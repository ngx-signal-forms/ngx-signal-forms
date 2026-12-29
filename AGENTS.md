# Agent instructions

Load each file only when its trigger applies.

## Triggers

- **Prose, a commit type (`nx release` version bump), a new web platform API, or PR review judgement** -> read [`CODING_STANDARDS.md`](CODING_STANDARDS.md).
- **GitHub issues, PRs, security advisories, or bot reviews** -> read [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md).
- **Nx daemon sockets, worktrees, or browser specs, e2e and a11y outside the sandbox** -> read [`docs/agents/sandbox.md`](docs/agents/sandbox.md).
- **UI work in `apps/demo`** -> read [`apps/demo/DESIGN.md`](apps/demo/DESIGN.md) and [`PRODUCT.md`](PRODUCT.md). Keep demo styles out of the toolkit.
- **Nx skills (`nx-*`, `monitor-ci`, `link-workspace-packages`)** -> read [`.agents/overrides/nx.md`](.agents/overrides/nx.md) first; workspace overrides win.

## Commands

- Test: `pnpm nx run-many -t test --skip-nx-cache`.
- Browser specs: `pnpm nx run toolkit:test-browser --skip-nx-cache`. They work locally in a Claude Code session. Run the command alone in its own Bash call, without a `cd`, environment prefix, pipe or redirect.
- Lint: `pnpm nx run-many -t lint`.
- The checks that CI runs outside `nx affected`: `pnpm nx run workspace:verify`.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
