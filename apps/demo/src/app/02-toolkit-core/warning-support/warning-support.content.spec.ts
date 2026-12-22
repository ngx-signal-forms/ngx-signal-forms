import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { WARNING_SUPPORT_CONTENT } from './warning-support.content';
import type { PasswordFormModel } from './warning-support.model';
import { createPasswordForm } from './warning-support.validations';

function warningMessages(model: PasswordFormModel): string[] {
  const passwordForm = TestBed.runInInjectionContext(() =>
    createPasswordForm(signal(model)),
  );
  return [
    ...passwordForm.username().errors(),
    ...passwordForm.password().errors(),
  ]
    .filter((error) => error.kind.startsWith('warn:'))
    .map((error) => error.message ?? '');
}

describe('Warning Support educational copy', () => {
  it('quotes the warnings the schema produces for the suggested inputs', () => {
    const copy = WARNING_SUPPORT_CONTENT.learning.sections
      .flatMap((section) => section.items)
      .join('\n');
    const base = { username: 'abcd', email: 'ada@example.com', password: '' };

    const shortUsername = warningMessages({ ...base, password: 'Passw0rd!' });
    const mixedPassword = warningMessages({
      ...base,
      username: 'abcdef',
      password: 'password123',
    });

    expect(shortUsername).toHaveLength(2);
    expect(mixedPassword).toHaveLength(2);
    for (const message of [...shortUsername, ...mixedPassword]) {
      expect(copy).toContain(message);
    }
  });
});
