import { ApplicationRef, resource, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  applyEach,
  form,
  required,
  schema,
  submit,
  validate,
  validateAsync,
  type FieldTree,
} from '@angular/forms/signals';
import { describe, expect, it, vi } from 'vitest';
import {
  createSubmittedStatusTracker,
  submitWithWarnings,
} from './submission-helpers';
import { warningError } from './warning-error';

describe('submitWithWarnings with Angular signal forms', () => {
  interface ContactModel {
    email: string;
    name: string;
  }

  const makeContactForm = (): FieldTree<ContactModel> => {
    const model = signal({ email: '', name: '' });
    return TestBed.runInInjectionContext(() =>
      form(
        model,
        schema((path) => {
          required(path.email, { message: 'Email is required' });
          required(path.name, { message: 'Name is required' });
        }),
      ),
    );
  };

  it('invokes the action when the only errors are warnings, while native submit() short-circuits', async () => {
    // This pins the warning-aware behavior that `submitWithWarnings` exists to
    // provide: Angular treats `warn:*` errors as `invalid()` and blocks `submit`,
    // while the toolkit helper must filter blocking errors from `errorSummary()`
    // and still run the action. If this test fails after an Angular upgrade,
    // Angular has likely changed how it categorizes validation errors — realign
    // `getBlockingErrors` / `isBlockingError` before updating the assertion.
    const makeWarningOnlyForm = (): FieldTree<{ username: string }> => {
      const model = signal({ username: 'abc' });
      return TestBed.runInInjectionContext(() =>
        form(
          model,
          schema<{ username: string }>((path) => {
            validate(path.username, (ctx) => {
              const value = ctx.value();
              if (value && value.length < 6) {
                return warningError(
                  'short-username',
                  'Consider using 6+ characters',
                );
              }
              return null;
            });
          }),
        ),
      );
    };

    const nativeForm = makeWarningOnlyForm();
    const nativeAction = vi.fn(async () => {});
    await submit(nativeForm, nativeAction);

    const toolkitForm = makeWarningOnlyForm();
    const toolkitAction = vi.fn(async () => {});
    await submitWithWarnings(toolkitForm, toolkitAction);

    // Angular's native submit() treats the warn:* error as blocking and
    // short-circuits — this is the foot-gun submitWithWarnings fixes.
    expect(nativeAction).not.toHaveBeenCalled();

    // The toolkit helper must see the warning and still run the action.
    expect(toolkitAction).toHaveBeenCalledOnce();

    // Both mark the form touched, the short-circuiting native call included.
    expect(nativeForm().touched()).toBe(true);
    expect(toolkitForm().touched()).toBe(true);
  });

  it('marks nested fields and array items touched when submission is blocked', async () => {
    interface Address {
      street: string;
      city: string;
    }
    interface OrderModel {
      address: Address;
      items: readonly string[];
    }

    const model = signal<OrderModel>({
      address: { street: '', city: '' },
      items: ['', ''],
    });

    const orderForm: FieldTree<OrderModel> = TestBed.runInInjectionContext(() =>
      form(
        model,
        schema<OrderModel>((path) => {
          required(path.address.street, { message: 'street' });
          required(path.address.city, { message: 'city' });
          applyEach(path.items, (itemPath) => {
            required(itemPath, { message: 'item' });
          });
        }),
      ),
    );

    // Before submit: nothing is touched.
    expect(orderForm().touched()).toBe(false);
    expect(orderForm.address.street().touched()).toBe(false);
    expect(orderForm.address.city().touched()).toBe(false);
    expect(orderForm.items[0]?.().touched()).toBe(false);
    expect(orderForm.items[1]?.().touched()).toBe(false);

    const action = vi.fn(async () => {});
    const result = await submitWithWarnings(orderForm, action);
    expect(result).toBe(false);

    // Nested object leaves MUST be touched.
    expect(orderForm.address.street().touched()).toBe(true);
    expect(orderForm.address.city().touched()).toBe(true);

    // Array element leaves MUST be touched.
    expect(orderForm.items[0]?.().touched()).toBe(true);
    expect(orderForm.items[1]?.().touched()).toBe(true);

    // Root aggregates the touched state.
    expect(orderForm().touched()).toBe(true);

    // Blocking errors remain → action is not invoked.
    expect(action).not.toHaveBeenCalled();
  });

  it('marks a valid form touched and runs the action once', async () => {
    const contactForm = makeContactForm();
    contactForm.email().value.set('user@example.com');
    contactForm.name().value.set('Ada Lovelace');
    const action = vi.fn(async () => {});

    expect(contactForm().touched()).toBe(false);

    const result = await submitWithWarnings(contactForm, action);

    expect(result).toBe(true);
    expect(action).toHaveBeenCalledOnce();
    expect(contactForm().touched()).toBe(true);
  });

  it('propagates action rejection and leaves the form re-submittable', async () => {
    // Pins the behavior of `submitWithWarnings` when the user's action rejects:
    // the rejection must surface to the caller (not swallowed), AND the form
    // must be re-submittable on the next call (Plan 001's `finally` clears the
    // in-flight WeakSet guard even when the action throws).
    //
    // Native Angular `submit()` comparison (Angular 22.0.0): native `submit()`
    // also re-throws action rejections — both helpers match on this dimension.
    // The re-submittability guarantee is unique to `submitWithWarnings` because
    // native `submit()` manages its own `submitting()` signal via its own
    // internal in-flight tracking; `submitWithWarnings` uses an external WeakSet
    // that must be explicitly cleared in `finally` to avoid a stuck form.
    const fillValidValues = (f: FieldTree<ContactModel>): void => {
      f.email().value.set('user@example.com');
      f.name().value.set('Ada Lovelace');
    };

    const actionError = new Error('server error');
    const rejectingAction = vi.fn(() => Promise.reject<void>(actionError));
    const workingAction = vi.fn(() => Promise.resolve());

    // Native submit() on a rejecting action: Angular re-throws the rejection
    // rather than swallowing it (observed with Angular 22.0.0). The native
    // `submit()` call rejects with the action's error, matching the raw
    // promise semantics: an unhandled throw in an async function propagates.
    const nativeForm = makeContactForm();
    fillValidValues(nativeForm);
    await expect(
      submit(nativeForm, async () => {
        await rejectingAction();
        return null;
      }),
    ).rejects.toThrow('server error');
    expect(rejectingAction).toHaveBeenCalledOnce();
    rejectingAction.mockClear();

    // submitWithWarnings re-throws the rejection — matches native submit() on this dimension.
    const toolkitForm = makeContactForm();
    fillValidValues(toolkitForm);

    await expect(
      submitWithWarnings(toolkitForm, rejectingAction),
    ).rejects.toThrow('server error');

    // After rejection: the in-flight guard must be cleared (finally block),
    // so a follow-up submit with a working action succeeds.
    await submitWithWarnings(toolkitForm, workingAction);
    expect(workingAction).toHaveBeenCalledOnce();
  });

  it('submits a warning-only form even while an async validator is pending (acceptance: #437)', async () => {
    // Direct acceptance-criteria coverage: "A form with only warnings and a
    // pending async validator submits; the action receives the form value."
    interface SignupModel {
      username: string;
      password: string;
    }

    let resolveValidation!: () => void;
    const validationGate = new Promise<void>((res) => {
      resolveValidation = res;
    });

    const model = signal<SignupModel>({
      username: 'ada',
      password: 'short',
    });

    const signupForm: FieldTree<SignupModel> = TestBed.runInInjectionContext(
      () =>
        form(
          model,
          schema<SignupModel>((path) => {
            // Warning only — must never block submission.
            validate(path.password, (ctx) => {
              const value = ctx.value();
              if (value && value.length < 12) {
                return warningError(
                  'short-password',
                  'Consider using 12+ characters',
                );
              }
              return null;
            });
            // Still-pending async validator on a different field.
            validateAsync(path.username, {
              params: (ctx) => ctx.value(),
              factory: (params) =>
                resource({
                  params,
                  loader: async () => {
                    await validationGate;
                    return 'valid';
                  },
                }),
              onSuccess: (_result, _ctx) => null,
              onError: (_error, _ctx) => null,
            });
          }),
        ),
    );

    await vi.waitFor(() => {
      expect(signupForm().pending()).toBe(true);
    });

    let receivedValue: SignupModel | undefined;
    const action = vi.fn(async () => {
      receivedValue = signupForm().value();
    });

    const result = await submitWithWarnings(signupForm, action);

    expect(action).toHaveBeenCalledOnce();
    expect(result).toBe(true);
    expect(receivedValue).toEqual({ username: 'ada', password: 'short' });

    resolveValidation();
    await TestBed.inject(ApplicationRef).whenStable();
  });

  it('flips submitting() for the duration of the action and records the attempt as submitted', async () => {
    const contactForm = makeContactForm();
    contactForm.email().value.set('user@example.com');
    contactForm.name().value.set('Ada Lovelace');
    const status = TestBed.runInInjectionContext(() =>
      createSubmittedStatusTracker(contactForm),
    );

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let submittingInsideAction: boolean | undefined;
    const pending = submitWithWarnings(contactForm, async () => {
      submittingInsideAction = contactForm().submitting();
      await gate;
    });

    await vi.waitFor(() => {
      expect(contactForm().submitting()).toBe(true);
    });
    TestBed.tick();
    expect(status()).toBe('submitting');

    release();
    expect(await pending).toBe(true);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(submittingInsideAction).toBe(true);
    expect(contactForm().submitting()).toBe(false);
    expect(status()).toBe('submitted');
  });
});
