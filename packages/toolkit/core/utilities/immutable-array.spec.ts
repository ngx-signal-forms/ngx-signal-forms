import { describe, expect, it } from 'vitest';
import { updateAt, updateNested } from './immutable-array';

describe('immutable-array utilities', () => {
  describe('updateAt', () => {
    it('should throw on out-of-bounds index', () => {
      expect(() => updateAt([], 0, () => 'x')).toThrow(RangeError);
      expect(() => updateAt([1, 2], -1, () => 0)).toThrow(RangeError);
      expect(() => updateAt([1, 2], 2, () => 0)).toThrow(RangeError);
    });
  });

  describe('updateNested', () => {
    interface Activity {
      name: string;
    }

    interface Destination {
      city: string;
      activities: Activity[];
    }

    it('should update nested array item', () => {
      const destinations: Destination[] = [
        { city: 'Paris', activities: [{ name: 'Louvre' }, { name: 'Eiffel' }] },
        { city: 'Rome', activities: [{ name: 'Colosseum' }] },
      ];

      // `U` has no inference site in `updateNested`'s parameters — it only
      // appears in the `T extends Record<K, U[]>` constraint and in the
      // updater — so it widens to `unknown` and the updater's argument is
      // unspreadable. Naming the element type restores the real shape.
      const result = updateNested<Destination, 'activities', Activity>(
        destinations,
        0,
        'activities',
        1,
        (activity) => ({ ...activity, name: 'Eiffel Tower' }),
      );

      expect(result[0]?.activities[1]?.name).toBe('Eiffel Tower');
      expect(result[0]?.activities[0]?.name).toBe('Louvre');
      expect(result[1]).toBe(destinations[1]); // Unchanged reference
    });

    it('should not modify original nested structure', () => {
      const destinations: Destination[] = [
        { city: 'Paris', activities: [{ name: 'Louvre' }] },
      ];

      updateNested(destinations, 0, 'activities', 0, () => ({ name: 'New' }));

      expect(destinations[0]?.activities[0]?.name).toBe('Louvre');
    });
  });
});
