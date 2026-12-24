import { expect, test as base } from '@playwright/test';
import { createConsoleGuard, type ExpectConsole } from './console-guard';

export { expect };

/**
 * The Playwright `test` for the demo e2e projects. It fails a test that ends
 * with an uncaught page error, a `console.error`, or a dev warning from the
 * toolkit that the test did not expect.
 *
 * Take the `expectConsole` fixture to expect a message. The text matches any
 * part of it, and it may come more than once. The test fails when it never
 * comes.
 */
export const test = base.extend<{ expectConsole: ExpectConsole }>({
  expectConsole: [
    async ({ context }, use) => {
      const guard = createConsoleGuard(context);
      await use(guard.expectConsole);
      guard.verify();
    },
    { auto: true },
  ],
});
