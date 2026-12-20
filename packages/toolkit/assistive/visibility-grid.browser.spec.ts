import { describe, expect, it } from 'vitest';
import { visibilityGrid } from '../core/utilities/testing/visibility-grid.fixture';

function readGroup(group: Element) {
  const input = group.querySelector('input');
  if (!input) throw new Error('Missing feedback control');
  const ids = input.getAttribute('aria-describedby')?.split(/\s+/u) ?? [];
  const populated = [
    ...group.querySelectorAll('ngx-form-field-error > div'),
  ].filter((region) => region.textContent.trim().length > 0);
  return { control: input.id, ids, populated };
}

describe('Field feedback references', () => {
  it('links each control to its populated message regions without dangling IDs', async () => {
    for await (const { container, row, count } of visibilityGrid()) {
      const groups = container.querySelectorAll(
        'ngx-form-field-wrapper, section',
      );
      expect(groups).toHaveLength(2);
      for (const group of groups) {
        const { control, ids, populated } = readGroup(group);
        expect({ row, control, count: populated.length, ids }).toEqual({
          row,
          control,
          count,
          ids: populated.map((region) => region.id),
        });
        for (const region of populated) {
          expect(document.getElementById(region.id)).toBe(region);
        }
      }
    }
  });
});
