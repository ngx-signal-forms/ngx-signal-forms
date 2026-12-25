import {
  afterEveryRender,
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  Injector,
  isDevMode,
  signal,
} from '@angular/core';
import { FORM_FIELD, type FieldState } from '@angular/forms/signals';
import { createAriaRequiredSignal } from '../utilities/aria/create-aria-required-signal';
import {
  NGX_SIGNAL_FORM_ARIA_MODE,
  NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
  NGX_SIGNAL_FORM_HINT_REGISTRY,
  NGX_SIGNAL_FORMS_CONFIG,
  type NgxSignalFormFieldVisibilityDescriptor,
} from '../tokens';
import { createAriaInvalidSignal } from '../utilities/aria/create-aria-invalid-signal';
import {
  generateErrorId,
  generateWarningId,
  resolveFieldName,
} from '../utilities/field-resolution';
import { devWarnOnce, type WarnOnceRef } from '../utilities/dev-warn-once';
import { createErrorVisibility } from '../utilities/create-error-visibility';
import { createWarningVisibility } from '../utilities/create-warning-visibility';
import { createAriaDescribedBySignal } from '../utilities/aria/create-aria-described-by-signal';
import { composeFeedbackIds } from '../utilities/aria/feedback-ids';
import { createHintIdsSignal } from '../utilities/aria/create-hint-ids-signal';
import { isBlockingError } from '../utilities/warning-error';
import {
  isElementCssVisible,
  NgxFieldIdentity,
} from '../services/field-identity';

interface AutoAriaDomSnapshot {
  readonly fieldName: string | null;
  readonly describedBy: string | null;
  readonly ariaInvalid: string | null;
  readonly ariaRequired: string | null;
  readonly role: string | null;
  readonly tagName: string;
  /**
   * Whether *this* control had a CSS layout box as of the last read phase.
   *
   * Probed from the directive's own host element rather than read off a
   * wrapper-published flag, so it works for any wrapper (or none) and so each
   * control in a multi-control cluster tracks its own layout state instead of
   * inheriting the cluster's first control's.
   */
  readonly isControlVisible: boolean;
}

const INITIAL_DOM_SNAPSHOT: AutoAriaDomSnapshot = {
  fieldName: null,
  describedBy: null,
  ariaInvalid: null,
  ariaRequired: null,
  role: null,
  tagName: '',
  // Assume laid out until a real read phase says otherwise, so ARIA is never
  // stripped on the strength of a pre-layout probe.
  isControlVisible: true,
};

/**
 * Explicit ARIA roles that WAI-ARIA 1.2 lists as supporting `aria-required`
 * (directly or through role inheritance):
 * https://w3c.github.io/aria/#aria-required
 *
 * A custom host with a role outside this set — or with no role at all — does
 * not get `aria-required`; native form controls (`<input>`, `<select>`,
 * `<textarea>`) are handled separately since they carry no explicit `role`.
 */
const ARIA_REQUIRED_SUPPORTED_ROLES = new Set([
  'checkbox',
  'combobox',
  'columnheader',
  'gridcell',
  'listbox',
  'radiogroup',
  'rowheader',
  'searchbox',
  'spinbutton',
  'switch',
  'textbox',
  'tree',
  'treegrid',
]);

const NATIVE_FORM_CONTROL_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);

/**
 * Resolves the effective ARIA role from a raw `role` attribute value.
 *
 * WAI-ARIA allows a space-separated list of fallback roles — only the first
 * token is the element's role, and browsers match role tokens
 * case-insensitively. Returns `null` for a `null`/empty/whitespace-only
 * attribute, which callers treat the same as "no role".
 */
function resolveEffectiveRole(rawRole: string | null): string | null {
  return rawRole?.trim().split(/\s+/u)[0]?.toLowerCase() || null;
}

/** Splits an attribute that holds a space-separated list of ids. */
function splitIds(value: string | null): string[] {
  return value?.split(/\s+/u).filter(Boolean) ?? [];
}

/**
 * CSS selector matching a descendant that looks like its own bound control:
 * a native form control, or an element with a role that supports
 * `aria-required` (see {@link ARIA_REQUIRED_SUPPORTED_ROLES}). Deliberately
 * narrower than "any `[role]`" — a decorative `role="img"` or a status
 * region inside a role-less host is not a control, so it must not hide the
 * missing-role warning.
 */
const DESCENDANT_CONTROL_SELECTOR = [
  ...[...NATIVE_FORM_CONTROL_TAGS].map((tag) => tag.toLowerCase()),
  ...[...ARIA_REQUIRED_SUPPORTED_ROLES].map((role) => `[role="${role}"]`),
].join(', ');

