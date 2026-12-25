import type { VestResultLike } from './vest-run-coordinator';

/** The two overloads of Vest's `getErrors()` and `getWarnings()`, over a plain map. */
export function createMessageSelector(
  messages: Readonly<Record<string, readonly string[]>>,
): VestResultLike['getErrors'] {
  function getMessages(): Readonly<Record<string, readonly string[]>>;
  function getMessages(fieldName: string): readonly string[];
  function getMessages(
    fieldName?: string,
  ): Readonly<Record<string, readonly string[]>> | readonly string[] {
    return fieldName === undefined ? messages : (messages[fieldName] ?? []);
  }
  return getMessages;
}
