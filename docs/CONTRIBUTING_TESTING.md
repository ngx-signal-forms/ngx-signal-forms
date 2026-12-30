---
title: 'Testing this repository'
sidebarTitle: 'Repository testing'
---

Maintainer notes for running and writing tests in this repository. For writing
unit tests in an application that uses `@ngx-signal-forms/toolkit`, see
[Unit-testing a form component](/docs/TESTING).

The consumer examples in [`TESTING.md`](/docs/TESTING) come from a runnable spec,
[`your-first-form.spec.ts`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/apps/demo/src/app/01-getting-started/your-first-form/your-first-form.spec.ts),
which tests
[`YourFirstFormComponent`](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/apps/demo/src/app/01-getting-started/your-first-form/your-first-form.form.ts).
Run it with `pnpm nx test demo`. Keep the guide and the spec in sync.
[ADR-0004](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/c4d99789e6f0135a3fbc1fb2d0582dbefb7ed6d5/docs/decisions/0004-wcag22-testing-strategy.md) explains why axe scans
run in browser mode and the other specs run in jsdom.

<a id="toolkit-specs-jsdom-browser-or-node"></a>

## Toolkit specs: jsdom, browser or Node

The toolkit has three Vitest projects. `pnpm nx test toolkit` runs `*.spec.ts`
in jsdom, and first runs `*.node.spec.ts` in plain Node through the
`toolkit:test-node` target. `pnpm nx run toolkit:test-browser` runs
`*.browser.spec.ts` in Chromium. jsdom builds the DOM but does not render it.
It has no layout, does not apply component stylesheets, does not evaluate media
queries, and has no accessibility tree.

Write a `*.browser.spec.ts` when an assertion depends on one of these. The
example specs are under `packages/toolkit/`.

| The assertion depends on                                                     | Example spec                                                          |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Layout: `getBoundingClientRect()`, `checkVisibility()`, target size          | `form-field/form-field-wrapper.selection-target-size.browser.spec.ts` |
| Computed CSS: custom properties, `light-dark()`, `:has()`, container queries | `form-field/form-field-wrapper.assistive.browser.spec.ts`             |
| Where focus lands after toolkit code moves it                                | `assistive/form-field-error-summary.a11y.browser.spec.ts`             |
| `:focus-visible` styles                                                      | `form-field/form-field-wrapper.state-focus-outline.browser.spec.ts`   |
| Media emulation: color scheme, forced colors, reduced motion                 | `form-field/form-field-wrapper.color-scheme.a11y.browser.spec.ts`     |
| The accessibility tree: an accessible name or description, an axe scan       | `form-field/form-field-wrapper.a11y.browser.spec.ts`                  |

Everything else stays in jsdom. That includes signals, error strategies, DI,
ARIA attribute values and ids, rendered text, classes, data attributes and
dev-mode warnings. The jsdom and browser projects use
`@testing-library/angular`.

Write a `*.node.spec.ts` for server markup. It has no global `document` or
`window`, so toolkit code that reads one of them fails the render.
`form-field/server-render.node.spec.ts` renders a form through
`@angular/platform-server`. `form-field/hydration.browser.spec.ts` hydrates the
same form in Chromium. Its `commands.renderOnServer(host)` call renders the
markup in Node.

Three cases need care:

- **Stylesheet source.** Do not match a regex against a `.css` file or an
  injected `<style>` in place of a computed style. The regex still passes
  when a more specific rule wins, a selector stops matching, or a token
  resolves to another value. Read the computed value in a browser spec.
- **Visibility.** jsdom has no `checkVisibility()`, so
  `isElementCssVisible()` reports every control as visible. A jsdom spec can
  check `aria-invalid` on a visible control. Test a hidden or collapsed
  control in a browser spec.
- **Accessible names.** `getByRole('button', { name })` is fine in jsdom to
  find an element. When the name is the thing under test, use a browser spec.

jsdom, an ARIA attribute value:

```typescript
expect(input).toHaveAttribute('aria-describedby', 'email-hint email-error');
```

Browser, a computed color that jsdom cannot resolve:

```typescript
await expect
  .poll(() => getComputedStyle(content).borderTopColor)
  .toBe('rgb(161, 98, 7)');
```

## Console messages fail a spec

A toolkit or demo spec fails when it logs a `console.error` or `console.warn`
that it does not expect. First look for a mistake in the spec, such as a missing
`FormField` import. If the message belongs to the case, expect it inside the
test:

```typescript
import { expectConsole } from '../core/utilities/testing/console-guard';

it('renders a control of an unknown kind', async () => {
  expectConsole('warn', 'could not infer a control kind');
  // …
});
```

The text matches any part of the message, and the message may come more than
once. The test fails when it never comes. For a warning that the toolkit logs
once per page load, use `allowConsole()`.

