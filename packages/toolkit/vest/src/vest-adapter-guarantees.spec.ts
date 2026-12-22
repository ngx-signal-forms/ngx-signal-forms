import {
  ApplicationRef,
  Component,
  signal,
  type WritableSignal,
} from '@angular/core';
import {
  form,
  FormField,
  type ReadonlyFieldTree,
} from '@angular/forms/signals';
import { TestBed } from '@angular/core/testing';
import { render } from '@testing-library/angular';
import { create, enforce, test as vestTest } from 'vest';
import { assert, describe, expect, it, vi } from 'vitest';
import { validateVest } from './validate-vest';
import { createVestAdapter, sharedVestAdapter } from './vest-adapter';

/**
 * Covers exported-interface guarantees that the other specs do not reach: the
 * {@link sharedVestAdapter} wiring behind `validateVest`, the adapter-level
 * `resetOnDestroy` default, a multi-name `readonly string[]` focus and the
 * settlement of overlapping focused runs against a real Vest suite. See issue
 * #294. Cache, queue and `invalidate` behavior is asserted in
 * `vest-run-coordinator.spec.ts` and `vest-adapter.spec.ts`; kind formatting in
 * `vest-result-mapper.spec.ts`.
 *
 * Every test builds its own Vest suite instance, because the run coordinator's
 * caches are keyed by suite object identity. A test that only needs a
 * `ReadonlyFieldTree` identity builds one with `TestBed.runInInjectionContext(
 * () => form(...))`.
 */
