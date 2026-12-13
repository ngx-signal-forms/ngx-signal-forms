import type {
  ResolvedErrorDisplayStrategy,
  ResolvedWarningDisplayStrategy,
  SubmittedStatus,
} from '../types';

/**
 * Determines if errors should be shown immediately without creating a reactive signal.
 *
 * ## What does it do?
 * Performs a synchronous check to determine if form field errors should be displayed,
 * without the overhead of creating a computed signal. This is a lightweight helper
 * for non-reactive scenarios or one-time checks.
 *
 * ## Who may call it?
 * Only {@link createErrorVisibility}, the seam that every toolkit surface
 * uses for error timing (ADR-0006). A lint rule in `oxlint.config.mts` rejects
 * any other import inside the toolkit. A second caller is a second copy of
 * the timing logic, and the copies drift apart.
 *
 * `packages/demo/debugger` is the one reader outside the toolkit. It reports
 * the rule for fields that it walks itself, without a signal for each field.
 * It is not a pattern for toolkit or consumer code.
 *
 * ## Strategy contract
 * This helper accepts a {@link ResolvedErrorDisplayStrategy} — the `'inherit'`
 * value from `ErrorDisplayStrategy` is a user-facing input that must be
 * resolved to a concrete strategy (`'immediate' | 'on-touch' | 'on-submit'`)
 * before calling this function. Route user input through
 * {@link resolveStrategyFromContext} first. Reactive surfaces should use
 * {@link createErrorVisibility},
 * which accepts the wider `ErrorDisplayStrategy` and resolves `'inherit'`
 * internally.
 *
 * ## How does it work?
 * 1. Accepts unwrapped (static) field state, strategy, and submission status
 * 2. Converts `submittedStatus` to boolean (`!== 'unsubmitted'`)
 * 3. Immediately evaluates the strategy logic
 * 4. Returns a boolean result without creating signals or subscriptions
 *
 * @param isInvalid - Whether the field is currently invalid
 * @param isTouched - Whether the field has been touched (blurred)
 * @param strategy - The resolved error display strategy (no `'inherit'`)
 * @param submittedStatus - Angular's submission status
 * @returns `true` if errors should be displayed
 *
 * @see {@link createErrorVisibility} For the seam that surfaces use
 * @see {@link ResolvedErrorDisplayStrategy} For the resolved strategy union
 * @see {@link resolveStrategyFromContext} To resolve `'inherit'` before calling this
 *
 * @internal
 */
export function shouldShowErrors(
  isInvalid: boolean,
  isTouched: boolean,
  strategy: ResolvedErrorDisplayStrategy,
  submittedStatus: SubmittedStatus,
): boolean {
  const hasSubmitted = submittedStatus !== 'unsubmitted';

  switch (strategy) {
    case 'immediate':
      return isInvalid;

    case 'on-touch':
      return isInvalid && isTouched;

    case 'on-submit':
      return isInvalid && hasSubmitted;

    default:
      strategy satisfies never;
      return isInvalid && isTouched;
  }
}

/**
 * Determines if warnings should be shown based on warning strategy.
 *
 * Unlike `shouldShowErrors`, this gates on the presence of warnings rather
 * than on `invalid()`. Angular offers no separate non-invalidating channel:
 * a `warn:`-prefixed `ValidationError` comes out of the same validator
 * pipeline and marks the field `invalid()` like any other, so `invalid()`
 * cannot tell the two apart. The toolkit splits on `kind` instead
 * (`splitByKind()` / `isWarningError()`). Warnings are non-blocking in the
 * sense the toolkit defines — they never gate submission, and they are
 * timed by their own cascade (ADR-0007).
 *
 * Only {@link createWarningVisibility} may call it, for the same reason as
 * {@link shouldShowErrors}.
 *
 * @internal
 */
export function shouldShowWarnings(
  hasWarnings: boolean,
  isTouched: boolean,
  strategy: ResolvedWarningDisplayStrategy,
  submittedStatus: SubmittedStatus,
): boolean {
  const hasSubmitted = submittedStatus !== 'unsubmitted';

  switch (strategy) {
    case 'immediate':
      return hasWarnings;

    case 'on-touch':
      return hasWarnings && isTouched;

    case 'on-submit':
      return hasWarnings && hasSubmitted;

    default:
      strategy satisfies never;
      return hasWarnings && isTouched;
  }
}