To assert on the arguments or the number of calls, use
`vi.spyOn(console, 'warn')`. The guard does not see what a mocked spy takes, so
do not use a spy only to hide output.

## Run one spec

Put the file filter after `--`. Vitest does not know `--testFile`.

Nx test targets run once by default. Add `--watch` after `--` for an
interactive watch run, and skip the Nx cache so the task starts, for example
`pnpm nx test demo --skip-nx-cache -- --watch`.
The toolkit keeps separate explicit jsdom, Node and browser targets because the
Nx Vitest plugin discovers standard `vitest.config.*` filenames, not the
toolkit's three custom config names. `toolkit:test` runs `toolkit:test-node`
first and does not pass its file filter on.

Nx 24 selects affected tasks from their inputs in local runs and CI.
Use `pnpm nx affected -t build test --explain` to inspect the selection.
Vite build configs are production inputs; Vitest configs, test setup files,
and spec tsconfigs are not. Inferred test inputs retain the compiler options,
setup files, dependency outputs, and CI environment supplied by the plugin.
Nx also tracks plugin configuration files. A standard `vitest.config.*`
change can still select a build as a project-configuration change; use
`--explain` to distinguish that from a production input.

| Project               | Command                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Toolkit, jsdom        | `pnpm nx test toolkit -- core/utilities/error-strategies.spec.ts`                          |
| Toolkit, Node         | `pnpm nx run toolkit:test-node -- form-field/server-render`                                |
| Toolkit, browser      | `pnpm nx run toolkit:test-browser -- form-field/form-field-wrapper`                        |
| Demo                  | `pnpm nx test demo -- wizard.schemas`                                                      |
| Demo, other timezones | `pnpm nx run demo:test-timezones`                                                          |
| Demo end-to-end       | `pnpm nx e2e demo-e2e -- src/forms/05-advanced/advanced-wizard.spec.ts --project=chromium` |

- The toolkit filter is relative to `packages/toolkit`, the demo filter to
  `apps/demo`.
- To use installed Chrome instead of Playwright's bundled Chromium, prefix
  toolkit browser or demo e2e commands with `PLAYWRIGHT_BROWSER_CHANNEL=chrome`.
- `pnpm nx run-many -t typecheck` type-checks the code, specs and config files
  of every project, including the four e2e projects. `workspace:typecheck`
  covers `tools` and the config files at the root. Vitest and Playwright do not
  check types. The targets run `tsc`, which does not check Angular templates.
  `oxlint` checks types too, with TypeScript 7 through `tsrs`, so the git hooks
  report a type error. Code must pass both compilers.
- The demo end-to-end tests use a dev server on port 4600 that is already
  running, or start one.
- Local and CI e2e tasks depend on an Nx continuous server task and wait for
  readiness. Playwright uses `reuseExistingServer: true` to reuse that
  Nx-owned server; Nx stops it after the consuming tasks finish.
- Use one Nx invocation to run suites together. Do not overlap local and CI
  runs in the same checkout: Nx shares continuous tasks by target ID, even
  when their environment variables select different ports.
- The main demo uses `serve-e2e` to keep port 4600 locally and port 4300 in
  CI (`PLAYWRIGHT_DEMO_PORT` overrides the CI port). The reference demos use
  their existing `serve` targets. Servers run in development mode.
- Fieldset visual checks (`src/forms/04-form-field-wrapper/fieldset-appearance.spec.ts`)
  compare light and dark Linux baselines in CI. To regenerate only those
  baselines on a feature branch, run the **Update Snapshots** workflow with
  scope `playwright` and `playwright_filter` set to that spec path. Do not copy
  local macOS screenshots into Linux baselines.
- `getReadyUrl()` resolves the server address. Set `BASE_URL` to test a
  deployed app without the inferred local server. Custom shard and a11y
  targets declare server dependencies explicitly because the Playwright
  plugin does not infer those targets.
- `demo:test-timezones` runs the `05-advanced` specs in Auckland and New York
  time. Every other run and CI use UTC, which hides off-by-one-day bugs.
  Date logic in the demo uses `Temporal.PlainDate`. CI runs this target when
  the demo changes.
- To prove a new test fails without the fix, change the code's behavior
  (for example, make a check always return `true`). Do not delete the code:
  the build then fails for a reason that has nothing to do with the test.
- The **Regression test** workflow does this for a pull request with a `fix`
  title. It puts the toolkit source that the pull request changed back to the
  base version and runs the changed toolkit specs. At least one test must
  fail. A spec file that cannot load does not count. The check does not run
  browser specs or e2e specs, and it passes when the pull request changes no
  toolkit source. To run it locally on a branch you can throw away:
  `node tools/scripts/check-regression-test.mjs --base origin/main`. The
  script leaves the source files at the base version.
- When a fix needs no failing test, such as a types-only fix where the type
  check is the assertion, add a line to the pull request body:
  `Regression-test: skip - <reason>`. The reason is required.

