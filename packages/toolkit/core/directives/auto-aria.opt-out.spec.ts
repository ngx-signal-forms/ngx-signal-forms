import {
  Component,
  model,
  signal,
  type EnvironmentProviders,
  type Provider,
  type Type,
} from '@angular/core';
import {
  form,
  FormField,
  validate,
  type FormValueControl,
} from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { NgxSignalFormToolkit } from '../../index';
import { provideNgxSignalFormControlPresets } from '../providers/control-semantics.provider';

/**
 * A role-less custom host. It matches the catch-all `[formField]` branch of
 * the auto-ARIA selector.
 */
@Component({
  selector: 'ngx-test-text-control',
  template: '{{ value() }}',
})
class TextControl implements FormValueControl<string> {
  readonly value = model.required<string>();
}

interface TestHost {
  markTouched(): void;
}

/**
 * One form with a single, always-invalid field `f`, around the given control.
 * `<p id="f-error">` stands in for the error message, so the dev warning for a
 * dangling `aria-describedby` stays quiet.
 */
function hostFor(
  controlTemplate: string,
  initial: string | boolean,
): Type<TestHost> {
  @Component({
    selector: 'ngx-test-opt-out',
    imports: [FormField, NgxSignalFormToolkit, TextControl],
    template: `
      <form [formRoot]="testForm" ngxSignalForm>
        ${controlTemplate}
        <p id="f-error">Not valid</p>
      </form>
    `,
  })
  class Host implements TestHost {
    readonly testForm = form(
      signal<{ f: string | boolean }>({ f: initial }),
      (path) => {
        validate(path.f, () => ({ kind: 'invalid', message: 'Not valid' }));
      },
    );

    markTouched(): void {
      this.testForm.f().markAsTouched();
    }
  }

  return Host;
}

async function renderControl(
  controlTemplate: string,
  initial: string | boolean,
  providers: readonly (Provider | EnvironmentProviders)[] = [],
) {
  const { container, fixture } = await render(
    hostFor(controlTemplate, initial),
    { providers: [...providers] },
  );
  fixture.componentInstance.markTouched();
  await fixture.whenStable();
  return container.querySelector<HTMLElement>('#f');
}

describe('auto-aria: ngxSignalFormAutoAriaDisabled', () => {
  // Every row matches a different branch of the directive's selector.
  const controls = [
    {
      name: 'an input',
      initial: '',
      template: '<input id="f" [formField]="testForm.f" OPT />',
    },
    {
      name: 'a textarea',
      initial: '',
      template: '<textarea id="f" [formField]="testForm.f" OPT></textarea>',
    },
    {
      name: 'a select',
      initial: '',
      template:
        '<select id="f" [formField]="testForm.f" OPT><option value="">None</option></select>',
    },
    {
      name: 'a custom host',
      initial: '',
      template: '<ngx-test-text-control id="f" [formField]="testForm.f" OPT />',
    },
    {
      name: 'a checkbox with explicit semantics',
      initial: false,
      template:
        '<input id="f" type="checkbox" ngxSignalFormControl="checkbox" [formField]="testForm.f" OPT />',
    },
    {
      name: 'a radio with explicit semantics',
      initial: '',
      template:
        '<input id="f" type="radio" value="a" ngxSignalFormControl="radio-group" [formField]="testForm.f" OPT />',
    },
    {
      name: 'a checkbox switch',
      initial: false,
      template:
        '<input id="f" type="checkbox" role="switch" [formField]="testForm.f" OPT />',
    },
  ];

  it.each(controls)(
    'manages $name by default',
    async ({ template, initial }) => {
      const control = await renderControl(
        template.replace(' OPT', ''),
        initial,
      );

      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(control).toHaveAttribute('aria-describedby', 'f-error');
    },
  );

  it.each(controls)(
    'leaves $name alone when disabled',
    async ({ template, initial }) => {
      const control = await renderControl(
        template.replace('OPT', 'ngxSignalFormAutoAriaDisabled'),
        initial,
      );

      expect(control).not.toBeNull();
      expect(control).not.toHaveAttribute('aria-invalid');
      expect(control).not.toHaveAttribute('aria-describedby');
      expect(control).not.toHaveAttribute('aria-required');
    },
  );
});

describe('auto-aria: preset ariaMode', () => {
  const template =
    '<input id="f" ngxSignalFormControl="composite" aria-describedby="f-help" [formField]="testForm.f" />';

  it('writes ARIA on a control of a kind whose preset is auto', async () => {
    const control = await renderControl(template, '');

    expect(control).toHaveAttribute('aria-invalid', 'true');
    expect(control).toHaveAttribute('aria-describedby', 'f-help f-error');
  });

  it('leaves ARIA to the control when the preset of its kind is manual', async () => {
    const control = await renderControl(template, '', [
      provideNgxSignalFormControlPresets({ composite: { ariaMode: 'manual' } }),
    ]);

    expect(control).not.toHaveAttribute('aria-invalid');
    expect(control).toHaveAttribute('aria-describedby', 'f-help');
  });

  it('keeps managing a control of another kind', async () => {
    const control = await renderControl(
      '<input id="f" ngxSignalFormControl="input-like" [formField]="testForm.f" />',
      '',
      [
        provideNgxSignalFormControlPresets({
          composite: { ariaMode: 'manual' },
        }),
      ],
    );

    expect(control).toHaveAttribute('aria-invalid', 'true');
  });
});
