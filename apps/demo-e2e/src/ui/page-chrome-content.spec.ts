import { DEMO_PAGES } from '@ngx-signal-forms/demo-examples';
import { expect, test } from '@ngx-signal-forms/e2e-testing';

test.describe('Demo Application - Page Chrome & Content', () => {
  test('should keep app chrome visible across all routes', async ({ page }) => {
    for (const link of DEMO_PAGES) {
      await page.goto(link.path);
      await page.waitForLoadState('domcontentloaded');

      await expect(page.getByLabel('Documentation sections')).toBeVisible();
      await expect(page.getByRole('main')).toBeVisible();
      await expect(page.locator('main h1').first()).toBeVisible();
      await expect(
        page.locator('main h1').first(),
        `Route ${link.path} should render a non-empty page title`,
      ).not.toHaveText(/^\s*$/u);
    }
  });

  test('should render display configuration panel on routes that expose controls', async ({
    page,
  }) => {
    for (const link of DEMO_PAGES.filter(({ hasControls }) => hasControls)) {
      await page.goto(link.path);
      await page.waitForLoadState('domcontentloaded');

      const rightRail = page.getByRole('complementary', {
        name: 'Page configuration',
      });
      await expect(
        rightRail,
        `Route ${link.path} should expose config bar`,
      ).toBeVisible();
      await expect(
        rightRail.getByText('Display Controls', { exact: true }),
      ).toBeVisible();
      await expect(
        rightRail.getByText('No display controls', { exact: true }),
      ).toHaveCount(0);
    }
  });
});
