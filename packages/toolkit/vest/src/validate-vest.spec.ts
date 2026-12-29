import {
  ApplicationRef,
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  Injector,
  resource,
  runInInjectionContext,
  signal,
} from '@angular/core';
import {
  applyEach,
  disabled,
  form,
  FormField,
  hidden,
  readonly,
  required,
  type SchemaPath,
  validateAsync,
} from '@angular/forms/signals';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import userEvent from '@testing-library/user-event';
import { create, enforce, only, test, warn } from 'vest';
import { describe, expect, expectTypeOf, it, onTestFinished, vi } from 'vitest';
import { createMessageSelector } from './message-selector.fixture';
import { validateVest, validateVestWarnings } from './validate-vest';
import {
  type VestFieldExclusion,
  type VestOnlyFieldSelector,
  type VestResultLike,
  type VestRunnableSuite,
  VEST_ERROR_KIND_PREFIX,
  VEST_WARNING_KIND_PREFIX,
  createVestAdapter,
} from './vest-adapter';

describe('validateVest', () => {
  it('maps blocking Vest failures onto a signal form field after blur', async () => {
    const suite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    @Component({
      selector: 'ngx-test-vest-error',
      imports: [FormField],

      template: `
        <form novalidate>
          <label for="email">Email</label>
          <input id="email" [formField]="signupForm.email" />
          @if (signupForm.email().touched() && signupForm.email().invalid()) {
            <p role="alert">{{ signupForm.email().errors()[0].message }}</p>
          }
        </form>
      `,
    })
    class TestComponent {
      readonly #model = signal({ email: '' });
      protected readonly signupForm = form(this.#model, (path) => {
        validateVest(path, suite);
      });
    }

    await render(TestComponent);

    const user = userEvent.setup();
    await user.click(screen.getByRole('textbox', { name: 'Email' }));
    await user.tab();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
  });

  it('includes Vest warnings when requested', async () => {
    const suite = create((data: { password: string }) => {
      test('password', 'Consider using 12+ characters', () => {
        warn();
        enforce(data.password.trim().length >= 12).isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-warning',
      imports: [FormField],

      template: `
        <form novalidate>
          <label for="password">Password</label>
          <input id="password" [formField]="signupForm.password" />
        </form>
      `,
    })
    class TestComponent {
      readonly #model = signal({ password: 'short' });
      readonly signupForm = form(this.#model, (path) => {
        validateVest(path, suite, { includeWarnings: true });
      });
    }

    const { fixture } = await render(TestComponent);

    const user = userEvent.setup();
    await user.click(screen.getByRole('textbox', { name: 'Password' }));
    await user.tab();
    await TestBed.inject(ApplicationRef).whenStable();

    const errors = fixture.componentInstance.signupForm.password().errors();
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toBe('Consider using 12+ characters');
    expect(errors[0]?.kind).toMatch(/^warn:vest:/u);
  });

  it('reuses the same Vest run for blocking errors and warnings', async () => {
    const baseSuite = create((data: { password: string }) => {
      test('password', 'Password is required', () => {
        enforce(data.password).isNotBlank();
      });

      test('password', 'Consider using 12+ characters', () => {
        warn();
        enforce(data.password.trim().length >= 12).isTruthy();
      });
    });

    let runCount = 0;
    const suite = {
      ...baseSuite,
      run(value: { password: string }) {
        runCount += 1;
        return baseSuite.run(value);
      },
    };

    @Component({
      selector: 'ngx-test-vest-shared-run',
      imports: [FormField],

      template: `
        <form novalidate>
          <label for="password">Password</label>
          <input id="password" [formField]="signupForm.password" />
        </form>
      `,
    })
    class TestComponent {
      readonly #model = signal({ password: '' });
      protected readonly signupForm = form(this.#model, (path) => {
        validateVest(path, suite, { includeWarnings: true });
      });
    }

    await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(runCount).toBe(1);
  });

  it('does not synthesize errors when a warning-only suite rejects', async () => {
    // A crashed warning suite logs a dev-mode error (spied here so the
    // assertion stays tight) but must not flip the field into an error
    // state — warnings are best-effort guidance and a broken warning
    // bridge should not block form submission.
    //
    // Uses a valid initial value so the field has no sync errors from other
    // validators; Angular Signal Forms skips async validators when another
    // validator on the same path already produces sync errors, so the
    // rejected-warning-run path only fires when the field is otherwise clean.
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const rejectedRun = Promise.reject(new Error('Suite crashed'));
    void rejectedRun.catch(() => {});

    const warningSuiteShape = create((data: { amount: string }) => {
      test('amount', 'Looks suspicious', () => {
        warn();
        enforce(data.amount).isNotBlank();
      });
    });
    const failingWarningSuite = {
      ...warningSuiteShape,
      run: () => rejectedRun,
    };

    @Component({
      selector: 'ngx-test-vest-warning-error',
      imports: [FormField],

      template: `
        <form novalidate>
          <label for="amount">Amount</label>
          <input id="amount" [formField]="paymentForm.amount" />
        </form>
      `,
    })
    class TestComponent {
      readonly #model = signal({ amount: 'ok-value' });
      readonly paymentForm = form(this.#model, (path) => {
        validateVestWarnings(path, failingWarningSuite);
      });
    }

    const { fixture } = await render(TestComponent);

    const user = userEvent.setup();
    await user.click(screen.getByRole('textbox', { name: 'Amount' }));
    await user.tab();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(
      fixture.componentInstance.paymentForm.amount().errors(),
    ).toHaveLength(0);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        '[ngx-signal-forms] Vest async validation failed',
      ),
      expect.any(Error),
    );

    consoleErrorSpy.mockRestore();
  });

  it('maps nested-path Vest failures onto the nested field', async () => {
    const suite = create((data: { user: { email: string } }) => {
      test('user.email', 'Email is required', () => {
        enforce(data.user.email).isNotBlank();
      });
    });

    @Component({
      selector: 'ngx-test-vest-nested',
      imports: [FormField],

      template: `
        <form novalidate>
          <label for="email">Email</label>
          <input id="email" [formField]="signupForm.user.email" />
        </form>
      `,
    })
    class TestComponent {
      readonly model = signal({ user: { email: '' } });
      readonly signupForm = form(this.model, (path) => {
        validateVest(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    const nestedErrors = fixture.componentInstance.signupForm.user
      .email()
      .errors();
    expect(nestedErrors).toHaveLength(1);
    expect(nestedErrors[0]?.message).toBe('Email is required');
  });

  it('surfaces warnings and errors together from the same Vest run', async () => {
    // Use distinct fields so Vest does not short-circuit on the blocking
    // failure before the warning test body runs.
    const suite = create((data: { email: string; password: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
      test('password', 'Consider using 12+ characters', () => {
        warn();
        enforce(data.password.trim().length >= 12).isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-mixed',
      imports: [FormField],

      template: `
        <form novalidate>
          <input [formField]="signupForm.email" />
          <input [formField]="signupForm.password" />
        </form>
      `,
    })
    class TestComponent {
      readonly model = signal({ email: '', password: 'short' });
      readonly signupForm = form(this.model, (path) => {
        validateVest(path, suite, { includeWarnings: true });
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    const emailErrors = fixture.componentInstance.signupForm.email().errors();
    const passwordErrors = fixture.componentInstance.signupForm
      .password()
      .errors();
    expect(emailErrors).toHaveLength(1);
    expect(emailErrors[0]?.kind.startsWith(VEST_ERROR_KIND_PREFIX)).toBe(true);
    expect(passwordErrors).toHaveLength(1);
    expect(passwordErrors[0]?.kind.startsWith(VEST_WARNING_KIND_PREFIX)).toBe(
      true,
    );
  });

  it('surfaces synchronous errors on the initial read without awaiting whenStable()', async () => {
    // Guards against a regression where the cache entry gated `initialResult`
    // on `!isThenable(runResult)`. Vest 6's `suite.run()` returns a
    // dual-shaped object (sync `SuiteResult` *and* thenable), so that guard
    // always skipped the sync path and forced every run through `validateAsync`.
    const suite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    @Component({
      selector: 'ngx-test-vest-sync-initial',
      imports: [FormField],

      template: `<input [formField]="signupForm.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '' });
      readonly signupForm = form(this.model, (path) => {
        validateVest(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);

    // No `await whenStable()` — sync Vest results must surface immediately
    // via the `validateTree` pass; deferring to the async pipeline would
    // yield an empty `errors()` list on this read.
    const errors = fixture.componentInstance.signupForm.email().errors();
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toBe('Email is required');
  });

  it('runs fewer tests in only() mode than in full-suite mode', async () => {
    // Build two suites with identical structure; one is driven via `only`
    // mode and the other runs the whole suite every time.
    const runCount = { full: 0, focused: 0 };
    const fullSuite = create((data: { email: string; name: string }) => {
      test('email', 'Email is required', () => {
        runCount.full += 1;
        enforce(data.email).isNotBlank();
      });
      test('name', 'Name is required', () => {
        runCount.full += 1;
        enforce(data.name).isNotBlank();
      });
    });

    const focusedSuite = create(
      (data: { email: string; name: string }, field?: string) => {
        only(field);
        test('email', 'Email is required', () => {
          runCount.focused += 1;
          enforce(data.email).isNotBlank();
        });
        test('name', 'Name is required', () => {
          runCount.focused += 1;
          enforce(data.name).isNotBlank();
        });
      },
    );

    @Component({
      selector: 'ngx-test-vest-full',
      imports: [FormField],

      template: `<input [formField]="f.email" />`,
    })
    class FullComponent {
      readonly model = signal({ email: '', name: '' });
      readonly f = form(this.model, (path) => {
        validateVest(path, fullSuite);
      });
    }

    @Component({
      selector: 'ngx-test-vest-only',
      imports: [FormField],

      template: `<input [formField]="f.email" />`,
    })
    class FocusedComponent {
      readonly model = signal({ email: '', name: '' });
      readonly f = form(this.model, (path) => {
        validateVest(path, focusedSuite, { only: () => 'email' });
      });
    }

    await render(FullComponent);
    await TestBed.inject(ApplicationRef).whenStable();
    TestBed.resetTestingModule();
    await render(FocusedComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    // Focused-mode must execute strictly fewer test bodies than full-mode.
    expect(runCount.focused).toBeLessThan(runCount.full);
    expect(runCount.focused).toBeGreaterThan(0);
  });

  it('resets suite state on destroy by default (no resetOnDestroy passed)', async () => {
    const baseSuite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    let resetCount = 0;
    const suite = {
      ...baseSuite,
      reset: () => {
        resetCount += 1;
        baseSuite.reset();
      },
    };

    @Component({
      selector: 'ngx-test-vest-reset-default',
      imports: [FormField],

      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '' });
      readonly f = form(this.model, (path) => {
        // No resetOnDestroy option: the adapter resets on destroy by default.
        validateVest(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.destroy();

    expect(resetCount).toBe(1);
  });

  it('lets resetOnDestroy: false opt out of reset-on-destroy', async () => {
    const baseSuite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    let resetCount = 0;
    const suite = {
      ...baseSuite,
      reset: () => {
        resetCount += 1;
        baseSuite.reset();
      },
    };

    @Component({
      selector: 'ngx-test-vest-reset-optout',
      imports: [FormField],

      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite, { resetOnDestroy: false });
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.destroy();

    expect(resetCount).toBe(0);
  });

  it('invokes suite.only(fieldName) when the suite exposes the shorthand API', async () => {
    const baseSuite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    let onlyCalls = 0;
    let onlyRunCalls = 0;
    let fallbackRunCalls = 0;
    const suite = {
      ...baseSuite,
      only(field: string | string[]) {
        onlyCalls += 1;
        // The real Vest `Suite.only()` shorthand doesn't accept `false` (only
        // the standalone `only()` hook does), so the toolkit never passes it
        // here. It wants a mutable array, so clone before delegating.
        const target = typeof field === 'string' ? field : [...field];
        return {
          run: (value: { email: string }) => {
            onlyRunCalls += 1;
            return baseSuite.only(target).run(value);
          },
        };
      },
      run(value: { email: string }) {
        fallbackRunCalls += 1;
        return baseSuite.run(value);
      },
    };

    @Component({
      selector: 'ngx-test-vest-only-shorthand',
      imports: [FormField],

      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite, { only: () => 'email' });
      });
    }

    await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(onlyCalls).toBeGreaterThan(0);
    expect(onlyRunCalls).toBeGreaterThan(0);
    // The shorthand path must be preferred over the full-suite fallback.
    // A regression in executeVestRun that always calls `suite.run(value,
    // fieldName)` would still pass without this assertion.
    expect(fallbackRunCalls).toBe(0);
  });

  it('does not leave an earlier focused registration permanently pending when a later registration on the same suite supersedes its run', async () => {
    // Regression: Vest 6 only tracks ONE resolver per suite root isolate, so
    // calling `suite.run()` a second time for the SAME suite instance (here,
    // via a second `only`-focused registration for a different field) steals
    // the first run's resolver. The first run's promise then never settles.
    // Without a settlement fallback that does not depend on the superseded
    // run's own resolver, `email` (the earlier registration, whose resolver
    // gets stolen by `password`'s later run) would stay pending() forever
    // even after its own async test body resolves.
    const deferred = new Map<string, () => void>();
    const awaitField = (field: string) =>
      new Promise<void>((resolve) => {
        deferred.set(field, resolve);
      });

    const suite = create(
      (data: { email: string; password: string }, field?: string) => {
        only(field);
        test('email', 'Email check failed', async () => {
          await awaitField('email');
          enforce(data.email).isNotBlank();
        });
        test('password', 'Password check failed', async () => {
          await awaitField('password');
          enforce(data.password).isNotBlank();
        });
      },
    );

    @Component({
      selector: 'ngx-test-vest-superseded-run',
      imports: [FormField],

      template: `
        <input id="email" [formField]="f.email" />
        <input id="password" [formField]="f.password" />
      `,
    })
    class TestComponent {
      readonly model = signal({ email: 'a', password: 'b' });
      readonly f = form(this.model, (path) => {
        // Two focused registrations sharing ONE suite instance, both bound to
        // the root (the suite is authored for the whole model — ADR-0008).
        validateVest(path, suite, { only: () => 'email' });
        validateVest(path, suite, { only: () => 'password' });
      });
    }

    const { fixture } = await render(TestComponent);

    // Both focused runs are in-flight (their async test bodies are awaiting
    // `awaitField`); the `password` run supersedes the `email` run's resolver.
    // Do NOT await whenStable() here — that blocks forever while a resource
    // is deliberately parked on the gate.
    await vi.waitFor(() => {
      expect(fixture.componentInstance.f.email().pending()).toBe(true);
      expect(fixture.componentInstance.f.password().pending()).toBe(true);
    });

    deferred.get('email')?.();
    deferred.get('password')?.();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f.email().pending()).toBe(false);
    expect(fixture.componentInstance.f.password().pending()).toBe(false);
  });

  it('reuses a stable async payload identity across repeated evaluations for an unchanged (value, focus) pair, so an unrelated re-evaluation does not reload the resource or leave the field pending', async () => {
    // Regression for #433. Angular `resource` compares its `params` by
    // identity. Before the fix, `validateAsync`'s params callback returned a
    // brand-new payload object on EVERY evaluation -- including a
    // re-evaluation that resolves to the exact same coordinator cache entry
    // (same suite, cache key, value, and focus). `resource` then reloaded
    // and re-awaited an already-finished run on every such re-evaluation,
    // the same shape as the `hidden`/`disabled`-toggle trigger the issue
    // describes: something Angular tracks as a dependency of `validateAsync`
    // changes, but the field's OWN value and focus do not.
    //
    // Reading an unrelated toggle signal from `only` reproduces that
    // dependency deterministically (the toolkit's own documented hook for
    // "track which field is active yourself" -- see the vest skill's
    // "Focused runs with `only`" section) without relying on exactly how
    // Angular's internal `shouldSkipValidation()` gate schedules a
    // `hidden`/`disabled` re-evaluation.
    const suite = create((email: string) => {
      test('email', 'Email check', async () => {
        await Promise.resolve();
        enforce(email).isNotBlank();
      });
    });

    // Spies on the ONE observable side effect a re-awaited settlement always
    // produces regardless of whether the suite is still pending: a call to
    // `suite.get()` (see `awaitVestRunSettlement`). Counting it is a stable
    // proxy for "how many times was `settled()` invoked", independent of the
    // fresh closure the coordinator mints per cache hit.
    const getSpy = vi.fn(suite.get.bind(suite));
    Object.assign(suite, { get: getSpy });

    const unrelatedToggle = signal(false);

    @Component({
      selector: 'ngx-test-vest-stable-payload',
      imports: [FormField],

      template: `<input id="email" [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: 'a' });
      readonly f = form(this.model, (path) => {
        validateVest(path.email, suite, {
          only: () => {
            unrelatedToggle();
            return undefined;
          },
        });
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f.email().pending()).toBe(false);

    const getCallsAfterSettle = getSpy.mock.calls.length;
    expect(getCallsAfterSettle).toBeGreaterThan(0);

    // Flip the unrelated signal WITHOUT changing the model value or the
    // resolved focus (`only` still returns `undefined`). This re-evaluates
    // `validateAsync`'s params for the SAME already-settled run.
    unrelatedToggle.set(true);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f.email().pending()).toBe(false);
    // The payload handed to `resource` is the SAME object reference for the
    // unchanged (value, focus) pair, so it never reloads and never calls
    // `settled()` (and therefore `suite.get()`) again.
    expect(getSpy.mock.calls.length).toBe(getCallsAfterSettle);
  });

  it('does not throw a TDZ ReferenceError when suite.subscribe fires its callback synchronously', async () => {
    // Regression: the settlement race in `awaitVestRunSettlement` captured
    // `subscribe(...)`'s return value in a `const unsubscribe`, then called
    // `unsubscribe()` from inside the subscribe callback itself. If a suite's
    // `subscribe` implementation invokes that callback SYNCHRONOUSLY (before
    // `subscribe()` returns — e.g. because nothing was left pending by the
    // time this run's settlement race subscribed), `unsubscribe` was still in
    // its temporal dead zone, throwing a `ReferenceError` and leaving the
    // run — and the field — pending forever.
    const baseSuite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    const suite = {
      ...baseSuite,
      run(value: { email: string }) {
        // Wrap in a genuinely fresh native Promise (rather than
        // `Promise.resolve(...)`, which returns the SAME dual-shaped
        // Vest result unchanged and would keep this on the synchronous
        // path) so the adapter treats this as a raw thenable with no sync
        // `SuiteResult` — forcing it through the async settlement race
        // (and therefore through `suite.subscribe`) every time.
        return new Promise<VestResultLike>((resolve, reject) => {
          Promise.resolve(baseSuite.run(value)).then(resolve, reject);
        });
      },
      subscribe(_event: 'ALL_RUNNING_TESTS_FINISHED', callback: () => void) {
        // Real event buses typically isolate each listener's errors (so one
        // bad subscriber cannot break the emit loop for the others), which
        // is exactly what turns the TDZ `ReferenceError` into a silent,
        // permanently-unsettled run rather than a visible crash. Swallow the
        // exception here to reproduce that isolation faithfully — without
        // the guard in `awaitVestRunSettlement`, this line hides the
        // `ReferenceError` and the assertions below hang/fail.
        try {
          callback();
        } catch {
          // Intentionally swallowed — see comment above.
        }
        return () => {};
      },
    };

    @Component({
      selector: 'ngx-test-vest-sync-subscribe',
      imports: [FormField],

      template: `<input [formField]="signupForm.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '' });
      readonly signupForm = form(this.model, (path) => {
        validateVest(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.signupForm.email().pending()).toBe(false);
    const errors = fixture.componentInstance.signupForm.email().errors();
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toBe('Email is required');
  });

  it('does not let a sync Vest warning suppress a blocking async Vest error on the same field', async () => {
    // Regression: Angular skips a `validateAsync` resource whenever the
    // bound node's `syncValid()` is false, and toolkit warnings are ordinary
    // `ValidationError`s (`warn:vest:*`). A sync `warn()` result surfaced by
    // the adapter's `validateTree` pass therefore made `syncValid()` false
    // and silently prevented the async phase (and any blocking async Vest
    // error, e.g. a "username already taken" check) from ever running.
    let releaseAsyncCheck: (() => void) | undefined;
    const asyncCheckGate = new Promise<void>((resolve) => {
      releaseAsyncCheck = resolve;
    });

    const suite = create((data: { username: string }) => {
      test('username', 'Usernames should be lowercase', () => {
        warn();
        enforce(data.username).matches(/^[a-z]+$/u);
      });
      test('username', 'Username is already taken', async () => {
        await asyncCheckGate;
        enforce(data.username.toLowerCase() !== 'admin').isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-warning-does-not-block-async',
      imports: [FormField],

      template: `<input id="username" [formField]="f.username" />`,
    })
    class TestComponent {
      readonly model = signal({ username: 'ADMIN' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite, { includeWarnings: true });
      });
    }

    const { fixture } = await render(TestComponent);

    // The sync warning (uppercase 'ADMIN' fails the lowercase check) must not
    // prevent the async blocking check from being scheduled. Do NOT await
    // whenStable() here — that blocks forever while the resource is
    // deliberately parked on `asyncCheckGate`.
    await vi.waitFor(() => {
      expect(fixture.componentInstance.f.username().pending()).toBe(true);
    });

    releaseAsyncCheck?.();
    await TestBed.inject(ApplicationRef).whenStable();

    const errors = fixture.componentInstance.f.username().errors();
    expect(errors.some((e) => e.message === 'Username is already taken')).toBe(
      true,
    );
  });

  it('resolves a genuine async Vest test() body to an error and then to valid once the value clears', async () => {
    // A plain, non-regression example of Vest's real async test support
    // (a `test(name, message, async () => {...})` body, not a consumer
    // Promise wrapped around `suite.run()`). Simulates a debounced
    // "is this username taken?" lookup.
    const takenUsernames = new Set(['admin', 'root']);
    let releaseLookup: (() => void) | undefined;
    let lookupGate = new Promise<void>((resolve) => {
      releaseLookup = resolve;
    });

    const suite = create((data: { username: string }) => {
      test('username', 'Username is taken', async () => {
        await lookupGate;
        enforce(takenUsernames.has(data.username.toLowerCase())).isFalsy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-real-async',
      imports: [FormField],

      template: `<input id="username" [formField]="f.username" />`,
    })
    class TestComponent {
      readonly model = signal({ username: 'admin' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);

    // Do NOT await whenStable() here — that blocks forever while the async
    // test body is parked on `lookupGate`.
    await vi.waitFor(() => {
      expect(fixture.componentInstance.f.username().pending()).toBe(true);
    });

    releaseLookup?.();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f.username().pending()).toBe(false);
    const takenErrors = fixture.componentInstance.f.username().errors();
    expect(takenErrors).toHaveLength(1);
    expect(takenErrors[0]?.message).toBe('Username is taken');

    // Re-arm the gate for the second (available-username) run.
    lookupGate = new Promise<void>((resolve) => {
      releaseLookup = resolve;
    });
    fixture.componentInstance.model.set({ username: 'available-name' });

    await vi.waitFor(() => {
      expect(fixture.componentInstance.f.username().pending()).toBe(true);
    });

    releaseLookup?.();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f.username().pending()).toBe(false);
    expect(fixture.componentInstance.f.username().errors()).toHaveLength(0);
  });

  it('isolates two concurrently-pending field trees sharing the same suite instance (#214)', async () => {
    // Multi-registration coverage for a different angle than the focused
    // superseded-run test above: here ONE suite constant (the documented
    // module-scope pattern) backs TWO completely separate
    // `form()` field trees — as if two independent components each imported
    // the same shared suite constant — with both runs in flight at the same
    // time.
    //
    // Fixed in #214: Vest suites created via `create()` hold exactly ONE
    // canonical accumulated result per suite *object*, not one per
    // caller/data payload (see `awaitVestRunSettlement` above — `suite.get()`
    // returns "the suite's current accumulated result", singular). When the
    // same suite instance validates two unrelated field trees concurrently,
    // letting both trees' `validateAsync` settle off that single shared
    // result let one tree observe the OTHER tree's outcome instead of its
    // own — concretely, formA's email ('first@example.com', valid) used to
    // end up reporting formB's "Email is required" failure once both runs
    // settled. The adapter now detects this exact overlap (two DIFFERENT
    // field trees with a concurrently PENDING, UNFOCUSED run against the
    // same suite instance) and defers the later-arriving registration's
    // ACTUAL `suite.run()` call until the suite is idle (see
    // `deferVestRunUntilIdle`), so the two runs never overlap and neither can
    // observe or corrupt the other's in-flight state. This test asserts BOTH
    // the "never permanently pending" guarantee (unchanged from the original
    // wave-3 fix) AND full result isolation: formA must report ITS OWN
    // (valid) outcome, not formB's failure.
    let releaseFirst: (() => void) | undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let releaseSecond: (() => void) | undefined;
    const secondGate = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });

    const sharedSuite = create((data: { email: string }) => {
      test('email', 'Email is required', async () => {
        // Route each run to its own gate by value so the two concurrent
        // field trees settle independently rather than racing one shared
        // gate.
        await (data.email === 'first@example.com' ? firstGate : secondGate);
        enforce(data.email).isNotBlank();
      });
    });

    @Component({
      selector: 'ngx-test-vest-shared-suite-two-trees',
      imports: [FormField],

      template: `
        <input id="email-a" [formField]="formA.email" />
        <input id="email-b" [formField]="formB.email" />
      `,
    })
    class TestComponent {
      readonly modelA = signal({ email: 'first@example.com' });
      readonly formA = form(this.modelA, (path) => {
        validateVest(path, sharedSuite);
      });

      readonly modelB = signal({ email: '' });
      readonly formB = form(this.modelB, (path) => {
        validateVest(path, sharedSuite);
      });
    }

    const { fixture } = await render(TestComponent);

    await vi.waitFor(() => {
      expect(fixture.componentInstance.formA.email().pending()).toBe(true);
      expect(fixture.componentInstance.formB.email().pending()).toBe(true);
    });

    // Settle the second tree first to prove resolution order doesn't affect
    // whether BOTH registrations eventually settle.
    releaseSecond?.();
    releaseFirst?.();
    await TestBed.inject(ApplicationRef).whenStable();

    // Guarantee #1 (wave-3, unchanged): neither registration is left pending
    // forever (the exact failure mode `awaitVestRunSettlement`'s settlement
    // race exists to prevent).
    expect(fixture.componentInstance.formA.email().pending()).toBe(false);
    expect(fixture.componentInstance.formB.email().pending()).toBe(false);

    // Guarantee #2 (#214, new): each tree reports ONLY its own outcome.
    // formB's blank email fails...
    const formBErrors = fixture.componentInstance.formB.email().errors();
    expect(formBErrors).toHaveLength(1);
    expect(formBErrors[0]?.message).toBe('Email is required');

    // ...and formA's valid, non-blank email must NOT pick up formB's
    // failure -- the exact cross-contamination #214 reported.
    const formAErrors = fixture.componentInstance.formA.email().errors();
    expect(formAErrors).toHaveLength(0);
  });

  it('serializes three concurrently-pending field trees sharing a suite', async () => {
    let releaseFirst: (() => void) | undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let releaseSecond: (() => void) | undefined;
    const secondGate = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    let releaseThird: (() => void) | undefined;
    const thirdGate = new Promise<void>((resolve) => {
      releaseThird = resolve;
    });
    const gates: Readonly<Record<string, Promise<void>>> = {
      'first@example.com': firstGate,
      'second@example.com': secondGate,
      'third@example.com': thirdGate,
    };
    const started: string[] = [];

    const sharedSuite = create((data: { email: string }) => {
      test('email', 'Email is required', async () => {
        started.push(data.email);
        await gates[data.email];
        enforce(data.email).isNotBlank();
      });
    });

    @Component({
      selector: 'ngx-test-vest-shared-suite-three-trees',
      imports: [FormField],
      template: `
        <input id="email-a" [formField]="formA.email" />
        <input id="email-b" [formField]="formB.email" />
        <input id="email-c" [formField]="formC.email" />
      `,
    })
    class TestComponent {
      readonly modelA = signal({ email: 'first@example.com' });
      readonly formA = form(this.modelA, (path) => {
        validateVest(path, sharedSuite);
      });

      readonly modelB = signal({ email: 'second@example.com' });
      readonly formB = form(this.modelB, (path) => {
        validateVest(path, sharedSuite);
      });

      readonly modelC = signal({ email: 'third@example.com' });
      readonly formC = form(this.modelC, (path) => {
        validateVest(path, sharedSuite);
      });
    }

    const { fixture } = await render(TestComponent);

    try {
      await vi.waitFor(() => {
        expect(started).toEqual(['first@example.com']);
        expect(fixture.componentInstance.formA.email().pending()).toBe(true);
        expect(fixture.componentInstance.formB.email().pending()).toBe(true);
        expect(fixture.componentInstance.formC.email().pending()).toBe(true);
      });

      releaseFirst?.();
      await vi.waitFor(() => {
        expect(started).toContain('second@example.com');
      });
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });

      // Without a queue, both B and C resume from A's idle notification and
      // call suite.run() together. C must remain queued behind B.
      expect(started).toEqual(['first@example.com', 'second@example.com']);

      releaseSecond?.();
      await vi.waitFor(() => {
        expect(started).toEqual([
          'first@example.com',
          'second@example.com',
          'third@example.com',
        ]);
      });
      releaseThird?.();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(fixture.componentInstance.formA.email().errors()).toHaveLength(0);
      expect(fixture.componentInstance.formB.email().errors()).toHaveLength(0);
      expect(fixture.componentInstance.formC.email().errors()).toHaveLength(0);
    } finally {
      releaseFirst?.();
      releaseSecond?.();
      releaseThird?.();
    }
  });

  it('keeps queued whole-suite runs FIFO across an immediate focused run', async () => {
    type RunValue = { readonly id: string };
    type VestMessages = Readonly<Record<string, readonly string[]>>;

    let pending = false;
    const started: string[] = [];
    const wholeSuiteStarts: string[] = [];
    let activeWholeSuiteRun: string | undefined;
    const listeners = new Set<() => void>();
    let activeRun:
      | {
          readonly id: string;
          readonly resolve: (result: VestResultLike) => void;
        }
      | undefined;

    function getMessages(): VestMessages;
    function getMessages(_field: string): readonly string[];
    function getMessages(_field?: string): VestMessages | readonly string[] {
      return [];
    }

    const settledResult: VestResultLike = {
      isPending: () => pending,
      getErrors: getMessages,
      getWarnings: getMessages,
    };
    const suite: VestRunnableSuite<RunValue> = {
      run(value, fieldName) {
        expect(
          fieldName === undefined ? activeWholeSuiteRun : undefined,
        ).toBeUndefined();
        if (fieldName === undefined) {
          // A queued whole-suite run may only begin after its predecessor has
          // settled. Focused runs intentionally remain immediate and supersede
          // the hand-rolled suite's prior active resolver.
          activeWholeSuiteRun = value.id;
          wholeSuiteStarts.push(value.id);
        } else {
          activeWholeSuiteRun = undefined;
        }
        started.push(value.id);
        pending = true;

        let resolveRun: (result: VestResultLike) => void = () => {};
        const runResult = Object.assign(
          new Promise<VestResultLike>((resolve) => {
            resolveRun = resolve;
          }),
          settledResult,
        );
        // Vest 6 keeps only one resolver for a suite. A later run replaces
        // this one, intentionally leaving the superseded thenable unsettled.
        activeRun = { id: value.id, resolve: resolveRun };
        return runResult;
      },
      subscribe(_event, callback) {
        listeners.add(callback);
        return () => {
          listeners.delete(callback);
        };
      },
      get: () => settledResult,
    };
    const completeActiveRun = (id: string): void => {
      expect(activeRun?.id).toBe(id);
      pending = false;
      if (activeWholeSuiteRun === id) {
        activeWholeSuiteRun = undefined;
      }
      activeRun?.resolve(settledResult);
      for (const callback of listeners) {
        callback();
      }
    };
    const adapter = createVestAdapter();
    const fieldTree = (value: RunValue) => {
      return TestBed.runInInjectionContext(() => form(signal(value), () => {}));
    };

    adapter.runVestSuite({
      suite,
      fieldTree: fieldTree({ id: 'first' }),
      value: { id: 'first' },
    });
    adapter.runVestSuite({
      suite,
      fieldTree: fieldTree({ id: 'second' }),
      value: { id: 'second' },
    });
    adapter.runVestSuite({
      suite,
      fieldTree: fieldTree({ id: 'third' }),
      value: { id: 'third' },
    });

    expect(started).toEqual(['first']);
    completeActiveRun('first');
    await vi.waitFor(() => {
      expect(started).toEqual(['first', 'second']);
    });

    // A focused run is immediate, so it supersedes the queued second run's
    // Vest thenable while the third contender is waiting behind that run.
    adapter.runVestSuite({
      suite,
      fieldTree: fieldTree({ id: 'superseding' }),
      value: { id: 'superseding' },
      focus: 'email',
    });
    expect(started).toEqual(['first', 'second', 'superseding']);

    // This whole-suite contender arrives after the immediate focused run. It
    // must remain behind both previously reserved whole-suite contenders rather
    // than treating the focused run as the queue's only boundary.
    adapter.runVestSuite({
      suite,
      fieldTree: fieldTree({ id: 'fourth' }),
      value: { id: 'fourth' },
    });
    completeActiveRun('superseding');

    await vi.waitFor(() => {
      expect(started).toEqual(['first', 'second', 'superseding', 'third']);
    });
    completeActiveRun('third');
    await vi.waitFor(() => {
      expect(started).toEqual([
        'first',
        'second',
        'superseding',
        'third',
        'fourth',
      ]);
    });
    completeActiveRun('fourth');
    expect(wholeSuiteStarts).toEqual(['first', 'second', 'third', 'fourth']);
  });

  it('isolates warnings (not just blocking errors) across two concurrently-pending field trees sharing a suite (#214)', async () => {
    // Same shared-suite-two-trees shape as the isolation test above, but
    // exercising the `includeWarnings` path together with an async blocking
    // test — the combination the adapter's warning-deferral logic
    // (`shouldDeferVestWarnings`) is most likely to get tangled up in if the
    // deferred (contested) run's snapshot/baseline bookkeeping leaked
    // between trees. formA's bio is long enough to pass the sync warning
    // check; formB's is short and must fail it. Both share a blocking async
    // `email` check gated independently per tree.
    let releaseFirst: (() => void) | undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let releaseSecond: (() => void) | undefined;
    const secondGate = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });

    const sharedSuite = create((data: { email: string; bio: string }) => {
      test('email', 'Email is required', async () => {
        await (data.email === 'first@example.com' ? firstGate : secondGate);
        enforce(data.email).isNotBlank();
      });
      test('bio', 'Consider adding more detail', () => {
        warn();
        enforce(data.bio.length >= 20).isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-shared-suite-two-trees-warnings',
      imports: [FormField],

      template: `
        <input id="email-a" [formField]="formA.email" />
        <input id="bio-a" [formField]="formA.bio" />
        <input id="email-b" [formField]="formB.email" />
        <input id="bio-b" [formField]="formB.bio" />
      `,
    })
    class TestComponent {
      readonly modelA = signal({
        email: 'first@example.com',
        bio: 'a sufficiently long biography',
      });
      readonly formA = form(this.modelA, (path) => {
        validateVest(path, sharedSuite, { includeWarnings: true });
      });

      readonly modelB = signal({ email: '', bio: 'short' });
      readonly formB = form(this.modelB, (path) => {
        validateVest(path, sharedSuite, { includeWarnings: true });
      });
    }

    const { fixture } = await render(TestComponent);

    await vi.waitFor(() => {
      expect(fixture.componentInstance.formA.email().pending()).toBe(true);
      expect(fixture.componentInstance.formB.email().pending()).toBe(true);
    });

    releaseSecond?.();
    releaseFirst?.();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.formA.email().pending()).toBe(false);
    expect(fixture.componentInstance.formB.email().pending()).toBe(false);

    // formA: valid email, long bio -- no errors, no warnings.
    expect(fixture.componentInstance.formA.email().errors()).toHaveLength(0);
    expect(fixture.componentInstance.formA.bio().errors()).toHaveLength(0);

    // formB: blank email fails, short bio warns -- and neither leaks onto
    // formA's fields (asserted above) nor is missing/duplicated on formB's.
    const formBEmailErrors = fixture.componentInstance.formB.email().errors();
    expect(formBEmailErrors).toHaveLength(1);
    expect(formBEmailErrors[0]?.message).toBe('Email is required');

    const formBBioErrors = fixture.componentInstance.formB.bio().errors();
    expect(formBBioErrors).toHaveLength(1);
    expect(formBBioErrors[0]?.message).toBe('Consider adding more detail');
    expect(formBBioErrors[0]?.kind).toMatch(/^warn:vest:/u);
  });

  it('defers a sync Vest warning while an async blocking test is pending, then surfaces it together with the settled result', async () => {
    // Per the `includeWarnings` doc: "While the suite has pending async
    // tests, a sync warning is deferred (not yet surfaced) and re-emitted
    // together with the settled result once they finish." No existing spec
    // asserted this deferral-then-reemission contract directly.
    let releaseCheck: (() => void) | undefined;
    const checkGate = new Promise<void>((resolve) => {
      releaseCheck = resolve;
    });

    const suite = create((data: { email: string; bio: string }) => {
      test('email', 'Email availability check failed', async () => {
        await checkGate;
        enforce(data.email).isNotBlank();
      });
      test('bio', 'Consider adding more detail', () => {
        warn();
        enforce(data.bio.length >= 20).isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-warning-deferred-async',
      imports: [FormField],

      template: `
        <input id="email" [formField]="f.email" />
        <input id="bio" [formField]="f.bio" />
      `,
    })
    class TestComponent {
      // `email` is blank (fails once the async check settles); `bio` is
      // short enough to fail the sync warning test immediately.
      readonly model = signal({ email: '', bio: 'short' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite, { includeWarnings: true });
      });
    }

    const { fixture } = await render(TestComponent);

    // While the suite is still pending, the sync `bio` warning must NOT be
    // surfaced yet even though its own test body already completed —
    // `shouldDeferVestWarnings` withholds it until the whole run settles.
    await vi.waitFor(() => {
      expect(fixture.componentInstance.f.email().pending()).toBe(true);
    });
    expect(fixture.componentInstance.f.bio().errors()).toHaveLength(0);

    releaseCheck?.();
    await TestBed.inject(ApplicationRef).whenStable();

    // Once settled, the deferred warning and the blocking async error both
    // surface together.
    expect(fixture.componentInstance.f.email().pending()).toBe(false);
    const emailErrors = fixture.componentInstance.f.email().errors();
    expect(emailErrors).toHaveLength(1);
    expect(emailErrors[0]?.message).toBe('Email availability check failed');

    const bioErrors = fixture.componentInstance.f.bio().errors();
    expect(bioErrors).toHaveLength(1);
    expect(bioErrors[0]?.message).toBe('Consider adding more detail');
    expect(bioErrors[0]?.kind).toMatch(/^warn:vest:/u);
  });

  it('surfaces a warn-only Vest warning even when a sibling blocking Angular validator keeps async from ever scheduling', async () => {
    // Issue #325: `shouldDeferVestWarnings` used to gate purely on
    // `initialResult.isPending()`. That protects a registration's OWN
    // blocking async Vest error from being masked by its OWN sync warning --
    // but `validateVestWarnings` maps no errors at all (`includeErrors:
    // false`), so it has nothing to protect. Deferring anyway is unsafe:
    // Angular's `validateAsync` only schedules once the WHOLE bound subtree
    // is sync-valid, so a completely unrelated blocking validator on a
    // sibling field (here, `required()` on `username`) can keep async from
    // ever running -- starving a deferred warning forever. Gating deferral on
    // `includeErrors` means a warning-only registration never defers in the
    // first place, so it cannot be starved this way.
    const suite = create((data: { email: string; bio: string }) => {
      test('email', 'Email availability check failed', async () => {
        // Never resolves: keeps the suite's own `isPending()` true for the
        // lifetime of the test, so a pre-fix adapter would defer forever.
        await new Promise<void>(() => {});
      });
      test('bio', 'Consider adding more detail', () => {
        warn();
        enforce(data.bio.length >= 20).isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-warning-only-not-starved',
      imports: [FormField],

      template: `
        <input id="username" [formField]="f.username" />
        <input id="bio" [formField]="f.bio" />
      `,
    })
    class TestComponent {
      // `username` is blank, so `required()` keeps the WHOLE bound subtree
      // (the form root) sync-invalid forever -- `validateAsync` for the Vest
      // registration below never schedules.
      readonly model = signal({ username: '', email: '', bio: 'short' });
      readonly f = form(this.model, (path) => {
        required(path.username);
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f().valid()).toBe(false);
    const bioErrors = fixture.componentInstance.f.bio().errors();
    expect(bioErrors).toHaveLength(1);
    expect(bioErrors[0]?.message).toBe('Consider adding more detail');
    expect(bioErrors[0]?.kind).toMatch(/^warn:vest:/u);
  });

  // ADR-0008: a Vest registration's bound path value IS the suite input.
  // `focusCurrentField` and field-scoped registration are deleted (the shape
  // that made this bug possible in the first place); the coverage below
  // proves the replacement contract instead.
  describe('the bound path value is the suite input (ADR-0008)', () => {
    it('rejects a model-scoped suite bound to a field path at compile time', () => {
      // Reproduces the exact shape #287 reported: a suite authored for the
      // whole model, bound to a single string field. `data.email` on a bare
      // `string` is always `undefined`, so this pattern is not merely bad
      // style — it is a runtime footgun the type system must reject.
      interface SignupModel {
        email: string;
        password: string;
      }
      const suite = create((data: SignupModel) => {
        test('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
      });

      const signupForm = TestBed.runInInjectionContext(() => {
        return form(
          signal<SignupModel>({ email: '', password: '' }),
          (path) => {
            // @ts-expect-error -- `suite`'s input type is `SignupModel`;
            // `path.email`'s value type is `string`. A registration's bound
            // path value must be the suite input (ADR-0008): the mismatch is
            // now a compile error, not silent wrong behavior at runtime.
            validateVest(path.email, suite);
          },
        );
      });

      // This test's real assertion is the `@ts-expect-error` above, verified
      // by the toolkit spec typecheck; this confirms the (suppressed) type
      // error didn't stop the field tree from being constructed.
      expect(signupForm).toBeDefined();
    });

    it('does not carry a permanent blocking error for a valid value (regression for the original #287 bug)', async () => {
      // The exact reproduction from the issue: a model-scoped suite, a valid
      // value set after mount. Bound to the field (the old documented
      // pattern), `data.email` read `undefined` forever and the field never
      // became valid. Bound to the root (the only supported shape now), a
      // valid value must clear the error.
      const suite = create((data: { email: string; password: string }) => {
        test('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
      });

      @Component({
        selector: 'ngx-test-vest-no-permanent-error',
        imports: [FormField],

        template: `<input [formField]="f.email" />`,
      })
      class TestComponent {
        readonly model = signal({ email: '', password: '' });
        readonly f = form(this.model, (path) => {
          validateVest(path, suite);
        });
      }

      const { fixture } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();
      expect(fixture.componentInstance.f.email().errors()).toHaveLength(1);

      fixture.componentInstance.model.set({
        email: 'ada@example.com',
        password: 'hunter2hunter2',
      });
      await TestBed.inject(ApplicationRef).whenStable();

      // A valid value must not carry a permanent blocking error.
      expect(fixture.componentInstance.f.email().errors()).toHaveLength(0);
    });

    it('binds a suite authored for a subtree to that subtree path and attaches errors to the right children', async () => {
      // Subtree binding stays legal and correct when the suite is authored
      // for that subtree's value — the capability ADR-0008 keeps. What was
      // deleted is only the MISMATCH (a model-scoped suite on a narrower
      // path), not subtree binding itself.
      interface Address {
        city: string;
        zip: string;
      }
      const addressSuite = create((addr: Address) => {
        test('city', 'City is required', () => {
          enforce(addr.city).isNotBlank();
        });
      });

      @Component({
        selector: 'ngx-test-vest-subtree-binding',
        imports: [FormField],

        template: `
          <input id="city" [formField]="f.address.city" />
          <input id="zip" [formField]="f.address.zip" />
        `,
      })
      class TestComponent {
        readonly model = signal({ address: { city: '', zip: '' } });
        readonly f = form(this.model, (path) => {
          validateVest(path.address, addressSuite);
        });
      }

      const { fixture } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      // The error attaches to the child field the Vest test named...
      const cityErrors = fixture.componentInstance.f.address.city().errors();
      expect(cityErrors).toHaveLength(1);
      expect(cityErrors[0]?.message).toBe('City is required');

      // ...not to its sibling...
      expect(fixture.componentInstance.f.address.zip().errors()).toHaveLength(
        0,
      );

      // ...and not to the bound `address` group itself.
      expect(fixture.componentInstance.f.address().errors()).toHaveLength(0);
    });
  });
});

describe('an `only` focus resolving to "focus nothing"', () => {
  // Empirically verified against vest@6.3.2: `suite.only(false)` and
  // `suite.only([])` both run the WHOLE suite — Vest treats an empty/falsy
  // exclusion list as "no filter", identically to an unfocused run. Mapping
  // `false` (the toolkit's own "focus nothing" sentinel) to either of those
  // would silently do the OPPOSITE of what an `only` selector asked for, so
  // the adapter throws instead of guessing. `[]` (an empty field-name list
  // from a selector) is the same request and must fail identically — see
  // the PR #303 review that introduced this coverage.
  const fieldTreeFor = (value: { email: string }) =>
    TestBed.runInInjectionContext(() => form(signal(value), () => {}));

  it("does not mistake an empty field-name list for a cached run of the field named ''", () => {
    // `focus.join(...)` on `[]` is `''`, the same text as a field literally
    // named `''`. With one cache key, the `[]` request below would reuse the
    // run cached for `''` instead of throwing.
    const adapter = createVestAdapter();
    let runCount = 0;
    const baseSuite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });
    // No `only`, so a string focus takes the legacy `run(value, fieldName)` path.
    const suite: VestRunnableSuite<{ email: string }> = {
      run(value: { email: string }, _fieldName?: string) {
        runCount += 1;
        return baseSuite.run(value);
      },
    };
    const fieldTree = fieldTreeFor({ email: '' });
    const value = { email: '' };

    expect(() =>
      adapter.runVestSuite({ suite, fieldTree, value, focus: '' }),
    ).not.toThrow();
    expect(runCount).toBe(1);

    expect(() =>
      adapter.runVestSuite({ suite, fieldTree, value, focus: [] }),
    ).toThrow(/focus nothing/iu);
    expect(() =>
      adapter.runVestSuite({ suite, fieldTree, value, focus: false }),
    ).toThrow(/focus nothing/iu);
    expect(runCount).toBe(1);
  });
});

// Issue #292: Vest 6.3.2 propagates a field-name union `F` through a suite
// declared with `create<{ fields: 'email' | 'password' }>(…)` (or a schema).
// Before this, the adapter widened every Vest field name crossing its
// interface to plain `string`, so a mistyped `only` focus name compiled and
// silently ran zero tests (the field validated clean instead of erroring).
// `F` defaults to `string` so an untyped suite is unaffected, and is always
// inferred from the `suite` argument — no call site writes a type argument.
describe('the typed field-name union narrows `only` (issue #292)', () => {
  interface SignupModel {
    email: string;
    password: string;
  }

  function typedSignupSuite() {
    return create<{ fields: 'email' | 'password' }>(
      (data: SignupModel, field?: string) => {
        only(field);
        test('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
        test('password', 'Password is required', () => {
          enforce(data.password).isNotBlank();
        });
      },
    );
  }

  it("accepts a focus name inside a typed suite's own `fields` union", () => {
    const suite = typedSignupSuite();

    const typedForm = TestBed.runInInjectionContext(() => {
      return form(signal<SignupModel>({ email: '', password: '' }), (path) => {
        // Valid per `suite`'s own `'email' | 'password'` union — no
        // `@ts-expect-error` needed.
        validateVest(path, suite, { only: () => 'email' });
      });
    });

    expect(typedForm).toBeDefined();
  });

  it("rejects a focus name outside a typed suite's `fields` union at compile time", () => {
    const suite = typedSignupSuite();

    const typedForm = TestBed.runInInjectionContext(() => {
      return form(signal<SignupModel>({ email: '', password: '' }), (path) => {
        validateVest(path, suite, {
          // @ts-expect-error -- `suite`'s field-name union is
          // `'email' | 'password'`; `'emial'` is not a member. Previously
          // this widened to `string` and compiled, letting a focused run
          // on a name no test is registered under silently run zero tests.
          only: () => 'emial',
        });
      });
    });

    // This test's real assertion is the `@ts-expect-error` above, verified
    // by the toolkit spec typecheck; this confirms the (suppressed) type
    // error didn't stop the field tree from being constructed.
    expect(typedForm).toBeDefined();
  });

  it('still accepts any string focus name for an untyped suite (no breakage)', () => {
    // No `create<{ fields: … }>` and no schema: `F` defaults to `string`.
    const suite = create((data: SignupModel, field?: string) => {
      only(field);
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    const untypedForm = TestBed.runInInjectionContext(() => {
      return form(signal<SignupModel>({ email: '', password: '' }), (path) => {
        // No compile error: an untyped suite still accepts any string.
        validateVest(path, suite, { only: () => 'anything-goes' });
      });
    });

    expect(untypedForm).toBeDefined();
  });

  // `expectTypeOf` assertions are compile-time documentation of the
  // {@link VestOnlyFieldSelector} / {@link VestFieldExclusion} contract
  // itself, independent of any one call site.
  it('narrows VestOnlyFieldSelector and VestFieldExclusion at the type level', () => {
    type TypedSelector = VestOnlyFieldSelector<
      SignupModel,
      'email' | 'password'
    >;
    expectTypeOf<ReturnType<TypedSelector>>().toEqualTypeOf<
      VestFieldExclusion<'email' | 'password'>
    >();

    type UntypedSelector = VestOnlyFieldSelector<SignupModel>;
    expectTypeOf<
      ReturnType<UntypedSelector>
    >().toEqualTypeOf<VestFieldExclusion>();
  });
});

describe('suite state across mounts', () => {
  // A module-scope suite keeps the result of the last run per field. A focused
  // run skips the other fields, so their old result stays in `suite.get()`.
  // Without the reset on destroy, the next form shows that stale error.
  function mount(suite: ReturnType<typeof focusableSuite>, field: string) {
    @Component({
      selector: 'ngx-test-vest-mount',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '', username: '' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite, { only: () => field });
      });
    }
    return render(TestComponent);
  }
  function focusableSuite() {
    return create(
      (data: { email: string; username: string }, field?: string) => {
        only(field);
        test('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
        test('username', 'Username is required', () => {
          enforce(data.username).isNotBlank();
        });
      },
    );
  }

  it("does not show the previous mount's error for a field the new mount never validated", async () => {
    const suite = focusableSuite();

    const first = await mount(suite, 'email');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(first.fixture.componentInstance.f.email().errors()).toHaveLength(1);
    first.fixture.destroy();
    TestBed.resetTestingModule();

    const second = await mount(suite, 'username');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(second.fixture.componentInstance.f.username().errors()).toHaveLength(
      1,
    );
    expect(second.fixture.componentInstance.f.email().errors()).toHaveLength(0);
  });

  it('keeps that error when resetOnDestroy is false', async () => {
    const suite = focusableSuite();
    const mountKeeping = (field: string) => {
      @Component({
        selector: 'ngx-test-vest-mount-keep',
        imports: [FormField],
        template: `<input [formField]="f.email" />`,
      })
      class TestComponent {
        readonly model = signal({ email: '', username: '' });
        readonly f = form(this.model, (path) => {
          validateVest(path, suite, {
            only: () => field,
            resetOnDestroy: false,
          });
        });
      }
      return render(TestComponent);
    };

    const first = await mountKeeping('email');
    await TestBed.inject(ApplicationRef).whenStable();
    first.fixture.destroy();
    TestBed.resetTestingModule();

    const second = await mountKeeping('username');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(second.fixture.componentInstance.f.email().errors()).toHaveLength(1);
  });
});

describe('option defaults and focus tracking', () => {
  it('leaves warn() results out by default, so a warning-only field stays valid', async () => {
    const suite = create((data: { password: string }) => {
      test('password', 'Consider using 12+ characters', () => {
        warn();
        enforce(data.password.length >= 12).isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-warning-default-off',
      imports: [FormField],
      template: `<input [formField]="f.password" />`,
    })
    class TestComponent {
      readonly model = signal({ password: 'short' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f.password().errors()).toHaveLength(0);
    expect(fixture.componentInstance.f().valid()).toBe(true);
  });

  it('validateVestWarnings leaves a blocking failure out', async () => {
    const suite = create((data: { email: string }) => {
      test('email', 'Email is required', () => {
        enforce(data.email).isNotBlank();
      });
    });

    @Component({
      selector: 'ngx-test-vest-warnings-only-no-errors',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(fixture.componentInstance.f.email().errors()).toHaveLength(0);
    expect(fixture.componentInstance.f().valid()).toBe(true);
  });

  it('follows an only selector that reads a signal', async () => {
    const suite = create(
      (data: { email: string; username: string }, field?: string) => {
        only(field);
        test('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
        test('username', 'Username is required', () => {
          enforce(data.username).isNotBlank();
        });
      },
    );
    const activeField = signal<'email' | 'username'>('email');

    @Component({
      selector: 'ngx-test-vest-only-signal',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '', username: '' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite, { only: () => activeField() });
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();
    const { f } = fixture.componentInstance;

    expect(f.email().errors()).toHaveLength(1);
    expect(f.username().errors()).toHaveLength(0);

    activeField.set('username');
    await TestBed.inject(ApplicationRef).whenStable();

    expect(
      f
        .username()
        .errors()
        .map((error) => error.message),
    ).toEqual(['Username is required']);
  });

  it('hands the only selector the field context of the bound path', async () => {
    const suite = create(
      (
        data: { email: string; username: string; focus: string },
        field?: string,
      ) => {
        only(field);
        test('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
        test('username', 'Username is required', () => {
          enforce(data.username).isNotBlank();
        });
      },
    );

    @Component({
      selector: 'ngx-test-vest-only-context',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: '', username: '', focus: 'email' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite, { only: (ctx) => ctx.value().focus });
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();
    const { f, model } = fixture.componentInstance;

    expect(f.email().errors()).toHaveLength(1);
    expect(f.username().errors()).toHaveLength(0);

    model.update((value) => ({ ...value, focus: 'username' }));
    await TestBed.inject(ApplicationRef).whenStable();

    expect(f.username().errors()).toHaveLength(1);
  });

  it('shows only the result of the newest value when an older async run is still pending', async () => {
    const gates = new Map<string, () => void>();
    const suite = create((data: { username: string }) => {
      test('username', 'Username is taken', async () => {
        const { username } = data;
        await new Promise<void>((resolve) => {
          gates.set(username, resolve);
        });
        enforce(username).notEquals('admin');
      });
    });

    @Component({
      selector: 'ngx-test-vest-newer-value',
      imports: [FormField],
      template: `<input [formField]="f.username" />`,
    })
    class TestComponent {
      readonly model = signal({ username: 'admin' });
      readonly f = form(this.model, (path) => {
        validateVest(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f, model } = fixture.componentInstance;
    await vi.waitFor(() => {
      expect(gates.has('admin')).toBe(true);
    });
    expect(f.username().pending()).toBe(true);

    // A newer value arrives while the lookup for 'admin' is still running.
    model.set({ username: 'ada' });
    await vi.waitFor(() => {
      expect(gates.has('ada')).toBe(true);
    });

    gates.get('ada')?.();
    gates.get('admin')?.();
    await TestBed.inject(ApplicationRef).whenStable();

    expect(f.username().pending()).toBe(false);
    expect(f.username().errors()).toHaveLength(0);
  });
});

describe('async Vest registrations', () => {
  interface Model {
    email: string;
    bio: string;
  }

  const messages = (errors: readonly { message?: string }[]) =>
    errors.map((error) => error.message);

  const nextMacrotask = () =>
    new Promise<void>((resolve) => {
      setTimeout(resolve);
    });

  const flushMicrotasks = async () => {
    for (let turn = 0; turn < 20; turn += 1) {
      await Promise.resolve();
    }
  };

  const spyOnUnhandledRejections = () => {
    const unhandled = vi.fn<() => void>();
    process.on('unhandledRejection', unhandled);
    // This also runs when an assertion fails.
    onTestFinished(() => {
      process.off('unhandledRejection', unhandled);
    });
    return unhandled;
  };

  /**
   * One async `warn()` test on `email` and one sync `warn()` test on `bio`.
   * The async test waits until the spec releases the gate for its email value.
   */
  function gatedSuite() {
    const gates = new Map<string, () => void>();
    const suite = create((data: Model) => {
      test('email', 'Async warning', async () => {
        warn();
        const { email } = data;
        await new Promise<void>((resolve) => {
          gates.set(email, resolve);
        });
        enforce(email).notEquals('admin');
      });
      test('bio', 'Sync warning', () => {
        warn();
        enforce(data.bio.length >= 5).isTruthy();
      });
    });
    const waitForRun = (email: string) =>
      vi.waitFor(() => {
        expect(gates.has(email)).toBe(true);
      });

    return { suite, gates, waitForRun };
  }

  /**
   * Hand-rolled, so that an older run can settle on its own while a newer one is
   * pending. A real suite reports both only when the last one ends.
   */
  function releasableSuite(syncWarnings: Record<string, string[]>) {
    const release = new Map<string, () => void>();
    const suite: VestRunnableSuite<Model> = {
      run: ({ email }) => {
        const settled: VestResultLike = {
          isPending: () => false,
          getErrors: createMessageSelector({}),
          getWarnings: createMessageSelector({
            ...syncWarnings,
            email: [`Warning for ${email}`],
          }),
        };
        const run = new Promise<VestResultLike>((resolve) => {
          release.set(email, () => {
            resolve(settled);
          });
        });
        return Object.assign(run, {
          isPending: () => true,
          getErrors: () => ({}),
          getWarnings: () => syncWarnings,
        });
      },
    };

    return { suite, release };
  }

  it('shows the async warning while another field has a sync warning', async () => {
    const suite = create((data: Model) => {
      test('email', 'Async warning', async () => {
        warn();
        await Promise.resolve();
        enforce(data.email).isNotBlank();
      });
      test('bio', 'Sync warning', () => {
        warn();
        enforce(data.bio.length >= 5).isTruthy();
      });
    });

    @Component({
      selector: 'ngx-test-vest-warnings-sync-and-async',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: '', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;

    await vi.waitFor(() => {
      expect(messages(f.email().errors())).toEqual(['Async warning']);
    });
    expect(messages(f.bio().errors())).toEqual(['Sync warning']);
    expect(f.email().errors()[0]?.kind).toMatch(/^warn:vest:/u);
  });

  it('shows the sync warning at once and the async warning after a blocked subtree settles', async () => {
    const { suite, gates, waitForRun } = gatedSuite();

    @Component({
      selector: 'ngx-test-vest-warnings-blocked-subtree',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: 'admin', bio: 'x', username: '' });
      readonly f = form(this.model, (path) => {
        required(path.username, { message: 'Username is required' });
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;
    expect(messages(f.bio().errors())).toEqual(['Sync warning']);
    await waitForRun('admin');

    expect(messages(f.bio().errors())).toEqual(['Sync warning']);
    expect(f.email().errors()).toHaveLength(0);

    gates.get('admin')?.();
    await vi.waitFor(() => {
      expect(messages(f.email().errors())).toEqual(['Async warning']);
    });
    expect(messages(f.bio().errors())).toEqual(['Sync warning']);
    expect(messages(f.username().errors())).toEqual(['Username is required']);
  });

  it("keeps another validator's blocking async error when the async warning arrives", async () => {
    // Angular drops the result of `validateAsync` when its field gets a sync
    // error. An async warning published as a sync error would therefore hide
    // the blocking error and let warning-aware submission through.
    const { suite, gates, waitForRun } = gatedSuite();

    @Component({
      selector: 'ngx-test-vest-warnings-keep-blocking-async',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: 'admin', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateAsync(path.email, {
          params: ({ value }) => value(),
          factory: (email) =>
            resource({
              params: email,
              loader: () => Promise.resolve('taken'),
            }),
          onSuccess: () => ({ kind: 'taken', message: 'Email is taken' }),
          onError: () => undefined,
        });
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;
    await waitForRun('admin');
    await vi.waitFor(() => {
      expect(messages(f.email().errors())).toEqual(['Email is taken']);
    });

    gates.get('admin')?.();
    await vi.waitFor(() => {
      expect(new Set(messages(f.email().errors()))).toEqual(
        new Set(['Async warning', 'Email is taken']),
      );
    });
  });

  it('stays pending while only async warnings are outstanding', async () => {
    const { suite, gates, waitForRun } = gatedSuite();

    @Component({
      selector: 'ngx-test-vest-warnings-pending',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: 'admin', bio: 'long enough' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;
    await waitForRun('admin');
    expect(f().pending()).toBe(true);
    let isStable = false;
    const stable = TestBed.inject(ApplicationRef)
      .whenStable()
      .then(() => {
        isStable = true;
        return undefined;
      });
    await nextMacrotask();
    expect(isStable).toBe(false);

    gates.get('admin')?.();
    await stable;

    expect(f().pending()).toBe(false);
    expect(messages(f.email().errors())).toEqual(['Async warning']);
  });

  it('drops the async warning of an older value', async () => {
    const { suite, release } = releasableSuite({ bio: ['Sync warning'] });

    @Component({
      selector: 'ngx-test-vest-warnings-stale',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: 'old', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f, model } = fixture.componentInstance;

    model.set({ email: 'new', bio: 'x' });
    await TestBed.inject(ApplicationRef).whenStable();
    release.get('old')?.();
    await nextMacrotask();
    expect(f.email().errors()).toHaveLength(0);
    expect(messages(f.bio().errors())).toEqual(['Sync warning']);

    release.get('new')?.();
    await vi.waitFor(() => {
      expect(messages(f.email().errors())).toEqual(['Warning for new']);
    });

    // A settled warning disappears as soon as the value changes.
    model.set({ email: 'newest', bio: 'x' });
    expect(f.email().errors()).toHaveLength(0);
    expect(messages(f.bio().errors())).toEqual(['Sync warning']);
  });

  it.each([
    { subtree: 'a sync warning', syncWarnings: { bio: ['Sync warning'] } },
    { subtree: 'no sync warning', syncWarnings: {} },
  ])(
    'drops an older run that settles before effects see the new value, with $subtree',
    async ({ syncWarnings }) => {
      const { suite, release } = releasableSuite(syncWarnings);

      @Component({
        selector: 'ngx-test-vest-warnings-stale-before-flush',
        imports: [FormField],
        template: `<input [formField]="f.email" />`,
      })
      class TestComponent {
        readonly model = signal<Model>({ email: 'old', bio: 'x' });
        readonly f = form(this.model, (path) => {
          validateVestWarnings(path, suite);
        });
      }

      const { fixture } = await render(TestComponent);
      const { f, model } = fixture.componentInstance;

      model.set({ email: 'new', bio: 'x' });
      release.get('old')?.();
      // Angular flushes effects in a macrotask, so only promises run here.
      await flushMicrotasks();
      expect(f.email().errors()).toHaveLength(0);

      release.get('new')?.();
      await TestBed.inject(ApplicationRef).whenStable();
      await vi.waitFor(() => {
        expect(messages(f.email().errors())).toEqual(['Warning for new']);
      });
      expect(f().pending()).toBe(false);
    },
  );

  it.each([
    { from: 'admin', to: 'other', expected: [] },
    { from: 'other', to: 'admin', expected: ['Async warning'] },
  ])(
    'shows only the result for "$to" when a create() suite still runs for "$from"',
    async ({ from, to, expected }) => {
      const { suite, gates, waitForRun } = gatedSuite();

      @Component({
        selector: 'ngx-test-vest-warnings-stale-real-suite',
        imports: [FormField],
        template: `<input [formField]="f.email" />`,
      })
      class TestComponent {
        readonly model = signal<Model>({ email: from, bio: 'long enough' });
        readonly f = form(this.model, (path) => {
          validateVestWarnings(path, suite);
        });
      }

      const { fixture } = await render(TestComponent);
      const { f, model } = fixture.componentInstance;
      await waitForRun(from);

      model.set({ email: to, bio: 'long enough' });
      TestBed.tick();
      await waitForRun(to);
      gates.get(from)?.();
      await nextMacrotask();
      expect(f.email().errors()).toHaveLength(0);
      expect(f().pending()).toBe(true);

      gates.get(to)?.();
      await TestBed.inject(ApplicationRef).whenStable();
      expect(messages(f.email().errors())).toEqual(expected);
      expect(f().pending()).toBe(false);
    },
  );

  it('does not log an older run that rejects before effects see the new value', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const reject = new Map<string, () => void>();
    const suite: VestRunnableSuite<Model> = {
      run: ({ email }) => {
        const run = Promise.withResolvers<VestResultLike>();
        reject.set(email, () => {
          run.reject(new Error(`failure for ${email}`));
        });
        return Object.assign(run.promise, {
          isPending: () => true,
          getErrors: () => ({}),
          getWarnings: () => ({}),
        });
      },
    };

    @Component({
      selector: 'ngx-test-vest-warnings-stale-rejection',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: 'old', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f, model } = fixture.componentInstance;

    model.set({ email: 'new', bio: 'x' });
    reject.get('old')?.();
    await flushMicrotasks();
    expect(f().pending()).toBe(true);
    TestBed.tick();
    expect(consoleError).not.toHaveBeenCalled();

    reject.get('new')?.();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Vest async validation failed'),
      new Error('failure for new'),
    );
    consoleError.mockRestore();
  });

  it('logs a rejected run once when the path is hidden and shown again', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const suite: VestRunnableSuite<Model> = {
      run: () =>
        Object.assign(Promise.reject(new Error('advice service is down')), {
          isPending: () => true,
          getErrors: () => ({}),
          getWarnings: () => ({}),
        }),
    };
    const isHidden = signal(false);

    @Component({
      selector: 'ngx-test-vest-warnings-rejected-hidden',
      template: '',
    })
    class TestComponent {
      readonly model = signal<Model>({ email: '', bio: 'x' });
      readonly f = form(this.model, (path) => {
        hidden(path, { when: () => isHidden() });
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;
    const appRef = TestBed.inject(ApplicationRef);
    expect(f().errors()).toHaveLength(0);
    await appRef.whenStable();
    expect(consoleError).toHaveBeenCalledOnce();

    isHidden.set(true);
    await appRef.whenStable();
    isHidden.set(false);
    expect(f().pending()).toBe(false);
    await appRef.whenStable();
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });

  it('logs a rejected run, keeps the sync warning and adds no error', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const failure = new Error('advice service is down');
    const suite: VestRunnableSuite<Model> = {
      run: () =>
        Object.assign(Promise.reject(failure), {
          isPending: () => true,
          getErrors: () => ({}),
          getWarnings: () => ({ bio: ['Sync warning'] }),
        }),
    };

    @Component({
      selector: 'ngx-test-vest-warnings-rejected',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: '', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    await nextMacrotask();
    const { f } = fixture.componentInstance;

    expect(messages(f().errorSummary())).toEqual(['Sync warning']);
    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Vest async validation failed'),
      failure,
    );
    consoleError.mockRestore();
  });

  it.each([
    { subtree: 'a sync warning', syncWarnings: { bio: ['Sync warning'] } },
    { subtree: 'no sync warning', syncWarnings: {} },
  ])(
    'ignores a run that settles after a form with $subtree is destroyed',
    async ({ syncWarnings }) => {
      // This suite has no `reset`, so its result keeps the warning.
      const { suite, release } = releasableSuite(syncWarnings);

      @Component({
        selector: 'ngx-test-vest-warnings-destroyed',
        imports: [FormField],
        template: `<input [formField]="f.email" />`,
      })
      class TestComponent {
        readonly model = signal<Model>({ email: 'admin', bio: 'x' });
        readonly f = form(this.model, (path) => {
          validateVestWarnings(path, suite);
        });
      }

      const { fixture } = await render(TestComponent);
      const { f } = fixture.componentInstance;

      fixture.destroy();
      // The pending run must not keep the application unstable.
      await TestBed.inject(ApplicationRef).whenStable();
      expect(f().pending()).toBe(false);

      release.get('admin')?.();
      await nextMacrotask();
      expect(f.email().errors()).toHaveLength(0);
    },
  );

  it('clears blocking validation when the form injector is destroyed', async () => {
    const { suite, release } = releasableSuite({});
    const scope = createEnvironmentInjector(
      [],
      TestBed.inject(EnvironmentInjector),
    );
    const f = runInInjectionContext(scope.get(Injector), () =>
      form(signal<Model>({ email: 'admin', bio: 'x' }), (path) => {
        validateVest(path, suite);
      }),
    );
    expect(f().errors()).toHaveLength(0);
    TestBed.tick();
    expect(f().pending()).toBe(true);
    scope.destroy();
    expect(f().pending()).toBe(false);
    await TestBed.inject(ApplicationRef).whenStable();
    release.get('admin')?.();
  });

  it.each([
    { name: 'validateVest', validate: validateVest },
    { name: 'validateVestWarnings', validate: validateVestWarnings },
  ])('releases abandoned subscriptions for $name', ({ validate }) => {
    const { suite } = releasableSuite({});
    const unsubscribe = vi.fn();
    suite.subscribe = vi.fn(() => unsubscribe);
    suite.get = () => ({
      isPending: () => true,
      getErrors: createMessageSelector({}),
      getWarnings: createMessageSelector({}),
    });
    const scope = createEnvironmentInjector(
      [],
      TestBed.inject(EnvironmentInjector),
    );
    const model = signal<Model>({ email: 'one', bio: 'x' });
    const f = runInInjectionContext(scope.get(Injector), () =>
      form(model, (path) => {
        validate(path, suite, { resetOnDestroy: false });
      }),
    );
    for (const email of ['one', 'two', 'three']) {
      model.set({ email, bio: 'x' });
      expect(f().pending()).toBe(true);
      TestBed.tick();
    }
    expect(suite.subscribe).toHaveBeenCalled();
    scope.destroy();
    expect(unsubscribe).toHaveBeenCalledTimes(
      vi.mocked(suite.subscribe).mock.calls.length,
    );
  });

  it('skips a destroyed form in the queue without cancelling a live form', async () => {
    const { suite, gates, waitForRun } = gatedSuite();
    const mount = (email: string) => {
      const scope = createEnvironmentInjector(
        [],
        TestBed.inject(EnvironmentInjector),
      );
      const f = runInInjectionContext(scope.get(Injector), () =>
        form(signal<Model>({ email, bio: 'long enough' }), (path) => {
          validateVest(path, suite, { resetOnDestroy: false });
        }),
      );
      expect(f().pending()).toBe(true);
      TestBed.tick();
      return { scope, f };
    };
    const first = mount('first');
    await waitForRun('first');
    const abandoned = mount('abandoned');
    const last = mount('last');
    abandoned.scope.destroy();
    expect(first.f().pending()).toBe(true);
    gates.get('first')?.();
    await waitForRun('last');
    expect(gates.has('abandoned')).toBe(false);
    gates.get('last')?.();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(last.f().pending()).toBe(false);
    first.scope.destroy();
    last.scope.destroy();
  });

  it('logs a rejected blocking run once across hide and show', async () => {
    const logged = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const suite: VestRunnableSuite<Model> = {
      run: vi.fn(() => Promise.reject(new Error('Unavailable'))),
    };
    const hide = signal(false);
    const f = TestBed.runInInjectionContext(() =>
      form(signal<Model>({ email: 'one', bio: 'x' }), (path) => {
        hidden(path, { when: () => hide() });
        validateVest(path, suite);
      }),
    );
    const app = TestBed.inject(ApplicationRef);
    expect(f().errors()).toHaveLength(0);
    await app.whenStable();
    expect(f().errors()).toHaveLength(1);
    expect(logged).toHaveBeenCalledOnce();
    hide.set(true);
    expect(f().errors()).toHaveLength(0);
    await app.whenStable();
    hide.set(false);
    await app.whenStable();
    expect(f().errors()).toHaveLength(1);
    expect(suite.run).toHaveBeenCalledOnce();
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
  });

  it('stops waiting when the environment injector of the form is destroyed', async () => {
    const { suite, release } = releasableSuite({});
    const scope = createEnvironmentInjector(
      [],
      TestBed.inject(EnvironmentInjector),
    );
    const f = runInInjectionContext(scope.get(Injector), () =>
      form(signal<Model>({ email: 'admin', bio: 'x' }), (path) => {
        validateVestWarnings(path, suite);
      }),
    );
    const appRef = TestBed.inject(ApplicationRef);
    expect(f.email().errors()).toHaveLength(0);
    appRef.tick();
    expect(f().pending()).toBe(true);

    scope.destroy();
    await appRef.whenStable();
    expect(f().pending()).toBe(false);

    release.get('admin')?.();
    await nextMacrotask();
    expect(f.email().errors()).toHaveLength(0);
  });

  it('allows a field that first appears after the form is destroyed', async () => {
    const { suite } = releasableSuite({});

    @Component({
      selector: 'ngx-test-vest-warnings-late-item',
      template: '',
    })
    class TestComponent {
      readonly model = signal<{ items: Model[] }>({ items: [] });
      readonly f = form(this.model, (path) => {
        applyEach(path.items, (item) => {
          validateVestWarnings(item, suite);
        });
      });
    }

    const { fixture } = await render(TestComponent);
    const { f, model } = fixture.componentInstance;

    fixture.destroy();
    model.set({ items: [{ email: 'late', bio: 'x' }] });
    expect(f().errorSummary()).toHaveLength(0);
    expect(f().pending()).toBe(false);
  });

  it('allows a field that first appears after the environment injector of the form is destroyed', () => {
    const { suite } = releasableSuite({});
    const scope = createEnvironmentInjector(
      [],
      TestBed.inject(EnvironmentInjector),
    );
    const model = signal<{ items: Model[] }>({ items: [] });
    const f = runInInjectionContext(scope.get(Injector), () =>
      form(model, (path) => {
        applyEach(path.items, (item) => {
          validateVestWarnings(item, suite);
        });
      }),
    );

    scope.destroy();
    model.set({ items: [{ email: 'late', bio: 'x' }] });
    expect(f().errorSummary()).toHaveLength(0);
    expect(f().pending()).toBe(false);
  });

  it('keeps the async warning when a sync error goes away without a new value', async () => {
    const { suite, release } = releasableSuite({});
    const isUsernameRequired = signal(true);

    @Component({
      selector: 'ngx-test-vest-warnings-unblocked-subtree',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal({ email: 'admin', bio: 'x', username: '' });
      readonly f = form(this.model, (path) => {
        required(path.username, { when: () => isUsernameRequired() });
        validateVestWarnings(path, suite);
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;
    release.get('admin')?.();
    await vi.waitFor(() => {
      expect(messages(f.email().errors())).toEqual(['Warning for admin']);
    });

    isUsernameRequired.set(false);
    expect(f.username().errors()).toHaveLength(0);
    expect(messages(f.email().errors())).toEqual(['Warning for admin']);
    expect(f().pending()).toBe(false);
  });

  it('subscribes to a run as often as validateVest', async () => {
    const countSubscriptions = async (validate: typeof validateVest) => {
      const { suite, gates, waitForRun } = gatedSuite();
      const subscribe = vi.spyOn(suite, 'subscribe');

      const f = TestBed.runInInjectionContext(() =>
        form(signal<Model>({ email: 'admin', bio: 'long enough' }), (path) => {
          validate(path, suite);
        }),
      );

      expect(f().errors()).toHaveLength(0);
      TestBed.tick();
      await waitForRun('admin');
      gates.get('admin')?.();
      await TestBed.inject(ApplicationRef).whenStable();
      return subscribe.mock.calls.length;
    };

    const expected = await countSubscriptions(validateVest);
    expect(expected).toBeGreaterThan(0);
    expect(await countSubscriptions(validateVestWarnings)).toBe(expected);
  });

  it('settles quietly when its array item is removed first', async () => {
    const unhandled = spyOnUnhandledRejections();
    const { suite, release } = releasableSuite({});

    @Component({
      selector: 'ngx-test-vest-warnings-removed-item',
      template: '',
    })
    class TestComponent {
      readonly model = signal<{ items: Model[] }>({
        items: [
          { email: 'removed', bio: 'x' },
          { email: 'kept', bio: 'x' },
        ],
      });
      readonly f = form(this.model, (path) => {
        applyEach(path.items, (item) => {
          validateVestWarnings(item, suite);
        });
      });
    }

    const { fixture } = await render(TestComponent);
    const { f, model } = fixture.componentInstance;
    expect(f().errorSummary()).toHaveLength(0);
    TestBed.tick();

    model.update(({ items }) => ({ items: items.slice(1) }));
    release.get('removed')?.();
    await flushMicrotasks();
    await nextMacrotask();

    release.get('kept')?.();
    await vi.waitFor(() => {
      expect(messages(f().errorSummary())).toEqual(['Warning for kept']);
    });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('settles quietly while the suite throws for a newer value', async () => {
    const unhandled = spyOnUnhandledRejections();
    const { suite, release } = releasableSuite({});
    const selectFocus = signal<() => string | undefined>(() => undefined);

    @Component({
      selector: 'ngx-test-vest-warnings-broken-selector',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: 'admin', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite, {
          only: () => selectFocus()(),
        });
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;

    selectFocus.set(() => {
      throw new Error('broken selector');
    });
    release.get('admin')?.();
    await flushMicrotasks();
    // Recover before the effects run, so that only the settled run can fail.
    selectFocus.set(() => undefined);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(unhandled).not.toHaveBeenCalled();
    expect(messages(f.email().errors())).toEqual(['Warning for admin']);
  });

  it('logs a rejected run once when another async rule settles later', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const suite: VestRunnableSuite<Model> = {
      run: () =>
        Object.assign(Promise.reject(new Error('advice service is down')), {
          isPending: () => true,
          getErrors: () => ({}),
          getWarnings: () => ({}),
        }),
    };
    const gate = Promise.withResolvers<string>();

    @Component({
      selector: 'ngx-test-vest-warnings-rejected-once',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: '', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateVestWarnings(path, suite);
        validateAsync(path, {
          params: ({ value }) => value(),
          factory: (params) => resource({ params, loader: () => gate.promise }),
          onSuccess: (message) => ({ kind: 'other', message }),
          onError: () => undefined,
        });
      });
    }

    const { fixture } = await render(TestComponent);
    const { f } = fixture.componentInstance;
    await vi.waitFor(() => {
      expect(f().errors()).toHaveLength(0);
      expect(consoleError).toHaveBeenCalled();
    });

    gate.resolve('Other rule');
    await vi.waitFor(() => {
      expect(messages(f().errors())).toEqual(['Other rule']);
    });
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });

  type Skip = (path: SchemaPath<Model>, when: () => boolean) => void;
  const skips: { state: string; skip: Skip }[] = [
    {
      state: 'hidden',
      skip: (path, when) => {
        hidden(path, { when });
      },
    },
    {
      state: 'disabled',
      skip: (path, when) => {
        disabled(path, { when });
      },
    },
    {
      state: 'readonly',
      skip: (path, when) => {
        readonly(path, { when });
      },
    },
  ];

  it.each(skips)(
    'does not run the suite for a $state path',
    async ({ skip }) => {
      const run = vi.fn();
      const suite = create((data: Model) => {
        run();
        test('email', 'Async warning', async () => {
          warn();
          await Promise.resolve();
          enforce(data.email).isNotBlank();
        });
      });
      const isSkipped = signal(true);

      @Component({
        selector: 'ngx-test-vest-warnings-skipped',
        template: '',
      })
      class TestComponent {
        readonly model = signal<Model>({ email: '', bio: 'x' });
        readonly f = form(this.model, (path) => {
          skip(path, () => isSkipped());
          validateVestWarnings(path, suite);
        });
      }

      const { fixture } = await render(TestComponent);
      const { f } = fixture.componentInstance;
      await TestBed.inject(ApplicationRef).whenStable();
      expect(run).not.toHaveBeenCalled();

      isSkipped.set(false);
      await TestBed.inject(ApplicationRef).whenStable();
      expect(run).toHaveBeenCalledOnce();
      expect(messages(f.email().errors())).toEqual(['Async warning']);
    },
  );
});
