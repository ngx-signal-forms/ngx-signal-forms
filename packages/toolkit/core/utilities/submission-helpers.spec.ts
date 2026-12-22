import { ApplicationRef, signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  form,
  schema,
  validate,
  type FieldTree,
  type ValidationError,
} from '@angular/forms/signals';
import { describe, expect, it, vi } from 'vitest';
import {
  canSubmitWithWarnings,
  createSubmittedStatusTracker,
  getBlockingErrors,
  hasOnlyWarnings,
  hasSubmitted,
  submitWithWarnings,
} from './submission-helpers';
import { createLooseMockFieldTree } from './testing/loose-mock-field-tree';
import { warningError } from './warning-error';

/**
 * Plain specs for the submission helpers: the status tracker and its
 * `hasSubmitted` wrapper, the error predicates, `canSubmitWithWarnings`, and
 * the refusal and re-entrancy paths of `submitWithWarnings`. The success path
 * against Angular's own `submit()` is in `submission-helpers.drift.spec.ts`,
 * the tracker state machine in `submission-helpers.model.spec.ts`.
 */

const flush = async (): Promise<void> => {
  await TestBed.inject(ApplicationRef).whenStable();
};

/** A tree that only answers what the tracker and the gate helpers read. */
function createMockForm(state: {
  readonly submitting?: () => boolean;
  readonly touched?: () => boolean;
  readonly errorSummary?: () => readonly ValidationError[];
  readonly markAsTouched?: () => void;
}): FieldTree<unknown> {
  return createLooseMockFieldTree({
    value: () => ({}),
    errors: () => [],
    submitting: () => false,
    touched: () => false,
    errorSummary: () => [],
    markAsTouched: () => undefined,
    ...state,
  });
}

