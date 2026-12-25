import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  form,
  FormRoot,
  required,
  schema,
  validate,
  type FieldTree,
} from '@angular/forms/signals';
import { NgxSignalForm } from '@ngx-signal-forms/toolkit';
import { provideErrorMessages } from '@ngx-signal-forms/toolkit/core';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { createFieldsetAggregation, NgxHeadlessFieldset } from './fieldset';

describe('NgxHeadlessFieldset', () => {
  it('aggregates and deduplicates field errors from nested fields when includeNestedErrors is true', async () => {
    @Component({
      selector: 'ngx-test-fieldset-dedupe',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          includeNestedErrors
        >
          <span data-testid="error-count">
            {{ fieldset.aggregatedErrors().length }}
          </span>
          @if (fieldset.aggregatedErrors().length > 0) {
            <span data-testid="error-message">
              {{ fieldset.aggregatedErrors()[0]?.message }}
            </span>
          }
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street, { message: 'Required' });
          required(path.address.city, { message: 'Required' });
        }),
      );
    }

    await render(TestComponent);

    expect(screen.getByTestId('error-count')).toHaveTextContent('1');
    expect(screen.getByTestId('error-message')).toHaveTextContent('Required');
  });

  it('defaults to direct errors only (includeNestedErrors=false)', async () => {
    @Component({
      selector: 'ngx-test-fieldset-direct-default',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
        >
          <span data-testid="error-count">
            {{ fieldset.aggregatedErrors().length }}
          </span>
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      // Nested-only errors — the fieldset root has no direct errors.
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street, { message: 'Required' });
        }),
      );
    }

    await render(TestComponent);

    // Default includeNestedErrors=false → readDirectErrors on the root
    // → no direct errors, count stays at 0.
    expect(screen.getByTestId('error-count')).toHaveTextContent('0');
  });

  it('prefers explicit fields override for aggregation', async () => {
    @Component({
      selector: 'ngx-test-fieldset-override',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          [fields]="fields"
        >
          @for (error of fieldset.aggregatedErrors(); track error.kind) {
            <span data-testid="error-message">{{ error.message }}</span>
          }
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street, { message: 'Street required' });
          required(path.address.city, { message: 'City required' });
        }),
      );
      readonly fields: FieldTree<unknown>[] = [this.addressForm.address.street];
    }

    await render(TestComponent);

    expect(screen.getByText('Street required')).toBeInTheDocument();
    expect(screen.queryByText('City required')).toBeNull();
  });

  it('treats an explicitly bound empty `fields` array as "aggregate nothing", not "not provided"', async () => {
    @Component({
      selector: 'ngx-test-fieldset-empty-override',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          [fields]="fields"
          includeNestedErrors
        >
          <span data-testid="error-count">
            {{ fieldset.aggregatedErrors().length }}
          </span>
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street, { message: 'Street required' });
          required(path.address.city, { message: 'City required' });
        }),
      );
      // Explicitly bound empty array — a dynamically computed field list that
      // legitimately became empty. Must NOT fall back to the fieldset's own
      // (nested) errors the way an unbound (`null`) `fields` input would.
      readonly fields: readonly FieldTree<unknown>[] = [];
    }

    await render(TestComponent);

    expect(screen.getByTestId('error-count')).toHaveTextContent('0');
  });

  it('shows errors only after touch with default on-touch strategy', async () => {
    @Component({
      selector: 'ngx-test-fieldset-show-errors',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          includeNestedErrors
        >
          <span data-testid="show-errors">
            {{ fieldset.shouldShowErrors() }}
          </span>
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street, { message: 'Street required' });
        }),
      );
    }

    const { fixture } = await render(TestComponent);

    expect(screen.getByTestId('show-errors')).toHaveTextContent('false');

    fixture.componentInstance.addressForm.address().markAsTouched();
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(screen.getByTestId('show-errors')).toHaveTextContent('true');
  });

  it('resolves a default message for an error whose validator supplies none', async () => {
    @Component({
      selector: 'ngx-test-fieldset-resolved-errors',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          includeNestedErrors
        >
          @for (error of fieldset.resolvedErrors(); track error.kind) {
            <span data-testid="resolved-error-message">{{
              error.message
            }}</span>
          }
          @for (warning of fieldset.resolvedWarnings(); track warning.kind) {
            <span data-testid="resolved-warning-message">{{
              warning.message
            }}</span>
          }
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          // No `message` option: Angular leaves `ValidationError.message`
          // undefined, so only `resolvedErrors()` can render text.
          required(path.address.street);
          validate(path.address.city, () => ({ kind: 'warn:weak_city' }));
        }),
      );
    }

    await render(TestComponent);

    expect(screen.getByTestId('resolved-error-message')).toHaveTextContent(
      'This field is required',
    );
    expect(
      screen.getByTestId('resolved-warning-message').textContent?.trim(),
    ).toBe('weak city');
  });

  it('takes a message-less error text from the message registry', async () => {
    @Component({
      selector: 'ngx-test-fieldset-registry-message',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          includeNestedErrors
        >
          @for (error of fieldset.resolvedErrors(); track error.kind) {
            <span data-testid="resolved-error-message">{{
              error.message
            }}</span>
          }
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street);
        }),
      );
    }

    await render(TestComponent, {
      providers: [provideErrorMessages({ required: 'Registry: required' })],
    });

    expect(screen.getByTestId('resolved-error-message')).toHaveTextContent(
      'Registry: required',
    );
  });

  it('exposes the validation state flags of the fieldset field', async () => {
    @Component({
      selector: 'ngx-test-fieldset-flags',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
        >
          <span data-testid="is-invalid">{{ fieldset.isInvalid() }}</span>
          <span data-testid="is-valid">{{ fieldset.isValid() }}</span>
          <span data-testid="is-touched">{{ fieldset.isTouched() }}</span>
          <span data-testid="is-dirty">{{ fieldset.isDirty() }}</span>
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street);
        }),
      );
    }

    const { fixture } = await render(TestComponent);
    const flags = () =>
      ['is-invalid', 'is-valid', 'is-touched', 'is-dirty'].map((id) =>
        screen.getByTestId(id).textContent?.trim(),
      );

    expect(flags()).toEqual(['true', 'false', 'false', 'false']);

    const address = fixture.componentInstance.addressForm.address;
    address().markAsTouched();
    fixture.detectChanges();

    expect(flags()).toEqual(['true', 'false', 'true', 'false']);

    address().markAsDirty();
    fixture.detectChanges();

    expect(flags()).toEqual(['true', 'false', 'true', 'true']);

    fixture.componentInstance.addressForm.address.street().value.set('Main');
    fixture.detectChanges();

    expect(flags()).toEqual(['false', 'true', 'true', 'true']);
  });

  it('shows warnings when no blocking errors exist', async () => {
    @Component({
      selector: 'ngx-test-fieldset-warnings',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          includeNestedErrors
        >
          <span data-testid="show-warnings">
            {{ fieldset.shouldShowWarnings() }}
          </span>
          <span data-testid="warning-count">
            {{ fieldset.aggregatedWarnings().length }}
          </span>
          @for (warning of fieldset.aggregatedWarnings(); track warning.kind) {
            <span data-testid="warning-message">{{ warning.message }}</span>
          }
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          validate(path.address.street, (ctx) => {
            const value = ctx.value();
            if (!value) {
              return {
                kind: 'warn:street-optional',
                message: 'Street can be left blank',
              };
            }
            return null;
          });
        }),
      );
    }

    const { fixture } = await render(TestComponent);

    fixture.componentInstance.addressForm.address().markAsTouched();
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(screen.getByTestId('warning-count')).toHaveTextContent('1');
    expect(screen.getByTestId('show-warnings')).toHaveTextContent('true');
    expect(screen.getByTestId('warning-message')).toHaveTextContent(
      'Street can be left blank',
    );
  });

  it('inherits the error-display strategy from the enclosing form context', async () => {
    @Component({
      selector: 'ngx-test-fieldset-inherit-strategy',

      imports: [FormRoot, NgxSignalForm, NgxHeadlessFieldset],
      template: `
        <form [formRoot]="addressForm" ngxSignalForm errorStrategy="immediate">
          <fieldset
            ngxHeadlessFieldset
            #fieldset="fieldset"
            [field]="addressForm.address"
            includeNestedErrors
          >
            <span data-testid="resolved-strategy">
              {{ fieldset.resolvedStrategy() }}
            </span>
            <span data-testid="show-errors">
              {{ fieldset.shouldShowErrors() }}
            </span>
          </fieldset>
        </form>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street, { message: 'Required' });
        }),
      );
    }

    await render(TestComponent);

    // Form-level 'immediate' strategy should cascade through the context
    expect(screen.getByTestId('resolved-strategy')).toHaveTextContent(
      'immediate',
    );
    // With 'immediate' strategy, errors surface even without markAsTouched.
    expect(screen.getByTestId('show-errors')).toHaveTextContent('true');
  });

  it('lets an explicit submittedStatus win over the form context', async () => {
    @Component({
      selector: 'ngx-test-fieldset-submitted-status',

      imports: [FormRoot, NgxSignalForm, NgxHeadlessFieldset],
      template: `
        <form [formRoot]="addressForm" ngxSignalForm errorStrategy="on-submit">
          <fieldset
            ngxHeadlessFieldset
            #inherited="fieldset"
            [field]="addressForm.address"
          >
            <span data-testid="inherited-status">{{
              inherited.resolvedSubmittedStatus()
            }}</span>
          </fieldset>
          <fieldset
            ngxHeadlessFieldset
            #overridden="fieldset"
            [field]="addressForm.address"
            submittedStatus="submitted"
          >
            <span data-testid="overridden-status">{{
              overridden.resolvedSubmittedStatus()
            }}</span>
          </fieldset>
        </form>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(this.#model);
    }

    await render(TestComponent);

    expect(screen.getByTestId('inherited-status').textContent?.trim()).toBe(
      'unsubmitted',
    );
    expect(screen.getByTestId('overridden-status').textContent?.trim()).toBe(
      'submitted',
    );
  });

  it('shows errors under on-submit only after the submitted status changes', async () => {
    @Component({
      selector: 'ngx-test-fieldset-on-submit-errors',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          includeNestedErrors
          strategy="on-submit"
          [submittedStatus]="submittedStatus()"
        >
          <span data-testid="show-errors">{{
            fieldset.shouldShowErrors()
          }}</span>
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '' } });
      readonly addressForm = form(
        this.#model,
        schema((path) => {
          required(path.address.street, { message: 'Required' });
        }),
      );
      readonly submittedStatus = signal<'unsubmitted' | 'submitted'>(
        'unsubmitted',
      );
    }

    const { fixture } = await render(TestComponent);
    fixture.componentInstance.addressForm.address().markAsTouched();
    fixture.detectChanges();

    expect(screen.getByTestId('show-errors')).toHaveTextContent('false');

    fixture.componentInstance.submittedStatus.set('submitted');
    fixture.detectChanges();

    expect(screen.getByTestId('show-errors')).toHaveTextContent('true');
  });

  it('attaches to non-<fieldset> hosts via the attribute selector', async () => {
    @Component({
      selector: 'ngx-test-fieldset-attr-selector',

      imports: [NgxHeadlessFieldset],
      template: `
        <div
          data-testid="fieldset-host"
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
          fieldsetId="address"
        >
          <span data-testid="fieldset-id">
            {{ fieldset.resolvedFieldsetId() }}
          </span>
        </div>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(this.#model);
    }

    await render(TestComponent);

    // Directive must work on a <div>, not just <fieldset>. Selector is
    // attribute-only, so the tag doesn't matter.
    expect(screen.getByTestId('fieldset-host').tagName).toBe('DIV');
    expect(screen.getByTestId('fieldset-id')).toHaveTextContent('address');
  });

  it('generates a fieldset id when none is provided', async () => {
    @Component({
      selector: 'ngx-test-fieldset-id-generated',

      imports: [NgxHeadlessFieldset],
      template: `
        <fieldset
          ngxHeadlessFieldset
          #fieldset="fieldset"
          [field]="addressForm.address"
        >
          <span data-testid="fieldset-id">
            {{ fieldset.resolvedFieldsetId() }}
          </span>
        </fieldset>
      `,
    })
    class TestComponent {
      readonly #model = signal({ address: { street: '', city: '' } });
      readonly addressForm = form(this.#model);
    }

    await render(TestComponent);

    const resolved = screen.getByTestId('fieldset-id').textContent ?? '';
    expect(resolved.trim().startsWith('fieldset-')).toBe(true);
  });

  describe('warningStrategy', () => {
    it('does not inherit the blocking-error strategy "on-submit" for warnings', async () => {
      @Component({
        selector: 'ngx-test-fieldset-warning-default-independent',

        imports: [FormRoot, NgxSignalForm, NgxHeadlessFieldset],
        template: `
          <form
            [formRoot]="addressForm"
            ngxSignalForm
            errorStrategy="on-submit"
          >
            <fieldset
              ngxHeadlessFieldset
              #fieldset="fieldset"
              [field]="addressForm.address"
              includeNestedErrors
            >
              <span data-testid="resolved-warning-strategy">
                {{ fieldset.resolvedWarningStrategy() }}
              </span>
              <span data-testid="show-warnings">
                {{ fieldset.shouldShowWarnings() }}
              </span>
              <span data-testid="show-errors">
                {{ fieldset.shouldShowErrors() }}
              </span>
            </fieldset>
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ address: { street: '', city: '' } });
        readonly addressForm = form(
          this.#model,
          schema((path) => {
            required(path.address.street, { message: 'Required' });
            validate(path.address.street, (ctx) => {
              const value = ctx.value();
              if (!value) {
                return {
                  kind: 'warn:street-optional',
                  message: 'Street can be left blank',
                };
              }
              return null;
            });
          }),
        );
      }

      await render(TestComponent);

      // Blocking-error strategy is 'on-submit' and the form has not been
      // submitted, so blocking errors stay hidden...
      expect(screen.getByTestId('show-errors')).toHaveTextContent('false');
      // ...and the warning channel resolves through its OWN cascade, landing
      // on the 'on-touch' terminal rather than inheriting 'on-submit'. This
      // is the defect from issue #264: no tier may reach into the error
      // channel.
      expect(screen.getByTestId('resolved-warning-strategy')).toHaveTextContent(
        'on-touch',
      );
      // Untouched, so 'on-touch' correctly keeps the warning hidden — but for
      // its own reason, not the form's error strategy.
      expect(screen.getByTestId('show-warnings')).toHaveTextContent('false');
    });

    it('honours an explicit warningStrategy="on-submit" override, delaying warnings until submit', async () => {
      @Component({
        selector: 'ngx-test-fieldset-warning-explicit-on-submit',

        imports: [NgxHeadlessFieldset],
        template: `
          <fieldset
            ngxHeadlessFieldset
            #fieldset="fieldset"
            [field]="addressForm.address"
            includeNestedErrors
            warningStrategy="on-submit"
            [submittedStatus]="submittedStatus()"
          >
            <span data-testid="show-warnings">
              {{ fieldset.shouldShowWarnings() }}
            </span>
          </fieldset>
        `,
      })
      class TestComponent {
        readonly #model = signal({ address: { street: '', city: '' } });
        readonly addressForm = form(
          this.#model,
          schema((path) => {
            validate(path.address.street, (ctx) => {
              const value = ctx.value();
              if (!value) {
                return {
                  kind: 'warn:street-optional',
                  message: 'Street can be left blank',
                };
              }
              return null;
            });
          }),
        );
        readonly submittedStatus = signal<'unsubmitted' | 'submitted'>(
          'unsubmitted',
        );
      }

      const { fixture } = await render(TestComponent);

      // Warning stays hidden until the explicit override's own submit gate
      // is satisfied.
      expect(screen.getByTestId('show-warnings')).toHaveTextContent('false');

      fixture.componentInstance.submittedStatus.set('submitted');
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(screen.getByTestId('show-warnings')).toHaveTextContent('true');
    });

    it('shows warnings and errors independently, even when both are visible at once', async () => {
      @Component({
        selector: 'ngx-test-fieldset-warning-error-interplay',

        imports: [NgxHeadlessFieldset],
        template: `
          <fieldset
            ngxHeadlessFieldset
            #fieldset="fieldset"
            [field]="addressForm.address"
            includeNestedErrors
            strategy="immediate"
            warningStrategy="immediate"
          >
            <span data-testid="show-errors">
              {{ fieldset.shouldShowErrors() }}
            </span>
            <span data-testid="show-warnings">
              {{ fieldset.shouldShowWarnings() }}
            </span>
            <span data-testid="warning-count">
              {{ fieldset.aggregatedWarnings().length }}
            </span>
          </fieldset>
        `,
      })
      class TestComponent {
        readonly #model = signal({ address: { street: '', city: '' } });
        readonly addressForm = form(
          this.#model,
          schema((path) => {
            required(path.address.street, { message: 'Required' });
            validate(path.address.city, (ctx) => {
              const value = ctx.value();
              if (!value) {
                return {
                  kind: 'warn:city-optional',
                  message: 'City can be left blank',
                };
              }
              return null;
            });
          }),
        );
      }

      await render(TestComponent);

      // Both channels are explicitly set to 'immediate', so both are visible
      // at once — shouldShowWarnings is no longer suppressed just because
      // shouldShowErrors is true (matches
      // NgxHeadlessErrorSummary.shouldShowWarnings).
      expect(screen.getByTestId('show-errors')).toHaveTextContent('true');
      expect(screen.getByTestId('show-warnings')).toHaveTextContent('true');
      expect(screen.getByTestId('warning-count')).toHaveTextContent('1');
    });
  });

  // ============================================================================
  // createFieldsetAggregation — extracted from NgxHeadlessFieldset (#351)
  // ============================================================================

  describe('createFieldsetAggregation', () => {
    // Pure function: no `inject()` calls, so plain signal mocks exercise the
    // full contract without TestBed/injection context (ADR-0005).

    it('aggregates direct errors by default and resolves display messages', () => {
      const fieldState = signal({
        errors: () => [{ kind: 'required', message: 'Required' }],
      });
      const showErrors = signal(true);
      const showWarnings = signal(true);

      const result = createFieldsetAggregation({
        fieldState,
        showErrors,
        showWarnings,
      });

      expect(result.aggregatedErrors()).toEqual([
        { kind: 'required', message: 'Required' },
      ]);
      expect(result.resolvedErrors()).toEqual([
        { kind: 'required', message: 'Required' },
      ]);
      expect(result.hasErrors()).toBe(true);
      expect(result.shouldShowErrors()).toBe(true);
    });

    it('splits blocking errors from warn:-prefixed warnings', () => {
      const fieldState = signal({
        errors: () => [
          { kind: 'required', message: 'Required' },
          { kind: 'warn:optional', message: 'Consider filling this in' },
        ],
      });

      const result = createFieldsetAggregation({
        fieldState,
        showErrors: signal(true),
        showWarnings: signal(true),
      });

      expect(result.aggregatedErrors()).toEqual([
        { kind: 'required', message: 'Required' },
      ]);
      expect(result.aggregatedWarnings()).toEqual([
        { kind: 'warn:optional', message: 'Consider filling this in' },
      ]);
      expect(result.hasWarnings()).toBe(true);
    });

    it('gates shouldShowErrors/shouldShowWarnings on the caller-supplied visibility signals', () => {
      const fieldState = signal({
        errors: () => [{ kind: 'required', message: 'Required' }],
      });

      const result = createFieldsetAggregation({
        fieldState,
        showErrors: signal(false),
        showWarnings: signal(false),
      });

      expect(result.hasErrors()).toBe(true);
      expect(result.shouldShowErrors()).toBe(false);
    });
  });
});
