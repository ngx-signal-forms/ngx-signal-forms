import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { updateAt } from './immutable-array';

/** An array with at least one item, and an index inside it. */
const arrayAndIndex = fc
  .array(fc.integer(), { minLength: 1 })
  .chain((items) =>
    fc.tuple(fc.constant(items), fc.nat({ max: items.length - 1 })),
  );

describe('updateAt properties', () => {
  it('changes only the item at the index and leaves the input as it was', async () => {
    await fc.assert(
      fc.property(arrayAndIndex, fc.integer(), ([items, index], next) => {
        const before = [...items];

        const result = updateAt(items, index, () => next);

        expect(result).not.toBe(items);
        expect(items).toEqual(before);
        expect(result).toHaveLength(items.length);
        expect(result[index]).toBe(next);
        expect(result.filter((_, i) => i !== index)).toEqual(
          items.filter((_, i) => i !== index),
        );
      }),
    );
  });

  it('gives the updater the current item', async () => {
    await fc.assert(
      fc.property(arrayAndIndex, ([items, index]) => {
        const seen: number[] = [];

        updateAt(items, index, (item) => {
          seen.push(item);
          return item;
        });

        expect(seen).toEqual([items[index]]);
      }),
    );
  });

  it('throws a RangeError for an index outside the array', async () => {
    const outside = (length: number): fc.Arbitrary<number> =>
      fc.oneof(
        fc.integer({ max: -1 }),
        fc.integer({ min: length }),
        fc.double({ noInteger: true }),
      );

    await fc.assert(
      fc.property(
        fc
          .array(fc.integer())
          .chain((items) =>
            fc.tuple(fc.constant(items), outside(items.length)),
          ),
        ([items, index]) => {
          expect(() => updateAt(items, index, (item) => item)).toThrow(
            RangeError,
          );
        },
      ),
    );
  });
});
