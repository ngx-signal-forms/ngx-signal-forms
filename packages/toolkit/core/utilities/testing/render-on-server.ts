// The published Angular packages are partially compiled, so the compiler must
// load before them.
import '@angular/compiler';
import {
  bootstrapApplication,
  provideClientHydration,
} from '@angular/platform-browser';
import {
  provideServerRendering,
  renderApplication,
} from '@angular/platform-server';
import {
  hydrationHosts,
  type HydrationHostName,
} from './hydration-host.fixture';

/**
 * Renders one of the {@link hydrationHosts} in Node and returns the
 * whole HTML document.
 *
 * `@angular/platform-server/init` stays out on purpose. It adds DOM classes to
 * the global object, which would hide a read of a missing global.
 *
 * Node only. A browser spec calls it through `commands.renderOnServer(host)`.
 *
 * @internal
 */
export async function renderOnServer(host: HydrationHostName): Promise<string> {
  return renderApplication(
    (context) =>
      bootstrapApplication(
        hydrationHosts[host],
        { providers: [provideServerRendering(), provideClientHydration()] },
        context,
      ),
    {
      document:
        '<!doctype html><html lang="en"><head><title>Test</title></head>' +
        '<body><ngx-test-hydration-host></ngx-test-hydration-host></body></html>',
    },
  );
}
