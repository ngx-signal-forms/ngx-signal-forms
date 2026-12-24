import { DEMO_PAGES } from '@ngx-signal-forms/demo-examples';
import { test } from '@ngx-signal-forms/e2e-testing';

import { scanRoute } from '@ngx-signal-forms/a11y-testing';

/**
 * WCAG 2.2 AA accessibility audit for every demo route.
 *
 * Each route is scanned with axe-core (WCAG 2.2 AA ruleset) in Chromium and
 * Firefox. Results are written to `dist/.a11y/demo-e2e/` and diffed against
 * `apps/demo-e2e/a11y-baseline.json` by the CI report step — pull requests
 * fail on any new violation not in the baseline, and scans on `main` open
 * GitHub issues (ADR-0013). The toolkit's own Vitest browser specs are the
 * zero-violation WCAG gate.
 */
test.describe('demo-e2e — WCAG 2.2 AA accessibility', () => {
  for (const { path: route, title } of DEMO_PAGES) {
    test(`${title} (${route})`, async ({ page }, testInfo) => {
      await scanRoute({ page, testInfo, app: 'demo-e2e', route });
    });
  }
});
