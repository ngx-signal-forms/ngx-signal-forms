import type { FormFieldAppearance } from '@ngx-signal-forms/toolkit';
import type { FormFieldWrapperDomSnapshot } from './form-field-dom-snapshot';

const MARKER = 'data-ngx-field-trigger';
const DISABLED = '[disabled], :disabled, [aria-disabled="true" i]';

/**
 * Marks the element that takes focus in a textual field, so the state
 * stylesheet can tell it apart from affix buttons and nested fields.
 * Also sets the wrapper's disabled class from the owned controls, and
 * watches `disabled` and `aria-disabled` because adapters can change them
 * between Angular renders.
 *
 * @internal
 */
export class FormFieldTrigger {
  readonly #host: HTMLElement;
  #trigger: HTMLElement | null = null;
  #snapshot: FormFieldWrapperDomSnapshot | null = null;
  #observer: MutationObserver | null = null;

  constructor(host: HTMLElement) {
    this.#host = host;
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

    if (!this.#observer) {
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
    const disabled =
      !!disabledHost?.matches(DISABLED) ||
      (disabledControls.length > 0 &&
        disabledControls.every((control) => control.matches(DISABLED)));
    this.#host.classList.toggle(
      'ngx-signal-form-field-wrapper--disabled',
      disabled,
    );
  }

  destroy(): void {
    this.#observer?.disconnect();
    this.#trigger?.removeAttribute(MARKER);
  }
}
