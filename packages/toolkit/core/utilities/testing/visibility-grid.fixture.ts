import { Component, forwardRef, signal, viewChild } from '@angular/core';
import { form, FormField, validate } from '@angular/forms/signals';
import {
  NGX_SIGNAL_FORM_CONTEXT,
  NgxSignalFormAutoAria,
  type NgxSignalFormContext,
  type ResolvedErrorDisplayStrategy,
  type ResolvedWarningDisplayStrategy,
  type SubmittedStatus,
  warningError,
} from '../../index';
import { NgxFormFieldError } from '../../../assistive/index';
import { NgxFormFieldWrapper } from '../../../form-field/index';
import {
  createErrorState,
  NgxHeadlessErrorState,
  NgxHeadlessFieldset,
} from '../../../headless/src/index';
import { render } from '@testing-library/angular';

const blocking = { kind: 'required', message: 'Enter a name' };
const advisory = warningError('short', 'Check the spelling');
const messages = {
  none: [],
  blocking: [blocking],
  warning: [advisory],
  both: [blocking, advisory],
};
const strategies = ['immediate', 'on-touch', 'on-submit'] as const;
const statuses = ['unsubmitted', 'submitting', 'submitted'] as const;

@Component({
  selector: 'ngx-test-visibility-grid',
  imports: [
    FormField,
    NgxSignalFormAutoAria,
    NgxFormFieldWrapper,
    NgxFormFieldError,
    NgxHeadlessErrorState,
    NgxHeadlessFieldset,
  ],
  providers: [
    {
      provide: NGX_SIGNAL_FORM_CONTEXT,
      useExisting: forwardRef(() => VisibilityGrid),
    },
  ],
  template: `
    <ngx-form-field-wrapper [formField]="form.name" fieldName="wrapped">
      <label for="wrapped">Wrapped</label>
      <input id="wrapped" [formField]="form.name" />
    </ngx-form-field-wrapper>
    <section>
      <label for="standalone">Standalone</label>
      <input id="standalone" [formField]="form.name" />
      <ngx-form-field-error [formField]="form.name" fieldName="standalone" />
    </section>
    <div
      #explicitHeadless
      ngxHeadlessErrorState
      [field]="form.name"
      fieldName="headless"
    ></div>
    <fieldset ngxHeadlessFieldset [field]="form.name"></fieldset>
  `,
})
class VisibilityGrid implements NgxSignalFormContext {
  readonly errorStrategy = signal<ResolvedErrorDisplayStrategy>('on-touch');
  readonly warningStrategy = signal<ResolvedWarningDisplayStrategy>('on-touch');
  readonly submittedStatus = signal<SubmittedStatus>('unsubmitted');
  readonly mix = signal<keyof typeof messages>('none');
  readonly form = form(signal({ name: '' }), (path) => {
    validate(path.name, () => messages[this.mix()]);
  });
  readonly headless = viewChild.required('explicitHeadless', {
    read: NgxHeadlessErrorState,
  });
  readonly fieldset = viewChild.required(NgxHeadlessFieldset);
}

export async function* visibilityGrid() {
  const { fixture, container } = await render(VisibilityGrid);
  const host = fixture.componentInstance;
  const factory = createErrorState({
    field: host.form.name,
    fieldName: 'factory',
    injector: fixture.debugElement.injector,
    strategy: host.errorStrategy,
    warningStrategy: host.warningStrategy,
    submittedStatus: host.submittedStatus,
  });
  for (const { touched, status, error, warning, mix } of combinations()) {
    if (touched && !host.form.name().touched())
      host.form.name().markAsTouched();
    host.submittedStatus.set(status);
    host.errorStrategy.set(error);
    host.warningStrategy.set(warning);
    host.mix.set(mix);
    fixture.detectChanges();
    await fixture.whenStable();
    const timing = {
      immediate: true,
      'on-touch': touched,
      'on-submit': status !== 'unsubmitted',
    };
    const errors = timing[error] && (mix === 'blocking' || mix === 'both');
    const warnings = timing[warning] && (mix === 'warning' || mix === 'both');
    yield {
      factory,
      host,
      container,
      errors,
      warnings,
      visible: [errors, warnings && !errors] as const,
      count: Number(errors || warnings),
      row: { touched, status, error, warning, mix },
    };
  }
}

function* combinations() {
  const policies = strategies.flatMap((error) =>
    strategies.map((warning) => ({ error, warning })),
  );
  for (const touched of [false, true]) {
    for (const status of statuses) {
      for (const policy of policies) {
        for (const mix of ['none', 'blocking', 'warning', 'both'] as const) {
          yield { touched, status, ...policy, mix };
        }
      }
    }
  }
}