/**
 * Automatically manages ARIA attributes for Signal Forms controls.
 *
 * Adds:
 * - `aria-invalid`: Reflects the field's validation state
 * - `aria-required`: Reflects `FieldState.required()`
 * - `aria-describedby`: Links to the error, warning and hint regions that
 *   are currently rendered
 *
 * **Selector Strategy**: Automatically applies to all form controls with `[formField]` attribute,
 * except radio buttons and standard checkboxes. Checkbox-based switches opt back in
 * with `role="switch"`, and explicit control semantics can opt checkbox/radio hosts in
 * without relying on native-role heuristics.
 *
 * `<ngx-form-field-error>` and `<ngx-form-field-character-count>` also take
 * `[formField]`, but they are feedback, not controls. The catch-all selector
 * excludes them, so their hosts get no `aria-invalid` and no missing-role
 * warning.
 *
 * `<ngx-form-field-wrapper>` also matches. Auto-ARIA manages its host only when
 * the host has a role, which means that it wraps a radio or checkbox group.
 * Other wrapper hosts keep the `aria-describedby` ids that the author wrote.
 *
 * **Ownership model**:
 * - default: toolkit owns `aria-invalid`, `aria-required`, and `aria-describedby`
 * - `ngxSignalFormControlAria="manual"`: the control owns those ARIA attributes
 * - `ngxSignalFormAutoAriaDisabled`: disable toolkit participation entirely for bespoke hosts
 *
 * @example
 * ```html
 * <!-- Automatic ARIA (enabled by default) -->
 * <label for="email">Email</label>
 * <input id="email" [formField]="form.email" />
 * <!-- Result: aria-invalid="true" aria-describedby="email-error" when invalid -->
 *
 * <!-- Opt-out -->
 * <input [formField]="form.custom" ngxSignalFormAutoAriaDisabled />
 * ```
 */
@Directive({
  selector: `
    input[type="checkbox"][ngxSignalFormControl][formField]:not([ngxSignalFormAutoAriaDisabled]),
    input[type="radio"][ngxSignalFormControl][formField]:not([ngxSignalFormAutoAriaDisabled]),
    input[type="checkbox"][role="switch"][formField]:not([ngxSignalFormAutoAriaDisabled]),
    input[formField]:not([ngxSignalFormAutoAriaDisabled]):not([type="radio"]):not([type="checkbox"]),
    textarea[formField]:not([ngxSignalFormAutoAriaDisabled]),
    select[formField]:not([ngxSignalFormAutoAriaDisabled]),
    [formField]:not(input):not(textarea):not(select):not(ngx-form-field-error):not(ngx-form-field-character-count):not([ngxSignalFormAutoAriaDisabled])
  `,
})
export class NgxSignalFormAutoAria {
  /**
   * Resolves the `FieldState` for the currently bound control.
   *
   * Covers the `FORM_FIELD`-provided sibling case where `field()` is still
   * unset on first read: Angular's `FormField.field` is an `InputSignal<Field<T>>`
   * that can be `undefined` before the binding materializes, and the
   * fallback to `state()` lets sibling directives keep working during that
   * window. Do not collapse the two branches.
   */
  #resolveFieldState(): FieldState<unknown> | null {
    const field = this.#formField.field();
    const fieldState =
      typeof field === 'function' ? field() : this.#formField.state();

