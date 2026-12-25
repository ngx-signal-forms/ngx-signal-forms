import type { ValidationError } from '@angular/forms/signals';
import type { ErrorReadableState } from './field-state-types';

function normalizeValidationErrors(errors: unknown): ValidationError[] {
  return isValidationErrorArray(errors) ? errors : [];
}

// `Array.isArray` narrows to `any[]`; this guard narrows to the element type
// the Signal Forms `errors()` contract promises.
function isValidationErrorArray(value: unknown): value is ValidationError[] {
  return Array.isArray(value);
}

/**
 * Read only direct errors from FieldState (excludes nested field errors).
 *
 * Unlike `errorSummary()`-based approaches, this only reads direct `errors()`
 * from the current field/group state.
 *
 * @group Utility Functions
 */
export function readDirectErrors(state: unknown): ValidationError[] {
  if (typeof state !== 'object' || state === null) {
    return [];
  }

  const errors = (state as Partial<ErrorReadableState>).errors;
  if (typeof errors === 'function') {
    return normalizeValidationErrors(errors());
  }

  return [];
}
