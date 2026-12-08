import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
  ResolvedErrorDisplayStrategy,
  ResolvedWarningDisplayStrategy,
  SubmittedStatus,
} from '../types';
import { shouldShowErrors, shouldShowWarnings } from './error-strategies';

// Each `Record<Union, true>` fails to compile when a union member is added
// or removed and the object is not updated. The lists below come from its keys.
const ERROR_STRATEGY_KEYS = {
  immediate: true,
  'on-touch': true,
  'on-submit': true,
} satisfies Record<ResolvedErrorDisplayStrategy, true>;

const WARNING_STRATEGY_KEYS = {
  immediate: true,
  'on-touch': true,
  'on-submit': true,
} satisfies Record<ResolvedWarningDisplayStrategy, true>;

const STATUS_KEYS = {
  unsubmitted: true,
  submitting: true,
  submitted: true,
} satisfies Record<SubmittedStatus, true>;

/** Lists the keys of `record`. The type guard avoids a type assertion. */
function keysOf<Key extends string>(record: Record<Key, true>): Key[] {
  return Object.keys(record).filter((key): key is Key => key in record);
}

const ERROR_STRATEGIES = keysOf(ERROR_STRATEGY_KEYS);
const WARNING_STRATEGIES = keysOf(WARNING_STRATEGY_KEYS);
const STATUSES = keysOf(STATUS_KEYS);

/** One input combination: `[flag, touched, strategy, status]`. */
type Combination<Strategy extends string> = readonly [
  flag: boolean,
  touched: boolean,
  strategy: Strategy,
  status: SubmittedStatus,
];

interface TableRow<Strategy extends string> {
  flag: boolean;
  touched: boolean;
  strategy: Strategy;
  status: SubmittedStatus;
  expected: boolean;
}

/**
 * Builds every combination of flag x touched x strategy x status.
 * A row expects `true` only when it appears in `shownCombinations`.
 */
function buildTable<Strategy extends string>(
  strategies: readonly Strategy[],
  shownCombinations: readonly Combination<Strategy>[],
): TableRow<Strategy>[] {
  const keyOf = (c: Combination<Strategy>): string => c.join('|');
  const shown = new Set(shownCombinations.map((c) => keyOf(c)));
  const rows: TableRow<Strategy>[] = [];

  for (const flag of [false, true]) {
    for (const touched of [false, true]) {
      for (const strategy of strategies) {
        for (const status of STATUSES) {
          rows.push({
            flag,
            touched,
            strategy,
            status,
            expected: shown.has(keyOf([flag, touched, strategy, status])),
          });
        }
      }
    }
  }

  return rows;
}

// Contract: the only combinations where errors show.
// `immediate`: invalid, any touched, any status.
// `on-touch`: invalid and touched, any status.
// `on-submit`: invalid and status is not `unsubmitted`, any touched.
const ERRORS_SHOWN: readonly Combination<ResolvedErrorDisplayStrategy>[] = [
  [true, false, 'immediate', 'unsubmitted'],
  [true, false, 'immediate', 'submitting'],
  [true, false, 'immediate', 'submitted'],
  [true, true, 'immediate', 'unsubmitted'],
  [true, true, 'immediate', 'submitting'],
  [true, true, 'immediate', 'submitted'],

  [true, true, 'on-touch', 'unsubmitted'],
  [true, true, 'on-touch', 'submitting'],
  [true, true, 'on-touch', 'submitted'],

  [true, false, 'on-submit', 'submitting'],
  [true, false, 'on-submit', 'submitted'],
  [true, true, 'on-submit', 'submitting'],
  [true, true, 'on-submit', 'submitted'],
];

// Contract: same rules as errors, with `hasWarnings` in place of `invalid`.
const WARNINGS_SHOWN: readonly Combination<ResolvedWarningDisplayStrategy>[] = [
  [true, false, 'immediate', 'unsubmitted'],
  [true, false, 'immediate', 'submitting'],
  [true, false, 'immediate', 'submitted'],
  [true, true, 'immediate', 'unsubmitted'],
  [true, true, 'immediate', 'submitting'],
  [true, true, 'immediate', 'submitted'],

  [true, true, 'on-touch', 'unsubmitted'],
  [true, true, 'on-touch', 'submitting'],
  [true, true, 'on-touch', 'submitted'],

  [true, false, 'on-submit', 'submitting'],
  [true, false, 'on-submit', 'submitted'],
  [true, true, 'on-submit', 'submitting'],
  [true, true, 'on-submit', 'submitted'],
];

const ERROR_TABLE = buildTable(ERROR_STRATEGIES, ERRORS_SHOWN);
const WARNING_TABLE = buildTable(WARNING_STRATEGIES, WARNINGS_SHOWN);

describe('shouldShowErrors', () => {
  it('covers the full input product', () => {
    expect(ERROR_TABLE).toHaveLength(
      2 * 2 * ERROR_STRATEGIES.length * STATUSES.length,
    );
  });

  it('lists each shown combination once, and each is a real input', () => {
    expect(new Set(ERRORS_SHOWN.map((c) => c.join('|'))).size).toBe(
      ERRORS_SHOWN.length,
    );
    expect(ERROR_TABLE.filter((row) => row.expected)).toHaveLength(
      ERRORS_SHOWN.length,
    );
  });

  it.for(ERROR_TABLE)(
    'strategy=$strategy invalid=$flag touched=$touched status=$status -> $expected',
    ({ flag, touched, strategy, status, expected }) => {
      expect(shouldShowErrors(flag, touched, strategy, status)).toBe(expected);
    },
  );

  it('does not take or depend on warning state', () => {
    // Four inputs: invalid, touched, strategy, status. There is no warning input.
    expect(shouldShowErrors).toHaveLength(4);
    expectTypeOf<Parameters<typeof shouldShowErrors>>().toEqualTypeOf<
      [
        isInvalid: boolean,
        isTouched: boolean,
        strategy: ResolvedErrorDisplayStrategy,
        submittedStatus: SubmittedStatus,
      ]
    >();
  });
});

describe('shouldShowWarnings', () => {
  it('covers the full input product', () => {
    expect(WARNING_TABLE).toHaveLength(
      2 * 2 * WARNING_STRATEGIES.length * STATUSES.length,
    );
  });

  it('lists each shown combination once, and each is a real input', () => {
    expect(new Set(WARNINGS_SHOWN.map((c) => c.join('|'))).size).toBe(
      WARNINGS_SHOWN.length,
    );
    expect(WARNING_TABLE.filter((row) => row.expected)).toHaveLength(
      WARNINGS_SHOWN.length,
    );
  });

  it.for(WARNING_TABLE)(
    'strategy=$strategy hasWarnings=$flag touched=$touched status=$status -> $expected',
    ({ flag, touched, strategy, status, expected }) => {
      expect(shouldShowWarnings(flag, touched, strategy, status)).toBe(
        expected,
      );
    },
  );

  it('does not take or depend on invalid state', () => {
    // Four inputs: hasWarnings, touched, strategy, status. There is no
    // invalid input, so warnings are gated on warning presence only.
    expect(shouldShowWarnings).toHaveLength(4);
    expectTypeOf<Parameters<typeof shouldShowWarnings>>().toEqualTypeOf<
      [
        hasWarnings: boolean,
        isTouched: boolean,
        strategy: ResolvedWarningDisplayStrategy,
        submittedStatus: SubmittedStatus,
      ]
    >();
  });
});
