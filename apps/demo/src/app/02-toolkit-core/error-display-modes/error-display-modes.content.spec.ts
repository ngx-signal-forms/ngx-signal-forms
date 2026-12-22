import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { describe, expect, it } from 'vitest';
import { ERROR_DISPLAY_MODES_CONTENT } from './error-display-modes.content';
import {
  type ProductFeedbackModel,
  productFeedbackSchema,
} from './error-display-modes.validations';

function flattenItems(
  content: typeof ERROR_DISPLAY_MODES_CONTENT,
): readonly string[] {
  return [
    ...content.demonstrated.sections.flatMap((section) => section.items),
    ...content.learning.sections.flatMap((section) => section.items),
  ];
}

function improvementMessages(improvementSuggestions: string): string[] {
  const model: ProductFeedbackModel = {
    name: 'Ada',
    email: 'ada@example.com',
    company: '',
    productUsed: 'Web App',
    overallRating: 2,
    improvementSuggestions,
    detailedFeedback: '',
    allowFollowUp: false,
    newsletter: false,
  };
  const feedbackForm = TestBed.runInInjectionContext(() =>
    form(signal(model), productFeedbackSchema),
  );
  return feedbackForm
    .improvementSuggestions()
    .errors()
    .map((error) => error.message ?? '');
}

describe('Error Display Modes educational copy', () => {
  it('quotes the improvement messages the schema produces for a low rating', () => {
    const copy = flattenItems(ERROR_DISPLAY_MODES_CONTENT).join('\n');
    const required = improvementMessages('');
    const tooShort = improvementMessages('meh');

    expect(required).not.toHaveLength(0);
    expect(tooShort).not.toHaveLength(0);
    for (const message of [...required, ...tooShort]) {
      expect(copy).toContain(message);
    }
  });
});