describe('VestSuiteAdapter — exported-interface guarantees', () => {
  describe('sharedVestAdapter', () => {
    it('shares one suite execution between a validateVest registration and a direct sharedVestAdapter.runVestSuite call on the same (suite, fieldTree, value)', async () => {
      let runCount = 0;
      const baseSuite = create((data: { email: string }) => {
        vestTest('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
      });
      const suite = {
        ...baseSuite,
        run(value: { email: string }) {
          runCount += 1;
          return baseSuite.run(value);
        },
      };

      let f!: ReadonlyFieldTree<{ email: string }>;
      let model!: WritableSignal<{ email: string }>;

      @Component({
        selector: 'ngx-test-shared-adapter-singleton',
        imports: [FormField],

        template: `<input [formField]="f.email" />`,
      })
      class TestComponent {
        readonly model = signal({ email: '' });
        readonly f = form(this.model, (path) => {
          // Registered through the built-in validateVest(), which is wired
          // onto sharedVestAdapter -- not a private, factory-built adapter.
          validateVest(path, suite);
        });

        constructor() {
          f = this.f;
          model = this.model;
        }
      }

      await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();
      expect(runCount).toBe(1);

      // The README's headline guarantee: a manual sharedVestAdapter call for
      // the identical (suite, fieldTree, value) tuple reuses the SAME suite
      // execution validateVest already triggered -- not a second run.
      const manual = sharedVestAdapter.runVestSuite({
        suite,
        fieldTree: f,
        value: model(),
      });

      expect(manual.fromCache).toBe(true);
      expect(runCount).toBe(1);

      sharedVestAdapter.invalidate(suite);
    });
  });

  describe('adapter-level resetOnDestroy default', () => {
    it('applies the adapter-level default when a registration passes no override, and a per-registration override beats it', async () => {
      const adapter = createVestAdapter({ resetOnDestroy: false });

      const makeSuite = () => {
        const base = create((data: { email: string }) => {
          vestTest('email', 'Email is required', () => {
            enforce(data.email).isNotBlank();
          });
        });
        let resetCount = 0;
        return {
          suite: {
            ...base,
            reset: () => {
              resetCount += 1;
              base.reset();
            },
          },
          getResetCount: () => resetCount,
        };
      };

      const defaultCase = makeSuite();
      const overrideCase = makeSuite();

      @Component({
        selector: 'ngx-test-adapter-reset-default',
        imports: [FormField],

        template: `<input [formField]="f.email" />`,
      })
      class DefaultComponent {
        readonly model = signal({ email: '' });
        // No resetOnDestroy override -- the adapter-level default (false)
        // must apply.
        readonly f = form(this.model, (path) => {
          adapter.register(path, defaultCase.suite);
        });
      }

      @Component({
        selector: 'ngx-test-adapter-reset-override',
        imports: [FormField],

        template: `<input [formField]="f.email" />`,
      })
      class OverrideComponent {
        readonly model = signal({ email: '' });
        // Per-registration override beats the adapter-level false default.
        readonly f = form(this.model, (path) => {
          adapter.register(path, overrideCase.suite, {
            resetOnDestroy: true,
          });
        });
      }

      const defaultRender = await render(DefaultComponent);
      await TestBed.inject(ApplicationRef).whenStable();
      defaultRender.fixture.destroy();
      expect(defaultCase.getResetCount()).toBe(0);

      TestBed.resetTestingModule();

      const overrideRender = await render(OverrideComponent);
      await TestBed.inject(ApplicationRef).whenStable();
      overrideRender.fixture.destroy();
      expect(overrideCase.getResetCount()).toBe(1);
    });
  });

  describe('multi-name (readonly string[]) focus', () => {
    it('threads a readonly string[] focus through suite.only() and keys the run cache distinctly from a single-name focus', async () => {
      const adapter = createVestAdapter();
      const baseSuite = create((data: { email: string; username: string }) => {
        vestTest('email', 'Email is required', () => {
          enforce(data.email).isNotBlank();
        });
        vestTest('username', 'Username is required', () => {
          enforce(data.username).isNotBlank();
        });
      });

      const onlyArgs: Array<string | readonly string[]> = [];
      const suite = {
        ...baseSuite,
        only(field: string | readonly string[]) {
          onlyArgs.push(field);
          const target = typeof field === 'string' ? field : [...field];
          return {
            run: (value: { email: string; username: string }) =>
              baseSuite.only(target).run(value),
          };
        },
      };

      // Only the field tree's identity is needed here too.
      const fieldTree = TestBed.runInInjectionContext(() =>
        form(signal({ email: '', username: '' })),
      );
      const value = { email: '', username: '' };

      const singleFocus = adapter.runVestSuite({
        suite,
        fieldTree,
        value,
        focus: 'email',
      });
      expect(singleFocus.fromCache).toBe(false);

      const names: readonly string[] = ['email', 'username'];
      const multiFocus = adapter.runVestSuite({
        suite,
        fieldTree,
        value,
        focus: names,
      });
      // Distinct cache key from the single-name focus above: a cache miss,
      // not a reuse of the single-name run.
      expect(multiFocus.fromCache).toBe(false);
      expect(onlyArgs.at(-1)).toEqual(['email', 'username']);

      // A different array INSTANCE with the same names hits the cache: the
      // focus cache key is content-derived (the joined names), not the array
      // reference -- see `toVestFocusKey` and its use in the run
      // coordinator's `request` (`./vest-run-coordinator.ts`).
      const repeat = adapter.runVestSuite({
        suite,
        fieldTree,
        value,
        focus: ['email', 'username'],
      });
      expect(repeat.fromCache).toBe(true);

      // `settled()` is the safe thing to await for a manual flow (see
      // `RunVestSuiteResult`'s doc comment), but it returns `PromiseLike<unknown>`
      // -- deliberately decoupled from the suite's own result type, see
      // `VestRunHandle.settled`. Await it for the safety guarantee, then read
      // through `runResult` (already known Vest-result-shaped here -- this
      // suite is synchronous, so there is no supersession risk) for a typed
      // result.
      await multiFocus.settled();
      const result = await Promise.resolve(multiFocus.runResult);
      expect(Object.keys(result.getErrors())).toEqual(
        expect.arrayContaining(['email', 'username']),
      );
    });
  });

  describe('settled()', () => {
    it('settles both overlapping focused runs on the same suite', async () => {
      const adapter = createVestAdapter();
      const gates: Array<() => void> = [];

      // Vest versions differ in whether overlapping runs settle their raw
      // promises. The adapter must settle both handles in either case.
      const suite = create((data: { email: string; username: string }) => {
        vestTest('email', 'Email is required', async () => {
          await new Promise<void>((resolve) => {
            gates.push(resolve);
          });
          enforce(data.email).isNotBlank();
        });
        vestTest('username', 'Username is required', async () => {
          await new Promise<void>((resolve) => {
            gates.push(resolve);
          });
          enforce(data.username).isNotBlank();
        });
      });

      const fieldTree = TestBed.runInInjectionContext(() =>
        form(signal({ email: '', username: '' })),
      );
      const value = { email: '', username: '' };

      const first = adapter.runVestSuite({
        suite,
        fieldTree,
        value,
        focus: 'email',
      });
      expect(first.deferred).toBe(false);

      const second = adapter.runVestSuite({
        suite,
        fieldTree,
        value,
        focus: 'username',
      });
      expect(second.deferred).toBe(false);

      const settlement = Promise.all([first.settled(), second.settled()]);

      await vi.waitFor(() => {
        expect(gates.length).toBe(2);
      });
      const [firstGate, secondGate] = gates;
      assert(firstGate && secondGate, 'expected two registered gates');
      firstGate();
      secondGate();

      await expect(settlement).resolves.toHaveLength(2);
    });
  });
});
