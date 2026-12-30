---
title: 'Contributing'
---

This is the entry point for work on the repository. Agent startup and action
routes live in [`AGENTS.md`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/AGENTS.md). Code rules and task-specific sources
live in [coding standards](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/CODING_STANDARDS.md). Repository layout and
packaging live in
[Package architecture](/docs/PACKAGE_ARCHITECTURE).

## Issues and pull requests

For now, only repository collaborators can open pull requests. To report a bug
or ask for a feature, open an
[issue](https://github.com/ngx-signal-forms/ngx-signal-forms/issues/new/choose).
For questions and ideas, use
[Discussions](https://github.com/ngx-signal-forms/ngx-signal-forms/discussions).
To report an accessibility barrier, see the
[accessibility statement](/ACCESSIBILITY).
For a security problem, follow the [security policy](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/SECURITY.md).

## Setup

1. Use the Node version in [`.node-version`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/.node-version).
2. Install the pnpm version named in `packageManager` in the root
   `package.json`.
3. Run `pnpm install`. This also installs the `commit-msg` hook.

Run every task through Nx with `pnpm nx …`.

## Common commands

| Task                          | Command                                                                 |
| ----------------------------- | ----------------------------------------------------------------------- |
| Serve the demo app            | `pnpm nx serve demo` (or `pnpm start`)                                  |
| Toolkit unit tests (jsdom)    | `pnpm nx test toolkit`                                                  |
| Toolkit browser tests         | `pnpm nx run toolkit:test-browser`                                      |
| Lint the toolkit              | `pnpm nx lint toolkit`                                                  |
| Lint the Angular templates    | `pnpm nx run workspace:lint-templates`                                  |
| Type-check the toolkit specs  | `pnpm nx run toolkit:typecheck`                                         |
| Build the publishable toolkit | `pnpm nx build toolkit`                                                 |
| Format                        | `pnpm format` (check only: `pnpm format:check`)                         |
| Unused code and dependencies  | `pnpm nx run workspace:check-unused`                                    |
| Coverage                      | `pnpm nx run workspace:coverage`                                        |
| Demo end-to-end tests         | `pnpm nx run demo-e2e:e2e-demo-app`                                     |
| Demo accessibility scan       | `pnpm nx run demo-e2e:a11y`                                             |
| What CI runs for the toolkit  | `pnpm nx run-many -t lint typecheck test test-browser build -p toolkit` |

The toolkit build has two cached steps. `toolkit:build-ng-packagr` runs
ng-packagr into `dist/packages/toolkit-ng-packagr`. `toolkit:build` copies
that into `dist/packages/toolkit`, writes the npm README, copies `LICENSE`,
and strips the `@internal` members and the `./core` export. Only
`toolkit:build` writes `dist/packages/toolkit`, so a cache hit always
restores the finished package.

## Documentation starter check

The quick start in the root [`README.md`](/README) sits between
`documentation-starter:start` and `documentation-starter:end` markers. CI
compiles that block and runs its submission action:

```sh
pnpm nx run toolkit:check-documentation-starter
```

Run the starter check after you change the quick start.

Run `pnpm nx run workspace:check-examples` to check local Markdown links,
parse Angular HTML snippets and compile complete examples against the built
toolkit. This includes demo READMEs and blog posts. Use a `ts` or `typescript`
fence and import the dependencies that the example needs. For a separate
`templateUrl: './contact.html'`, start an `html` block on the same page with
`<!-- contact.html -->`. Use a unique filename for each template on the page.
The checker skips components that import local application files. Standalone
HTML snippets get syntax checks only.

## Unused code check

`pnpm nx run workspace:check-unused` runs [knip](https://knip.dev). It fails on
a file, an export or a dependency that nothing uses. CI runs it as part of
`workspace:verify`.

Delete what the check reports. When something must stay, add it to an ignore
list in [`knip.jsonc`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/knip.jsonc) with a one-line reason. The published
toolkit entry points are entry files there, so knip never reports the public
API as unused. When you add an entry point, add it to that list.

## Where docs live

Explain each topic in one file. Elsewhere, write one sentence and a link.

| Topic                                                    | File                                                                                                                                               |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Benefits, install, quick start, which entry point to use | [`README.md`](/README) (published to npm)                                                                                                     |
| What Angular owns and what the toolkit owns              | [`ANGULAR_VS_TOOLKIT.md`](/docs/ANGULAR_VS_TOOLKIT)                                                                                                 |
| Supported Angular, Node, peer, and browser versions      | [`COMPATIBILITY.md`](/docs/COMPATIBILITY)                                                                                                           |
| Recommended patterns and pitfalls                        | [`BEST_PRACTICES.md`](/docs/BEST_PRACTICES)                                                                                                         |
| Short "how do I..." answers with demo links              | [`FAQ.md`](/docs/FAQ)                                                                                                                               |
| Choosing Angular validators, Standard Schema, or Vest    | [`VALIDATION_STRATEGY.md`](/docs/VALIDATION_STRATEGY)                                                                                               |
| Config keys and defaults                                 | [`packages/toolkit/README.md`](/packages/toolkit/README#configuration)                                                                        |
| Error and warning timing, messages, i18n, field labels   | [`TIMING_AND_MESSAGES.md`](/docs/TIMING_AND_MESSAGES)                                                                                               |
| Non-blocking warnings and warning-aware submission       | [`WARNINGS_SUPPORT.md`](/docs/WARNINGS_SUPPORT)                                                                                                     |
| Custom controls                                          | [`CUSTOM_CONTROLS.md`](/docs/CUSTOM_CONTROLS)                                                                                                       |
| Custom wrappers                                          | [`CUSTOM_WRAPPERS.md`](/docs/CUSTOM_WRAPPERS)                                                                                                       |
| Fieldsets, arrays, error summaries                       | [`COMPLEX_NESTED_FORMS.md`](/docs/COMPLEX_NESTED_FORMS)                                                                                             |
| Inputs of each entry point                               | The README in each entry point folder under [`packages/toolkit/`](https://github.com/ngx-signal-forms/ngx-signal-forms/tree/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/packages/toolkit)                                                            |
| CSS tokens                                               | [`THEMING.md`](/packages/toolkit/form-field/THEMING)                                                                                          |
| Bootstrap, Tailwind, Material CSS                        | [`CSS_FRAMEWORK_INTEGRATION.md`](/docs/CSS_FRAMEWORK_INTEGRATION)                                                                                   |
| Component tests (consumer)                               | [`TESTING.md`](/docs/TESTING)                                                                                                                       |
| Repository tests (jsdom, browser, timezones, e2e)        | [`CONTRIBUTING_TESTING.md`](/docs/CONTRIBUTING_TESTING)                                                                                             |
| Accessibility statement and barrier reporting            | [`ACCESSIBILITY.md`](/ACCESSIBILITY)                                                                                                          |
| Migrating from Reactive Forms or `ngx-vest-forms`        | [`MIGRATING_FROM_REACTIVE_FORMS.md`](/docs/MIGRATING_FROM_REACTIVE_FORMS), [`MIGRATING_FROM_NGX_VEST_FORMS.md`](/docs/MIGRATING_FROM_NGX_VEST_FORMS) |
| Changes between toolkit versions                         | [`migrations/`](/docs/migrations/README)                                                                                                            |
| Domain terms                                             | [`GLOSSARY.md`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/GLOSSARY.md)                                                                                                                    |

User docs describe the current state only. Put history in `migrations/`.
Put maintainer notes in a `## For maintainers` section at the end of a file.

## Docs site

The docs site on Docs7 is built from these markdown files. `docs.json` at the
repo root lists the pages. Write links as normal relative links to `.md`
files, so they work on GitHub. On each push to `main`,
[`build-docs7-site.mjs`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/tools/scripts/build-docs7-site.mjs) rewrites the
links for the site and pushes the result to the `docs7` branch. Docs7
deploys that branch.

The build fails on a link to a missing file or heading. CI runs it on every
pull request. To check the build and preview the site locally:

```sh
pnpm nx run workspace:check-docs7-site
npx @upstash/docs7 dev dist/docs7
```

To add a page, add it to `docs.json` and give the file `title` and
`sidebarTitle` frontmatter in place of the `#` heading.

## Writing migration guides

A toolkit release with breaking changes must add `docs/migrations/v<version>.md`
before release, covering the upgrade from the preceding published release. Do
not draft a guide against a version that is never published: fold new breaking
entries into the pending guide until that version ships.

Each guide starts with an `Upgrade from v<previous-version>` section:

- List every removed or renamed public API, changed peer dependency, and
  consumer-visible behavior change.
- Show a before/after snippet when a code change is required.
- State explicitly when no consumer migration is needed.
- Separate additions and bug fixes from required migration work.

## Architecture decisions

ADRs live in [`docs/decisions/`](https://github.com/ngx-signal-forms/ngx-signal-forms/tree/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/docs/decisions). Add one when you make a
decision that is hard to reverse or that a reader would question. Point to
code by file and symbol, not by line number. Line numbers go stale with the
next edit. Older ADRs that cite lines describe the code at the time of the
decision.

## Project tags and module boundaries

Every Nx project has one `scope:*` tag and one `type:*` tag in its
`project.json`. The `@nx/enforce-module-boundaries` rule in
[`oxlint.config.mts`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/oxlint.config.mts) reads them.

| Tag          | Meaning                           | May depend on             |
| ------------ | --------------------------------- | ------------------------- |
| `scope:lib`  | Publishable library code          | `scope:lib`               |
| `scope:demo` | Demo apps and demo-only libraries | `scope:lib`, `scope:demo` |
| `type:lib`   | Library project                   | `type:lib`                |
| `type:app`   | Application project               | `type:lib`, `type:app`    |

The toolkit (`scope:lib`) must not import demo code. The Material, PrimeNG,
and Spartan demos pull in design-system packages that the toolkit must never
ship with. When you add a project, add both tags and run
`pnpm nx run-many -t lint`.

## Published package guardrails

These checks run against the built package in `dist/packages/toolkit`, after
`toolkit:build`. CI and the publish workflow call them directly, so
`nx affected` does not skip them.

1. **Public API and tarball contents.**
   `pnpm nx run toolkit:check-published-package` compares each built `.d.ts`
   (including the internal `/core` types as `core.internal`) and the `npm pack`
   file list with the baseline in
   [`packages/toolkit/api-reports/`](https://github.com/ngx-signal-forms/ngx-signal-forms/tree/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/packages/toolkit/api-reports). After
   an intended change, review the diff and update the baseline. The check
   sorts the members of literal unions (`'a' | 'b'`), so a cached and a clean
   build give the same baseline. Build first: `toolkit:build` runs every step
   that shapes the published package:

   ```sh
   pnpm nx build toolkit
   pnpm run check:toolkit-published-package -- --update
   ```

   The same check compares the public CSS tokens of the built styles with
   `css-tokens.json`. A token name and its default are public API, so a
   renamed, removed or added token and a changed default fail the check.
   - A `--ngx-*` custom property is a public token. A `--_*` property is
     private and is not in the report. The check fails on any other prefix,
     also with `--update`.
   - The demo apps must not read or set a private property of the toolkit.
     `pnpm nx run workspace:check-demo-private-tokens` fails when a demo
     stylesheet, inline style or template uses a `--_*` name that the toolkit
     declares or reads. A demo component can declare its own `--_*`
     properties.
   - A coordination hook has the public prefix, but the toolkit sets it to
     report its state, such as `--ngx-form-field-hint-display`. The report
     records its name in `hooks`, without a value. `COORDINATION_HOOKS` in
     [`css-tokens.mjs`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/packages/toolkit/scripts/css-tokens.mjs) lists
     the hooks.
   - `default` holds each distinct fallback of a `var()` read, `null` for a
     read without a fallback. `initial` holds an `@property` initial value.
     `set` holds each value the toolkit declares for the token, by component
     and selector.
   - A `var(--_*)` reference shows the value of the private token from the
     component's `:host` rule, so a default kept in a private token still
     shows in the diff.

2. **Package shape.** `pnpm nx run toolkit:check-package-shape` runs
   [publint](https://publint.dev) and
   [Are the Types Wrong](https://arethetypeswrong.github.io) (ESM only).
3. **Bundle size.** `pnpm nx run toolkit:check-size` runs
   [size-limit](https://github.com/ai/size-limit) per entry point. The
   budgets and the steps to raise one are in
   [`packages/toolkit/.size-limit.cjs`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/packages/toolkit/.size-limit.cjs).

The demo apps have no size budget. Their `build` targets wrap
`vite build`, so an Angular CLI `budgets` block has no effect.

## Removing a public export

A removed or renamed export is named in many places. Do these steps in the
same pull request:

1. Remove the export. Then build and update the API baseline, as in
   [Published package guardrails](#published-package-guardrails). A JSDoc
   change on a public member also changes the baseline.
2. Add the old name to
   [`tools/scripts/removed-symbols.json`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/tools/scripts/removed-symbols.json).
   Add only a distinctive name. A common word also matches unrelated docs.
3. Run `pnpm nx run workspace:check-removed-symbols`. It lists each live doc
   and skill page that still names the export, by file and line. It also
   flags any `Ngx*` name that no `.ts` file declares, so a rename needs no
   registry entry. CI runs it on every pull request.
4. Add an entry at the end of the pending guide in
   [`migrations/`](/docs/migrations/README). Do not state the number of
   changes in prose. If `main` gained an entry after you branched, renumber
   yours when you merge `main`. Update the skill's
   [`migrations/guide.md`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/.agents/skills/ngx-signal-forms/migrations/guide.md)
   too, and [`pitfalls.md`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/.agents/skills/ngx-signal-forms/references/pitfalls.md)
   when users may still reach for the old name.
5. The check reads Markdown only. Search code comments yourself:
   `git grep -n '<name>' -- packages apps`.
6. Build every project, not only the toolkit. The debugger in
   `packages/demo/debugger` imports the internal `/core` entry point:
   `pnpm nx run-many -t build typecheck`.

## Toolkit isolation guarantees

Two CI checks keep design-system packages out of the toolkit:

1. `pnpm check:toolkit-peer-deps` fails when
   `packages/toolkit/package.json` lists `@angular/material`, `primeng`,
   `primeicons`, `@spartan-ng/*`, `@primeuix/*`, `@primeng/*`, or
   `@angular/cdk`.
2. The `toolkit-isolation` job in
   [`ci.yml`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/.github/workflows/ci.yml) installs only the toolkit's
   dependency graph and builds it.

`pnpm nx lint toolkit` also fails on any toolkit source import of those
packages (`bannedExternalImports` in `oxlint.config.mts`).
Declare a design-system package in the `package.json` of the demo project
that imports it, never in the root `package.json`.

If one fails, move the dependency into the demo app that needs it. Do not
relax the check.

## Check the docs and the skill with Claude

Two checks call the Claude API. They cost money, so CI does not run them. Run
them before a release. Sign in with `ant auth login`, or set
`ANTHROPIC_API_KEY`.

- `pnpm nx run workspace:docs-check` looks for examples in the docs and the
  skill that do not match the public API. Check each finding by hand.
- `pnpm nx run workspace:skill-check` lets Claude write forms with only the
  `ngx-signal-forms` skill, and compiles them against the built toolkit.

To check one page or one task, run the script in `tools/agent-evals/` with
`--only <text>`.

## Commit messages and PR titles

Follow the [commit standards](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/CODING_STANDARDS.md#commits) for subject
format and release-note safety.

- The `commit-msg` hook runs commitlint with
  [`commitlint.config.cjs`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/commitlint.config.cjs). The hook does not
  change your message. Fix it and commit again.
- The `pre-push` hook checks formatting, lint and peer dependencies.
  It takes a few seconds, and it skips a worktree that has no `node_modules`.
  A lint warning fails the hook, the `pre-commit` hook and
  `pnpm nx run-many -t lint`.
- A squash merge uses the PR title as the subject. The
  [`PR Title`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/.github/workflows/pr-title.yml) workflow checks every PR
  title, except Dependabot PRs.
- The release notes renderer (`tools/release/project-changelog-renderer.ts`)
  also escapes a bare `@word`.
