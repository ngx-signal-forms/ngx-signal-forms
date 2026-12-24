import { expect, test } from '@ngx-signal-forms/e2e-testing';

/**
 * The overview and live screens that every example definition gets. Your First
 * Form stands in for all of them: the screens are the same component.
 */

const OVERVIEW_PATH = '/getting-started/your-first-form';
const LIVE_PATH = `${OVERVIEW_PATH}/live`;

test.describe('Example screens', () => {
  test('the view links switch between the screens and move focus to the heading', async ({
    page,
  }) => {
    await page.goto(OVERVIEW_PATH);
    const views = page.getByRole('navigation', { name: 'Your First Form' });
    const overview = views.getByRole('link', { name: 'Overview' });
    const live = views.getByRole('link', { name: 'Live example' });
    const heading = page.getByRole('heading', {
      level: 1,
      name: 'Your First Form',
    });

    await expect(overview).toHaveAttribute('aria-current', 'page');
    await expect(live).not.toHaveAttribute('aria-current');

    await live.click();
    await expect(page).toHaveURL(LIVE_PATH);
    await expect(page).toHaveTitle(
      'Live example: Your First Form · ngx-signal-forms',
    );
    await expect(live).toHaveAttribute('aria-current', 'page');
    await expect(heading).toBeFocused();

    await overview.click();
    await expect(page).toHaveURL(OVERVIEW_PATH);
    await expect(page).toHaveTitle('Your First Form · ngx-signal-forms');
    await expect(heading).toBeFocused();
  });

  test('the overview opens the live example, which shows the form and the debugger', async ({
    page,
  }) => {
    await page.goto(OVERVIEW_PATH);
    await page.getByRole('link', { name: 'Open live example' }).click();

    await expect(page).toHaveURL(LIVE_PATH);
    await expect(page.getByRole('textbox', { name: 'Name *' })).toBeVisible();
    await expect(page.locator('ngx-signal-form-debugger')).toBeVisible();
  });

  test('only the live example has the controls panel', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const rail = page.getByRole('complementary', {
      name: 'Page configuration',
    });
    const pin = page.getByRole('button', { name: 'Open display controls' });
    const heading = page.getByRole('heading', { level: 1 });

    await page.goto(OVERVIEW_PATH);
    await expect(heading).toBeVisible();
    await expect(rail).toBeHidden();
    await expect(pin).toHaveCount(0);

    await page.goto(LIVE_PATH);
    await expect(rail).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(pin).toBeVisible();
    await page.goto(OVERVIEW_PATH);
    await expect(heading).toBeVisible();
    await expect(pin).toHaveCount(0);
  });

  test('Back from the open controls dialog leaves no dialog on the overview', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(OVERVIEW_PATH);
    await page.getByRole('link', { name: 'Open live example' }).click();
    await page.getByRole('button', { name: 'Open display controls' }).click();
    const dialog = page.locator('dialog.panel--slideover');
    await expect(dialog).toHaveAttribute('open', '');

    await page.goBack();
    await expect(page).toHaveURL(OVERVIEW_PATH);
    await expect(dialog).not.toHaveAttribute('open');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });

  test('the guide starts open and remembers that the reader closed it', async ({
    page,
  }) => {
    await page.goto(LIVE_PATH);
    const guide = page.locator('ngx-example-guide');
    const steps = guide.getByRole('heading', { name: 'Try this' });
    await expect(steps).toBeVisible();

    await guide.locator('summary').click();
    await expect(steps).toBeHidden();

    await page.reload();
    await expect(guide.locator('summary')).toBeVisible();
    await expect(steps).toBeHidden();
  });

  for (const path of [OVERVIEW_PATH, LIVE_PATH]) {
    test(`${path} has no horizontal scroll at 320px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const overflow = await page
        .locator('.shell__scroll')
        .evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
