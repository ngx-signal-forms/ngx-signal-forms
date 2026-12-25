import { Component, signal } from '@angular/core';
import { form, FormField, required, schema } from '@angular/forms/signals';
import { NgxSignalFormToolkit } from '../../../index';
import { NgxFormFieldHint } from '../../../assistive/index';
import { NgxFormFieldWrapper } from '../../../form-field/index';

const IMPORTS = [
  FormField,
  NgxSignalFormToolkit,
  NgxFormFieldWrapper,
  NgxFormFieldHint,
];

function createSignupForm() {
  return form(
    signal({ email: '' }),
    schema<{ email: string }>((path) => {
      required(path.email, { message: 'Email is required' });
    }),
  );
}

/**
 * The form that `form-field/server-render.node.spec.ts` renders on the server
 * and `form-field/hydration.browser.spec.ts` hydrates in Chromium.
 *
 * The strategy is `immediate`, so the required error is part of the server
 * markup. The hint outside the wrapper has no field name, so its id comes from
 * `createUniqueId()`.
 */
@Component({
  selector: 'ngx-test-hydration-host',
  imports: IMPORTS,
  template: `
    <form [formRoot]="signupForm" ngxSignalForm errorStrategy="immediate">
      <ngx-form-field-wrapper [formField]="signupForm.email" fieldName="email">
        <label for="email">Email</label>
        <input id="email" type="email" [formField]="signupForm.email" />
        <ngx-form-field-hint>Use your work address</ngx-form-field-hint>
      </ngx-form-field-wrapper>
      <ngx-form-field-hint>We never share your address</ngx-form-field-hint>
    </form>
  `,
})
class NamedFieldHost {
  protected readonly signupForm = createSignupForm();
}

/** The same field without `fieldName`: the wrapper reads the control's `id`. */
@Component({
  selector: 'ngx-test-hydration-host',
  imports: IMPORTS,
  template: `
    <form [formRoot]="signupForm" ngxSignalForm errorStrategy="immediate">
      <ngx-form-field-wrapper [formField]="signupForm.email">
        <label for="email">Email</label>
        <input id="email" type="email" [formField]="signupForm.email" />
        <ngx-form-field-hint>Use your work address</ngx-form-field-hint>
      </ngx-form-field-wrapper>
    </form>
  `,
})
class DerivedFieldNameHost {
  protected readonly signupForm = createSignupForm();
}

/**
 * The hosts by name. A browser spec sends the name to Node, because it cannot
 * send a class.
 *
 * @internal
 */
export const hydrationHosts = {
  named: NamedFieldHost,
  derived: DerivedFieldNameHost,
};

/** @internal */
export type HydrationHostName = keyof typeof hydrationHosts;