`check-published-package.spec.ts` starts `npm pack`. Under a full parallel
run it can pass the default timeout, so those blocks allow 30 seconds. If it
still fails, run the spec alone before you debug it.

## Run only affected tests

Vitest 5.1 adds the experimental `--since-last-run` flag. The first run with
the flag runs every test and records the files each test loaded, including
dynamic imports, mocks, setup files, and snapshot files. Every later run
checks the modification time of those files and runs only the tests whose
files changed or were deleted since their last run. A test that failed in
its last run also runs again until it passes. Git is not involved, so the
flag works the same in a fresh container, a worktree, or a directory that is
not a repository.

```bash
pnpm nx run-many -t test --skip-nx-cache -- --since-last-run
```

Keep `--skip-nx-cache` before the `--`: without it Nx may replay a cached
full run instead of starting Vitest, which would not update the records.
Per project:

| Project          | Command                                                                |
| ---------------- | ---------------------------------------------------------------------- |
| Toolkit, jsdom   | `pnpm nx run toolkit:test --skip-nx-cache -- --since-last-run`         |
| Toolkit, Node    | `pnpm nx run toolkit:test-node --skip-nx-cache -- --since-last-run`    |
| Toolkit, browser | `pnpm nx run toolkit:test-browser --skip-nx-cache -- --since-last-run` |
| Demo             | `pnpm nx test demo --skip-nx-cache -- --since-last-run`                |

Use the flag to iterate after each change. The records live in each config's
`cacheDir`, so the first run after a checkout runs everything. Before you
finish, run the whole suite once without the flag and with the Nx cache
bypassed (`pnpm nx run-many -t test --skip-nx-cache`, plus
`pnpm nx run toolkit:test-browser --skip-nx-cache`). Prefer
`--changed <git-ref>` when you want Git-based selection instead;
`--since-last-run` needs no commits and keeps working in containers.

The flag tracks the files each test loads as modules. A file read through
`fs`, such as `docs/COMPATIBILITY.md` read by `packaging.spec.ts`, is not
recorded, and the Nx cache does not list it as an input either. After
editing such a file, run the spec that reads it without the flag:
`pnpm nx run toolkit:test --skip-nx-cache -- scripts/packaging.spec.ts`.

## Repeat a test to find a flake

`--repeats=<n>` runs each selected test `n` more times, whatever the result.
One failing run fails the test. `-t` narrows the run to the suspect. Vitest 5
matches `-t` against the full name, with describe titles and the test title
joined by `>`.

```bash
pnpm nx run toolkit:test -- error-strategies --repeats=20 -t 'shouldShowErrors > evaluates on-touch'
```

The same flags work with `toolkit:test-browser`.

## Property and model tests

A `*.property.spec.ts` file states a rule that holds for every input, and
[fast-check](https://fast-check.dev/) generates the inputs. Use one for a
pure function with a rule you can write in one sentence, such as "the result
has no whitespace" or "a second pass changes nothing". Give the generator a
small alphabet that includes the awkward values (separators, whitespace, the
`warn:` prefix), so it reaches the edge cases in a few runs.

A `*.model.spec.ts` file runs random event sequences against the real code
and against a small state machine that restates the documented rules. The two
must agree after every event. `submission-helpers.model.spec.ts` is the
example.

When a property fails, fast-check prints the smallest failing input and a
seed. Add that input as a normal test next to the fix.

## Mutation tests

[StrykerJS](https://stryker-mutator.io/) changes the toolkit source one small
step at a time and runs the jsdom specs that cover the changed line. A change
that no spec notices is a surviving mutant. Coverage shows that a line ran. A
surviving mutant shows that no assertion depends on it.

```sh
pnpm nx run toolkit:mutation                       # the three logic folders, about 7 minutes
STRYKER_SCOPE=vest pnpm nx run toolkit:mutation    # one folder: core, vest or headless
pnpm exec stryker run --mutate 'packages/toolkit/core/utilities/submission-helpers.ts'
pnpm exec stryker run --incremental                # only the mutants that a change touches
```

The reports are in `tmp/mutation/`. Open the HTML report to read each
surviving mutant next to its source.

Not every surviving mutant is a gap. A mutant in a guard for a malformed
value, in a dev-mode message or in code that only a browser spec covers can
survive with correct tests. Stryker runs the jsdom specs only: it does not
support the Vitest browser mode.

## Mock calendar dates

Vitest 5.1 replaces `globalThis.Temporal` when fake timers start. A namespace
already imported from `temporal-polyfill` can retain its original clock.
When a test uses that namespace, spy on its `Temporal.Now.plainDateISO` and
derive the date from the fake local `Date`. Restore the spy after the test.
The review-step specs use this pattern and keep the same date-boundary
assertions in UTC, Auckland, and New York.
