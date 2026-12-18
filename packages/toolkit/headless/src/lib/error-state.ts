import {
  computed,
  Directive,
  effect,
  inject,
  input,
  signal,
  type Injector,
  type Signal,
} from '@angular/core';
import type { FieldTree, ValidationError } from '@angular/forms/signals';
import {
  createErrorVisibility,
  createWarningVisibility,
  NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
  readDirectErrors,
  splitByKind,
  unwrapValue,
  type ErrorDisplayStrategy,
  type ErrorReadableState,
  type NgxReactiveOrStatic,
  type NgxSignalLike,
  type SubmittedStatus,
  type WarningDisplayStrategy,
} from '@ngx-signal-forms/toolkit';
import {
  assertInjector,
  createFieldMessageIdSignals,
  resolveFieldNameFromCandidates,
  resolveSubmittedStatusFromContext,
} from '@ngx-signal-forms/toolkit/core';

import { buildHeadlessContext } from './build-headless-context';
import { resolveErrorMessage, type ResolvedError } from './utilities';

// Re-exported so the public barrel's `export { type ResolvedError } from
// './lib/error-state'` keeps resolving after the type moved to the shared
// `utilities.ts` module (see that file's docblock for why — it now also
// backs `createFieldsetAggregation()`'s return shape).
export type { ResolvedError };

/**
 * Core error-state signals shared between `createErrorState()` (the
 * standalone factory) and `NgxHeadlessErrorState` (the directive
 * variant). The split on `readDirectErrors()` is intentionally the safer
 * path: it handles a field state whose `errors()` is missing or not an
 * array, which matters for tests and for custom control adapters.
 *
 * @internal
 */
interface HeadlessErrorStateCore {
  readonly errors: Signal<readonly ValidationError[]>;
  readonly warnings: Signal<readonly ValidationError[]>;
  readonly hasErrors: Signal<boolean>;
  readonly hasWarnings: Signal<boolean>;
  readonly errorId: Signal<string | null>;
  readonly warningId: Signal<string | null>;
}

/**
 * Shared builder used by both `createErrorState()` and
 * `NgxHeadlessErrorState` to derive the error/warning split,
 * presence flags, and ARIA region IDs.
 *
 * When `errorsOverride` is provided and returns a defined array, that array
 * replaces the field-based error extraction entirely. This enables the
 * `NgxFormFieldError.errors` direct-input mode (pre-aggregated errors from
 * fieldsets) to flow through the same split/resolution pipeline as
 * field-derived errors.
 *
 * @internal
 */
export function buildHeadlessErrorState(
  fieldState: NgxSignalLike<unknown>,
  fieldName: NgxSignalLike<string | null>,
  errorsOverride?: NgxSignalLike<readonly ValidationError[] | undefined>,
): HeadlessErrorStateCore {
  const split = computed(() => {
    const override = errorsOverride?.();
    return override === undefined
      ? splitByKind(readDirectErrors(fieldState()))
      : splitByKind(override);
  });

  const ids = createFieldMessageIdSignals(fieldName);

  return {
    errors: computed(() => split().blocking),
    warnings: computed(() => split().warnings),
    hasErrors: computed(() => split().blocking.length > 0),
    hasWarnings: computed(() => split().warnings.length > 0),
    errorId: ids.errorId,
    warningId: ids.warningId,
  };
}

/**
 * Visible message state: what is actually on screen (see `GLOSSARY.md`).
 *
 * @internal
 */
interface VisibleMessageState {
  /** The field shows its blocking errors, whether or not they render. */
  readonly errorsShown: Signal<boolean>;
  readonly errorsVisible: Signal<boolean>;
  readonly warningsVisible: Signal<boolean>;
}

/**
 * Applies the visible message rule in one place for `createErrorState()` and
 * `NgxHeadlessErrorState`. A message is visible when its timing allows it,
 * it exists, and the template renders its channel. A warning is also hidden
 * while an error on the same field is visible (ADR-0007). The rule applies in
 * every mode, direct-errors mode included, where `shouldShowWarnings()` stays
 * `true` because it reports message timing only.
 *
 * @internal
 */
