import { ApplicationRef, Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  disabled,
  form,
  FormField,
  hidden,
  required,
  schema,
  validate,
  type ValidationError,
} from '@angular/forms/signals';
import { provideNgxSignalFormsConfig } from '@ngx-signal-forms/toolkit';
import { provideErrorMessages } from '@ngx-signal-forms/toolkit/core';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  createErrorSummaryEntries,
  NgxHeadlessErrorSummary,
} from './error-summary';

describe('NgxHeadlessErrorSummary', () => {
  describe('basic error summary', () => {
    it('should expose hasErrors as true when form has errors', async () => {
      @Component({
        selector: 'ngx-test-summary-errors',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="immediate"
            >
              @if (summary.hasErrors()) {
                <span data-testid="has-errors">Has Errors</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
          }),
        );
      }

      await render(TestComponent);

      expect(screen.getByTestId('has-errors')).toBeTruthy();
    });

    it('should expose hasErrors as false when form is valid', async () => {
      @Component({
        selector: 'ngx-test-summary-valid',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="immediate"
            >
              @if (summary.hasErrors()) {
                <span data-testid="has-errors">Has Errors</span>
              } @else {
                <span data-testid="no-errors">No Errors</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: 'test@example.com' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
          }),
        );
      }

      await render(TestComponent);

      expect(screen.getByTestId('no-errors')).toBeTruthy();
    });

    it('should render error entries with messages', async () => {
      @Component({
        selector: 'ngx-test-summary-entries',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <input id="name" [formField]="contactForm.name" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="immediate"
            >
              @for (
                entry of summary.entries();
                track entry.kind + entry.fieldName
              ) {
                <span [attr.data-testid]="'error-' + entry.kind">{{
                  entry.message
                }}</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '', name: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
            required(path.name, { message: 'Name is required' });
          }),
        );
      }

      await render(TestComponent);

      const emailError = screen.getByText('Email is required');
      expect(emailError).toBeTruthy();

      const nameError = screen.getByText('Name is required');
      expect(nameError).toBeTruthy();
    });

    it('keeps a separate entry per field when two fields share kind and the framework-default (message-less) error', async () => {
      // Both fields fail `required()` with no custom `message`, so
      // `ValidationError.message` is `undefined` for both — a message-blind
      // dedupe key (`kind::message`) collapses them to a single entry and
      // silently drops the second field from the summary (WCAG 3.3.1).
      @Component({
        selector: 'ngx-test-summary-shared-key',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <input id="name" [formField]="contactForm.name" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="immediate"
            >
              <span data-testid="entry-count">{{
                summary.entries().length
              }}</span>
              @for (
                entry of summary.entries();
                track entry.kind + entry.fieldName
              ) {
                <span [attr.data-testid]="'field-' + entry.fieldName"></span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '', name: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email);
            required(path.name);
          }),
        );
      }

      await render(TestComponent);

      expect(screen.getByTestId('entry-count')).toHaveTextContent('2');
      expect(screen.queryByTestId('field-Email')).toBeTruthy();
      expect(screen.queryByTestId('field-Name')).toBeTruthy();
    });
  });

  describe('strategy-aware visibility', () => {
    it('should not show summary with on-touch strategy when untouched', async () => {
      @Component({
        selector: 'ngx-test-summary-on-touch',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="on-touch"
            >
              @if (summary.shouldShow()) {
                <span data-testid="visible-summary">Visible</span>
              } @else {
                <span data-testid="hidden-summary">Hidden</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
          }),
        );
      }

      await render(TestComponent);

      expect(screen.getByTestId('hidden-summary')).toBeTruthy();
    });

    it('should show summary with on-touch strategy after field is touched', async () => {
      @Component({
        selector: 'ngx-test-summary-after-touch',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input
              id="email"
              data-testid="email-input"
              [formField]="contactForm.email"
            />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="on-touch"
            >
              @if (summary.shouldShow()) {
                <span data-testid="visible-summary">Visible</span>
              } @else {
                <span data-testid="hidden-summary">Hidden</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
          }),
        );
      }

      const user = userEvent.setup();
      await render(TestComponent);

      const input = screen.getByTestId('email-input');
      await user.click(input);
      await user.tab();

      expect(screen.getByTestId('visible-summary')).toBeTruthy();
    });

    it('honors NGX_SIGNAL_FORMS_CONFIG.defaultErrorStrategy outside a form context, matching NgxHeadlessFieldset', async () => {
      @Component({
        selector: 'ngx-test-summary-config-default-strategy',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
            >
              @if (summary.shouldShow()) {
                <span data-testid="visible-summary">Visible</span>
              } @else {
                <span data-testid="hidden-summary">Hidden</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
          }),
        );
      }

      // No [ngxSignalForm] host and no explicit `strategy` input — the
      // global config default ('immediate') should still surface the
      // summary without touch, the same way NgxHeadlessFieldset.resolvedStrategy
      // already does.
      await render(TestComponent, {
        providers: [
          provideNgxSignalFormsConfig({ defaultErrorStrategy: 'immediate' }),
        ],
      });

      expect(screen.getByTestId('visible-summary')).toBeTruthy();
    });
  });

  describe('shouldShowWarnings', () => {
    it('gates a warnings-only form independently of shouldShow', async () => {
      // A warnings-only form never has blocking errors, so `hasErrors()` is
      // permanently `false` and `shouldShow()` (strategy && hasErrors) can
      // never gate `warningEntries()`. `shouldShowWarnings` (strategy &&
      // hasWarnings) is the dedicated gate consumers must use instead.
      @Component({
        selector: 'ngx-test-summary-should-show-warnings',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="street" [formField]="addressForm.street" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="addressForm"
              strategy="immediate"
            >
              <span data-testid="should-show">{{ summary.shouldShow() }}</span>
              <span data-testid="should-show-warnings">{{
                summary.shouldShowWarnings()
              }}</span>
              <span data-testid="warning-count">{{
                summary.warningEntries().length
              }}</span>
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ street: '' });
        readonly addressForm = form(
          this.#model,
          schema((path) => {
            validate(path.street, (ctx) =>
              ctx.value()
                ? null
                : { kind: 'warn:street-optional', message: 'Optional' },
            );
          }),
        );
      }

      const { fixture } = await render(TestComponent);

      fixture.componentInstance.addressForm.street().markAsTouched();
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(screen.getByTestId('warning-count')).toHaveTextContent('1');
      expect(screen.getByTestId('should-show')).toHaveTextContent('false');
      expect(screen.getByTestId('should-show-warnings')).toHaveTextContent(
        'true',
      );
    });

    it('shows warnings on touch while an on-submit error strategy hides errors', async () => {
      // ADR-0007: the warning list runs the warning cascade, so deferring
      // blocking errors to submit does not defer the warnings with them.
      @Component({
        selector: 'ngx-test-summary-warning-cascade',
        imports: [FormField, NgxHeadlessErrorSummary],
        template: `
          <div>
            <input id="street" [formField]="addressForm.street" />
            <input id="city" [formField]="addressForm.city" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="addressForm"
              strategy="on-submit"
              submittedStatus="unsubmitted"
            >
              <span data-testid="should-show">{{ summary.shouldShow() }}</span>
              <span data-testid="should-show-warnings">{{
                summary.shouldShowWarnings()
              }}</span>
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ street: '', city: '' });
        readonly addressForm = form(
          this.#model,
          schema((path) => {
            required(path.city, { message: 'City is required' });
            validate(path.street, (ctx) =>
              ctx.value()
                ? null
                : { kind: 'warn:street-optional', message: 'Optional' },
            );
          }),
        );
      }

      const { fixture } = await render(TestComponent);

      fixture.componentInstance.addressForm.street().markAsTouched();
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(screen.getByTestId('should-show')).toHaveTextContent('false');
      expect(screen.getByTestId('should-show-warnings')).toHaveTextContent(
        'true',
      );
    });

    it('honors the warningStrategy input over the config default', async () => {
      @Component({
        selector: 'ngx-test-summary-warning-strategy-input',
        imports: [FormField, NgxHeadlessErrorSummary],
        template: `
          <div>
            <input id="street" [formField]="addressForm.street" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="addressForm"
              warningStrategy="immediate"
            >
              <span data-testid="should-show-warnings">{{
                summary.shouldShowWarnings()
              }}</span>
              <span data-testid="resolved-warning-strategy">{{
                summary.resolvedWarningStrategy()
              }}</span>
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ street: '' });
        readonly addressForm = form(
          this.#model,
          schema((path) => {
            validate(path.street, (ctx) =>
              ctx.value()
                ? null
                : { kind: 'warn:street-optional', message: 'Optional' },
            );
          }),
        );
      }

      await render(TestComponent, {
        providers: [
          provideNgxSignalFormsConfig({ defaultWarningStrategy: 'on-submit' }),
        ],
      });

      // Untouched and unsubmitted: only the 'immediate' input can reveal it.
      expect(screen.getByTestId('should-show-warnings')).toHaveTextContent(
        'true',
      );
      expect(screen.getByTestId('resolved-warning-strategy')).toHaveTextContent(
        'immediate',
      );
    });
  });

  describe('on-submit strategy', () => {
    it('shows the summary only after the submitted status changes', async () => {
      @Component({
        selector: 'ngx-test-summary-on-submit',
        imports: [FormField, NgxHeadlessErrorSummary],
        template: `
          <input id="email" [formField]="contactForm.email" />
          <div
            ngxHeadlessErrorSummary
            #summary="errorSummary"
            [formTree]="contactForm"
            strategy="on-submit"
            [submittedStatus]="submittedStatus()"
          >
            <span data-testid="should-show">{{ summary.shouldShow() }}</span>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
          }),
        );
        readonly submittedStatus = signal<'unsubmitted' | 'submitted'>(
          'unsubmitted',
        );
      }

      const { fixture } = await render(TestComponent);
      fixture.componentInstance.contactForm.email().markAsTouched();
      fixture.detectChanges();

      expect(screen.getByTestId('should-show')).toHaveTextContent('false');

      fixture.componentInstance.submittedStatus.set('submitted');
      fixture.detectChanges();

      expect(screen.getByTestId('should-show')).toHaveTextContent('true');
    });
  });

  describe('focusFirst', () => {
    it('moves focus to the control of the first entry', async () => {
      @Component({
        selector: 'ngx-test-summary-focus-first',
        imports: [FormField, NgxHeadlessErrorSummary],
        template: `
          <input
            id="email"
            data-testid="email-input"
            [formField]="contactForm.email"
          />
          <input
            id="name"
            data-testid="name-input"
            [formField]="contactForm.name"
          />
          <div
            ngxHeadlessErrorSummary
            [formTree]="contactForm"
            strategy="immediate"
          ></div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '', name: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
            required(path.name, { message: 'Name is required' });
          }),
        );
        readonly summary = viewChild.required(NgxHeadlessErrorSummary);
      }

      const { fixture } = await render(TestComponent);

      fixture.componentInstance.summary().focusFirst();

      expect(document.activeElement).toBe(screen.getByTestId('email-input'));
    });
  });

  describe('message resolution', () => {
    @Component({
      selector: 'ngx-test-summary-messages',
      imports: [FormField, NgxHeadlessErrorSummary],
      template: `
        <input id="email" [formField]="contactForm.email" />
        <input id="password" [formField]="contactForm.password" />
        <div
          ngxHeadlessErrorSummary
          #summary="errorSummary"
          [formTree]="contactForm"
          strategy="immediate"
          warningStrategy="immediate"
        >
          @for (entry of summary.entries(); track entry.key) {
            <span data-testid="error-entry">{{ entry.message }}</span>
          }
          @for (entry of summary.warningEntries(); track entry.key) {
            <span data-testid="warning-entry">{{ entry.message }}</span>
          }
        </div>
      `,
    })
    class MessagesComponent {
      readonly #model = signal({ email: '', password: 'abc' });
      readonly contactForm = form(
        this.#model,
        schema((path) => {
          required(path.email);
          validate(path.password, () => ({ kind: 'warn:weak_password' }));
        }),
      );
    }

    it('takes a message-less error text from the message registry', async () => {
      await render(MessagesComponent, {
        providers: [provideErrorMessages({ required: 'Registry: required' })],
      });

      expect(screen.getByTestId('error-entry')).toHaveTextContent(
        'Registry: required',
      );
    });

    it('strips the warn: prefix from a default warning message', async () => {
      await render(MessagesComponent);

      expect(screen.getByTestId('warning-entry').textContent?.trim()).toBe(
        'weak password',
      );
    });
  });

  describe('non-interactive fields (hidden/disabled)', () => {
    it('should omit entries for hidden fields from the summary', async () => {
      @Component({
        selector: 'ngx-test-summary-hidden',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="immediate"
            >
              @for (
                entry of summary.entries();
                track entry.kind + entry.fieldName
              ) {
                <span [attr.data-testid]="'entry-' + entry.kind">{{
                  entry.message
                }}</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '', secret: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
            required(path.secret, { message: 'Secret is required' });
            hidden(path.secret, { when: () => true });
          }),
        );
      }

      await render(TestComponent);

      expect(screen.queryByText('Email is required')).toBeTruthy();
      expect(screen.queryByText('Secret is required')).toBeNull();
    });

    it('should omit entries for disabled fields from the summary', async () => {
      @Component({
        selector: 'ngx-test-summary-disabled',
        imports: [FormField, NgxHeadlessErrorSummary],

        template: `
          <div>
            <input id="email" [formField]="contactForm.email" />
            <input id="token" [formField]="contactForm.token" />
            <div
              ngxHeadlessErrorSummary
              #summary="errorSummary"
              [formTree]="contactForm"
              strategy="immediate"
            >
              @for (
                entry of summary.entries();
                track entry.kind + entry.fieldName
              ) {
                <span [attr.data-testid]="'entry-' + entry.kind">{{
                  entry.message
                }}</span>
              }
            </div>
          </div>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '', token: '' });
        readonly contactForm = form(
          this.#model,
          schema((path) => {
            required(path.email, { message: 'Email is required' });
            required(path.token, { message: 'Token is required' });
            disabled(path.token, { when: () => true });
          }),
        );
      }

      await render(TestComponent);

      expect(screen.queryByText('Email is required')).toBeTruthy();
      expect(screen.queryByText('Token is required')).toBeNull();
    });
  });

  // ============================================================================
  // createErrorSummaryEntries — extracted from NgxHeadlessErrorSummary (#351)
  // ============================================================================

  describe('createErrorSummaryEntries', () => {
    // Pure function: no `inject()` calls, so plain signal mocks exercise the
    // full contract without TestBed/injection context (ADR-0005).

    function fieldTreeFor(
      name: string,
      overrides: Readonly<{ hidden?: boolean; disabled?: boolean }> = {},
    ) {
      return () => ({
        name: () => name,
        hidden: () => overrides.hidden ?? false,
        disabled: () => overrides.disabled ?? false,
        focusBoundControl: () => {
          /* no-op for spec */
        },
      });
    }

    it('maps blocking errors to focusable entries with resolved messages and field names', () => {
      const error: ValidationError = {
        kind: 'required',
        message: 'Required',
        fieldTree: fieldTreeFor('email'),
      } as ValidationError;

      const fieldState = signal({ errorSummary: () => [error] });

      const result = createErrorSummaryEntries({
        fieldState,
        showErrors: signal(true),
        showWarnings: signal(true),
      });

      expect(result.entries()).toHaveLength(1);
      expect(result.entries()[0]?.kind).toBe('required');
      expect(result.entries()[0]?.message).toBe('Required');
      expect(result.hasErrors()).toBe(true);
    });

    it('separates warn:-prefixed entries into warningEntries', () => {
      const warning: ValidationError = {
        kind: 'warn:street-optional',
        message: 'Street can be left blank',
        fieldTree: fieldTreeFor('street'),
      } as ValidationError;

      const fieldState = signal({ errorSummary: () => [warning] });

      const result = createErrorSummaryEntries({
        fieldState,
        showErrors: signal(true),
        showWarnings: signal(true),
      });

      expect(result.entries()).toHaveLength(0);
      expect(result.warningEntries()).toHaveLength(1);
      expect(result.hasWarnings()).toBe(true);
    });

    it('omits entries for hidden or disabled fields', () => {
      const hiddenError: ValidationError = {
        kind: 'required',
        message: 'Secret required',
        fieldTree: fieldTreeFor('secret', { hidden: true }),
      } as ValidationError;
      const disabledError: ValidationError = {
        kind: 'required',
        message: 'Token required',
        fieldTree: fieldTreeFor('token', { disabled: true }),
      } as ValidationError;
      const visibleError: ValidationError = {
        kind: 'required',
        message: 'Email required',
        fieldTree: fieldTreeFor('email'),
      } as ValidationError;

      const fieldState = signal({
        errorSummary: () => [hiddenError, disabledError, visibleError],
      });

      const result = createErrorSummaryEntries({
        fieldState,
        showErrors: signal(true),
        showWarnings: signal(true),
      });

      expect(result.entries().map((entry) => entry.fieldName)).toEqual([
        'Email',
      ]);
    });

    it('gates shouldShow on the caller-supplied showErrors signal', () => {
      const error: ValidationError = {
        kind: 'required',
        message: 'Required',
        fieldTree: fieldTreeFor('email'),
      } as ValidationError;

      const fieldState = signal({ errorSummary: () => [error] });
      const showErrors = signal(false);

      const result = createErrorSummaryEntries({
        fieldState,
        showErrors,
        showWarnings: signal(true),
      });

      expect(result.hasErrors()).toBe(true);
      expect(result.shouldShow()).toBe(false);

      showErrors.set(true);

      expect(result.shouldShow()).toBe(true);
    });

    it('gates shouldShowWarnings on showWarnings, not on showErrors', () => {
      const warning: ValidationError = {
        kind: 'warn:street-optional',
        message: 'Street can be left blank',
        fieldTree: fieldTreeFor('street'),
      } as ValidationError;

      const fieldState = signal({ errorSummary: () => [warning] });
      const showErrors = signal(false);
      const showWarnings = signal(true);

      const result = createErrorSummaryEntries({
        fieldState,
        showErrors,
        showWarnings,
      });

      // The error channel is closed (e.g. an on-submit form before submit);
      // the warning list is timed separately and still shows (ADR-0007).
      expect(result.shouldShow()).toBe(false);
      expect(result.shouldShowWarnings()).toBe(true);

      showWarnings.set(false);

      expect(result.shouldShowWarnings()).toBe(false);
    });

    it('marks an entry as canFocus: false when its error has no fieldTree', () => {
      // Regression test for #497: a custom validator can emit a
      // ValidationError with no `fieldTree` at all (not tied to any field).
      // `isErrorOnInteractiveField` still lets it through (its default is
      // "show, don't hide"), so the entry reaches the summary — but
      // `focus()` on it is a silent no-op. A consumer must be able to tell
      // these two cases apart so it does not render a button that looks
      // interactive but does nothing (WCAG 4.1.2).
      const error: ValidationError = {
        kind: 'server',
        message: 'Something went wrong',
      };

      const fieldState = signal({ errorSummary: () => [error] });

      const result = createErrorSummaryEntries({
        fieldState,
        showErrors: signal(true),
        showWarnings: signal(true),
      });

      expect(result.entries()).toHaveLength(1);
      expect(result.entries()[0]?.canFocus).toBe(false);
    });
  });
});
