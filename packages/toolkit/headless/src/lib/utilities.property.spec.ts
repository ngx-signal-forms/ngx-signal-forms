import type { ValidationError } from '@angular/forms/signals';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { dedupeValidationErrors } from './utilities';

// Parts that can imitate a separator. A dedupe key that joins kind and
// message with a fixed string breaks when the text holds that string.
const text = fc
  .array(fc.constantFrom('a', ':', '::', '"'), { maxLength: 3 })
  .map((parts) => parts.join(''));

const validationError: fc.Arbitrary<ValidationError> = fc.record(
  { kind: text, message: text },
  { requiredKeys: ['kind'] },
);

/** The identity the function documents: kind plus message, where a missing message equals an empty one. */
const identityOf = (error: ValidationError): readonly [string, string] => [
  error.kind,
  error.message ?? '',
];

const sameIdentity = (a: ValidationError, b: ValidationError): boolean =>
  identityOf(a)[0] === identityOf(b)[0] &&
  identityOf(a)[1] === identityOf(b)[1];

describe('dedupeValidationErrors properties', () => {
  it('keeps two errors that differ in kind or message', () => {
    // Kind `a::b` with message `c`, and kind `a` with message `b::c`.
    const first: ValidationError = { kind: 'a::b', message: 'c' };
    const second: ValidationError = { kind: 'a', message: 'b::c' };

    expect(dedupeValidationErrors([first, second])).toEqual([first, second]);
  });

  it('keeps the first error of each kind and message pair, in input order', async () => {
    await fc.assert(
      fc.property(fc.array(validationError), (errors) => {
        const expected = errors.filter(
          (error, index) =>
            errors.findIndex((other) => sameIdentity(other, error)) === index,
        );

        const result = dedupeValidationErrors(errors);

        expect(result).toHaveLength(expected.length);
        for (const [index, error] of result.entries()) {
          expect(error).toBe(expected[index]);
        }
      }),
    );
  });

  it('changes nothing on a second pass', async () => {
    await fc.assert(
      fc.property(fc.array(validationError), (errors) => {
        const once = dedupeValidationErrors(errors);

        expect(dedupeValidationErrors(once)).toEqual(once);
      }),
    );
  });
});