describe('createSubmittedStatusTracker', () => {
  const makeMockForm = (
    submitting: () => boolean,
    touched: () => boolean,
  ): FieldTree<unknown> => createMockForm({ submitting, touched });

  it('returns "unsubmitted" → "submitting" → "submitted" through a successful cycle', async () => {
    const submittingState = signal(false);
    const touchedState = signal(false);
    const mockForm = makeMockForm(
      () => submittingState(),
      () => touchedState(),
    );

    const status = TestBed.runInInjectionContext(() =>
      createSubmittedStatusTracker(mockForm),
    );

    expect(status()).toBe('unsubmitted');

    // Submit fired: native `submitting()` flips true and the form is touched.
    submittingState.set(true);
    touchedState.set(true);
    await flush();
    expect(status()).toBe('submitting');

    // Submit settles: `submitting()` returns to false → tracker captures the
    // true → false transition and surfaces 'submitted'.
    submittingState.set(false);
    await flush();
    expect(status()).toBe('submitted');
  });

  it('flips to "submitted" on submitAttempted even when submitting() never fires (invalid form)', async () => {
    const submittingState = signal(false);
    const touchedState = signal(false);
    const submitAttempted: WritableSignal<boolean> = signal(false);
    const mockForm = makeMockForm(
      () => submittingState(),
      () => touchedState(),
    );

    const status = TestBed.runInInjectionContext(() =>
      createSubmittedStatusTracker(mockForm, submitAttempted),
    );

    expect(status()).toBe('unsubmitted');

    // Invalid form: Angular's `submit()` short-circuits and never sets
    // `submitting=true`. Consumers signal the attempt via the optional
    // submitAttempted writable.
    submitAttempted.set(true);
    await flush();
    expect(status()).toBe('submitted');
  });

  it('resets to "unsubmitted" and clears submitAttempted when touched returns to false', async () => {
    const submittingState = signal(false);
    const touchedState = signal(false);
    const submitAttempted: WritableSignal<boolean> = signal(false);
    const mockForm = makeMockForm(
      () => submittingState(),
      () => touchedState(),
    );

    const status = TestBed.runInInjectionContext(() =>
      createSubmittedStatusTracker(mockForm, submitAttempted),
    );

    // One completed submission and one recorded invalid attempt.
    submittingState.set(true);
    touchedState.set(true);
    await flush();
    submittingState.set(false);
    submitAttempted.set(true);
    await flush();
    expect(status()).toBe('submitted');

    // Reset: form.reset() flips touched back to false. Tracker must roll
    // back to 'unsubmitted' AND clear the external submitAttempted signal.
    touchedState.set(false);
    await flush();
    expect(status()).toBe('unsubmitted');
    expect(submitAttempted()).toBe(false);
  });

  it('does not resurrect "submitted" from a stale submitAttempted flag after the user touches the form again post-reset', async () => {
    // Regression guard: an invalid-submit attempt sets `submitAttempted`,
    // then a reset must clear it, not just roll `status` back to
    // 'unsubmitted' for one tick. If the clear were skipped, the next
    // touched: false → true transition (the user simply re-focusing a
    // field, with no new submit) would see `attempted` still `true` and
    // flip `status` straight back to 'submitted'. An `'on-submit'`
    // consumer would show stale errors on a form nobody resubmitted.
    const submittingState = signal(false);
    const touchedState = signal(false);
    const submitAttempted: WritableSignal<boolean> = signal(false);
    const mockForm = makeMockForm(
      () => submittingState(),
      () => touchedState(),
    );

    const status = TestBed.runInInjectionContext(() =>
      createSubmittedStatusTracker(mockForm, submitAttempted),
    );

    // Invalid submit attempt: submitting() never flips, only the flag does.
    touchedState.set(true);
    submitAttempted.set(true);
    await flush();
    expect(status()).toBe('submitted');

    touchedState.set(false);
    await flush();
    expect(status()).toBe('unsubmitted');
    expect(submitAttempted()).toBe(false);

    // The user touches a field again, with no submit attempt this time.
    touchedState.set(true);
    await flush();
    expect(status()).toBe('unsubmitted');
  });

  it('follows submitAttempted back to false immediately when the caller clears it without a form reset', async () => {
    // `submitAttempted` is a live signal the exposed status ORs in directly,
    // not a value folded into the linkedSignal's own source. A caller can
    // clear the flag on its own, with no `touched()` transition at all, and
    // `status` must follow on the very next read.
    const submittingState = signal(false);
    const touchedState = signal(true);
    const submitAttempted: WritableSignal<boolean> = signal(false);
    const mockForm = makeMockForm(
      () => submittingState(),
      () => touchedState(),
    );

    const status = TestBed.runInInjectionContext(() =>
      createSubmittedStatusTracker(mockForm, submitAttempted),
    );

    submitAttempted.set(true);
    await flush();
    expect(status()).toBe('submitted');

    submitAttempted.set(false);
    await flush();
    expect(status()).toBe('unsubmitted');
  });

  it('keeps reporting "submitting" when touched flips false during an in-flight submission', async () => {
    const submittingState = signal(false);
    const touchedState = signal(false);
    const mockForm = makeMockForm(
      () => submittingState(),
      () => touchedState(),
    );

    const status = TestBed.runInInjectionContext(() =>
      createSubmittedStatusTracker(mockForm),
    );

    submittingState.set(true);
    touchedState.set(true);
    await flush();
    expect(status()).toBe('submitting');

    // A reset arrives while the request is still in flight. The status must
    // not flicker back to 'unsubmitted'.
    touchedState.set(false);
    await flush();
    expect(status()).toBe('submitting');

    submittingState.set(false);
    await flush();
    expect(status()).toBe('submitted');
  });

  it('throws synchronously when given neither a FieldTree nor a Signal<FieldTree>', () => {
    expect(() =>
      TestBed.runInInjectionContext(() =>
        createSubmittedStatusTracker(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          {} as any,
        ),
      ),
    ).toThrow(/FieldTree or Signal<FieldTree>/u);
  });
});

