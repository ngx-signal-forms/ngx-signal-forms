import type { FormFieldAppearance } from '@ngx-signal-forms/toolkit';
import type { FormFieldWrapperDomSnapshot } from './form-field-dom-snapshot';

const MARKER = 'data-ngx-field-trigger';
const DISABLED = '[disabled], :disabled, [aria-disabled="true" i]';

/**
 * Marks the elements that take focus in a textual field: the trigger, or
 * each input of a composite field. The stylesheets use the marker to tell
 * them apart from affix buttons and the controls of nested fields.
 * Also reports whether the owned controls are disabled, and watches
 * `disabled` and `aria-disabled` because adapters can change them between
 * Angular renders. The wrapper turns the report into a signal, so the class
 * stays a host binding.
 *
 * @internal
 */
export class FormFieldTrigger {
  readonly #host: HTMLElement;
  readonly #onDisabledChange: (disabled: boolean) => void;
  #targets: readonly HTMLElement[] = [];
  #snapshot: FormFieldWrapperDomSnapshot | null = null;
  #observer: MutationObserver | null = null;
  #fieldsets: readonly HTMLFieldSetElement[] = [];

  constructor(
    host: HTMLElement,
    onDisabledChange: (disabled: boolean) => void,
  ) {
    this.#host = host;
    this.#onDisabledChange = onDisabledChange;
  }

  update(
    snapshot: FormFieldWrapperDomSnapshot,
    appearance: FormFieldAppearance,
  ): void {
    this.#snapshot = snapshot;
    const targets = snapshot.focusTargets;
    for (const target of this.#targets) {
      if (!targets.includes(target)) target.removeAttribute(MARKER);
    }
    this.#targets = targets;
    for (const target of targets) {
      if (target.getAttribute(MARKER) !== appearance) {
        target.setAttribute(MARKER, appearance);
      }
    }

    this.#observe(ancestorFieldsets(this.#host));
    this.#updateDisabled();
  }

  // A disabled ancestor `<fieldset>` disables the controls without touching
  // them, so every ancestor fieldset is watched as well.
  #observe(fieldsets: readonly HTMLFieldSetElement[]): void {
    // Server and DOM-shim renders can run render hooks without this global.
    if (typeof MutationObserver !== 'function') return;
    if (
      this.#observer &&
      fieldsets.length === this.#fieldsets.length &&
      fieldsets.every((fieldset, index) => fieldset === this.#fieldsets[index])
    ) {
      return;
    }
    this.#observer?.disconnect();
    this.#fieldsets = fieldsets;
    this.#observer = new MutationObserver(() => {
      this.#updateDisabled();
    });
    this.#observer.observe(this.#host, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-disabled', 'disabled'],
    });
    for (const fieldset of fieldsets) {
      this.#observer.observe(fieldset, {
        attributes: true,
        attributeFilter: ['disabled'],
      });
    }
  }

  #updateDisabled(): void {
    if (!this.#snapshot) return;
    const { disabledControls, disabledHost } = this.#snapshot;
    this.#onDisabledChange(
      !!disabledHost?.matches(DISABLED) ||
        (disabledControls.length > 0 &&
          disabledControls.every((control) => control.matches(DISABLED))),
    );
  }

  destroy(): void {
    this.#observer?.disconnect();
    for (const target of this.#targets) target.removeAttribute(MARKER);
  }
}

function ancestorFieldsets(host: HTMLElement): HTMLFieldSetElement[] {
  const fieldsets: HTMLFieldSetElement[] = [];
  for (
    let fieldset = host.parentElement?.closest('fieldset');
    fieldset;
    fieldset = fieldset.parentElement?.closest('fieldset')
  ) {
    fieldsets.push(fieldset);
  }
  return fieldsets;
}
