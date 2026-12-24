import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { describe, expect, it } from 'vitest';
import { yourFirstForm } from './your-first-form.example';
import type { ContactFormModel } from './your-first-form.model';
import { contactFormSchema } from './your-first-form.validations';

function messagesFor(model: ContactFormModel) {
  const contactForm = TestBed.runInInjectionContext(() =>
    form(signal(model), contactFormSchema),
  );
  const messages = (errors: readonly { message?: string }[]) =>
    errors.map((error) => error.message ?? '');
  return {
    name: messages(contactForm.name().errors()),
    email: messages(contactForm.email().errors()),
  };
}

describe('Your First Form educational copy', () => {
  it('quotes the messages the schema produces', () => {
    const copy = yourFirstForm.content.tryThis
      .map(({ watchFor }) => watchFor)
      .join('\n');

    const empty = messagesFor({ name: '', email: '', message: '' });
    const short = messagesFor({ name: 'A', email: 'test', message: '' });

    expect(empty.name).not.toHaveLength(0);
    expect(short.name).not.toHaveLength(0);
    expect(short.email).not.toHaveLength(0);
    for (const message of [...empty.name, ...short.name, ...short.email]) {
      expect(copy).toContain(message);
    }
  });
});
