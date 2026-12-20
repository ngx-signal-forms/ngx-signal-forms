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
  it('applies each timing strategy across renderers and auto-ARIA', async () => {
    for await (const {
      factory,
      host,
      container,
      errors,
      warnings,
      visible,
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
    }
  });
});
