import type { ElementRef } from '@angular/core';
import type {
  NgxSignalFormControlPresetRegistry,
  ResolvedNgxSignalFormControlSemantics,
} from '@ngx-signal-forms/toolkit';
import { resolveNgxSignalFormControlSemantics } from '@ngx-signal-forms/toolkit';
import {
  BOUND_CONTROL_SELECTOR,
  isHtmlElement,
  type FormFieldBindingsState,
} from '@ngx-signal-forms/toolkit/core';
import { capabilitiesFor } from './form-field.utils';

/**
 * Resolve the host element from an `ElementRef`, asserting that it is an
 * `HTMLElement`. The wrapper component can't do useful DOM work otherwise,
 * so a host that is not an element is a contract violation this surfaces
 * loudly.
 *
 * The check goes through {@link isHtmlElement}, which reads a server-side
 * element as an element instead of throwing on the missing `HTMLElement`
 * global. This function only ever runs inside `afterEveryRender`, which a
 * server pass skips, but a direct caller must not crash the render either.
 *
 * @internal
 */
export function requireHostElement(
  elementRef: ElementRef<unknown>,
): HTMLElement {
  const hostEl = elementRef.nativeElement;

  if (!isHtmlElement(hostEl)) {
    throw new TypeError('NgxFormFieldWrapper requires an HTMLElement host.');
  }

  return hostEl;
}

/**
 * DOM snapshot consumed by `NgxFormFieldWrapper`'s render hook.
 *
 * @internal
 */
export interface FormFieldWrapperDomSnapshot {
  readonly inputEl: HTMLElement | null;
  readonly inputId: string | null;
  readonly semantics: ResolvedNgxSignalFormControlSemantics;
  readonly selectionControlCount: number;
  readonly trigger: HTMLElement | null;
  /**
   * Every owned element whose native focus indicator the wrapper replaces:
   * the trigger, or each input of a composite field such as a range.
   */
  readonly focusTargets: readonly HTMLElement[];
  readonly disabledHost: HTMLElement | null;
  readonly disabledControls: readonly HTMLElement[];
  readonly label: Element | null;
  /**
   * The resolved `__main` projected-content slot. Returned so the caller can
   * cache it across renders and skip the `querySelector` call next time.
   */
  readonly mainSlot: HTMLElement | null;
}

/**
 * Read the wrapper's projected-control DOM snapshot in one place.
 *
 * Called from `NgxFormFieldWrapper`'s `afterEveryRender` early-read phase, so
 * this must stay synchronous and free of reactive reads. `controlPresets` is
 * passed as a plain registry (not a signal) for the same reason — the
 * wrapper resolves it once at construction and reuses it here.
 *
 * Kept as a standalone, pure function (rather than folded into
 * {@link captureFormFieldWrapperDomSnapshot}) so its native-vs-fallback
 * precedence rules stay directly unit-testable without an `ElementRef` or a
 * `FieldTree` fixture — see `form-field-dom-snapshot.spec.ts`.
 *
 * @internal
 */
