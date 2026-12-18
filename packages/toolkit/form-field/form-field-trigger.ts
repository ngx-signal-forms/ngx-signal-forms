import type { FormFieldAppearance } from '@ngx-signal-forms/toolkit';
import type { FormFieldWrapperDomSnapshot } from './form-field-dom-snapshot';

const MARKER = 'data-ngx-field-trigger';
const DISABLED = '[disabled], :disabled, [aria-disabled="true" i]';

/**
 * Marks the element that takes focus in a textual field, so the state
 * stylesheet can tell it apart from affix buttons and nested fields.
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
  #trigger: HTMLElement | null = null;
  #snapshot: FormFieldWrapperDomSnapshot | null = null;
  #observer: MutationObserver | null = null;
  #fieldset: HTMLFieldSetElement | null = null;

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
    if (snapshot.trigger !== this.#trigger) {
      this.#trigger?.removeAttribute(MARKER);
      this.#trigger = snapshot.trigger;
    }
    if (this.#trigger && this.#trigger.getAttribute(MARKER) !== appearance) {
      this.#trigger.setAttribute(MARKER, appearance);
    }

    this.#observe(this.#host.parentElement?.closest('fieldset') ?? null);
    this.#updateDisabled();
  }

  // A disabled ancestor `<fieldset>` disables the controls without touching
  // them, so it is watched as well.
  #observe(fieldset: HTMLFieldSetElement | null): void {
    // Server and DOM-shim renders can run render hooks without this global.
    if (typeof MutationObserver !== 'function') return;
    if (this.#observer && fieldset === this.#fieldset) return;
    this.#observer?.disconnect();
    this.#fieldset = fieldset;
    this.#observer = new MutationObserver(() => {
      this.#updateDisabled();
    });
    this.#observer.observe(this.#host, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-disabled', 'disabled'],
    });
    if (fieldset) {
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
    this.#trigger?.removeAttribute(MARKER);
  }
}