function buildVisibleMessageState(state: {
  readonly shouldShowErrors: Signal<boolean>;
  readonly shouldShowWarnings: Signal<boolean>;
  readonly hasErrors: Signal<boolean>;
  readonly hasWarnings: Signal<boolean>;
  readonly renders?: Signal<NgxHeadlessErrorChannels>;
}): VisibleMessageState {
  const renders = state.renders ?? (() => 'both');
  const errorsShown = computed(
    () => state.shouldShowErrors() && state.hasErrors(),
  );
  const errorsVisible = computed(
    () => renders() !== 'warnings' && errorsShown(),
  );
  const warningsVisible = computed(
    () =>
      renders() !== 'errors' &&
      !errorsVisible() &&
      state.shouldShowWarnings() &&
      state.hasWarnings(),
  );
  return { errorsShown, errorsVisible, warningsVisible };
}

/**
 * Options for creating error state signals.
 *
 * @group Reactive Primitives
 */
export interface CreateErrorStateOptions<TValue = unknown> {
  /** Form field FieldTree */
  readonly field: FieldTree<TValue>;
  /** Field name for ID generation. `null` disables ID generation. */
  readonly fieldName: NgxReactiveOrStatic<string | null>;
  /**
   * Error display strategy override.
   *
   * Resolution order: this option (when not `'inherit'`) → ambient
   * `NGX_SIGNAL_FORM_CONTEXT.errorStrategy` → the global
   * `NGX_SIGNAL_FORMS_CONFIG.defaultErrorStrategy` → `'on-touch'`. This
   * mirrors `NgxHeadlessFieldset.resolvedStrategy`'s cascade so config-level
   * defaults apply consistently across headless surfaces even outside a
   * form context.
   */
  readonly strategy?: NgxReactiveOrStatic<ErrorDisplayStrategy>;
  /**
   * Warning display strategy override, independent of {@link strategy}.
   *
   * Resolution order: this option (when not `'inherit'`) → ambient
   * `NGX_SIGNAL_FORM_CONTEXT.warningStrategy` → the global
   * `NGX_SIGNAL_FORMS_CONFIG.defaultWarningStrategy` → `'on-touch'`. No tier
   * consults `defaultErrorStrategy`, so an ambient `'on-submit'` meant for
   * blocking errors never silently gates warnings (ADR-0007).
   */
  readonly warningStrategy?: NgxReactiveOrStatic<WarningDisplayStrategy>;
  /**
   * Submitted status override.
   *
   * Resolution order: this option (when not `undefined`) → ambient
   * `NGX_SIGNAL_FORM_CONTEXT.submittedStatus` → `undefined`.
   */
  readonly submittedStatus?: NgxReactiveOrStatic<SubmittedStatus | undefined>;
  /**
   * Optional injector for use outside an Angular injection context (e.g.
   * unit tests, `runInInjectionContext` wrappers). When omitted the
   * function must be called inside a DI context. Mirrors the `injector`
   * escape hatch on the sibling factories `createErrorVisibility()` and
   * `createErrorMessageSignal()`.
   */
  // Angular's Injector is inherently mutable; Readonly<Injector> is not practical here.
  readonly injector?: Injector;
}

/**
 * Error state signals returned by createErrorState.
 *
 * @group Reactive Primitives
 */
