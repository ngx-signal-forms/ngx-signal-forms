import { generateErrorId, generateWarningId } from '../field-resolution';

// Feedback-ID rules shared by the toolkit's own `aria-describedby` builders
// (ADR-0017): the auto-ARIA directive, `createAriaDescribedBySignal`, the
// selection-group builder, `createHintIdsSignal` and the form-field wrapper.
// Pure functions with no DI. The public manual helper `buildAriaDescribedBy`
// and the design-system bridge keep their own contracts and do not use them.

/**
 * Returns the IDs of the hints that belong to a field, in the given order:
 * unscoped hints (`fieldName === null`) and hints for exactly this field
 * name. An empty-string `fieldName` is a real name, not "unscoped".
 *
 * @internal
 */
export function selectFieldHintIds(
  hints: readonly { readonly id: string; readonly fieldName: string | null }[],
  fieldName: string | null,
): string[] {
  return hints
    .filter((hint) => hint.fieldName === null || hint.fieldName === fieldName)
    .map((hint) => hint.id);
}

/**
 * Returns a field's managed feedback IDs in description order: the hint IDs
 * as given (the wrapper puts character-count limit IDs after the ordinary
 * hints), then the error ID when the error is visible, or else the warning ID
 * when the warning is visible. A visible error hides the warning, so the
 * warning ID never follows an error ID. Does not remove duplicates.
 *
 * @internal
 */
export function composeFeedbackIds(
  fieldName: string,
  hintIds: readonly string[],
  visible: { readonly error: boolean; readonly warning: boolean },
): string[] {
  if (visible.error) {
    return [...hintIds, generateErrorId(fieldName)];
  }
  if (visible.warning) {
    return [...hintIds, generateWarningId(fieldName)];
  }
  return [...hintIds];
}
