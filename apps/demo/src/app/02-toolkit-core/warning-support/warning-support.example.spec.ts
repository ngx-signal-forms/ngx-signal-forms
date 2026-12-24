import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { warningSupport } from './warning-support.example';
import type { PasswordFormModel } from './warning-support.model';
import { createPasswordForm } from './warning-support.validations';

function messagesFor(model: PasswordFormModel) {
  const passwordForm = TestBed.runInInjectionContext(() =>
    createPasswordForm(signal(model)),
  );
  const messages = (errors: readonly { message?: string }[]) =>
    errors.map((error) => error.message ?? '');
  return {
    username: messages(passwordForm.username().errors()),
    password: messages(passwordForm.password().errors()),
  };
}

describe('Warning Support educational copy', () => {
  it('quotes the messages the schema produces for the suggested inputs', () => {
    const copy = warningSupport.content.tryThis
      .map(({ watchFor }) => watchFor)
      .join('\n');

    const empty = messagesFor({ username: '', email: '', password: '' });
    const filled = messagesFor({
      username: 'abcd',
      email: 'ada@example.com',
      password: 'password123',
    });

    expect(empty.username).toHaveLength(1);
    expect(filled.username).toHaveLength(1);
    expect(filled.password).toHaveLength(2);
    for (const message of [
      ...empty.username,
      ...filled.username,
      ...filled.password,
    ]) {
      expect(copy).toContain(message);
    }
  });
});
