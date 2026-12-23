import { expect, type BrowserContext } from '@playwright/test';

/**
 * The path of the module that a component asks for when the dev server has
 * live reload on. The server answers 404 when the component did not change.
 */
const LIVE_RELOAD_PATH = '/@ng/component';

/** Names a console message that the current test expects. */
export type ExpectConsole = (text: string) => void;

/**
 * Collects the uncaught page errors, `console.error` calls and toolkit dev
 * warnings of a browser context, from the moment of this call. `verify` throws
 * on a message that `expectConsole` did not name, and on a named message that
 * never came.
 */
export function createConsoleGuard(context: BrowserContext): {
  expectConsole: ExpectConsole;
  verify: () => void;
} {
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

  return {
    expectConsole: (text) => {
      expected.set(text, false);
    },
    verify: () => {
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
  };
}
