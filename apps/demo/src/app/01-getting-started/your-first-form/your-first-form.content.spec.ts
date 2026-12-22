import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { describe, expect, it } from 'vitest';
import { YOUR_FIRST_FORM_CONTENT } from './your-first-form.content';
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
    const copy = [
      ...YOUR_FIRST_FORM_CONTENT.demonstrated.sections.flatMap(
        (section) => section.items,
      ),
      ...YOUR_FIRST_FORM_CONTENT.learning.sections.flatMap(
        (section) => section.items,
      ),
    ].join('\n');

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
