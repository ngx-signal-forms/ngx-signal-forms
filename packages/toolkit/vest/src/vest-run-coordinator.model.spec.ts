import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  createVestRunCoordinator,
  type VestResultLike,
  type VestRunHandle,
  type VestRunnableSuite,
} from './vest-run-coordinator';

function noMessages(): Record<string, readonly string[]>;
function noMessages(field: string): readonly string[];
function noMessages(
  field?: string,
): Record<string, readonly string[]> | readonly string[] {
  return field === undefined ? {} : [];
}

function scheduledSuite(scheduler: fc.Scheduler, supersede = false) {
  const started: string[] = [];
  const listeners = new Set<() => void>();
  let active = 0;
  const result: VestResultLike = {
    getErrors: noMessages,
    getWarnings: noMessages,
    isPending: () => active > 0,
  };
  const suite: VestRunnableSuite<string> = {
    get: () => result,
    subscribe: (_, notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    run: (value, focus) => {
      const label = `${value}:${focus ?? '*'}`;
      const run = started.push(label);
      active++;
      return scheduler.schedule(Promise.resolve(result), label).then(() => {
        active--;
        if (active === 0) {
          for (const notify of listeners) notify();
        }
        // Vest keeps one resolver. A later run can replace it before the bus fires.
        if (supersede && run !== started.length) {
          return new Promise<VestResultLike>(() => {});
        }
        return result;
      });
    },
  };
  return { suite, started, listeners };
}

const request = fc.record({
  key: fc.constantFrom(0 as const, 1 as const),
  value: fc.boolean(),
  focus: fc.constantFrom(undefined, 'email'),
});
const step = fc.oneof(
  { weight: 5, arbitrary: request },
  {
    weight: 2,
    arbitrary: fc.constantFrom(
      'invalidate' as const,
      'bus-idle' as const,
      'settle' as const,
    ),
  },
);

type Step = typeof step extends fc.Arbitrary<infer T> ? T : never;

function checkRequest(
  handle: VestRunHandle<string>,
  cached: VestRunHandle<string> | undefined,
  contested: boolean,
  started: number,
) {
  expect(handle.fromCache).toBe(cached !== undefined);
  expect(handle.deferred).toBe(cached?.deferred ?? contested);
  expect(handle.runResult === cached?.runResult).toBe(cached !== undefined);
  expect(started).toBe(cached || contested ? 0 : 1);
}

async function checkSequence(scheduler: fc.Scheduler, steps: readonly Step[]) {
  const coordinator = createVestRunCoordinator();
  const { suite, started, listeners } = scheduledSuite(scheduler);
  const keys = [{}, {}] as const;
  const cache = new Map<number, VestRunHandle<string>>();
  const expected: string[] = [];
  const pending = new Set<number>();
  const pendingWhole = new Map<number, number>();
  const queued: string[] = [];
  // Only contested requests join the FIFO. A focused run can start between them.
  const immediate = new Set<number>();
  for (const [index, action] of steps.entries()) {
    if (action === 'invalidate') {
      coordinator.invalidate(suite);
      cache.clear();
    } else if (action === 'bus-idle') {
      await scheduler.waitIdle();
    } else if (action === 'settle') {
      if (scheduler.count() > 0) await scheduler.waitNext(1);
    } else {
      const { key, focus } = action;
      const value = `${key}-${action.value}`;
      const previous = cache.get(key);
      const hit = previous?.value === value && previous.focus === focus;
      const before = started.length;
      const handle = coordinator.request<string>({
        suite,
        cacheKey: keys[key],
        value,
        focus,
      });
      const contested = focus === undefined && pendingWhole.has(1 - key);
      checkRequest(
        handle,
        hit ? previous : undefined,
        contested,
        started.length - before,
      );
      if (!hit) {
        const label = `${value}:${focus ?? '*'}`;
        expected.push(label);
        if (contested) {
          queued.push(label);
        } else {
          immediate.add(before);
        }
        if (focus === undefined) pendingWhole.set(key, index);
        cache.set(key, handle);
      }
      pending.add(index);
      void handle.settled().then(() => {
        pending.delete(index);
        if (pendingWhole.get(key) === index) pendingWhole.delete(key);
        return undefined;
      });
    }
  }
  await scheduler.waitIdle();
  expect(started.filter((_, index) => !immediate.has(index))).toEqual(queued);
  expect(started.toSorted()).toEqual(expected.toSorted());
  expect([...pending]).toEqual([]);
  expect(listeners.size).toBe(0);
}

describe('Vest run coordinator model', () => {
  it('executes each cache miss once and starts whole-suite contenders in order', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.scheduler(),
        fc.array(step, { minLength: 3, maxLength: 32 }),
        checkSequence,
      ),
    );
  });

  it('settles every superseded handle even when first observed after the idle event', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.scheduler(),
        fc.array(fc.constantFrom(0 as const, 1 as const), {
          minLength: 1,
          maxLength: 8,
        }),
        async (scheduler, keys) => {
          const coordinator = createVestRunCoordinator();
          const { suite, listeners } = scheduledSuite(scheduler, true);
          const keysByIndex = [{}, {}] as const;
          const handles = [
            coordinator.request({
              suite,
              cacheKey: keysByIndex[0],
              value: 'initial',
            }),
          ];
          for (const [index, key] of keys.entries()) {
            handles.push(
              coordinator.request({
                suite,
                cacheKey: keysByIndex[key],
                value: String(index),
                focus: 'email',
              }),
            );
          }
          await scheduler.waitIdle();
          const pending = new Set(handles);
          for (const handle of handles) {
            void handle.settled().then(() => pending.delete(handle));
          }
          await scheduler.waitIdle();
          expect(pending.size).toBe(0);
          expect(listeners.size).toBe(0);
        },
      ),
    );
  });
});
