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

    // Server and DOM-shim renders can run render hooks without this global.
    if (!this.#observer && typeof MutationObserver === 'function') {
      this.#observer = new MutationObserver(() => {
        this.#updateDisabled();
      });
      this.#observer.observe(this.#host, {
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-disabled', 'disabled'],
      });
    }
    this.#updateDisabled();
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
