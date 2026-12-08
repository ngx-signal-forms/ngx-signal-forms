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

        expect(blocking.length + warnings.length).toBe(errors.length);
        expect(warnings.every((error) => isWarningError(error))).toBe(true);
        expect(blocking.every((error) => isBlockingError(error))).toBe(true);

        // Same objects, same relative order as the input.
        const positions = (list: readonly ValidationError[]): number[] =>
          list.map((error) => errors.indexOf(error));
        expect(positions(warnings)).toEqual(
          positions(warnings).toSorted((a, b) => a - b),
        );
        expect(positions(blocking)).toEqual(
          positions(blocking).toSorted((a, b) => a - b),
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
