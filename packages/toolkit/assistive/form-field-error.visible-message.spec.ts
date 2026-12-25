import { Component, signal } from '@angular/core';
import type { ValidationError } from '@angular/forms/signals';
import { warningError } from '@ngx-signal-forms/toolkit';
import {
  NGX_SIGNAL_FORM_FIELD_CONTEXT,
  NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
  type NgxSignalFormFieldVisibilityDescriptor,
  type NgxSignalFormFieldVisibilityRegistry,
} from '@ngx-signal-forms/toolkit/core';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { NgxFormFieldError } from './form-field-error';

/**
 * #761: `NgxFormFieldError` reads the visible message state from
 * `NgxHeadlessErrorState` and no longer registers with the field visibility
 * registry itself. Each renderer has exactly one registry entry.
 */

const blockingError: ValidationError = {
  kind: 'required',
  message: 'Street is required',
};
const shortStreet = warningError('short', 'Street names are usually longer');

function createRecordingRegistry() {
  const active: NgxSignalFormFieldVisibilityDescriptor[] = [];
  let registrations = 0;
  const registry: NgxSignalFormFieldVisibilityRegistry = {
    register(descriptor) {
      registrations++;
      active.push(descriptor);
      return () => {
        const index = active.indexOf(descriptor);
        if (index !== -1) active.splice(index, 1);
      };
    },
    get: (fieldName) =>
      active.findLast((entry) => entry.fieldName === fieldName),
  };
  return {
    registry,
    activeNames: () => active.map((entry) => entry.fieldName),
    registrations: () => registrations,
  };
}

describe('NgxFormFieldError — visible message state (#761)', () => {
  it('registers once under its explicit field name and removes the entry on rename and destroy', async () => {
    const recording = createRecordingRegistry();

    @Component({
      selector: 'ngx-test-field-error-registry',
      imports: [NgxFormFieldError],
      providers: [
        {
          provide: NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
          useValue: recording.registry,
        },
      ],
      template: `
        @if (mounted()) {
          <ngx-form-field-error [errors]="errors" [fieldName]="name()" />
        }
      `,
    })
    class RegistryHost {
      readonly mounted = signal(true);
      readonly name = signal('street');
      readonly errors: readonly ValidationError[] = [blockingError];
    }

    const { fixture } = await render(RegistryHost);
    await fixture.whenStable();

    expect(recording.activeNames()).toEqual(['street']);
    expect(recording.registrations()).toBe(1);

    fixture.componentInstance.name.set('address');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(recording.activeNames()).toEqual(['address']);

    fixture.componentInstance.mounted.set(false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(recording.activeNames()).toEqual([]);
  });

  it('registers once under the wrapper context name and uses it for the error id', async () => {
    const recording = createRecordingRegistry();

    @Component({
      selector: 'ngx-test-field-error-context',
      imports: [NgxFormFieldError],
      providers: [
        {
          provide: NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
          useValue: recording.registry,
        },
        {
          provide: NGX_SIGNAL_FORM_FIELD_CONTEXT,
          useValue: { fieldName: signal('city') },
        },
      ],
      template: `<ngx-form-field-error [errors]="errors" />`,
    })
    class ContextHost {
      readonly errors: readonly ValidationError[] = [blockingError];
    }

    const { container, fixture } = await render(ContextHost);
    await fixture.whenStable();

    expect(recording.activeNames()).toEqual(['city']);
    expect(recording.registrations()).toBe(1);
    expect(container.querySelector('#city-error')).toHaveTextContent(
      'Street is required',
    );
  });

  it('sets only the error id when given both errors and warnings directly', async () => {
    @Component({
      selector: 'ngx-test-field-error-mixed',
      imports: [NgxFormFieldError],
      template: `<ngx-form-field-error
        [errors]="errors()"
        fieldName="street"
      />`,
    })
    class MixedHost {
      readonly errors = signal<readonly ValidationError[]>([
        blockingError,
        shortStreet,
      ]);
    }

    const { container, fixture } = await render(MixedHost);

    expect(container.querySelector('#street-error')).toHaveTextContent(
      'Street is required',
    );
    expect(container.querySelector('#street-warning')).toBeNull();
    expect(container.querySelector('[role="status"]')).toBeEmptyDOMElement();

    fixture.componentInstance.errors.set([shortStreet]);
    fixture.detectChanges();

    expect(container.querySelector('#street-error')).toBeNull();
    expect(container.querySelector('#street-warning')).toHaveTextContent(
      'Street names are usually longer',
    );
  });
});