export interface ErrorStateResult {
  /** Whether to show errors */
  readonly shouldShowErrors: Signal<boolean>;
  /** Whether to show warnings */
  readonly shouldShowWarnings: Signal<boolean>;
  /**
   * Whether the blocking errors are on screen: their timing allows them and
   * the field has at least one.
   */
  readonly errorsVisible: Signal<boolean>;
  /**
   * Whether the warnings are on screen: their timing allows them, the field
   * has at least one, and no visible error hides them.
   */
  readonly warningsVisible: Signal<boolean>;
  /** Raw blocking errors */
  readonly errors: Signal<readonly ValidationError[]>;
  /** Raw warning errors */
  readonly warnings: Signal<readonly ValidationError[]>;
  /** Whether there are blocking errors */
  readonly hasErrors: Signal<boolean>;
  /** Whether there are warnings */
  readonly hasWarnings: Signal<boolean>;
  /** Generated error region ID, or `null` when no fieldName is resolvable */
  readonly errorId: Signal<string | null>;
  /** Generated warning region ID, or `null` when no fieldName is resolvable */
  readonly warningId: Signal<string | null>;
  /** Resolved field name */
  readonly fieldName: Signal<string | null>;
}

/**
 * Creates error state signals for a form field.
 *
 * This utility provides the same state management as NgxHeadlessErrorState
 * but as standalone signals for programmatic use. When no `strategy` is
 * provided, it resolves from the ambient `NGX_SIGNAL_FORM_CONTEXT` (installed
 * by the parent form host directive, `NgxSignalForm` on
 * `form[formRoot][ngxSignalForm]`) and falls back to `'on-touch'`. The same
 * precedence applies to `submittedStatus`.
 *
 * @example
 * ```typescript
 * const formData = signal({ email: '' });
 * const contactForm = form(
 *   formData,
 *   schema((path) => {
 *     required(path.email);
 *     email(path.email);
 *   }),
 * );
 *
 * const errorState = createErrorState({
 *   field: contactForm.email,
 *   fieldName: 'email',
 * });
 *
 * // Use in templates
 * effect(() => {
 *   if (errorState.shouldShowErrors() && errorState.hasErrors()) {
 *     console.log('Errors:', errorState.errors());
 *   }
 * });
 * ```
 *
 * @remarks
 * **Injection context required, unless `options.injector` is passed.** This
 * factory creates `computed()` signals internally, so by default it must be
 * called inside an injection context (constructor, field initializer, or
 * `runInInjectionContext`). Pass `options.injector` to call it imperatively
 * outside one (tests, services) — mirrors the `injector` escape hatch on
 * `createErrorVisibility()` / `createErrorMessageSignal()`.
 *
 * @remarks
 * **Warnings run on their own cascade.** Toolkit warnings are
 * `ValidationError`s with `kind: 'warn:*'` produced by the same validator
 * pipeline as blocking errors, so Angular marks `field.invalid() === true`
 * for them like any other error — `invalid()` cannot tell the two channels
 * apart. `shouldShowWarnings` therefore does not reuse the error decision:
 * it runs the warning cascade (`warningStrategy` option → form context
 * `warningStrategy()` → `defaultWarningStrategy` → `'on-touch'`), gates on
 * warning *presence* from `splitByKind()` rather than on `invalid()`, and
 * stays `false` while a blocking error is visible on the same field
 * (ADR-0007).
 *
 * @see {@link splitByKind} and {@link isWarningError} for the warning
 *   convention.
 *
 * @group Reactive Primitives
 */
export function createErrorState<TValue = unknown>(
  options: Readonly<CreateErrorStateOptions<TValue>>,
): ErrorStateResult {
  return assertInjector(createErrorState, options.injector, () =>
    createErrorStateInternal(options),
  );
}

