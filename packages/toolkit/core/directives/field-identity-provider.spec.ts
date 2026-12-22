import { Component, input, signal } from '@angular/core';
import { FormField, form, minLength, schema } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { describe, expect, it, vi } from 'vitest';
import { NgxFormFieldError } from '../../assistive/form-field-error';
import { NgxFormFieldWrapper } from '../../form-field/form-field-wrapper';
import { NgxSignalFormToolkit } from '../../index';
import { expectConsole } from '../utilities/testing/console-guard';
import { NgxFieldIdentityProvider } from './field-identity-provider';

/**
 * The scenario this directive exists for: the control's DOM `id` is not the
 * field's name.
 *
 * `NgxSignalFormAutoAria` derives a field name from the bound control's `id`
 * unless an ancestor provides an `NgxFieldIdentity`. A third-party widget
 * that generates its own inner input id — or a `role="group"` cluster whose
 * name belongs to the group rather than to any one control — cannot satisfy
 * that. The generated `${fieldName}-error` id then disagrees with what the
 * wrapper rendered, producing a dangling `aria-describedby` (axe
 * `aria-valid-attr-value`).
 */
/**
 * Mirrors the worked example in `docs/CUSTOM_WRAPPERS.md` exactly, so the
 * documented pattern is compiled and executed rather than only asserted in
 * prose. Note the component declares its own `fieldName` input under the
 * *same public name* the host directive exposes: Angular feeds one attribute
 * to both, so consumers bind it once and the component can still read it for
 * its own template.
 */
@Component({
  selector: 'ngx-test-custom-wrapper',
  hostDirectives: [
    { directive: NgxFieldIdentityProvider, inputs: ['fieldName'] },
  ],
  imports: [NgxFormFieldError],
  template: `
    <ng-content />
    <ngx-form-field-error
      [formField]="field()"
      [fieldName]="fieldName()"
      strategy="immediate"
    />
  `,
})
class CustomWrapper {
  readonly field = input.required<unknown>();
  readonly fieldName = input.required<string>();
}

@Component({
  selector: 'ngx-test-custom-wrapper-host',
  imports: [CustomWrapper, FormField, NgxSignalFormToolkit],
  template: `
    <form [formRoot]="loginForm" ngxSignalForm>
      <ngx-test-custom-wrapper
        fieldName="emailAddress"
        [field]="loginForm.emailAddress"
      >
        <label for="p-inputtext-42">Email</label>
        <input id="p-inputtext-42" [formField]="loginForm.emailAddress" />
      </ngx-test-custom-wrapper>
    </form>
  `,
})
class CustomWrapperHost {
  readonly #model = signal({ emailAddress: 'no' });
  readonly loginForm = form(
    this.#model,
    schema((path) => {
      minLength(path.emailAddress, 5, { message: 'At least 5 characters' });
    }),
  );
}

