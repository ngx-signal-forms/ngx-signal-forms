/// <reference types='vitest' />

import { resolve } from 'node:path';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import type { BrowserCommand } from 'vitest/node';
import type { HydrationHostName } from './core/utilities/testing/hydration-host.fixture';
import {
  toolkitBrowserSpecFiles,
  toolkitReporters,
  toolkitSharedConfig,
} from './vitest.shared.mts';

/**
 * Sets the emulated OS color scheme (`prefers-color-scheme`) for the test
 * page. `'reset'` clears the emulation (`test-setup.browser.ts` sends it for a
 * `null` argument, which Vitest 5.0.3 cannot pass to a command). Vitest's
 * `page` API has no media emulation, so specs call this through
 * `commands.emulateColorScheme(...)`. It runs in Node, where the Playwright
 * page is available.
 */
const emulateColorScheme: BrowserCommand<['light' | 'dark' | 'reset']> = async (
  context,
  colorScheme,
) => {
  await context.page.emulateMedia({
    colorScheme: colorScheme === 'reset' ? null : colorScheme,
  });
};

/**
 * Sets the emulated `forced-colors` media feature. `'reset'` clears the
 * emulation. Same rationale as {@link emulateColorScheme}: Vitest's `page`
 * API has no media emulation of its own.
 */
const emulateForcedColors: BrowserCommand<
  ['active' | 'none' | 'reset']
> = async (context, forcedColors) => {
  await context.page.emulateMedia({
    forcedColors: forcedColors === 'reset' ? null : forcedColors,
  });
};

/**
 * Sets the emulated `prefers-reduced-motion` media feature. `'reset'` clears
 * the emulation.
 */
const emulateReducedMotion: BrowserCommand<
  ['reduce' | 'no-preference' | 'reset']
> = async (context, reducedMotion) => {
  await context.page.emulateMedia({
    reducedMotion: reducedMotion === 'reset' ? null : reducedMotion,
  });
};

/**
 * Sets the emulated `prefers-contrast` media feature. `'reset'` clears the
 * emulation.
 */
const emulateContrast: BrowserCommand<
  ['more' | 'no-preference' | 'reset']
> = async (context, contrast) => {
  await context.page.emulateMedia({
    contrast: contrast === 'reset' ? null : contrast,
  });
};

/**
 * Active CDP sessions used by {@link emulatePointer}. Emulation overrides in
 * Chromium are scoped to the CDP session lifetime and revert as soon as the
 * session detaches, so keep the session open until `'fine'` or `'reset'`.
 */
const pointerCdpSessions = new WeakMap<
  object,
  Awaited<
    ReturnType<
      Parameters<BrowserCommand>[0]['page']['context']
    >['newCDPSession'] extends (...args: never[]) => infer R
      ? R
      : never
  >
>();

/**
 * Emulates a coarse (touch) or fine pointer so specs can exercise
 * `@media (pointer: coarse)` layout rules in real Chromium.
 */
const emulatePointer: BrowserCommand<['coarse' | 'fine' | 'reset']> = async (
  context,
  pointer,
) => {
  if (pointer === 'coarse') {
    let cdp = pointerCdpSessions.get(context.page);
    if (!cdp) {
      cdp = await context.page.context().newCDPSession(context.page);
      pointerCdpSessions.set(context.page, cdp);
    }
    const viewport = context.page.viewportSize() ?? {
      width: 1280,
      height: 720,
    };
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await cdp.send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 5,
    });
    return;
  }

  const cdp = pointerCdpSessions.get(context.page);
  if (cdp) {
    pointerCdpSessions.delete(context.page);
    try {
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await cdp.send('Emulation.clearDeviceMetricsOverride');
    } finally {
      await cdp.detach();
    }
  }
};

/**
 * Renders the hydration fixture on the server and returns the HTML. The
 * command runs in Node, and `project.import` compiles the module with this
 * project's Vite config.
 */
const renderOnServer: BrowserCommand<[HydrationHostName]> = async (
  { project },
  host,
) => {
  const server = await project.import<
    typeof import('./core/utilities/testing/render-on-server')
  >(resolve(import.meta.dirname, 'core/utilities/testing/render-on-server.ts'));
  return server.renderOnServer(host);
};

const browserChannel = process.env['PLAYWRIGHT_BROWSER_CHANNEL'];

export default defineConfig({
  ...toolkitSharedConfig,
  test: {
    ...toolkitSharedConfig.test,
    name: 'toolkit-browser',
    reporters: toolkitReporters('browser'),
    setupFiles: ['./test-setup.browser.ts'],
    include: [toolkitBrowserSpecFiles],
    browser: {
      enabled: true,
      provider: playwright({
        launchOptions:
          browserChannel === undefined ? {} : { channel: browserChannel },
      }),
      headless: Boolean(process.env['CI']),
      // Experimental. The traces are embedded in the CI `html` report.
      traceView: Boolean(process.env['CI']),
      screenshotFailures: true,
      locators: {
        errorFormat: 'aria',
      },
      commands: {
        emulateColorScheme,
        emulateForcedColors,
        emulateReducedMotion,
        emulateContrast,
        emulatePointer,
        renderOnServer,
      },
      instances: [
        {
          browser: 'chromium',
          viewport: { width: 1280, height: 720 },
        },
      ],
      expect: {
        toMatchScreenshot: {
          comparatorName: 'pixelmatch',
          comparatorOptions: {
            threshold: 0.2,
            allowedMismatchedPixelRatio: 0.01,
          },
        },
      },
    },
  },
});