function createErrorStateInternal<TValue = unknown>(
  options: Readonly<CreateErrorStateOptions<TValue>>,
): ErrorStateResult {
  const { field, fieldName, strategy, warningStrategy, submittedStatus } =
    options;

  // Falls back to the global `defaultErrorStrategy` config (same cascade
  // `NgxHeadlessFieldset` applies) when neither an explicit `strategy` nor a
  // form context is present, keeping standalone usage consistent regardless
  // of which headless surface a consumer reaches for.
  const { config } = buildHeadlessContext();

  const fieldState = computed(() => field());

  const resolvedFieldName = computed(() => unwrapValue(fieldName));

  // Routes strategy + submitted-status resolution and the visibility
  // computed itself through the shared `createErrorVisibility` seam
  // (ADR-0006) instead of re-inlining strategy resolution,
  // submitted-status resolution, and the visibility computation.
  const showErrorsSignal = createErrorVisibility(fieldState, {
    strategy,
    submittedStatus,
    configDefault: config.defaultErrorStrategy,
  });

  const core = buildHeadlessErrorState(fieldState, resolvedFieldName);

  // The warning channel gets its own seam call (ADR-0006) running the warning
  // cascade of ADR-0007, so an ambient `'on-submit'` error strategy does not
  // hold a weak-password warning back until submit. Presence comes from the
  // split (`core.hasWarnings`) rather than `invalid()`, and a blocking error
  // that is actually on screen owns the message region until it clears.
  const showWarningsSignal = createWarningVisibility(fieldState, {
    strategy: warningStrategy,
    submittedStatus,
    configDefault: config.defaultWarningStrategy,
    hasWarnings: core.hasWarnings,
    errorVisibility: () => showErrorsSignal() && core.hasErrors(),
  });

  const { errorsVisible, warningsVisible } = buildVisibleMessageState({
    shouldShowErrors: showErrorsSignal,
    shouldShowWarnings: showWarningsSignal,
    hasErrors: core.hasErrors,
    hasWarnings: core.hasWarnings,
  });

  return {
    shouldShowErrors: showErrorsSignal,
    shouldShowWarnings: showWarningsSignal,
    errorsVisible,
    warningsVisible,
    ...core,
    fieldName: resolvedFieldName,
  };
}

/**
 * Which message channels a headless template renders: blocking `'errors'`,
 * non-blocking `'warnings'`, or `'both'`.
 *
 * @group Directives
 */
export type NgxHeadlessErrorChannels = 'both' | 'errors' | 'warnings';

/**
 * Error state signals exposed by the headless directive.
 *
 * These signals provide all the state needed for custom error display implementations.
 *
 * @group Directives
 */
export interface ErrorStateSignals {
  /** Whether to show errors based on the current strategy */
  readonly shouldShowErrors: Signal<boolean>;
  /** Whether to show warnings based on the current strategy */
  readonly shouldShowWarnings: Signal<boolean>;
  /**
   * Whether the blocking errors are on screen: their timing allows them, the
   * field has at least one, and the template renders the error channel.
   * Render the error element exactly when this is `true`.
   */
  readonly errorsVisible: Signal<boolean>;
  /**
   * Whether the warnings are on screen: their timing allows them, the field
   * has at least one, the template renders the warning channel, and no
   * visible error hides them. Render the warning element exactly when this
   * is `true`.
   */
  readonly warningsVisible: Signal<boolean>;
  /** Raw blocking errors from the field */
  readonly errors: Signal<readonly ValidationError[]>;
  /** Raw warning errors from the field */
  readonly warnings: Signal<readonly ValidationError[]>;
  /** Resolved errors with messages */
  readonly resolvedErrors: Signal<readonly ResolvedError[]>;
  /** Resolved warnings with messages */
  readonly resolvedWarnings: Signal<readonly ResolvedError[]>;
  /** Whether the field has blocking errors */
  readonly hasErrors: Signal<boolean>;
  /** Whether the field has warnings */
  readonly hasWarnings: Signal<boolean>;
  /** Generated error ID for aria-describedby, or `null` when no fieldName is resolvable */
  readonly errorId: Signal<string | null>;
  /** Generated warning ID for aria-describedby, or `null` when no fieldName is resolvable */
  readonly warningId: Signal<string | null>;
}

