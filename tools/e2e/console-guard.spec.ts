import { test as base, type Page } from '@playwright/test';
import { createConsoleGuard } from './console-guard';
import { expect, test as guarded } from './test';

const UNEXPECTED = /unexpected console messages/u;
const MISSING = /expected console messages that never came/u;

/** Writes to the console and waits until the context reports it. */
async function log(page: Page, type: 'error' | 'warn', text: string) {
  const reported = page.context().waitForEvent('console');
  await page.evaluate(
    ([method, message]) => {
      console[method](message);
    },
    [type, text] as const,
  );
  await reported;
}

/** Throws outside of any caller and waits until the context reports it. */
async function throwInPage(page: Page, text: string) {
  const reported = page.context().waitForEvent('weberror');
  await page.evaluate((message) => {
    setTimeout(() => {
      throw new Error(message);
    });
  }, text);
  await reported;
}

base.describe('console guard', () => {
  const failures = [
    {
      name: 'console.error',
      emit: (page: Page) => log(page, 'error', 'boom'),
      line: 'console.error: boom',
    },
    {
      name: 'page error',
      emit: (page: Page) => throwInPage(page, 'boom'),
      line: 'page error: boom',
    },
    {
      name: 'toolkit warning',
      emit: (page: Page) => log(page, 'warn', '[ngx-signal-forms] boom'),
      line: 'console.warning: [ngx-signal-forms] boom',
    },
  ];

  for (const { name, emit, line } of failures) {
    base(`fails on an unexpected ${name}`, async ({ context, page }) => {
      const guard = createConsoleGuard(context);

      await emit(page);

      expect(() => {
        guard.verify();
      }).toThrow(UNEXPECTED);
      expect(() => {
        guard.verify();
      }).toThrow(line);
    });

    base(`passes on an expected ${name}`, async ({ context, page }) => {
      const guard = createConsoleGuard(context);
      guard.expectConsole('boom');

      await emit(page);

      expect(() => {
        guard.verify();
      }).not.toThrow();
    });
  }

  base(
    'passes on a warning from outside the toolkit',
    async ({ context, page }) => {
      const guard = createConsoleGuard(context);

      await log(page, 'warn', 'boom');

      expect(() => {
        guard.verify();
      }).not.toThrow();
    },
  );

  base('fails when an expected message never comes', async ({ context }) => {
    const guard = createConsoleGuard(context);
    guard.expectConsole('boom');

    expect(() => {
      guard.verify();
    }).toThrow(MISSING);
  });

  base('ignores the live reload request', async ({ context, page }) => {
    // The routes answer every request, so no server has to run.
    await context.route('http://guard.test/**', (route) =>
      route.fulfill(
        route.request().url().includes('/@ng/component')
          ? { status: 404 }
          : { contentType: 'text/html', body: '' },
      ),
    );
    await page.goto('http://guard.test/');
    const guard = createConsoleGuard(context);

    // Chromium logs the 404 as a console error that names the address.
    const reported = context.waitForEvent('console');
    await page.evaluate(() => fetch('/@ng/component?c=x'));
    await reported;
    await throwInPage(page, 'Failed to fetch /@ng/component?c=x');

    expect(() => {
      guard.verify();
    }).not.toThrow();
  });
});

// The fixture checks its messages after the test body, so only Playwright can
// see that failure. `fail` passes a test that fails.
guarded.describe('the test fixture', () => {
  guarded.fail('fails a test on an unexpected message', async ({ page }) => {
    await log(page, 'error', 'boom');
  });

  guarded(
    'passes a test that expects the message',
    async ({ page, expectConsole }) => {
      expectConsole('boom');

      await log(page, 'error', 'boom');
    },
  );
});
