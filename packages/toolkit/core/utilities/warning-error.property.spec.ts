import type { ValidationError } from '@angular/forms/signals';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  isBlockingError,
  isWarningError,
  splitByKind,
  WARN_KIND_PREFIX,
  warningError,
} from './warning-error';

// Short kinds from a small alphabet, so the prefix `warn:` and near misses
// such as `warn` and `:warn:` appear often.
const kind = fc
  .array(fc.constantFrom('warn', ':', 'warn:', 'a', ' '), { maxLength: 4 })
  .map((parts) => parts.join(''));

const validationError: fc.Arbitrary<ValidationError> = fc.record(
  { kind, message: fc.string() },
  { requiredKeys: ['kind'] },
);

describe('warning-error properties', () => {
  it('splitByKind puts each error in exactly one list and keeps the order', () => {
    fc.assert(
      fc.property(fc.array(validationError), (errors) => {
        const { blocking, warnings } = splitByKind(errors);

        expect(warnings.every((error) => isWarningError(error))).toBe(true);
        expect(blocking.every((error) => isBlockingError(error))).toBe(true);

        // `indexOf` finds an error by identity. A copy gives -1, and a
        // repeated error gives the same position two times.
        const positions = (list: readonly ValidationError[]): number[] =>
          list.map((error) => errors.indexOf(error));
        const ascending = (a: number, b: number): number => a - b;

        // The two lists together hold each input error exactly once.
        expect(
          [...positions(warnings), ...positions(blocking)].toSorted(ascending),
        ).toEqual(errors.map((_, index) => index));
        // Each list keeps the order of the input.
        expect(positions(warnings)).toEqual(
          positions(warnings).toSorted(ascending),
        );
        expect(positions(blocking)).toEqual(
          positions(blocking).toSorted(ascending),
        );
      }),
    );
  });

  it('an error is blocking exactly when it is not a warning', () => {
    fc.assert(
      fc.property(validationError, (error) => {
        expect(isBlockingError(error)).toBe(!isWarningError(error));
      }),
    );
  });

  it('warningError always makes a warning, and its kind is stable', () => {
    fc.assert(
      fc.property(kind, (rawKind) => {
        const warning = warningError(rawKind);

        expect(isWarningError(warning)).toBe(true);
        expect(warning.kind.startsWith(WARN_KIND_PREFIX)).toBe(true);
        // A kind that already has the prefix does not get a second one.
        expect(warningError(warning.kind).kind).toBe(warning.kind);
      }),
    );
  });
});
