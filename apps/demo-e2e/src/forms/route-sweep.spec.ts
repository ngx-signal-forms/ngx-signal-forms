import { DEMO_PATHS } from '@ngx-signal-forms/demo-shared';
import { expect, test } from '@ngx-signal-forms/e2e-testing';

const DEMO_ROUTES = ['/', ...Object.values(DEMO_PATHS)] as const;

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
