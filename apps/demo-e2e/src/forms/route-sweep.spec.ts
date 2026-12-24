import { DEMO_PAGES } from '@ngx-signal-forms/demo-examples';
import { expect, test } from '@ngx-signal-forms/e2e-testing';

const DEMO_ROUTES = ['/', ...DEMO_PAGES.map(({ path }) => path)];

// The shared `test` fails each of these on a console or page error.
test.describe('Demo route smoke sweep', () => {
  for (const route of DEMO_ROUTES) {
    test(`${route} renders without runtime errors`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole('main')).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('h1')).toBeVisible({ timeout: 15_000 });
    });
  }
});