export function readFormFieldWrapperDomSnapshot(
  hostEl: HTMLElement,
  cachedControl: HTMLElement | null,
  controlPresets: NgxSignalFormControlPresetRegistry,
  bindings: readonly { readonly element: HTMLElement }[],
  cachedMainSlot: HTMLElement | null = null,
  cachedLabel: Element | null = null,
): FormFieldWrapperDomSnapshot {
  // Cached elements are reused only while still connected and owned by this
  // host, so steady-state renders skip the `querySelector` calls.
  // `:scope > __layout >` follows the DOM, not the box tree: `__layout` is
  // `display: contents` for most appearances but is still a real node.
  const mainSlot =
    cachedMainSlot?.isConnected && hostEl.contains(cachedMainSlot)
      ? cachedMainSlot
      : hostEl.querySelector<HTMLElement>(
          ':scope > .ngx-signal-form-field-wrapper__layout > .ngx-signal-form-field-wrapper__content > .ngx-signal-form-field-wrapper__main',
        );
  const label =
    cachedLabel?.isConnected && owns(hostEl, cachedLabel)
      ? cachedLabel
      : firstOwned(
          hostEl,
          hostEl,
          ':scope > .ngx-signal-form-field-wrapper__layout > .ngx-signal-form-field-wrapper__label :is(label, [ngxFormFieldLabel])',
        );
  // Only `__main` and the label slot can hold the control. Scanning the whole
  // host would let an affix `<button id>` win in document order, because
  // `__label` and `__prefix` come before `__main`.
  const inControlSlot = (element: HTMLElement) =>
    mainSlot?.contains(element) || label?.contains(element);
  const ownedBindings = bindings.filter(
    ({ element }) =>
      isHtmlElement(element) && inControlSlot(element) && owns(hostEl, element),
  );
  const nativeControl = ownedBindings.find(
    ({ element }) => element.id,
  )?.element;
  const cached =
    cachedControl?.isConnected &&
    cachedControl.hasAttribute('id') &&
    inControlSlot(cachedControl) &&
    owns(hostEl, cachedControl)
      ? cachedControl
      : null;

  // The implicit-label pattern projects the control into the label slot.
  const inputEl =
    nativeControl ??
    cached ??
    firstOwned(hostEl, mainSlot, BOUND_CONTROL_SELECTOR) ??
    firstOwned(hostEl, label, BOUND_CONTROL_SELECTOR);
  // A fieldName can supply identity for an id-less native control.
  const projected =
    inputEl ??
    ownedBindings[0]?.element ??
    firstOwned(hostEl, mainSlot, NATIVE_CONTROL_SELECTOR) ??
    firstOwned(hostEl, label, NATIVE_CONTROL_SELECTOR);
  const semanticHost = projected?.closest<HTMLElement>(
    '[data-ngx-signal-form-control]',
  );
  const owner =
    semanticHost && owns(hostEl, semanticHost) ? semanticHost : null;
  const semantics = resolveNgxSignalFormControlSemantics(
    owner ?? projected,
    controlPresets,
  );
  // Count only `__main`, so a checkbox-shaped affix toggle cannot turn a
  // single-control wrapper into a selection cluster.
  const options = mainSlot
    ? Array.from(
        mainSlot.querySelectorAll<HTMLElement>(
          "input[type='radio'], input[type='checkbox']:not([role='switch']), [role='radio'], [role='checkbox']",
        ),
      ).filter((option) => owns(hostEl, option))
    : [];

  const capabilities = capabilitiesFor(semantics.kind);
  // A declared input-like host can delegate focus to an inner button.
  const trigger =
    capabilities.textual && projected
      ? projected.matches(TRIGGER_SELECTOR)
        ? projected
        : (firstOwned(hostEl, projected, TRIGGER_SELECTOR) ?? projected)
      : null;
  const disabledHost =
    owner ??
    ownedBindings.find(({ element }) => element.contains(projected))?.element ??
    projected;
  const group = capabilities.selectionGroup && options.length > 1;
  // A composite field, such as a range, is disabled only when all its inputs
  // are, so one disabled input must not decide for the field. A declaration
  // on one native input still makes it a member. A declared host that wraps
  // the inputs is disabled by its own state, or when all its text inputs
  // are. Its option checkboxes do not count, and only its trigger is marked.
  const wrappingHost =
    owner && !owner.matches(NATIVE_CONTROL_SELECTOR) ? owner : null;
  const compositeRoot = group ? null : (wrappingHost ?? mainSlot);
  const compositeControls = compositeRoot
    ? Array.from(
        compositeRoot.querySelectorAll<HTMLElement>(
          wrappingHost ? TEXT_INPUT_SELECTOR : NATIVE_CONTROL_SELECTOR,
        ),
      ).filter((element) => owns(hostEl, element))
    : [];
  const composite = compositeControls.length > 1;
  const membersDecide = composite && !wrappingHost;
  const control = trigger ?? projected;
  return {
    inputEl,
    inputId: inputEl?.id || null,
    semantics,
    selectionControlCount: options.length,
    trigger,
    focusTargets: trigger
      ? membersDecide
        ? compositeControls
        : [trigger]
      : [],
    disabledHost:
      membersDecide || (group && disabledHost && options.includes(disabledHost))
        ? null
        : disabledHost,
    disabledControls: group
      ? options
      : composite
        ? compositeControls
        : control
          ? [control]
          : [],
    label,
    mainSlot,
  };
}

const NATIVE_CONTROL_SELECTOR = 'input:not([type="hidden"]), textarea, select';

const TEXT_INPUT_SELECTOR =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea, select';

const TRIGGER_SELECTOR =
  'input:not([type="hidden"]), textarea, select, button, [role="combobox"], [tabindex]';

function owns(host: HTMLElement, element: Element): boolean {
  return element.closest('ngx-form-field-wrapper') === host;
}

function firstOwned(
  host: HTMLElement,
  root: Element | null,
  selector: string,
): HTMLElement | null {
  const first = root?.querySelector(selector);
  if (!first || !root) return null;
  if (isHtmlElement(first) && owns(host, first)) return first;
  return (
    Array.from(root.querySelectorAll(selector)).find(
      (element): element is HTMLElement =>
        isHtmlElement(element) && owns(host, element),
    ) ?? null
  );
}

/**
 * Single entry point for `NgxFormFieldWrapper`'s `afterEveryRender`
 * `earlyRead` phase: resolves the host element, looks up the bound control
 * via Angular's native binding registry, then folds in the DOM-probe
 * fallback via {@link readFormFieldWrapperDomSnapshot}.
 *
 * @internal
 */
export function captureFormFieldWrapperDomSnapshot(
  elementRef: ElementRef<unknown>,
  cachedControl: HTMLElement | null,
  controlPresets: NgxSignalFormControlPresetRegistry,
  fieldState: Partial<FormFieldBindingsState> | null | undefined,
  cachedMainSlot: HTMLElement | null = null,
  cachedLabel: Element | null = null,
): FormFieldWrapperDomSnapshot {
  const hostEl = requireHostElement(elementRef);
  return readFormFieldWrapperDomSnapshot(
    hostEl,
    cachedControl,
    controlPresets,
    fieldState?.formFieldBindings?.() ?? [],
    cachedMainSlot,
    cachedLabel,
  );
}