/**
 * Headless error state directive for custom error display implementations.
 *
 * Extracts error state logic from `NgxFormFieldError` into a renderless
 * directive that exposes signals for custom templates.
 *
 * ## Features
 *
 * - **Renderless**: No template output - use with custom templates
 * - **Strategy-aware**: Respects error display strategy (on-touch, immediate, etc.)
 * - **Warning support**: Separates blocking errors from non-blocking warnings
 * - **Message resolution**: 3-tier message priority (validator, registry, default)
 * - **ARIA IDs**: Auto-generates error/warning IDs for accessibility
 *
 * ## Usage
 *
 * ```html
 * <div
 *   ngxHeadlessErrorState
 *   #errorState="errorState"
 *   [field]="form.email"
 *   fieldName="email"
 * >
 *   @if (errorState.errorsVisible()) {
 *     <my-custom-error-display
 *       [id]="errorState.errorId()"
 *       [errors]="errorState.resolvedErrors()"
 *     />
 *   }
 *   @if (errorState.warningsVisible()) {
 *     <my-custom-warning-display
 *       [id]="errorState.warningId()"
 *       [warnings]="errorState.resolvedWarnings()"
 *     />
 *   }
 * </div>
 * ```
 *
 * `errorsVisible()` and `warningsVisible()` tell the template what is on
 * screen. They apply the same rules as `NgxFormFieldError`, including that a
 * visible error hides the warning.
 *
 * ## With Form Context (for on-submit strategy)
 *
 * ```html
 * <form [formRoot]="form" ngxSignalForm errorStrategy="on-submit">
 *   <div ngxHeadlessErrorState #errorState="errorState" [field]="form.email" fieldName="email">
 *     @if (errorState.errorsVisible()) {
 *       @for (error of errorState.resolvedErrors(); track error.kind) {
 *         <span class="error">{{ error.message }}</span>
 *       }
 *     }
 *   </div>
 * </form>
 * ```
 *
 * @template TValue The type of the field value
 *
 * @group Directives
 */
@Directive({
  selector: '[ngxHeadlessErrorState]',
  exportAs: 'errorState',
})
export class NgxHeadlessErrorState<
  TValue = unknown,
