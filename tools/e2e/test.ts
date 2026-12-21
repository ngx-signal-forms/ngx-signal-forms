import { expect, test as base } from '@playwright/test';

export { expect };

/**
 * The path of the module that a component asks for when the dev server has
 * live reload on. The server answers 404 when the component did not change.
 */
const LIVE_RELOAD_PATH = '/@ng/component';

/** Names a console message that the current test expects. */
type ExpectConsole = (text: string) => void;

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
      const expected = new Map<string, boolean>();
      const messages: string[] = [];

      context.on('console', (message) => {
        const text = message.text();
        // Chromium gives the address as the location, Firefox in the text.
        if (`${message.location().url} ${text}`.includes(LIVE_RELOAD_PATH)) {
          return;
        }
        if (
          message.type() === 'error' ||
          (message.type() === 'warning' && text.includes('[ngx-signal-forms]'))
        ) {
          messages.push(`console.${message.type()}: ${text}`);
        }
      });
      context.on('weberror', (webError) => {
        const { message } = webError.error();
        if (message.includes(LIVE_RELOAD_PATH)) return;
        messages.push(`page error: ${message}`);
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