describe('hasSubmitted', () => {
  it('is false while the form is still submitting', () => {
    const mockForm = createMockForm({ submitting: () => true });

    const result = TestBed.runInInjectionContext(() => hasSubmitted(mockForm));

    expect(result()).toBe(false);
  });

  it('turns true once a submission completes and false again after a reset', async () => {
    const submittingState = signal(false);
    const touchedState = signal(false);
    const mockForm = createMockForm({
      submitting: () => submittingState(),
      touched: () => touchedState(),
    });

    const result = TestBed.runInInjectionContext(() => hasSubmitted(mockForm));
    expect(result()).toBe(false);

    submittingState.set(true);
    touchedState.set(true);
    await flush();
    expect(result()).toBe(false);

    submittingState.set(false);
    await flush();
    expect(result()).toBe(true);

    touchedState.set(false);
    await flush();
    expect(result()).toBe(false);
  });

  it('throws NG0203 attributed to hasSubmitted when called outside an injection context', () => {
    const mockForm = createMockForm({});

    // The error must name `hasSubmitted`, not the internal
    // `createSubmittedStatusTracker` delegate, so a caller sees the public
    // API surface they actually called.
    expect(() => hasSubmitted(mockForm)).toThrow(/hasSubmitted/u);
  });
});

describe('hasOnlyWarnings', () => {
  it('returns true for an empty errors array', () => {
    expect(hasOnlyWarnings([])).toBe(true);
  });

  it('returns true when every error is a warning', () => {
    const warnings: readonly ValidationError[] = [
      warningError('weak-password', 'Use 12+ characters'),
      warningError('disposable-email'),
    ];
    expect(hasOnlyWarnings(warnings)).toBe(true);
  });

  it('returns false when any blocking error is present', () => {
    const mixed: readonly ValidationError[] = [
      warningError('weak-password'),
      { kind: 'required', message: 'Password is required' },
    ];
    expect(hasOnlyWarnings(mixed)).toBe(false);
  });
});

describe('getBlockingErrors', () => {
  it('returns an empty array for empty input', () => {
    expect(getBlockingErrors([])).toEqual([]);
  });

  it('filters out warning errors and preserves order of blocking errors', () => {
    const required: ValidationError = {
      kind: 'required',
      message: 'Required',
    };
    const tooShort: ValidationError = { kind: 'minlength', message: 'Min 8' };
    const errors: readonly ValidationError[] = [
      required,
      warningError('weak-password'),
      tooShort,
      warningError('disposable-email'),
    ];

    const blocking = getBlockingErrors(errors);

    expect(blocking).toEqual([required, tooShort]);
    expect(blocking[0]).toBe(required);
    expect(blocking[1]).toBe(tooShort);
  });

  it('returns an empty array when all errors are warnings', () => {
    const warnings: readonly ValidationError[] = [
      warningError('weak-password'),
      warningError('disposable-email'),
    ];
    expect(getBlockingErrors(warnings)).toEqual([]);
  });
});

