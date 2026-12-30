import * as fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  generateErrorId,
  generateWarningId,
  sanitizeFieldNameForId,
} from './field-resolution';
import { allowConsole } from './testing/console-guard';

// `aria-describedby` is a space-separated list, so an id with whitespace in
// it becomes two wrong ids. These names mix text with every kind of space.
const fieldName = fc
  .array(fc.constantFrom('a', 'user', '.', '0', ' ', '\t', '\n', ' '), {
    maxLength: 6,
  })
  .map((parts) => parts.join(''));

describe('field id properties', () => {
  beforeEach(() => {
    allowConsole('warn', 'field name contains inner whitespace');
  });

  it('a sanitized name has no whitespace, and a second pass changes nothing', async () => {
    await fc.assert(
      fc.property(fieldName, (name) => {
        const sanitized = sanitizeFieldNameForId(name);

        expect(sanitized).not.toMatch(/\s/u);
        expect(sanitizeFieldNameForId(sanitized)).toBe(sanitized);
      }),
    );
  });

  it('a name without whitespace is not changed', async () => {
    await fc.assert(
      fc.property(
        fieldName.filter((name) => !/\s/u.test(name)),
        (name) => {
          expect(sanitizeFieldNameForId(name)).toBe(name);
        },
      ),
    );
  });

  it('each generated id is one describedby token', async () => {
    await fc.assert(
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
});
