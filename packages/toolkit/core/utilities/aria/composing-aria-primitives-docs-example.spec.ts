/**
 * Runs the worked example from `docs/CUSTOM_WRAPPERS.md`, "Composing ARIA
 * primitives". The directive between the markers is the docs code with one
 * change: no `export`, because a spec file does not export. Copy a docs edit
 * here too, so the example the docs show keeps compiling and behaving.
 */
/* oxlint-disable import/no-duplicates -- the docs example keeps its own imports */
import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, FormField, required, validate } from '@angular/forms/signals';
import { warningError } from '@ngx-signal-forms/toolkit';
import { render } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';

// BEGIN docs example
import {
  afterEveryRender,
  computed,
  Directive,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { FORM_FIELD, type FieldState } from '@angular/forms/signals';
import {
  createErrorVisibility,
  createWarningVisibility,
  generateErrorId,
  generateWarningId,
  isElementCssVisible,
  NGX_SIGNAL_FORM_HINT_REGISTRY,
  resolveFieldName,
  splitByKind,
} from '@ngx-signal-forms/toolkit';
import {
  createAriaDescribedBySignal,
  createAriaInvalidSignal,
  createAriaRequiredSignal,
  createHintIdsSignal,
  type HintIdsRegistryLike,
} from '@ngx-signal-forms/toolkit/headless';
import { requireElement } from '../testing/require-element';

interface DomSnapshot {
  readonly fieldName: string | null;
  readonly describedBy: string | null;
  readonly isControlVisible: boolean;
}

@Directive({
  selector: '[myDesignSystemAria][formField]',
})
class MyDesignSystemAriaDirective {
  readonly #element = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly #formField = inject(FORM_FIELD);
  readonly #hintRegistry = inject<HintIdsRegistryLike | null>(
    NGX_SIGNAL_FORM_HINT_REGISTRY,
    { optional: true },
  );

  // The bound field state. `field()` can be undefined on the first read.
  readonly #fieldState = computed<FieldState<unknown> | null>(() => {
    const field = this.#formField.field();
    const state =
      typeof field === 'function' ? field() : this.#formField.state();
    return state ?? null;
  });

  // Filled in the read phase below. Start with "visible" so aria-invalid
  // does not flicker before the first layout.
  readonly #dom = signal<DomSnapshot>({
    fieldName: null,
    describedBy: null,
    isControlVisible: true,
  });

  // Timing from the nearest ngxSignalForm. Pass { strategy } to override.
  readonly #showErrors = createErrorVisibility(this.#fieldState);
  readonly #showWarnings = createWarningVisibility(this.#fieldState, {
    errorVisibility: () =>
      this.#showErrors() &&
      splitByKind(this.#fieldState()?.errors() ?? []).blocking.length > 0,
  });

  readonly #hintIds = createHintIdsSignal({
    registry: this.#hintRegistry,
    fieldName: () => this.#dom().fieldName,
  });

  readonly #ariaInvalid = createAriaInvalidSignal(
    this.#fieldState,
    this.#showErrors,
    computed(() => this.#dom().isControlVisible),
  );

  readonly #ariaRequired = createAriaRequiredSignal(this.#fieldState);

  readonly #ariaDescribedBy = createAriaDescribedBySignal({
    fieldState: this.#fieldState,
    hintIds: this.#hintIds,
    visibility: this.#showErrors,
    warningVisibility: this.#showWarnings,
    preservedIds: () => this.#dom().describedBy,
    fieldName: () => this.#dom().fieldName,
  });

  constructor() {
    afterEveryRender({
      // Read the DOM before any write in the same frame.
      earlyRead: () => this.#readDom(),
      write: (snapshot) => {
        const current = this.#dom();
        if (
          snapshot.fieldName !== current.fieldName ||
          snapshot.describedBy !== current.describedBy ||
          snapshot.isControlVisible !== current.isControlVisible
        ) {
          this.#dom.set(snapshot);
        }
        this.#write('aria-invalid', this.#ariaInvalid());
        this.#write('aria-required', this.#ariaRequired());
        this.#write('aria-describedby', this.#ariaDescribedBy());
      },
    });
  }

  #readDom(): DomSnapshot {
    const el = this.#element.nativeElement;
    const fieldName = resolveFieldName(el);
    const raw = el.getAttribute('aria-describedby');
    const isControlVisible = isElementCssVisible(el);

    if (!raw || !fieldName) {
      return { fieldName, describedBy: raw, isControlVisible };
    }

    // Keep only IDs this directive does not manage.
    const managed = new Set([
      ...this.#hintIds(),
      generateErrorId(fieldName),
      generateWarningId(fieldName),
    ]);
    const preserved = raw
      .split(' ')
      .filter((id) => id !== '' && !managed.has(id))
      .join(' ');

    return {
      fieldName,
      describedBy: preserved || null,
      isControlVisible,
    };
  }

  #write(name: string, value: string | null): void {
    if (value === null) {
      this.#element.nativeElement.removeAttribute(name);
    } else {
      this.#element.nativeElement.setAttribute(name, value);
    }
  }
}
// END docs example

@Component({
  selector: 'ngx-docs-aria-host',
  imports: [FormField, MyDesignSystemAriaDirective],
  template: `
    <input id="email" myDesignSystemAria [formField]="userForm.email" />
  `,
})
class DocsAriaHostComponent {
  readonly model = signal({ email: '' });
  readonly userForm = form(this.model, (path) => {
    required(path.email);
    validate(path.email, ({ value }) =>
      value().length > 0 && value().length < 8
        ? warningError('short')
        : undefined,
    );
  });
}

describe('docs/CUSTOM_WRAPPERS.md — Composing ARIA primitives example', () => {
  it('writes aria-required, aria-invalid and aria-describedby as an error and a warning show', async () => {
    const { container, fixture } = await render(DocsAriaHostComponent);
    const app = TestBed.inject(ApplicationRef);
    const input = requireElement(container, 'input#email', HTMLInputElement);
    const emailField = fixture.componentInstance.userForm.email;

    app.tick();
    expect(input.getAttribute('aria-required')).toBe('true');
    // Untouched: the default on-touch timing keeps the error hidden.
    expect(input.getAttribute('aria-invalid')).toBe('false');
    expect(input.hasAttribute('aria-describedby')).toBe(false);

    // Touched and still empty: the required error shows.
    emailField().markAsTouched();
    app.tick();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('email-error');

    // A short value clears the error and raises the warning.
    emailField().value.set('abc');
    app.tick();
    expect(input.getAttribute('aria-invalid')).toBe('false');
    expect(input.getAttribute('aria-describedby')).toBe('email-warning');

    // A long value clears both.
    emailField().value.set('abcdefghij');
    app.tick();
    expect(input.getAttribute('aria-invalid')).toBe('false');
    expect(input.hasAttribute('aria-describedby')).toBe(false);
  });
});