    // oxlint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Angular types the state as non-null, but it can be missing before the binding exists.
    return fieldState ?? null;
  }

  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly #isWrapperHost =
    this.#element.nativeElement.localName === 'ngx-form-field-wrapper';
  /** The ids on the host before any binding ran, as the wrapper reads them. */
  readonly #authoredDescribedByIds = splitIds(
    this.#element.nativeElement.getAttribute('aria-describedby'),
  );
  readonly #injector = inject(Injector);
  readonly #destroyRef = inject(DestroyRef);
  // `NGX_SIGNAL_FORMS_CONFIG` has a root `factory` (see `../tokens.ts`), so
  // `inject()` always resolves a value here — no `{ optional: true }` needed.
  // Declared ahead of the visibility fields, which read it on init.
  readonly #config = inject(NGX_SIGNAL_FORMS_CONFIG);
  readonly #ariaModeSignal = inject(NGX_SIGNAL_FORM_ARIA_MODE, {
    optional: true,
    self: true,
  });
  readonly #hintRegistry = inject(NGX_SIGNAL_FORM_HINT_REGISTRY, {
    optional: true,
  });

  /**
   * Field-visibility registry contributed by the nearest `[ngxSignalForm]`
   * host, if any. The fallback channel for field-level `strategy`/
   * `warningStrategy` overrides that {@link #fieldIdentity} cannot see — a
   * standalone (wrapper-less) `<ngx-form-field-error>` is a sibling of the
   * bound control, not an ancestor, so there is no shared element injector
   * for it to publish an identity through. See
   * `#registryVisibilityEntry`.
   */
  readonly #visibilityRegistry = inject(
    NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
    { optional: true },
  );

  /**
   * Shared field-identity service, provided by the nearest `NgxFormFieldWrapper`.
   * When present, field-name resolution and ID generation are delegated to the
   * identity service so the wrapper and auto-aria share the same source of
   * truth. When absent (standalone auto-aria usage without a wrapper), the
   * directive falls back to reading the element's `id` attribute directly.
   */
  readonly #fieldIdentity = inject(NgxFieldIdentity, { optional: true });

  /// Inject Angular's FormField to avoid creating a duplicate `formField` input,
  /// which triggers the pass-through flag and disables FormField's blur/value binding.
  readonly #formField = inject(FORM_FIELD);

  readonly #domSnapshot = signal(INITIAL_DOM_SNAPSHOT);
  readonly #managedDescribedByIds = signal<readonly string[]>([]);

  /**
   * One-shot dev-mode diagnostic flag for {@link #readPreservedDescribedBy}.
   * Relocating managed ARIA to an inner combobox (see {@link #ariaTarget})
   * strips `aria-describedby` off the host every write tick; the first tick
   * that finds an author-written value there is the only one worth telling
   * the author about.
   */
  readonly #describedByRelocationWarned: WarnOnceRef = { current: false };

  /**
   * One-shot dev-mode diagnostic flag for the {@link ariaRequired} role
   * check — warns once per instance when a custom host has no role that
   * supports `aria-required`.
   */
  readonly #ariaRequiredRoleWarned: WarnOnceRef = { current: false };

  /** One-shot dev-mode diagnostic flag for {@link #warnMissingDescription}. */
  readonly #missingDescriptionWarned: WarnOnceRef = { current: false };

  readonly #isManualAriaMode = computed(() => {
    return this.#ariaModeSignal?.() === 'manual';
  });

  /**
   * Whether the previous `afterEveryRender` write tick ran in manual mode —
   * `null` before the first tick has run. Plain instance state (not a
   * signal): it is only read/written imperatively inside the write callback
   * and never needs to trigger reactivity on its own.
   *
   * Used solely to detect the auto → manual transition tick (previous tick
   * was `false`, this tick is manual), so the toolkit-written
   * `aria-invalid`/`aria-required` values — kept in sync every tick in
   * auto mode — can be cleared exactly once when ownership passes to
   * the consumer, instead of being silently adopted as the new "manual"
   * snapshot value forever. Starting from `null` (rather than `false`)
   * avoids misfiring that clear on the very first tick when the control
   * starts life already in manual mode with consumer-authored attributes.
   */
  #previousTickWasManualAriaMode: boolean | null = null;

  /**
   * The fallback channel's entry for the currently bound control's field
   * name, or `undefined` when there is none to fall back to.
   *
   * Note what this deliberately does *not* check: whether
   * {@link #fieldIdentity} exists. An identity that is merely injectable
   * claims nothing. Only a *published* strategy does, and the two call sites
   * below test for that per channel.
   *
   * Gating on service presence instead would break any partially-driven
   * identity — a third-party wrapper that owns only the field name, say. It
   * would switch both strategy channels off the registry and onto the ambient
   * form context, dropping the field-level overrides a standalone
   * `<ngx-form-field-error>` had published. See ADR-0010.
   */
  readonly #registryVisibilityEntry = computed(() => {
    const fieldName = this.#domSnapshot().fieldName;
    if (!fieldName) return undefined;

    return this.#visibilityRegistry?.get(fieldName);
  });

  /**
   * Shared visibility-timing computed. Centralizes the `shouldShowErrors`
   * decision so `#shouldShowErrors` only contributes the blocking-error filter.
   * Keeps auto-aria in lockstep with the wrapper component and the form
   * field error component.
   *
   * Uses `createErrorVisibility` to auto-consume the nearest
   * `[ngxSignalForm]` context (strategy + submittedStatus) via DI, then the
   * nearest `defaultErrorStrategy` config, then `'on-touch'`. That is the
   * same cascade as the form-field wrapper and headless error-state, so a
   * `[formRoot]`-only form still times `aria-invalid` like the visible
   * message.
   *
   * When an owning wrapper has **published an error strategy** on the
   * identity, that wins: it already accounts for the wrapper's field-level
   * `strategy` input, which the ambient form context cannot see. Otherwise a
   * registry entry — published by a standalone `<ngx-form-field-error>` —
   * wins: its `errorContainerVisible` is the exact boolean already gating
   * that component's own live region, so reusing it here can't drift from
   * what is actually rendered.
   *
   * The precedence test is on the published *value*, not on whether an
   * identity happens to be injectable — see `#registryVisibilityEntry`.
   */
  readonly #visibilityByStrategy = computed(() =>
    this.#errorVisibilityBy((entry) => entry.errorContainerVisible()),
  );

  /**
   * Same precedence as {@link #visibilityByStrategy}, but for `aria-invalid`:
   * a registry entry answers with `shouldShowErrors` ("the field shows its
   * errors") when it publishes one. A surface that renders only the warning
   * channel sets `errorContainerVisible` to `false`, yet the field is still
   * invalid. Entries without `shouldShowErrors` fall back to
   * `errorContainerVisible`.
   */
  readonly #invalidVisibilityByStrategy = computed(() =>
    this.#errorVisibilityBy((entry) =>
      (entry.shouldShowErrors ?? entry.errorContainerVisible)(),
    ),
  );

  #errorVisibilityBy(
    fromRegistry: (entry: NgxSignalFormFieldVisibilityDescriptor) => boolean,
  ): boolean {
    const publishedErrorStrategy =
      this.#fieldIdentity?.resolvedErrorStrategy() ?? null;

    if (publishedErrorStrategy === null) {
      const registryEntry = this.#registryVisibilityEntry();
      if (registryEntry) return fromRegistry(registryEntry);
    }

    // `#ownVisibilityByStrategy` already reads the published strategy and
    // falls back to the ambient form context when it is null, so it covers
    // both remaining branches.
    return this.#ownVisibilityByStrategy();
  }

  readonly #ownVisibilityByStrategy = createErrorVisibility(
    () => this.#resolveFieldState(),
    {
      strategy: () => this.#fieldIdentity?.resolvedErrorStrategy() ?? undefined,
      configDefault: this.#config.defaultErrorStrategy,
    },
  );

  /**
   * Warning-visibility timing, resolved through the **warning** cascade
   * rather than {@link #visibilityByStrategy}.
   *
   * This must not reuse the error gate. `NgxFormFieldError` decides whether
   * to render its `role="status"` region from the warning cascade, so gating
   * the `${fieldName}-warning` id on the error strategy makes the two
   * diverge the moment the strategies differ: a form with
   * `errorStrategy="on-submit"` and `warningStrategy="immediate"` renders a
   * visible warning that `aria-describedby` never references, leaving the
   * advisory text unavailable to assistive technology (WCAG 1.3.1).
   *
   * Same per-channel fallback as {@link #visibilityByStrategy}, resolved
   * **independently of the error channel**: ADR-0007 establishes the two
   * cascades as separate, so an identity that publishes an error strategy
   * but not a warning strategy must still let the registry own warnings.
   * Absent a published warning strategy, a standalone error component's
   * `warningContainerVisible` wins over recomputing the cascade from the
   * ambient form context.
   */
  readonly #warningVisibilityByStrategy = computed(() => {
    // A wrapper's published strategy already resolved its field-level
    // `warningStrategy` input, so it takes precedence over both the registry
    // and the ambient form context.
    const publishedWarningStrategy =
      this.#fieldIdentity?.resolvedWarningStrategy() ?? null;

    if (publishedWarningStrategy === null) {
      const registryEntry = this.#registryVisibilityEntry();
      if (registryEntry) return registryEntry.warningContainerVisible();
    }

    // `#ownWarningVisibilityByStrategy` already reads the published strategy
    // and falls back to the ambient form context when it is null, so it
    // covers both remaining branches.
    return this.#ownWarningVisibilityByStrategy();
  });

  /**
   * Warning-channel counterpart to {@link #ownVisibilityByStrategy}. Routes
   * through the shared `createWarningVisibility()` seam (ADR-0006, ADR-0007)
   * instead of hand-inlining `resolveWarningStrategyFromContext` →
   * `shouldShowWarnings`, keeping this directive's warning presence check on
   * `readDirectErrors` rather than reading `fieldState.errors()` directly.
   */
  readonly #ownWarningVisibilityByStrategy = createWarningVisibility(
    () => this.#resolveFieldState(),
    {
      strategy: () =>
        this.#fieldIdentity?.resolvedWarningStrategy() ?? undefined,
      configDefault: this.#config.defaultWarningStrategy,
    },
  );

  /**
   * Hint IDs from the identity service when available, falling back to the
   * hint registry snapshot when the identity service is absent. Delegates
   * to the pure `createHintIdsSignal` factory so consumers building bespoke
   * wrappers can reuse the same resolution order without inheriting this
   * directive.
   */
  readonly #hintIds = createHintIdsSignal({
    identity: this.#fieldIdentity,
    registry: this.#hintRegistry,
    fieldName: () => this.#domSnapshot().fieldName,
  });

  /**
   * Reactive view of the resolved field state, exposed as a `Signal` so it
   * can be threaded into pure-signal ARIA factories (e.g.
   * `createAriaInvalidSignal`) without giving them access to the directive's
   * private resolver.
   */
  readonly #fieldStateSignal = computed(() => this.#resolveFieldState());

  /** Delegates to `#visibilityByStrategy` after filtering to blocking errors. */
  readonly #shouldShowErrors = computed(() => {
    const fieldState = this.#resolveFieldState();

    if (!fieldState) {
      return false;
    }

    if (!fieldState.errors().some(isBlockingError)) return false;

    return this.#visibilityByStrategy();
  });

  /**
   * Whether this host is a wrapper that must not carry control ARIA. The
   * control inside has its own auto-ARIA. Only a wrapper around a radio or
   * checkbox group has a role, and it owns the group's ARIA.
   */
  #isWrapperWithoutRole(role: string | null): boolean {
    return this.#isWrapperHost && resolveEffectiveRole(role) === null;
  }

  /**
   * Whether this control is currently laid out, sourced from the directive's
   * own read phase.
   *
   * Deliberately *not* a flag published by the owning wrapper. An
   * identity-level cached flag existed until rc.16 and was removed. Reading it made the
   * `aria-invalid` staleness fix conditional on there being a built-in
   * wrapper: a custom wrapper inside a collapsed `<details>`, an inactive
   * tab, or a non-current wizard step kept a stale `aria-invalid` on a hidden
   * control, and the only escape was `NGX_SIGNAL_FORM_ARIA_MODE: 'manual'` —
   * forfeiting all of auto-aria to fix one attribute. It is also more correct
   * for a multi-control cluster, where the wrapper publishes one control's
   * visibility for all of them.
   */
  readonly #isControlVisible = computed(
    () => this.#domSnapshot().isControlVisible,
  );

  readonly #factoryAriaInvalid = createAriaInvalidSignal(
    this.#fieldStateSignal,
    this.#invalidVisibilityByStrategy,
    this.#isControlVisible,
  );

  /**
   * Pure-signal `aria-describedby` composer. Mirrors the directive's
   * historical preserved-IDs + hints + error/warning composition, but lives
   * in the headless surface so wrapper authors can reuse it without
   * inheriting the directive shell. Manual-mode opt-out is still owned by
   * this directive — the factory itself is unconditional.
   */
  readonly #factoryAriaDescribedBy = createAriaDescribedBySignal({
    fieldState: this.#fieldStateSignal,
    hintIds: this.#hintIds,
    visibility: this.#visibilityByStrategy,
    warningVisibility: this.#warningVisibilityByStrategy,
    preservedIds: () => this.#domSnapshot().describedBy,
    fieldName: () => this.#domSnapshot().fieldName,
  });

  /**
   * Computed ARIA invalid state.
   * Returns 'true' | 'false' | null based on field validity and error display strategy.
   *
   * Respects the configured ErrorDisplayStrategy, so aria-invalid='true' only
   * appears when errors should be visible according to the strategy.
   *
   * When the identity service is present and the control is not visible
   * (e.g. inside a collapsed fieldset), returns null so `aria-invalid` is
   * removed from the hidden control rather than going stale.
   */
  protected readonly ariaInvalid = computed(() => {
    // Manual-mode opt-out lives in the directive shell — the factory is
    // unconditional, so the pass-through to the DOM snapshot has to be gated
    // here, before delegating.
    if (this.#isManualAriaMode()) {
      return this.#domSnapshot().ariaInvalid;
    }

    if (this.#isWrapperWithoutRole(this.#domSnapshot().role)) return null;

    return this.#factoryAriaInvalid();
  });

  readonly #ariaRequiredFromFactory = createAriaRequiredSignal(
    this.#fieldStateSignal,
  );

  /**
   * Computed ARIA required state. Returns `'true'` or `null`.
   *
   * {@link createAriaRequiredSignal} resolves the raw value from
   * `FieldState.required()`. This computed adds role-awareness on top:
   *
   * - Manual mode: the consumer's own DOM value wins.
   * - A native form control (`<input>`, `<select>`, `<textarea>`) always
   *   gets the attribute — it carries no explicit role.
   * - A native `<button>` never gets it. Its implicit role is not in the DOM
   *   `role` attribute, so it needs its own check.
   * - An explicit role gets the attribute only if its effective role
   *   supports `aria-required` per WAI-ARIA 1.2 (see
   *   {@link ARIA_REQUIRED_SUPPORTED_ROLES}). `group` and `button` are two
   *   roles that do not. {@link resolveEffectiveRole} takes the first token
   *   of a space-separated fallback list and lowercases it, matching how
   *   browsers resolve the `role` attribute.
   * - A role-less custom host (for example a bare `<div formField>`) never
   *   gets the attribute — the generic role does not support it. If the
   *   field is required, this also warns once in dev mode, unless the host
   *   contains a descendant control. A wrapper component matches this
   *   directive's selector too, but it is not itself the control — its
   *   projected control already gets its own `aria-required` from its own
   *   directive instance, so the wrapper must stay silent.
   *
   * See https://github.com/ngx-signal-forms/ngx-signal-forms/issues/300 and
   * https://github.com/ngx-signal-forms/ngx-signal-forms/issues/496.
   */
  protected readonly ariaRequired = computed(() => {
    if (this.#isManualAriaMode()) {
      return this.#domSnapshot().ariaRequired;
    }

    const { role: rawRole, tagName } = this.#domSnapshot();
    if (this.#isWrapperWithoutRole(rawRole)) return null;

    const role = resolveEffectiveRole(rawRole);

    if (role) {
      return ARIA_REQUIRED_SUPPORTED_ROLES.has(role)
        ? this.#ariaRequiredFromFactory()
        : null;
    }

    if (tagName === 'BUTTON') {
      return null;
    }

    if (NATIVE_FORM_CONTROL_TAGS.has(tagName)) {
      return this.#ariaRequiredFromFactory();
    }

    // Role-less custom host: `aria-required` has nothing to attach to (the
    // generic role does not support it), so only warn when the field is
    // actually required — an optional field loses nothing by staying silent.
    const wouldHaveBeenRequired = this.#ariaRequiredFromFactory();
    if (wouldHaveBeenRequired && !this.#hasDescendantControl()) {
      devWarnOnce(
        this.#ariaRequiredRoleWarned,
        'warn',
        '[ngx-signal-forms] NgxSignalFormAutoAria: this custom host has no ' +
          'role, so `aria-required` was not set. Add a role that supports ' +
          'it, for example "combobox", "textbox", or "radiogroup".',
        this.#element.nativeElement,
      );
    }

    return null;
  });

  /**
   * Whether the ARIA target has a descendant that looks like its own bound
   * control: a native form control, or an element whose role supports
   * `aria-required` (see {@link DESCENDANT_CONTROL_SELECTOR}). A decorative
   * role such as `img`, `presentation`, or `status` does not count.
   *
   * A role-less host with such a descendant is a container, so the missing
   * role is not a mistake.
   */
  #hasDescendantControl(): boolean {
    const target = this.#ariaTarget();
    if (target.querySelector(DESCENDANT_CONTROL_SELECTOR) !== null) return true;

    // The enclosing wrapper publishes the control it found. That control may
    // have a role that does not support `aria-required` (`slider`, `button`),
    // so the selector above misses it.
    const boundControl = this.#fieldIdentity?.resolveControlElement() ?? null;
    return (
      boundControl !== null &&
      boundControl !== target &&
      target.contains(boundControl)
    );
  }

  /**
   * Computed ARIA describedby attribute.
   * Links to error/warning message elements for screen readers.
   *
   * Preserves existing aria-describedby values (hints, descriptions) and
   * appends error/warning IDs when they should be shown. Delegates to the
   * pure `createAriaDescribedBySignal` factory; the manual-mode opt-out
   * stays in this directive shell so the factory contract stays
   * unconditional.
   */
  protected readonly ariaDescribedBy = computed(() => {
    if (this.#isManualAriaMode()) {
      return this.#domSnapshot().describedBy;
    }

    return this.#factoryAriaDescribedBy();
  });

  #haveSameIds(current: readonly string[], next: readonly string[]): boolean {
    return (
      current.length === next.length &&
      current.every((currentId, index) => currentId === next[index])
    );
  }

  #resolveManagedDescribedByIds(
    snapshot: AutoAriaDomSnapshot,
  ): readonly string[] {
    if (this.#isManualAriaMode() || this.#isWrapperWithoutRole(snapshot.role)) {
      return [];
    }

    const hintIds = this.#hintIds();

    if (!snapshot.fieldName) {
      return hintIds;
    }

    // Same composition as `createAriaDescribedBySignal`, so the ids this
    // directive owns match the ids it writes.
    return Array.from(
      new Set(
        composeFeedbackIds(snapshot.fieldName, hintIds, {
          error: this.#shouldShowErrors(),
          warning: this.#warningVisibilityByStrategy(),
        }),
      ),
    );
  }

  /**
   * Element that assistive tech actually uses. Autocomplete-style
   * FormValueControl hosts bind `[formField]` on a custom element while
   * Angular Aria Combobox puts `role="combobox"` on an inner input. Write
   * managed ARIA there so `aria-required` / `aria-invalid` /
   * `aria-describedby` land on a valid widget, not a host with no role.
   * `querySelector` only searches descendants, so a native
   * `input[formField]` (or a host that is itself the combobox) stays the
   * target. A wrapper also stays its own target: a combobox inside it is
   * the control, which has its own auto-ARIA.
   */
  #ariaTarget(): HTMLElement {
    const host = this.#element.nativeElement;
    if (this.#isWrapperHost) return host;

    return host.querySelector<HTMLElement>('[role="combobox"][id]') ?? host;
  }

  #readPreservedDescribedBy(
    target: HTMLElement,
    fieldName: string | null,
  ): string | null {
    // First-render note: at construction time `#managedDescribedByIds()` is
    // still empty, so the preserved list returned here can momentarily
    // include IDs that the write phase will take ownership of on the same
    // tick (hint IDs, generated error/warning IDs). The phased
    // `afterEveryRender` dance reconciles this in the immediately following
    // `write` callback — do not "simplify" by calling this once eagerly,
    // and do not assume the snapshot is authoritative until the first write
    // has run.
    const host = this.#element.nativeElement;
    const targetRaw = target.getAttribute('aria-describedby');

    // When managed attributes relocate to an inner combobox,
    // `#writeManagedAttribute` unconditionally strips `aria-describedby`
    // (and the other two managed names) off the host every write tick. An
    // author-written value there would otherwise vanish silently the moment
    // ownership moves — read it here so its ids are carried onto the
    // target's preserved list instead of dropped, and flag the relocation
    // once so authors notice where their ids went.
    const hostRaw =
      target === host ? null : host.getAttribute('aria-describedby');

    if (hostRaw) {
      devWarnOnce(
        this.#describedByRelocationWarned,
        'warn',
        '[ngx-signal-forms] NgxSignalFormAutoAria: aria-describedby is ' +
          'authored on the host element, but managed ARIA attributes are ' +
          'written on its inner role="combobox" descendant instead. The ' +
          "host's ids are preserved on the combobox — author " +
          'aria-describedby on the combobox directly to avoid this warning.',
        host,
        hostRaw,
      );
    }

    const parts = Array.from(
      new Set([
        ...(targetRaw ? targetRaw.split(' ').filter(Boolean) : []),
        ...(hostRaw ? hostRaw.split(' ').filter(Boolean) : []),
      ]),
    );

    if (parts.length === 0) {
      return null;
    }

    if (!fieldName) {
      const preserved = parts.filter(
        (part: string) => !this.#managedDescribedByIds().includes(part),
      );

      return preserved.length > 0 ? preserved.join(' ') : null;
    }

    const generatedIds = new Set([
      ...this.#managedDescribedByIds(),
      generateErrorId(fieldName),
      generateWarningId(fieldName),
    ]);

    const preserved = parts.filter((part: string) => !generatedIds.has(part));

    return preserved.length > 0 ? preserved.join(' ') : null;
  }

  /**
   * @param ariaTarget The {@link #ariaTarget} of this render. The caller
   *   resolves it once per phase, because each call is a DOM query.
   * @param isControlVisible The layout probe's result. Passed in rather than
   *   taken here so the constructor's pre-layout seed can assume `true`,
   *   while the `earlyRead` phase — the only point at which a layout read is
   *   both meaningful and cheap — supplies the real value.
   */
  #readDomSnapshot(
    ariaTarget: HTMLElement,
    isControlVisible: boolean,
  ): AutoAriaDomSnapshot {
    // When the identity service is present (wrapper context), prefer its
    // field name over the element's id attribute. This ensures auto-aria and
    // the wrapper always agree on which name drives ID generation.
    //
    // Absent an identity, the *host* id wins when present — never
    // `#ariaTarget()`'s. A field-shaped custom control (e.g. a
    // FormValueControl host wrapping an Angular Aria Combobox) binds
    // `[formField]` on the host and only relocates the *managed ARIA
    // attributes* to the inner `role="combobox"` descendant — field identity
    // still belongs to whichever element `[formField]` sits on, so a sibling
    // `<ngx-form-field-error fieldName="…">` (which has no way to see the
    // inner combobox's id) and auto-aria agree on the same generated ids.
    //
    // When the host has *no* id at all, fall back to the target's id rather
    // than resolving to `null`. Some field-shaped custom controls put the
    // only `id` on the relocated target and rely on it for their own,
    // independently-composed field-name resolution (e.g. a FormValueControl
    // shim that writes its own ARIA and derives its field name from injected
    // wrapper context, not from its own host's `id`) — treating a nameless
    // host as authoritative would silently drop the field name auto-aria
    // agrees on with the rest of that composition (demo-primeng's
    // `PrimeSelectControlComponent` shim relies on this).
    const fieldName = this.#fieldIdentity
      ? this.#fieldIdentity.fieldName()
      : (resolveFieldName(this.#element.nativeElement) ??
        resolveFieldName(ariaTarget));

    return {
      fieldName,
      describedBy: this.#readPreservedDescribedBy(ariaTarget, fieldName),
      ariaInvalid: ariaTarget.getAttribute('aria-invalid'),
      ariaRequired: ariaTarget.getAttribute('aria-required'),
      // Read fresh every tick (rather than cached) so the `group` gate in
      // `ariaRequired` above reacts the same render cycle a host's `role`
      // changes — e.g. `NgxFormFieldWrapper` switching cluster kind. Host
      // `[attr.*]` bindings on the same element are already flushed to the
      // DOM by the time `afterEveryRender` runs, so this reflects the
      // current render's role, not a stale one.
      role: ariaTarget.getAttribute('role'),
      tagName: ariaTarget.tagName,
      isControlVisible,
    };
  }

  /**
   * Skips equal writes. `setAttribute` with the same value still queues a
   * record for each `MutationObserver` that watches the attribute.
   */
  #writeManagedAttribute(
    target: HTMLElement,
    name: 'aria-describedby' | 'aria-invalid' | 'aria-required',
    value: string | null,
  ): void {
    const host = this.#element.nativeElement;

    if (target !== host) {
      host.removeAttribute(name);
    }

    if (value === null) {
      target.removeAttribute(name);
      return;
    }

    if (target.getAttribute(name) !== value) {
      target.setAttribute(name, value);
    }
  }

  /**
   * Takes the given ids out of `aria-describedby`, except those that the
   * author wrote. A wrapper needs this when it stops being a group. While it
   * has no role, it binds the attribute itself.
   */
  #removeDescribedByIds(target: HTMLElement, ids: readonly string[]): void {
    if (ids.length === 0) return;

    const kept = splitIds(target.getAttribute('aria-describedby')).filter(
      (id) => !ids.includes(id) || this.#authoredDescribedByIds.includes(id),
    );
    this.#writeManagedAttribute(
      target,
      'aria-describedby',
      kept.length > 0 ? kept.join(' ') : null,
    );
  }

  /**
   * Warns when a managed `aria-describedby` id names no element, so a screen
   * reader finds nothing to read. Skips ids that the author wrote.
   *
   * Runs in a microtask. A write here can make Angular render again in the
   * same tick, and the message or hint may appear only in that pass.
   */
  #warnMissingDescription(): void {
    if (!isDevMode() || this.#missingDescriptionWarned.current) return;
    if (this.#managedDescribedByIds().length === 0) return;

    queueMicrotask(() => {
      const { fieldName } = this.#domSnapshot();
      if (fieldName === null) return;

      const target = this.#ariaTarget();
      // A leave animation keeps the element of a destroyed control on the
      // page after its message is gone.
      if (this.#destroyRef.destroyed || !target.isConnected) return;

      const described = target.getAttribute('aria-describedby')?.split(/\s+/u);
      // oxlint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the target is connected, so its root is a document or a shadow root.
      const root = target.getRootNode() as Document | ShadowRoot;
      const missing = this.#managedDescribedByIds().find(
        (id) => described?.includes(id) && root.getElementById(id) === null,
      );
      if (missing === undefined) return;

      devWarnOnce(
        this.#missingDescriptionWarned,
        'warn',
        '[ngx-signal-forms] NgxSignalFormAutoAria: aria-describedby names an ' +
          'id, but no element has that id. Render the message or hint with ' +
          'that id, for example with <ngx-form-field-error>. The id, the ' +
          'field name and the control:',
        missing,
        fieldName,
        target,
      );
    });
  }

  constructor() {
    // Seed with `isControlVisible: true`. The element exists by now but has
    // not been through layout, and `checkVisibility()` on a not-yet-laid-out
    // element reports `false` — probing here would strip `aria-invalid` on
    // the first tick and put it back on the next.
    this.#domSnapshot.set(this.#readDomSnapshot(this.#ariaTarget(), true));

    // Single afterEveryRender with proper phased callbacks:
    // - earlyRead: read DOM attributes and probe layout before any writes
    //   (prevents layout thrashing)
    // - write: update the snapshot signal and write managed ARIA attributes to the DOM
    afterEveryRender(
      {
        earlyRead: () => {
          // The layout probe belongs here, not in an `effect()`. Effects
          // flush strictly before render hooks in the same change-detection
          // cycle, so an effect-based probe would read pre-layout geometry.
          const target = this.#ariaTarget();
          return this.#readDomSnapshot(target, isElementCssVisible(target));
        },
        write: (snapshot) => {
          const target = this.#ariaTarget();
          const current = this.#domSnapshot();
          const previousManagedDescribedByIds = this.#managedDescribedByIds();
          const managedDescribedByIds =
            this.#resolveManagedDescribedByIds(snapshot);

          if (
            current.fieldName !== snapshot.fieldName ||
            current.describedBy !== snapshot.describedBy ||
            current.ariaInvalid !== snapshot.ariaInvalid ||
            current.ariaRequired !== snapshot.ariaRequired ||
            current.role !== snapshot.role ||
            current.tagName !== snapshot.tagName ||
            current.isControlVisible !== snapshot.isControlVisible
          ) {
            this.#domSnapshot.set(snapshot);
          }

          if (
            !this.#haveSameIds(
              previousManagedDescribedByIds,
              managedDescribedByIds,
            )
          ) {
            this.#managedDescribedByIds.set(managedDescribedByIds);
          }

          if (this.#isManualAriaMode()) {
            const currentDescribedBy = target.getAttribute('aria-describedby');
            const describedByParts = currentDescribedBy
              ? currentDescribedBy.split(' ').filter(Boolean)
              : [];
            const hasManagedDescribedByIds = previousManagedDescribedByIds.some(
              (id) => describedByParts.includes(id),
            );

            if (hasManagedDescribedByIds) {
              this.#writeManagedAttribute(
                target,
                'aria-describedby',
                snapshot.describedBy,
              );
            }

            if (previousManagedDescribedByIds.length > 0) {
              this.#managedDescribedByIds.set([]);
            }

            // Auto → manual transition: aria-invalid/aria-required were
            // toolkit-owned (kept in sync every tick in auto
            // mode) up through the previous tick, so the value just read
            // off the DOM in `earlyRead` is a stale toolkit write, not a
            // consumer-authored value. Clear both so the consumer starts
            // from a clean slate instead of inheriting the last
            // auto-computed values as the new "manual" snapshot. Only fires
            // on the transition tick itself (`previousTickWasManualAriaMode
            // === false`) — a control that starts life in manual mode, or
            // stays in manual mode across ticks, never hits this branch.
            if (this.#previousTickWasManualAriaMode === false) {
              this.#writeManagedAttribute(target, 'aria-invalid', null);
              this.#writeManagedAttribute(target, 'aria-required', null);
            }

            this.#previousTickWasManualAriaMode = true;

            return;
          }

          this.#previousTickWasManualAriaMode = false;

          this.#writeManagedAttribute(
            target,
            'aria-invalid',
            this.ariaInvalid(),
          );
          if (this.#isWrapperWithoutRole(snapshot.role)) {
            this.#removeDescribedByIds(target, previousManagedDescribedByIds);
          } else {
            this.#writeManagedAttribute(
              target,
              'aria-describedby',
              this.ariaDescribedBy(),
            );
          }
          this.#writeManagedAttribute(
            target,
            'aria-required',
            this.ariaRequired(),
          );
          this.#warnMissingDescription();
        },
      },
      { injector: this.#injector },
    );
  }
}
