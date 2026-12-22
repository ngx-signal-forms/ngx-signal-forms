import type { ValidationError } from '@angular/forms/signals';
import { describe, expect, it } from 'vitest';
import { dedupeValidationErrors } from './utilities';

describe('Headless Utilities', () => {
  // ============================================================================
  // dedupeValidationErrors
  // ============================================================================

  describe('dedupeValidationErrors', () => {
    it('should remove duplicate errors with same kind and message', () => {
      const errors: ValidationError[] = [
        { kind: 'required', message: 'Required' },
        { kind: 'email', message: 'Invalid email' },
        { kind: 'required', message: 'Required' }, // duplicate
      ];

      const result = dedupeValidationErrors(errors);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({ kind: 'required', message: 'Required' });
      expect(result[1]).toEqual({ kind: 'email', message: 'Invalid email' });
    });
  });
});