describe('NgxFieldIdentityProvider', () => {
  it('makes auto-aria use the declared field name rather than the control id', async () => {
    const { container } = await render(CustomWrapperHost);

    const input = container.querySelector('input#p-inputtext-42');
    const describedBy = input?.getAttribute('aria-describedby') ?? '';

    expect(describedBy).toContain('emailAddress-error');
    expect(describedBy).not.toContain('p-inputtext-42-error');
  });

  it('resolves aria-describedby to an element the wrapper actually rendered', async () => {
    const { container } = await render(CustomWrapperHost);

    const describedBy =
      container
        .querySelector('input#p-inputtext-42')
        ?.getAttribute('aria-describedby') ?? '';

    // Every referenced id must exist in the document, or the reference is
    // dangling — the exact axe `aria-valid-attr-value` failure this
    // directive removes.
    for (const id of describedBy.split(' ').filter(Boolean)) {
      expect(container.querySelector(`#${CSS.escape(id)}`)).not.toBeNull();
    }
    expect(describedBy).not.toBe('');
  });

  it('warns, and skips ARIA wiring, when nothing publishes a name', async () => {
    // Providing an identity claims the naming channel for the whole subtree.
    // A provider nobody drives is therefore not a harmless no-op: it
    // suppresses the DOM-`id` derivation that would otherwise have worked,
    // so the misconfiguration has to be observable.
    @Component({
      selector: 'ngx-test-inert-wrapper',
      hostDirectives: [NgxFieldIdentityProvider],
      imports: [NgxFormFieldError],
      template: `
        <ng-content />
        <ngx-form-field-error
          [formField]="field()"
          fieldName="username"
          strategy="immediate"
        />
      `,
    })
    class InertWrapper {
      readonly field = input.required<unknown>();
    }

    @Component({
      selector: 'ngx-test-inert-host',
      imports: [InertWrapper, FormField, NgxSignalFormToolkit],
      template: `
        <form [formRoot]="userForm" ngxSignalForm>
          <ngx-test-inert-wrapper [field]="userForm.username">
            <label for="username">Username</label>
            <input id="username" [formField]="userForm.username" />
          </ngx-test-inert-wrapper>
        </form>
      `,
    })
    class InertHost {
      readonly #model = signal({ username: 'no' });
      readonly userForm = form(
        this.#model,
        schema((path) => {
          minLength(path.username, 5, { message: 'At least 5 characters' });
        }),
      );
    }

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const { container } = await render(InertHost);

      const describedBy =
        container
          .querySelector('input#username')
          ?.getAttribute('aria-describedby') ?? '';

      expect(describedBy).not.toContain('username-error');
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('NgxFieldIdentityProvider'),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('clears the name when the bound value goes null, without falling back to the control id', async () => {
    expectConsole('warn', 'no element has that id');

    @Component({
      selector: 'ngx-test-nullable-wrapper',
      hostDirectives: [
        { directive: NgxFieldIdentityProvider, inputs: ['fieldName'] },
      ],
      template: `<ng-content />`,
    })
    class NullableWrapper {}

    @Component({
      selector: 'ngx-test-nullable-host',
      imports: [NullableWrapper, FormField, NgxSignalFormToolkit],
      template: `
        <form [formRoot]="userForm" ngxSignalForm>
          <ngx-test-nullable-wrapper [fieldName]="name()">
            <input id="username" [formField]="userForm.username" />
          </ngx-test-nullable-wrapper>
        </form>
      `,
    })
    class NullableHost {
      readonly name = input.required<string | null>();
      readonly #model = signal({ username: 'no' });
      readonly userForm = form(
        this.#model,
        schema((path) => {
          minLength(path.username, 5, { message: 'At least 5 characters' });
        }),
      );
    }

    const { container, fixture } = await render(NullableHost, {
      inputs: { name: 'account' },
    });
    // The error shows once the field is touched, so the id list reveals which
    // name auto-aria uses.
    fixture.componentInstance.userForm.username().markAsTouched();
    await fixture.whenStable();
    const control = container.querySelector('input#username');

    expect(control?.getAttribute('aria-describedby')).toBe('account-error');

    // An explicit null means "not resolvable yet", which must skip ARIA wiring
    // rather than silently reverting to the control's `id`.
    fixture.componentRef.setInput('name', null);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(control?.hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('NgxFieldIdentityProvider — composed by NgxFormFieldWrapper', () => {
  @Component({
    selector: 'ngx-test-builtin-wrapper-host',
    imports: [NgxFormFieldWrapper, FormField, NgxSignalFormToolkit],
    template: `
      <form [formRoot]="userForm" ngxSignalForm>
        <ngx-form-field-wrapper
          [formField]="userForm.username"
          [fieldName]="explicitName()"
          strategy="immediate"
        >
          <label for="username-control">Username</label>
          <input id="username-control" [formField]="userForm.username" />
        </ngx-form-field-wrapper>
      </form>
    `,
  })
  class BuiltinWrapperHost {
    readonly explicitName = input.required<string | undefined>();
    readonly #model = signal({ username: 'no' });
    readonly userForm = form(
      this.#model,
      schema((path) => {
        minLength(path.username, 5, { message: 'At least 5 characters' });
      }),
    );
  }

  it('routes a consumer-bound fieldName through the directive (cascade tier 1)', async () => {
    const { fixture } = await render(BuiltinWrapperHost, {
      inputs: { explicitName: 'account' },
    });

    const describedBy = (fixture.nativeElement as HTMLElement)
      .querySelector('input#username-control')
      ?.getAttribute('aria-describedby');

    // The declared name wins over the control's `id`, and one `fieldName`
    // attribute feeds both the wrapper's own input and the host directive's.
    expect(describedBy).toContain('account-error');
    expect(describedBy).not.toContain('username-control-error');
  });

  it('still derives the name from the control id when nothing is bound (cascade tier 2)', async () => {
    // The directive stays inert here — a DOM-derived name is only known in the
    // wrapper's render write phase, so it can never arrive through an input.
    const { fixture } = await render(BuiltinWrapperHost, {
      inputs: { explicitName: undefined },
    });

    const describedBy = (fixture.nativeElement as HTMLElement)
      .querySelector('input#username-control')
      ?.getAttribute('aria-describedby');

    expect(describedBy).toContain('username-control-error');
  });
});
