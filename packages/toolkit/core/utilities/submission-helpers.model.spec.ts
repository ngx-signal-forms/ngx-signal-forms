import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { SubmittedStatus } from '../types';
import { createSubmittedStatusTracker } from './submission-helpers';
import { createLooseMockFieldTree } from './testing/loose-mock-field-tree';

/**
 * The rules that `createSubmittedStatusTracker()` documents, as a plain state
 * machine. The property below runs random event sequences against the real
 * tracker and against this model, and the two must agree after every event.
 */
interface Model {
  submitting: boolean;
  touched: boolean;
  /** The caller's `submitAttempted` signal. */
  attempted: boolean;
  /** A submission completed since the last reset. */
  completed: boolean;
}

type TrackerEvent =
  | { readonly type: 'submitting'; readonly value: boolean }
  | { readonly type: 'touched'; readonly value: boolean }
  | { readonly type: 'attempted'; readonly value: boolean };

function applyToModel(model: Model, event: TrackerEvent): void {
  switch (event.type) {
    case 'submitting': {
      if (model.submitting && !event.value) {
        model.completed = true;
      }
      model.submitting = event.value;
      break;
    }
    case 'touched': {
      // `touched` going back to false outside a submission is a form reset.
      if (model.touched && !event.value && !model.submitting) {
        model.completed = false;
        model.attempted = false;
      }
      model.touched = event.value;
      break;
    }
    case 'attempted': {
      model.attempted = event.value;
      break;
    }
  }
}

function statusOf(model: Model): SubmittedStatus {
  if (model.submitting) {
    return 'submitting';
  }
  return model.completed || model.attempted ? 'submitted' : 'unsubmitted';
}

const trackerEvent: fc.Arbitrary<TrackerEvent> = fc.record({
  type: fc.constantFrom('submitting', 'touched', 'attempted'),
  value: fc.boolean(),
});

describe('createSubmittedStatusTracker model', () => {
  it('agrees with the documented state machine after every event', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(trackerEvent, { maxLength: 30 }),
        async (events) => {
          TestBed.resetTestingModule();
          const submitting = signal(false);
          const touched = signal(false);
          const attempted = signal(false);
          // The tracker reads `submitting` and `touched`. The other members
          // only satisfy its field tree check.
          const formTree = createLooseMockFieldTree<unknown>({
            submitting,
            touched,
            value: () => ({}),
            errors: () => [],
            errorSummary: () => [],
            markAsTouched: () => undefined,
          });
          const status = TestBed.runInInjectionContext(() =>
            createSubmittedStatusTracker(formTree, attempted),
          );
          const settle = (): Promise<void> =>
            TestBed.inject(ApplicationRef).whenStable();
          const model: Model = {
            submitting: false,
            touched: false,
            attempted: false,
            completed: false,
          };

          await settle();
          expect(status()).toBe('unsubmitted');

          for (const event of events) {
            applyToModel(model, event);
            ({ submitting, touched, attempted })[event.type].set(event.value);
            await settle();

            expect(status()).toBe(statusOf(model));
            expect(attempted()).toBe(model.attempted);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