describe('canSubmitWithWarnings', () => {
  it('returns true for a warning-only form', () => {
    const model = signal({ username: 'abc' });
    const f = TestBed.runInInjectionContext(() =>
      form(
        model,
        schema<{ username: string }>((path) => {
          validate(path.username, (ctx) => {
            const value = ctx.value();
            if (value && value.length < 6) {
              return warningError('short-username', 'Use 6+ characters');
            }
            return null;
          });
        }),
      ),
    );

    const canSubmit = TestBed.runInInjectionContext(() =>
      canSubmitWithWarnings(f),
    );

    // The warning exists and still does not block.
    expect(f().errorSummary()).toHaveLength(1);
    expect(canSubmit()).toBe(true);
  });

  it('returns false when the form has a blocking error on the root path', () => {
    const model = signal({ email: '' });
    const f = TestBed.runInInjectionContext(() =>
      form(
        model,
        schema<{ email: string }>((path) => {
          validate(path, (ctx) => {
            const value = ctx.value();
            if (!value.email) {
              return { kind: 'required', message: 'Email is required' };
            }
            return null;
          });
        }),
      ),
    );

    const canSubmit = TestBed.runInInjectionContext(() =>
      canSubmitWithWarnings(f),
    );

    expect(canSubmit()).toBe(false);
  });

  it('returns false when a blocking error lives on a child path, not the root', () => {
    // A validator on `path.email` puts the blocking error on the child
    // FieldState's `errors()`. The root's own `errors()` stays empty; only
    // `errorSummary()` aggregates descendants. The helper must agree with
    // `submitWithWarnings`, which reads `errorSummary()`.
    const model = signal({ email: '' });
    const f = TestBed.runInInjectionContext(() =>
      form(
        model,
        schema<{ email: string }>((path) => {
          validate(path.email, (ctx) => {
            const value = ctx.value();
            if (!value) {
              return { kind: 'required', message: 'Email is required' };
            }
            return null;
          });
        }),
      ),
    );

    expect(f().errors()).toEqual([]);

    const canSubmit = TestBed.runInInjectionContext(() =>
      canSubmitWithWarnings(f),
    );

    expect(canSubmit()).toBe(false);
  });

  it('follows the form as a blocking error appears and clears', () => {
    const model = signal({ email: '' });
    const f = TestBed.runInInjectionContext(() =>
      form(
        model,
        schema<{ email: string }>((path) => {
          validate(path.email, (ctx) =>
            ctx.value() ? null : { kind: 'required', message: 'Required' },
          );
        }),
      ),
    );
    const canSubmit = TestBed.runInInjectionContext(() =>
      canSubmitWithWarnings(f),
    );

    expect(canSubmit()).toBe(false);

    f.email().value.set('ada@example.com');
    expect(canSubmit()).toBe(true);
  });

  it('returns false while submitting() is true, but pending() does not block', () => {
    // `pending()` does not gate: Angular `submit()`'s default
    // `ignoreValidators: 'pending'` does not wait for in-flight async
    // validators either, and `submitWithWarnings()` delegates to it.
    const submittingState = signal(false);
    const pendingState = signal(false);
    const mockForm = createLooseMockFieldTree<unknown>({
      value: () => ({}),
      touched: () => false,
      errors: () => [],
      errorSummary: () => [],
      markAsTouched: () => undefined,
      pending: () => pendingState(),
      submitting: () => submittingState(),
    });

    const canSubmit = TestBed.runInInjectionContext(() =>
      canSubmitWithWarnings(mockForm),
    );

    expect(canSubmit()).toBe(true);

    submittingState.set(true);
    expect(canSubmit()).toBe(false);
    submittingState.set(false);

    pendingState.set(true);
    expect(canSubmit()).toBe(true);
  });
});

describe('submitWithWarnings re-entrancy and refusal', () => {
  // The success path delegates to Angular's native `submit()`, which reads
  // internal form-tree structure a hand-rolled mock cannot fake. Use a real,
  // always-valid form so the delegation actually executes.
  const makeValidForm = (): FieldTree<{ name: string }> => {
    const model = signal({ name: 'Ada' });
    return TestBed.runInInjectionContext(() => form(model));
  };

  it('runs the action exactly once for concurrent calls on the same form', async () => {
    let resolveAction!: () => void;
    const actionPromise = new Promise<void>((res) => {
      resolveAction = res;
    });
    const action = vi.fn(() => actionPromise);

    const formTree = makeValidForm();

    const p1 = submitWithWarnings(formTree, action);
    const p2 = submitWithWarnings(formTree, action);

    resolveAction();
    const [result1, result2] = await Promise.all([p1, p2]);

    expect(action).toHaveBeenCalledOnce();
    expect(result1).toBe(true);
    expect(result2).toBe(false);
  });

  it('bails out without invoking the action when submitting() is already true', async () => {
    const action = vi.fn(async () => {});
    const formTree = createMockForm({ submitting: () => true });

    const result = await submitWithWarnings(formTree, action);

    expect(action).not.toHaveBeenCalled();
    expect(result).toBe(false);
  });

  it('re-reads the error summary after one microtask before deciding', async () => {
    // The summary can lag one microtask behind `markAsTouched()` when the
    // active control is mid-blur. A blocking error that lands in that gap
    // must still refuse the submit.
    const summary = signal<readonly ValidationError[]>([]);
    const action = vi.fn(async () => {});
    const formTree = createMockForm({
      errorSummary: () => summary(),
      markAsTouched: () => {
        queueMicrotask(() => {
          summary.set([{ kind: 'required', message: 'Required' }]);
        });
      },
    });

    await expect(submitWithWarnings(formTree, action)).resolves.toBe(false);
    expect(action).not.toHaveBeenCalled();
  });
});
