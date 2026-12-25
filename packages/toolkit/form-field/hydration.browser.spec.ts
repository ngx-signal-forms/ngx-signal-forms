import { ApplicationRef, inject, provideAppInitializer } from '@angular/core';
import {
  bootstrapApplication,
  provideClientHydration,
} from '@angular/platform-browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import {
  hydrationHosts,
  type HydrationHostName,
} from '../core/utilities/testing/hydration-host.fixture';
import { requireElement } from '../core/utilities/testing/require-element';

declare module 'vitest/browser' {
  interface BrowserCommands {
    renderOnServer: (host: HydrationHostName) => Promise<string>;
  }
}

/** Every id in the host, in document order. */
function hostIds(): string[] {
  return Array.from(
    document.querySelectorAll('ngx-test-hydration-host [id]'),
    ({ id }) => id,
  );
}

/**
 * Puts the server document into the test page. Hydration also needs the
 * comments, the whitespace and the `ng-state` script of the server body, so
 * this moves every node.
 */
function mountServerDocument(html: string): () => void {
  const server = new DOMParser().parseFromString(html, 'text/html');
  const styles = [...server.head.querySelectorAll('style')];
  const nodes = [...server.body.childNodes];
  document.head.append(...styles);
  document.body.append(...nodes);
  return () => {
    for (const node of [...styles, ...nodes]) node.remove();
  };
}

/**
 * Hydrates the markup that `server-render.node.spec.ts` checks. The page has
 * the real server output, and the same component starts on top of it.
 */
describe('hydration of server markup', () => {
  let app: ApplicationRef | undefined;
  let unmount: (() => void) | undefined;

  afterEach(() => {
    // First, so that the console guard sees an error from `destroy()`.
    vi.restoreAllMocks();
    try {
      app?.destroy();
    } finally {
      unmount?.();
      app = undefined;
      unmount = undefined;
    }
  });

  /** Mounts the server markup, reads it with `readServer`, then hydrates it. */
  async function hydrate<T>(
    host: HydrationHostName,
    readServer: () => T,
  ): Promise<T> {
    unmount = mountServerDocument(await commands.renderOnServer(host));
    const server = readServer();
    const hydrated = await bootstrapApplication(hydrationHosts[host], {
      providers: [
        provideClientHydration(),
        // A failed bootstrap returns no app and does not destroy it. Keep the
        // reference here, so `afterEach` can.
        provideAppInitializer(() => {
          app = inject(ApplicationRef);
        }),
      ],
    });
    await hydrated.whenStable();
    return server;
  }

  it('reuses the server elements and keeps their ids', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    const server = await hydrate('named', () => ({
      ids: hostIds(),
      input: requireElement(document, '#email'),
    }));

    // Angular logs a mismatch as an NG05xx error.
    expect(errors.mock.calls).toEqual([]);
    // Without hydration, Angular would replace the server elements.
    expect(requireElement(document, '#email')).toBe(server.input);
    expect(server.ids).toEqual([
      'email',
      'email-error',
      'email-hint',
      expect.stringMatching(/^hint-\d+$/u),
    ]);
    expect(hostIds()).toEqual(server.ids);
  });

  it('adds the control ARIA that the server markup lacks', async () => {
    await hydrate('named', () => null);

    const input = requireElement(document, '#email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'email-hint email-error');
    expect(input).toHaveAccessibleDescription(
      /Use your work address.*Email is required/u,
    );
  });

  it('adds the error id only at hydration when the wrapper has no fieldName', async () => {
    const serverIds = await hydrate('derived', hostIds);

    // Current behavior, tracked in #985. The server does not know the field
    // name, so the hint gets a generated id and the error gets none. The
    // client keeps the hint id that it finds in the markup.
    expect(serverIds).toEqual(['email', 'hint-1']);
    expect(hostIds()).toEqual(['email', 'email-error', 'hint-1']);
    expect(requireElement(document, '#email')).toHaveAttribute(
      'aria-describedby',
      'hint-1 email-error',
    );
  });
});
