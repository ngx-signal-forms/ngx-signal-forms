import {
  Injector,
  assertInInjectionContext,
  inject,
  runInInjectionContext,
} from '@angular/core';

// `Function` is intentional here: Angular uses this value only as a named
// reference for diagnostic output.
// oxlint-disable-next-line @typescript-eslint/no-unsafe-function-type, @typescript-eslint/ban-types
type InjectionContextDebugFn = Function;

/**
 * Runs work in the current or supplied Angular injection context.
 *
 * This pattern is inspired by ngxtension's `assertInjector` utility.
 * @see https://github.com/ngxtension/ngxtension-platform
 *
 * @internal
 */
export function assertInjector<Runner extends () => unknown>(
  fn: InjectionContextDebugFn,
  // Angular's Injector is inherently mutable.
  injector: Injector | undefined | null,
  runner: Runner,
): ReturnType<Runner> {
  if (!injector) {
    assertInInjectionContext(fn);
  }

  // Angular's helper returns `unknown` even when the runner is typed.
  // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the injected call returns what `runner` returns.
  return runInInjectionContext(
    injector ?? inject(Injector),
    runner,
  ) as ReturnType<Runner>;
}
