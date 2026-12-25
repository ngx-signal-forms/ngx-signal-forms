import { Component, inject, signal, viewChild } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  required,
  schema,
  submit,
  type FieldTree,
} from '@angular/forms/signals';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_NGX_SIGNAL_FORMS_CONFIG,
  NGX_SIGNAL_FORM_CONTEXT,
  NGX_SIGNAL_FORMS_CONFIG,
} from '../tokens';
import type { ErrorDisplayStrategy, NgxSignalFormsConfig } from '../types';
import { NgxSignalForm } from './ngx-signal-form';

/**
 * Helper to create complete test config.
 */
const createTestConfig = (
  overrides: Partial<NgxSignalFormsConfig>,
): NgxSignalFormsConfig => ({
  ...DEFAULT_NGX_SIGNAL_FORMS_CONFIG,
  ...overrides,
});

/**
 * Test suite for NgxSignalForm ([formRoot]).
 *
 * **Testing Philosophy:**
 * - Use REAL Signal Forms, not mocks
 * - Test what users SEE and DO, not implementation details
 * - Focus on observable behavior through the DOM
 * - Avoid accessing directive methods or internal state directly
 */
describe('NgxSignalForm', () => {
  // Safety net for the fake-timer specs below: a test that fails or throws
  // between `vi.useFakeTimers()` and its own `vi.useRealTimers()` would
  // otherwise leak fake timers into every later test in the file.
  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * Helper component that displays form context values.
   * This is what users "see" - the observable state.
   */
  @Component({
    selector: 'ngx-signal-form-context-display',
    template: `
      <div data-testid="form-present">{{ hasForm() ? 'yes' : 'no' }}</div>
      <div data-testid="submitted-status">{{ context.submittedStatus() }}</div>
      <div data-testid="error-strategy">{{ context.errorStrategy() }}</div>
    `,
  })
  class ContextDisplayComponent {
    readonly context = inject(NGX_SIGNAL_FORM_CONTEXT);
    readonly hasForm = () => this.context.form !== null;
  }

  describe('Form context provision', () => {
    it('should provide form context to child components', async () => {
      @Component({
        selector: 'ngx-test-form-context',
        imports: [FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form [formRoot]="contactForm" ngxSignalForm>
            <ngx-signal-form-context-display />
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ name: '' });
        readonly contactForm = form(this.#model);
        readonly display = viewChild.required(ContextDisplayComponent);
      }

      const { fixture } = await render(TestComponent);

      expect(screen.getByTestId('form-present')).toHaveTextContent('yes');
      expect(fixture.componentInstance.display().context.form).toBe(
        fixture.componentInstance.contactForm,
      );
    });
  });

  describe('Error strategy configuration', () => {
    it('should use immediate error strategy when specified', async () => {
      @Component({
        selector: 'ngx-test-immediate-strategy',
        imports: [FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form
            [formRoot]="contactForm"
            ngxSignalForm
            errorStrategy="immediate"
          >
            <ngx-signal-form-context-display />
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(this.#model);
      }

      await render(TestComponent);

      expect(screen.getByTestId('error-strategy')).toHaveTextContent(
        'immediate',
      );
    });

    it('should inherit strategy from global config', async () => {
      @Component({
        selector: 'ngx-test-inherit-strategy',
        imports: [FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form [formRoot]="contactForm" ngxSignalForm>
            <ngx-signal-form-context-display />
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(this.#model);
      }

      await render(TestComponent, {
        providers: [
          {
            provide: NGX_SIGNAL_FORMS_CONFIG,
            useValue: createTestConfig({ defaultErrorStrategy: 'on-submit' }),
          },
        ],
      });

      expect(screen.getByTestId('error-strategy')).toHaveTextContent(
        'on-submit',
      );
    });

    it('falls back to the global config when the form strategy is null', async () => {
      @Component({
        selector: 'ngx-test-null-strategy',
        imports: [FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form [formRoot]="contactForm" ngxSignalForm [errorStrategy]="null">
            <ngx-signal-form-context-display />
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(this.#model);
      }

      await render(TestComponent, {
        providers: [
          {
            provide: NGX_SIGNAL_FORMS_CONFIG,
            useValue: createTestConfig({ defaultErrorStrategy: 'on-submit' }),
          },
        ],
      });

      expect(screen.getByTestId('error-strategy')).toHaveTextContent(
        'on-submit',
      );
    });

    it('should default to on-touch when no strategy provided', async () => {
      @Component({
        selector: 'ngx-test-default-strategy',
        imports: [FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form [formRoot]="contactForm" ngxSignalForm>
            <ngx-signal-form-context-display />
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(this.#model);
      }

      await render(TestComponent);

      expect(screen.getByTestId('error-strategy')).toHaveTextContent(
        'on-touch',
      );
    });

    it('should allow strategy to be changed dynamically', async () => {
      @Component({
        selector: 'ngx-test-dynamic-strategy',
        imports: [FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form
            [formRoot]="contactForm"
            ngxSignalForm
            [errorStrategy]="strategy()"
          >
            <ngx-signal-form-context-display />
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(this.#model);
        readonly strategy = signal<ErrorDisplayStrategy>('on-touch');
      }

      const { fixture } = await render(TestComponent);

      expect(screen.getByTestId('error-strategy')).toHaveTextContent(
        'on-touch',
      );

      // Change strategy using signal
      fixture.componentInstance.strategy.set('immediate');
      fixture.detectChanges();

      expect(screen.getByTestId('error-strategy')).toHaveTextContent(
        'immediate',
      );
    });
  });

  describe('Submission state tracking (user-facing behavior)', () => {
    it('should show submission state as unsubmitted initially', async () => {
      @Component({
        selector: 'ngx-test-initial-state',
        imports: [FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form [formRoot]="contactForm" ngxSignalForm>
            <ngx-signal-form-context-display />
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: '' });
        readonly contactForm = form(this.#model);
      }

      await render(TestComponent);

      // User sees form is not yet submitted
      expect(screen.getByTestId('submitted-status')).toHaveTextContent(
        /^unsubmitted$/u,
      );
    });

    it('should track submission lifecycle with submit() helper', async () => {
      @Component({
        selector: 'ngx-test-submit-tracking',
        imports: [FormField, FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form
            [formRoot]="contactForm"
            ngxSignalForm
            (submit)="handleSubmit($event)"
          >
            <ngx-signal-form-context-display />
            <input id="email" [formField]="contactForm.email" />
            <button type="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: 'test@example.com' });
        readonly contactForm = form(this.#model, {
          submission: {
            action: async () => null,
          },
        });

        handleSubmit(event: Event): void {
          event.preventDefault();
          void submit(this.contactForm, async () => {
            // Simulate async operation — a fake timer, not a real 50ms wait.
            await new Promise<void>((resolve) => {
              setTimeout(resolve, 50);
            });
          });
        }
      }

      await render(TestComponent);

      expect(screen.getByTestId('submitted-status')).toHaveTextContent(
        /^unsubmitted$/u,
      );

      vi.useFakeTimers();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      // User submits the form
      const submitButton = screen.getByRole('button', { name: /submit/iu });
      await user.click(submitButton);
      await vi.advanceTimersByTimeAsync(50);
      // Flush any fake-timer-scheduled change-detection work before handing
      // control back to real timers, so pending CD ticks are not dropped.
      await vi.runAllTimersAsync();
      vi.useRealTimers();

      // After completion, should show submitted
      await vi.waitFor(() => {
        expect(screen.getByTestId('submitted-status')).toHaveTextContent(
          /^submitted$/u,
        );
      });
    });

    it('returns to unsubmitted on reset when the form has no submission options and no field was touched', async () => {
      @Component({
        selector: 'ngx-test-reset-without-submission',
        imports: [FormField, FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form [formRoot]="contactForm" ngxSignalForm>
            <ngx-signal-form-context-display />
            <input id="email" [formField]="contactForm.email" />
            <button type="submit">Submit</button>
            <button type="button" (click)="contactForm().reset()">Reset</button>
          </form>
        `,
      })
      class TestComponent {
        readonly contactForm = form(signal({ email: '' }));
      }

      await render(TestComponent);
      const user = userEvent.setup();

      await user.click(screen.getByRole('button', { name: 'Submit' }));
      expect(await screen.findByText('submitted')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(await screen.findByText('unsubmitted')).toBeInTheDocument();
    });

    it('keeps the form untouched when the submission action resets it synchronously', async () => {
      @Component({
        selector: 'ngx-test-reset-in-action',
        imports: [FormField, FormRoot, NgxSignalForm],
        template: `
          <form [formRoot]="contactForm" ngxSignalForm>
            <input id="email" [formField]="contactForm.email" />
            <button type="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        readonly action = vi.fn(async (tree: FieldTree<{ email: string }>) => {
          tree().reset();
        });
        readonly contactForm = form(signal({ email: '' }), {
          submission: { action: this.action },
        });
      }

      const { fixture } = await render(TestComponent);
      await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
      await fixture.whenStable();

      const { action, contactForm } = fixture.componentInstance;
      expect(action).toHaveBeenCalledOnce();
      expect(contactForm().touched()).toBe(false);
    });

    it('should reset submission state when form is reset', async () => {
      @Component({
        selector: 'ngx-test-reset',
        imports: [FormField, FormRoot, NgxSignalForm, ContextDisplayComponent],
        template: `
          <form
            [formRoot]="contactForm"
            ngxSignalForm
            (submit)="handleSubmit($event)"
          >
            <ngx-signal-form-context-display />
            <input id="email" [formField]="contactForm.email" />
            <button type="submit">Submit</button>
            <button type="button" (click)="resetForm()">Reset</button>
          </form>
        `,
      })
      class TestComponent {
        readonly #model = signal({ email: 'test@example.com' });
        readonly contactForm = form(this.#model, {
          submission: {
            action: async () => null,
          },
        });

        handleSubmit(event: Event): void {
          event.preventDefault();
          void submit(this.contactForm, async () => {
            // Simulate async operation — a fake timer, not a real 50ms wait.
            await new Promise<void>((resolve) => {
              setTimeout(resolve, 50);
            });
          });
        }

        resetForm() {
          this.contactForm().reset();
          this.#model.set({ email: '' });
        }
      }

      await render(TestComponent);

      vi.useFakeTimers();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      // Submit form
      const submitButton = screen.getByRole('button', { name: /submit/iu });
      await user.click(submitButton);
      await vi.advanceTimersByTimeAsync(50);

      await vi.waitFor(() => {
        expect(screen.getByTestId('submitted-status')).toHaveTextContent(
          /^submitted$/u,
        );
      });

      // Reset form. `user` keeps its `advanceTimers` config, so timers must
      // stay faked for every interaction it drives, not just the submit.
      const resetButton = screen.getByRole('button', { name: /reset/iu });
      await user.click(resetButton);
      // Flush any fake-timer-scheduled change-detection work before handing
      // control back to real timers, so pending CD ticks are not dropped.
      await vi.runAllTimersAsync();
      vi.useRealTimers();

      await vi.waitFor(() => {
        expect(screen.getByTestId('submitted-status')).toHaveTextContent(
          'unsubmitted',
        );
      });
    });

    describe('Combined host handler + submit() helper usage', () => {
      it('should show submitted status for invalid form (submit attempt without submitting transition)', async () => {
        @Component({
          selector: 'ngx-test-invalid',
          imports: [
            FormField,
            FormRoot,
            NgxSignalForm,
            ContextDisplayComponent,
          ],
          template: `
            <form
              [formRoot]="contactForm"
              ngxSignalForm
              (submit)="onSubmit($event)"
            >
              <ngx-signal-form-context-display />
              <input id="email" [formField]="contactForm.email" />
              <button type="submit">Submit</button>
            </form>
          `,
        })
        class TestComponent {
          readonly #model = signal({ email: '' });
          readonly contactForm = form(
            this.#model,
            schema((path) => {
              required(path.email, { message: 'Email is required' });
            }),
            {
              submission: {
                action: async () => null,
              },
            },
          );

          onSubmit(event: Event): void {
            event.preventDefault();
            void submit(this.contactForm, async () => {
              // This won't execute because form is invalid
            });
          }
        }

        await render(TestComponent);

        const user = userEvent.setup();
        // Initial state
        expect(screen.getByTestId('submitted-status')).toHaveTextContent(
          'unsubmitted',
        );

        // User clicks submit on invalid form
        const submitButton = screen.getByRole('button', { name: /submit/iu });
        await user.click(submitButton);

        // submitAttempted flag should set status to 'submitted' even though
        // submitting() never became true (because form is invalid)
        await vi.waitFor(() => {
          expect(screen.getByTestId('submitted-status')).toHaveTextContent(
            /^submitted$/u,
          );
        });
      });

      it('should maintain consistent state across multiple invalid submission attempts', async () => {
        @Component({
          selector: 'ngx-test-multi-invalid',
          imports: [
            FormField,
            FormRoot,
            NgxSignalForm,
            ContextDisplayComponent,
          ],
          template: `
            <form
              [formRoot]="contactForm"
              ngxSignalForm
              (submit)="onSubmit($event)"
            >
              <ngx-signal-form-context-display />
              <input id="email" [formField]="contactForm.email" />
              <button type="submit">Submit</button>
            </form>
          `,
        })
        class TestComponent {
          readonly #model = signal({ email: '' });
          readonly contactForm = form(
            this.#model,
            schema((path) => {
              required(path.email, { message: 'Email is required' });
            }),
            {
              submission: {
                action: async () => null,
              },
            },
          );

          onSubmit(event: Event): void {
            event.preventDefault();
            void submit(this.contactForm, async () => {});
          }
        }

        await render(TestComponent);

        const user = userEvent.setup();
        const submitButton = screen.getByRole('button', { name: /submit/iu });

        // First invalid submit attempt
        await user.click(submitButton);
        await vi.waitFor(() => {
          expect(screen.getByTestId('submitted-status')).toHaveTextContent(
            /^submitted$/u,
          );
        });

        // Second invalid submit attempt
        await user.click(submitButton);
        await vi.waitFor(() => {
          expect(screen.getByTestId('submitted-status')).toHaveTextContent(
            /^submitted$/u,
          );
        });

        // Status should remain 'submitted'
        expect(screen.getByTestId('submitted-status')).toHaveTextContent(
          /^submitted$/u,
        );
      });

      it('should reset submitAttempted when form is reset', async () => {
        @Component({
          selector: 'ngx-test-reset-attempt',
          imports: [
            FormField,
            FormRoot,
            NgxSignalForm,
            ContextDisplayComponent,
          ],
          template: `
            <form
              [formRoot]="contactForm"
              ngxSignalForm
              (submit)="onSubmit($event)"
            >
              <ngx-signal-form-context-display />
              <input id="email" [formField]="contactForm.email" />
              <button type="submit">Submit</button>
              <button type="button" (click)="resetForm()">Reset</button>
            </form>
          `,
        })
        class TestComponent {
          readonly #model = signal({ email: '' });
          readonly contactForm = form(
            this.#model,
            schema((path) => {
              required(path.email, { message: 'Email is required' });
            }),
            {
              submission: {
                action: async () => null,
              },
            },
          );

          onSubmit(event: Event): void {
            event.preventDefault();
            void submit(this.contactForm, async () => {});
          }

          resetForm() {
            this.contactForm().reset();
            this.#model.set({ email: '' });
          }
        }

        await render(TestComponent);

        const user = userEvent.setup();
        const submitButton = screen.getByRole('button', { name: /submit/iu });
        const resetButton = screen.getByRole('button', { name: /reset/iu });

        // Submit invalid form
        await user.click(submitButton);
        await vi.waitFor(() => {
          expect(screen.getByTestId('submitted-status')).toHaveTextContent(
            /^submitted$/u,
          );
        });

        // Reset form
        await user.click(resetButton);
        await vi.waitFor(() => {
          expect(screen.getByTestId('submitted-status')).toHaveTextContent(
            'unsubmitted',
          );
        });

        // Verify state is truly reset by submitting again
        await user.click(submitButton);
        await vi.waitFor(() => {
          expect(screen.getByTestId('submitted-status')).toHaveTextContent(
            /^submitted$/u,
          );
        });
      });
    });
  });
});
