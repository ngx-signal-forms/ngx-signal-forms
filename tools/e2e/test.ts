import { expect, test as base } from '@playwright/test';

export { expect };

/** Names a console message that the current test expects. */
type ExpectConsole = (text: string) => void;

/**
 * The Playwright `test` for the demo e2e projects. It fails a test that ends
 * with an uncaught page error, a `console.error`, or a dev warning from the
 * toolkit that the test did not expect.
 *
 * Take the `expectConsole` fixture to expect a message. It matches any part of
 * the message. The message may come more than once. The test fails when it never comes.
 */
export const test = base.extend<{ expectConsole: ExpectConsole }>({
  expectConsole: [
    async ({ context }, use) => {
      const expected = new Map<string, boolean>();
      const messages: string[] = [];

      context.on('console', (message) => {
        const text = message.text();
        if (
          message.type() === 'error' ||
          (message.type() === 'warning' && text.includes('[ngx-signal-forms]'))
        ) {
          messages.push(`console.${message.type()}: ${text}`);
        }
      });
      context.on('weberror', (webError) => {
        messages.push(`page error: ${webError.error().message}`);
      });

      await use((text) => {
        expected.set(text, false);
      });

      const unexpected = messages.filter((message) => {
        const matches = [...expected.keys()].filter((text) =>
          message.includes(text),
        );
        for (const text of matches) expected.set(text, true);
        return matches.length === 0;
      });
      const missing = [...expected].filter(([, seen]) => !seen);

      expect(unexpected, 'unexpected console messages').toEqual([]);
      expect(
        missing.map(([text]) => text),
        'expected console messages that never came',
      ).toEqual([]);
    },
    { auto: true },
  ],
});
