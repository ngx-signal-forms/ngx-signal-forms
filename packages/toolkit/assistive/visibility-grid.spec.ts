import { generateErrorId, generateWarningId } from '@ngx-signal-forms/toolkit';
import { describe, expect, it } from 'vitest';
import { visibilityGrid } from '../core/utilities/testing/visibility-grid.fixture';

function readFeedback(container: HTMLElement, id: string) {
  const errorId = generateErrorId(id);
  const warningId = generateWarningId(id);
  const errorText = container.querySelector(`#${errorId}`)?.textContent ?? '';
  const warningText =
    container.querySelector(`#${warningId}`)?.textContent ?? '';
  return {
    visible: [
      errorText.includes('Enter a name'),
      warningText.includes('Check the spelling'),
    ],
    describedBy: container
      .querySelector(`#${id}`)
      ?.getAttribute('aria-describedby'),
  };
}

function readReferences(group: Element) {
  const input = group.querySelector('input');
  if (!input) throw new Error('Missing feedback control');
  const ids = input.getAttribute('aria-describedby')?.split(/\s+/u) ?? [];
  const populated = [
    ...group.querySelectorAll('ngx-form-field-error > div'),
  ].filter((region) => region.textContent.trim().length > 0);
  return { control: input.id, ids, populated };
}

function expectedFeedback(id: string, visible: readonly [boolean, boolean]) {
  const [errors, warnings] = visible;
  return {
    visible,
    describedBy: errors
      ? generateErrorId(id)
      : warnings
        ? generateWarningId(id)
        : null,
  };
}

describe('Field feedback visibility', () => {
  it('applies each timing strategy across renderers and auto-ARIA, and links each control to its populated message regions without dangling ids', async () => {
    for await (const {
      factory,
      host,
      container,
      errors,
      warnings,
      visible,
      count,
      row,
    } of visibilityGrid()) {
      // A fieldset keeps warnings visible alongside blocking errors.
      const group = host.fieldset();
      const state = host.headless();
      expect({
        row,
        factory: [factory.errorsVisible(), factory.warningsVisible()],
        directive: [state.errorsVisible(), state.warningsVisible()],
        fieldset: [group.shouldShowErrors(), group.shouldShowWarnings()],
        wrapped: readFeedback(container, 'wrapped'),
        standalone: readFeedback(container, 'standalone'),
      }).toEqual({
        row,
        factory: visible,
        directive: visible,
        fieldset: [errors, warnings],
        wrapped: expectedFeedback('wrapped', visible),
        standalone: expectedFeedback('standalone', visible),
      });

      const groups = container.querySelectorAll(
        'ngx-form-field-wrapper, section',
      );
      expect(groups).toHaveLength(2);
      for (const element of groups) {
        const { control, ids, populated } = readReferences(element);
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
