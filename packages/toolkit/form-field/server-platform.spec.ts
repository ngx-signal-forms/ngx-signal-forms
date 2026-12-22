import { Component, ElementRef, signal } from '@angular/core';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { inferNgxSignalFormControlKind } from '../core';
import {
  DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS,
  NgxSignalFormToolkit,
} from '../index';
import {
  readFormFieldWrapperDomSnapshot,
  requireHostElement,
} from './form-field-dom-snapshot';
import { NgxFormFieldWrapper } from './form-field-wrapper';

/**
 * Server-platform safety: the wrapper must not throw when the DOM
 * constructors are missing.
 *
 * A Node render pass has no `HTMLElement` constructor family on the global
 * object, so a bare `value instanceof HTMLElement` throws a `ReferenceError`
 * rather than returning `false`. This repo has no `platform-server` harness
 * (see the same note in `assistive/hint.spec.ts`), so the condition is
 * approximated: the constructors and `MutationObserver` are stubbed away
 * while a jsdom render runs.
 *
 * What this proves: construction, the render hooks (they DO run here, jsdom
 * is a browser platform) and the DOM helpers survive without those globals.
 *
 * What it does not prove: server markup, that render hooks are skipped on a
 * server, that no `document` or `window` is read during construction, or
 * hydration (matching ids and classes between server and client output).
 * Nothing in the repo tests those.
 */
@Component({
  selector: 'ngx-test-server-host',
  imports: [NgxFormFieldWrapper, FormField, NgxSignalFormToolkit],
  template: `
    <form [formRoot]="signupForm" ngxSignalForm>
      <ngx-form-field-wrapper [formField]="signupForm.email" fieldName="email">
        <label for="email">Email</label>
        <input id="email" type="email" [formField]="signupForm.email" />
      </ngx-form-field-wrapper>
    </form>
  `,
})
class ServerHost {
  readonly #model = signal({ email: '' });
  readonly signupForm = form(
    this.#model,
    schema((path) => {
      required(path.email, { message: 'Email is required' });
    }),
  );
}

describe('server platform (no DOM constructor globals)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const stubConstructorsAway = (): void => {
    vi.stubGlobal('HTMLElement', undefined);
    vi.stubGlobal('HTMLInputElement', undefined);
    vi.stubGlobal('HTMLTextAreaElement', undefined);
    vi.stubGlobal('HTMLSelectElement', undefined);
    vi.stubGlobal('HTMLButtonElement', undefined);
    vi.stubGlobal('MutationObserver', undefined);
  };

  it('constructs the wrapper and auto-ARIA without throwing', async () => {
    // Angular reports render-hook errors to its ErrorHandler, which logs
    // them instead of rejecting `render()`.
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    stubConstructorsAway();

    await expect(render(ServerHost)).resolves.toBeDefined();
    expect(logged).not.toHaveBeenCalled();
  });

  it('keeps the bound-control snapshot total', () => {
    const host = document.createElement('ngx-form-field-wrapper');
    host.innerHTML =
      '<div class="ngx-signal-form-field-wrapper__layout">' +
      '<div class="ngx-signal-form-field-wrapper__content">' +
      '<div class="ngx-signal-form-field-wrapper__main">' +
      '<input id="email" /></div></div></div>';
    const input = host.querySelector('input');

    stubConstructorsAway();

    expect(requireHostElement(new ElementRef(host))).toBe(host);
    expect(
      readFormFieldWrapperDomSnapshot(
        host,
        null,
        DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS,
        [],
      ).inputEl,
    ).toBe(input);
  });

  it('keeps control-semantics inference total', () => {
    const input = document.createElement('input');
    input.type = 'text';
    const textarea = document.createElement('textarea');
    const button = document.createElement('button');

    stubConstructorsAway();

    expect(inferNgxSignalFormControlKind(input)).toBe('input-like');
    expect(inferNgxSignalFormControlKind(textarea)).toBe(
      'standalone-field-like',
    );
    expect(inferNgxSignalFormControlKind(button)).toBe('composite');
  });
});
