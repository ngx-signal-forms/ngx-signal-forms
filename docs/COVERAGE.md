---
title: 'Coverage'
---

One command produces one number:

```bash
pnpm coverage        # -> pnpm nx run workspace:coverage
```

It writes `coverage/lcov.info` (for reporting services), an HTML report at
`coverage/index.html`, and a summary in the terminal.

## What the number covers

Toolkit source only: `core`, `assistive`, `form-field`, `headless`, `vest`,
and `testing` under `packages/toolkit`. Every published entry point is listed;
`testing` earns its place because `ng-package.json` makes it the public
`@ngx-signal-forms/toolkit/testing` surface. Specs, barrel files (`index.ts`,
`public_api.ts`), test setup and the test helpers in `core/utilities/testing`
are excluded, as are the demo apps and build scripts. They are not part of the
published package, and including them would dilute the figure.

Three Vitest projects feed it, and all three are required:

| Project           | Environment             | Covers                          |
| ----------------- | ----------------------- | ------------------------------- |
| `toolkit-jsdom`   | jsdom, vmThreads pool   | the bulk of the unit specs      |
| `toolkit-browser` | Chromium via Playwright | `*.browser.spec.ts`, incl. a11y |
| `demo`            | jsdom, vmThreads pool   | demo specs driving the toolkit  |

Vitest instruments once across all three projects and emits a single merged
report. There is no separate merge step.

`demo-shared` is not listed: its one spec covers route metadata, not toolkit
code. `toolkit-node` is not listed either: the hydration spec in
`toolkit-browser` runs the same components.

The run pins `--maxWorkers=2`. Vitest refuses to start two projects that share
a `sequence.groupOrder` but resolve different `maxWorkers`, which these configs
do under CI. A CLI value applies to every project at the highest priority and
removes the divergence. A percentage does not, since it resolves per project.

## Why the config lives at the root

`coverage` is a **root-only** Vitest option. A `coverage` block declared inside
a project config is silently ignored, so the settings live in
`vitest.coverage.config.mts` at the workspace root rather than in
`packages/toolkit/vitest.shared.mts`.

See <https://vitest.dev/guide/projects.html#unsupported-options>.

## Never gate a single project

Coverage instruments the whole toolkit source tree, because the `include` list
lives once in the root `vitest.coverage.config.mts`. Each project's own
`test.include` then claims a slice of the specs. The three toolkit globs
overlap: `toolkitSpecFiles` also matches the browser and Node specs. The jsdom
project leaves those to `toolkit-browser` and `toolkit-node` because it sets
`exclude: [toolkitBrowserSpecFiles, toolkitNodeSpecFiles]`.

The whole tree measured against one slice of the specs is a meaningless
figure. Run alone, `toolkit-browser` reports around 70%, not because that
code is untested, but because its tests live in the jsdom project, and `demo`
alone would look worse still. Only the merged run says anything true.

Thresholds therefore apply once, to the merged result, and are declared only in
`vitest.coverage.config.mts`.

Each threshold sits about two points below the measured result. A drop larger
than that fails the run, and a small difference between operating systems
does not. A deleted spec fails the run only when it takes that much coverage
with it. `vest` and `core/utilities` also have their own floor, because they
hold the densest logic. Raise a value when coverage rises. Lower one only with
a reason in the pull request.

## Nx and Playwright

Nx does not merge coverage; Vitest does. Each Nx test target runs one Vitest
config and measures only its own slice of the specs. For that reason
`toolkit:test`, `toolkit:test-node` and `toolkit:test-browser` stay plain test
targets, and coverage runs through the dedicated `workspace:coverage` target
instead. That target runs Vitest once with `vitest.coverage.config.mts`, which
lists every Vitest project that exercises toolkit code.

The `demo-e2e` Playwright suite is not yet part of the number. It does drive
toolkit code through the demo app, so counting it is coherent, but it needs
source instrumentation (`vite-plugin-istanbul` behind an env flag), a fixture
that drains `window.__coverage__` after each test, and a merge across the four
CI shards. Until that lands, end-to-end behavior stays gated by the a11y
baseline and the visual snapshot suites instead.

Note that `toolkit-browser` also uses Playwright as Vitest's browser provider.
That one _is_ included, and is why the merged run needs browsers installed.
