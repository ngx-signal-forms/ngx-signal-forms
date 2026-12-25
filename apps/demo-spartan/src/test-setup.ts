import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import '@analogjs/vitest-angular/setup-serializers';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';
import '@testing-library/jest-dom/vitest';
// The guard is test-only and no toolkit entry point exports it.
// oxlint-disable-next-line @nx/enforce-module-boundaries
import { installConsoleGuard } from '../../../packages/toolkit/core/utilities/testing/console-guard';

// jsdom does not implement ResizeObserver. Spartan's brain primitives
// (BrnPopover et al.) read from a shared observer at construction time, so
// we provide a no-op stub for the duration of the demo-spartan unit tests.
class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (!('ResizeObserver' in globalThis)) {
  // `globalThis` is `never` here to TypeScript, so assign through `Object`.
  Object.assign(globalThis, { ResizeObserver: ResizeObserverStub });
}

installConsoleGuard();
setupTestBed();