> implements ErrorStateSignals {
  readonly #context = buildHeadlessContext();
  readonly #injectedContext = this.#context.formContext;
  readonly #errorMessagesRegistry = this.#context.errorMessagesRegistry;
  readonly #config = this.#context.config;

  /**
   * Field-visibility registry from the nearest `[ngxSignalForm]` host, or
   * `null` outside one. See the constructor.
   */
  readonly #visibilityRegistry = inject(
    NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
    { optional: true },
  );

  /**
   * Bridged field-state signal, set by host components that cannot forward
   * their `[formField]` input via `hostDirectives` inputs (because
   * `[formField]` conflicts with Angular's `FormField` directive selector).
   *
   * Host components call `connectFieldState()` in their constructor to
   * provide a reactive signal of the current field state
   * (`Partial<ErrorReadableState> | null | undefined`), not the `FieldTree`
   * itself, so this directive can compute strategy-based visibility and
   * error-split. `null` until connected.
   */
  readonly #bridgedFieldState = signal<Signal<
    Partial<ErrorReadableState> | null | undefined
  > | null>(null);

  /**
   * Bridged field name, set by host components that resolve the name
   * themselves (`NgxFormFieldError` reads its own input or the wrapper
   * context). `null` until connected. See {@link connectFieldName}.
   */
  readonly #bridgedFieldName = signal<Signal<string | null> | null>(null);

  /**
   * The Signal Forms field to track error state for.
   *
   * Optional when `errorsOverride` is provided (direct-errors mode) or when
   * the host component calls `connectFieldState()`. When neither is supplied
   * the directive renders as an empty, always-visible shell — the host
   * component controls visibility via its own conditions.
   */
  readonly field = input<FieldTree<TValue>>();

  /**
   * The field name for generating error/warning IDs.
   * Pass `null` (or omit) to disable ID generation (e.g. when the field name
   * cannot be resolved yet).
   *
   * @default null
   */
  readonly fieldName = input<string | null>(null);

  /**
   * Error display strategy override.
   * If undefined, inherits from form context or defaults to 'on-touch'.
   */
  readonly strategy = input<ErrorDisplayStrategy | undefined>();

  /**
   * Warning display strategy override, independent of {@link strategy}.
   *
   * Cascade: this input → form context `warningStrategy()` →
   * `NGX_SIGNAL_FORMS_CONFIG.defaultWarningStrategy` → `'on-touch'`. No tier
   * consults `defaultErrorStrategy`.
   */
  readonly warningStrategy = input<WarningDisplayStrategy | undefined>();

  /**
   * Form submission status (optional).
   * Only needed for 'on-submit' strategy.
   */
  readonly submittedStatus = input<SubmittedStatus | undefined>();

  /**
   * Pre-aggregated errors that replace field-based error extraction.
   *
   * Accepts a plain array or a reactive source (`Signal<…>` / `() => …`) —
   * unwrapped internally via {@link unwrapValue}. When provided, errors and
   * warnings are derived from this value rather than from `field`. Useful
   * for fieldsets or custom components that compute their own error lists
   * (e.g. `NgxFormFieldset.filteredErrorsSignal`). In this mode `field` is
   * not required and `shouldShowErrors` always returns `true` (the caller
   * controls timing). `errorsVisible()` and `warningsVisible()` still apply
   * the visible message rules, so a visible error hides the warning.
   */
  readonly errorsOverride =
    input<NgxReactiveOrStatic<readonly ValidationError[]>>();

  /**
   * Which channels the template renders. `NgxHeadlessErrorState` renders no
   * DOM, so it cannot tell. Set `'warnings'` when the template has no error
   * element, or `'errors'` when it has no warning element. The directive then
   * does not put the id of the missing element in the control's
   * `aria-describedby`, so no id points to nothing (WCAG 1.3.1).
   *
   * `aria-invalid` still follows the real error state. This input changes
   * which ids auto-ARIA links. It does not change when messages show or what
   * `shouldShowErrors()` and `shouldShowWarnings()` return.
   *
   * @default 'both'
   */
  readonly renders = input<NgxHeadlessErrorChannels>('both');

  /**
   * Bridges a host component's field input to this directive when the
   * component cannot forward `formField` via `hostDirectives` inputs
   * (because `[formField]` conflicts with Angular's `FormField` directive
   * selector `[formField]`).
   *
   * Call this once from the host component's constructor after `inject()`
   * resolves this directive:
   *
   * ```typescript
   * constructor() {
   *   inject(NgxHeadlessErrorState).connectFieldState(
   *     computed(() => this.formField()?.()),
   *   );
   * }
   * ```
   *
   * Not intended for external callers outside of `NgxFormFieldError`.
   * @internal
   */
  connectFieldState(
    s: Signal<Partial<ErrorReadableState> | null | undefined>,
  ): void {
    this.#bridgedFieldState.set(s);
  }

  /**
   * Bridges a host component's resolved field name to this directive, so the
   * message ids and the registry entry use it. The `fieldName` input wins
   * when it is set. The directive does not read the wrapper context itself.
   *
   * Call this once from the host component's constructor, like
   * {@link connectFieldState}.
   *
   * Not intended for external callers outside of `NgxFormFieldError`.
   * @internal
   */
  connectFieldName(s: Signal<string | null>): void {
    this.#bridgedFieldName.set(s);
  }

  /**
   * Resolved submission status after applying form-context defaults.
   * Exposed so that host components composing this directive via
   * `hostDirectives` can reuse the resolved value without re-calling
   * `resolveSubmittedStatusFromContext`.
   */
  readonly resolvedSubmittedStatus = computed<SubmittedStatus | undefined>(() =>
    resolveSubmittedStatusFromContext(
      this.submittedStatus(),
      this.#injectedContext,
    ),
  );

  /**
   * Resolved field state from: (1) `field` input, or (2) a bridged signal
   * connected via `connectFieldState()`. `undefined` when neither is set.
   */
  readonly #fieldState = computed<
    Partial<ErrorReadableState> | null | undefined
  >(() => this.field()?.() ?? this.#bridgedFieldState()?.());

  /**
   * `fieldName`, else the bridged name (see {@link connectFieldName}), each
   * trimmed, or `null` when neither has a non-blank value. The ids and the
   * registry entry both use it, so they match the `email-error` id and the
   * `email` key that auto-ARIA derives from the control's `id`.
   */
  readonly #resolvedFieldName = computed(() =>
    resolveFieldNameFromCandidates(
      this.fieldName(),
      this.#bridgedFieldName()?.(),
    ),
  );

  readonly #core = buildHeadlessErrorState(
    this.#fieldState,
    this.#resolvedFieldName,
    computed(() => {
      const override = this.errorsOverride();
      return override === undefined ? undefined : unwrapValue(override);
    }),
  );

  readonly errorId = this.#core.errorId;
  readonly warningId = this.#core.warningId;
  readonly errors = this.#core.errors;
  readonly warnings = this.#core.warnings;
  readonly hasErrors = this.#core.hasErrors;
  readonly hasWarnings = this.#core.hasWarnings;

  /**
   * Resolution order: `strategy` input (when not `'inherit'`) → ambient
   * form context → the global `NGX_SIGNAL_FORMS_CONFIG.defaultErrorStrategy`
   * → `'on-touch'`. Mirrors `NgxHeadlessFieldset.resolvedStrategy`'s cascade
   * so standalone usage (no `[ngxSignalForm]` host) behaves consistently
   * regardless of which headless surface a consumer reaches for.
   */
  readonly #strategyBasedShowErrors = createErrorVisibility(this.#fieldState, {
    strategy: this.strategy,
    submittedStatus: this.submittedStatus,
    configDefault: this.#config.defaultErrorStrategy,
  });

  /**
   * Warning timing, routed through the shared `createWarningVisibility` seam
   * (ADR-0006) so the four-tier warning cascade of ADR-0007 is composed in
   * one place rather than re-assembled here.
   *
   * Presence comes from {@link hasWarnings} rather than the field's own
   * `errors()`, because direct-errors mode (`errorsOverride`) supplies the
   * warning list from outside the field. `errorVisibility` mirrors what the
   * renderers already enforce (`NgxFormFieldError.errorContainerVisible`):
   * a blocking error that is actually on screen owns the message region, so
   * the warning waits.
   */
  readonly #strategyBasedShowWarnings = createWarningVisibility(
    this.#fieldState,
    {
      strategy: this.warningStrategy,
      submittedStatus: this.submittedStatus,
      configDefault: this.#config.defaultWarningStrategy,
      hasWarnings: this.hasWarnings,
      errorVisibility: () =>
        this.#strategyBasedShowErrors() && this.hasErrors(),
    },
  );

  /**
   * Whether errors should be shown based on strategy.
   *
   * Returns `true` unconditionally in two cases:
   * 1. **Direct-errors mode** — `errorsOverride` is bound. Strategy gating
   *    is intentionally bypassed here: callers using `errorsOverride` (e.g.
   *    `NgxFormFieldset.filteredErrorsSignal`) already aggregate and gate
   *    their own error lists upstream, so a second strategy filter here
   *    would double-gate. Visibility is delegated to the caller via
   *    `hasErrors`/`hasWarnings`.
   * 2. **No field state available** — neither `field` nor a bridged value
   *    via `connectFieldState()` is set. The host controls visibility
   *    through its own template conditions.
   *
   * The bridge slot is checked by *value*, not by presence: host components
   * that compose this directive via `hostDirectives` always call
   * `connectFieldState()` in their constructor, so the slot is non-null
   * even when the host's `[formField]` input is unbound.
   */
  readonly shouldShowErrors = computed(() => {
    if (this.errorsOverride()) return true;
    if (!this.field() && this.#bridgedFieldState()?.() == null) return true;
    return this.#strategyBasedShowErrors();
  });

  /**
   * Whether warnings should be shown, timed by {@link warningStrategy}'s own
   * cascade rather than the blocking-error one.
   *
   * The two unconditional-`true` cases are the same as
   * {@link shouldShowErrors}, and for the same reasons — direct-errors mode
   * delegates gating upstream, and with no field state the host owns
   * visibility. The strategy branch differs: it runs the warning cascade,
   * gates on warning presence rather than `invalid()`, and stays `false`
   * while a blocking error is visible on this field (ADR-0007).
   *
   * This is message timing only. In direct-errors mode it stays `true` while
   * an error shows. Read {@link warningsVisible} to know whether the warning
   * is on screen.
   */
  readonly shouldShowWarnings = computed(() => {
    if (this.errorsOverride()) return true;
    if (!this.field() && this.#bridgedFieldState()?.() == null) return true;
    return this.#strategyBasedShowWarnings();
  });

  /**
   * Resolved error messages using 3-tier priority.
   */
  readonly resolvedErrors: Signal<readonly ResolvedError[]> = computed(() =>
    this.errors().map((error) => ({
      kind: error.kind,
      message: this.#resolveErrorMessage(error),
    })),
  );

  /**
   * Resolved warning messages.
   */
  readonly resolvedWarnings: Signal<readonly ResolvedError[]> = computed(() =>
    this.warnings().map((warning) => ({
      kind: warning.kind,
      message: this.#resolveErrorMessage(warning),
    })),
  );

  readonly #visible = buildVisibleMessageState({
    shouldShowErrors: this.shouldShowErrors,
    shouldShowWarnings: this.shouldShowWarnings,
    hasErrors: this.hasErrors,
    hasWarnings: this.hasWarnings,
    renders: this.renders,
  });

  /**
   * Whether the blocking errors are on screen: their timing allows them, the
   * field has at least one, and the template renders the error channel (see
   * {@link renders}). Render the error element exactly when this is `true`.
   */
  readonly errorsVisible = this.#visible.errorsVisible;

  /**
   * Whether the warnings are on screen: their timing allows them, the field
   * has at least one, the template renders the warning channel, and no
   * visible error hides them. This last rule also applies in direct-errors
   * mode. Render the warning element exactly when this is `true`.
   */
  readonly warningsVisible = this.#visible.warningsVisible;

  constructor() {
    // Publishes the visible message state to the form's field-visibility
    // registry, under the resolved field name (the input or the bridged
    // name). Auto-ARIA reads that entry when no `NgxFieldIdentity` has
    // published a strategy for the field (ADR-0010), so `aria-invalid` and
    // `aria-describedby` follow a local `strategy` or `warningStrategy` too.
    //
    // It registers `errorsVisible` and `warningsVisible`, the booleans that
    // give the error and warning elements their ids, not a strategy for
    // auto-ARIA to resolve again. `shouldShowErrors` stays on the real error
    // state, so `aria-invalid` does not depend on which channels render. It
    // does nothing without a registry (no `[ngxSignalForm]` ancestor) or
    // without a resolved name. This is the only registration for each error
    // renderer: `NgxFormFieldError` bridges its name here and does not
    // register by itself.
    effect((onCleanup) => {
      const registry = this.#visibilityRegistry;
      const fieldName = this.#resolvedFieldName();

      if (!registry || fieldName === null) {
        return;
      }

      onCleanup(
        registry.register({
          fieldName,
          errorContainerVisible: this.#visible.errorsVisible,
          warningContainerVisible: this.#visible.warningsVisible,
          shouldShowErrors: this.#visible.errorsShown,
        }),
      );
    });
  }

  #resolveErrorMessage(error: ValidationError): string {
    return resolveErrorMessage(error, this.#errorMessagesRegistry);
  }
}
