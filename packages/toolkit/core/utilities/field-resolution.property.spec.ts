import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  generateErrorId,
  generateWarningId,
  sanitizeFieldNameForId,
} from './field-resolution';

// `aria-describedby` is a space-separated list, so an id with whitespace in
// it becomes two wrong ids. These names mix text with every kind of space.
const fieldName = fc
  .array(fc.constantFrom('a', 'user', '.', '0', ' ', '\t', '\n', ' '), {
    maxLength: 6,
  })
  .map((parts) => parts.join(''));

describe('field id properties', () => {
  beforeEach(() => {
    // A name with whitespace logs a dev warning once. It is not under test.
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('a sanitized name has no whitespace, and a second pass changes nothing', () => {
    fc.assert(
      fc.property(fieldName, (name) => {
        const sanitized = sanitizeFieldNameForId(name);

        expect(sanitized).not.toMatch(/\s/u);
        expect(sanitizeFieldNameForId(sanitized)).toBe(sanitized);
      }),
    );
  });

  it('a name without whitespace is not changed', () => {
    fc.assert(
      fc.property(
        fieldName.filter((name) => !/\s/u.test(name)),
        (name) => {
          expect(sanitizeFieldNameForId(name)).toBe(name);
        },
      ),
    );
  });

  it('each generated id is one describedby token', () => {
    fc.assert(
      fc.property(fieldName, fieldName, (name, errorKind) => {
        const ids = [
          generateErrorId(name),
          generateErrorId(name, errorKind),
          generateWarningId(name),
        ];

        for (const id of ids) {
          expect(id).not.toMatch(/\s/u);
        }
      }),
    );
  });

  it('the error id and the warning id of one field differ', () => {
    fc.assert(
      fc.property(fieldName, (name) => {
        expect(generateErrorId(name)).not.toBe(generateWarningId(name));
      }),
    );
  });
});
