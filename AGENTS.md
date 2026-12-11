# Agent instructions

Route to the matching source before you edit or review code. Load each file only when its trigger applies.

## Triggers

- **Toolkit consumer or `apps/demo*` changes** -> load [`.agents/skills/ngx-signal-forms/SKILL.md`](.agents/skills/ngx-signal-forms/SKILL.md). For Angular code, also load `angular-developer`; for HTML, CSS, or UI TypeScript, load `accessibility-a11y` (WCAG 2.2 AA).
- **Error or warning timing, `aria-describedby` order, `NgxFieldIdentity`, Vest bound paths, CSS tokens, or demo example routes** -> read [`GLOSSARY.md`](GLOSSARY.md), [`docs/agents/domain-invariants.md`](docs/agents/domain-invariants.md), and the linked [`docs/decisions/`](docs/decisions/) ADRs.
- **Prose, a commit type (`nx release` version bump), a new web platform API, or PR review judgement** -> read [`CODING_STANDARDS.md`](CODING_STANDARDS.md).
- **Removing or renaming a public export** -> update `tools/scripts/removed-symbols.json` per [`docs/CONTRIBUTING.md#removing-a-public-export`](docs/CONTRIBUTING.md#removing-a-public-export).
- **Layout, computed CSS, focus, media queries, or axe assertions** -> write `*.browser.spec.ts` per [`docs/TESTING.md#toolkit-specs-jsdom-or-browser`](docs/TESTING.md#toolkit-specs-jsdom-or-browser).
- **One spec, or date code across time zones (`demo:test-timezones`)** -> read [`docs/TESTING.md#run-one-spec`](docs/TESTING.md#run-one-spec).
- **Nx skills (`nx-*`, `monitor-ci`, `link-workspace-packages`)** -> read [`.agents/overrides/nx.md`](.agents/overrides/nx.md) first; workspace overrides win.
- **GitHub issues, PRs, security advisories, or bot reviews** -> read [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md).
- **Nx daemon sockets, worktrees, or `browser-tests` outside the sandbox** -> read [`docs/agents/sandbox.md`](docs/agents/sandbox.md).
- **Toolkit skill benchmarks** -> see [`docs/agents/skill-evaluation.md`](docs/agents/skill-evaluation.md).

## Shared skills and verification

Keep shared skills in `.agents/skills/` (`.claude/skills` is a symlink). `pnpm nx run workspace:check-agent-config` enforces MCP parity, `skills-lock.json` hashes, and bans `CLAUDE.md`, `.github/skills/`, and tracked plan/archive folders.

1. Iterate on tests: `pnpm nx run-many -t test --skip-nx-cache -- --since-last-run`.
2. Before you finish: `pnpm nx run-many -t test --skip-nx-cache`, `pnpm nx run toolkit:test-browser --skip-nx-cache`, and `pnpm nx run workspace:verify`.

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
