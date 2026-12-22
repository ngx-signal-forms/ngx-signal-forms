import { inject, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type {
  MaxLengthValidationError,
  MinLengthValidationError,
} from '@angular/forms/signals';
import { describe, expect, it } from 'vitest';
import {
  NGX_ERROR_MESSAGES,
  provideErrorMessages,
} from './error-messages.provider';

describe('provideErrorMessages', () => {
  describe('Static Configuration', () => {
    it('should provide static error messages as string literals', () => {
      TestBed.configureTestingModule({
        providers: [
          provideErrorMessages({
            required: 'This field is required',
            email: 'Please enter a valid email',
            custom_error: 'Custom error message',
          }),
        ],
      });

      const registry = TestBed.inject(NGX_ERROR_MESSAGES);

      expect(registry['required']).toBe('This field is required');
      expect(registry['email']).toBe('Please enter a valid email');
      expect(registry['custom_error']).toBe('Custom error message');
    });
  });

  describe('Dynamic Provider (Factory Function)', () => {
    it.each([
      { production: true, required: 'Required' },
      { production: false, required: '[DEV] This field is required' },
    ])(
      'builds the messages from an injected value (production: $production)',
      ({ production, required }) => {
        const IS_PRODUCTION = new InjectionToken<boolean>('IS_PRODUCTION');

        TestBed.configureTestingModule({
          providers: [
            { provide: IS_PRODUCTION, useValue: production },
            provideErrorMessages(() =>
              inject(IS_PRODUCTION)
                ? { required: 'Required' }
                : { required: '[DEV] This field is required' },
            ),
          ],
        });

        expect(TestBed.inject(NGX_ERROR_MESSAGES)['required']).toBe(required);
      },
    );
  });

  describe('Zero-Config (No Provider)', () => {
    it('should return empty registry by default', () => {
      TestBed.configureTestingModule({
        providers: [],
      });

      const registry = TestBed.inject(NGX_ERROR_MESSAGES);

      expect(registry).toEqual({});
      expect(registry['required']).toBeUndefined();
      expect(registry['email']).toBeUndefined();
    });
  });

  describe('Edge Cases', () => {
    it('should preserve empty-string override — not replaced by built-in default', () => {
      // An explicit '' must stay in the registry. Dropping falsy entries would
      // fall through to the built-in default message.
      TestBed.configureTestingModule({
        providers: [
          provideErrorMessages({
            required: '',
          }),
        ],
      });

      const registry = TestBed.inject(NGX_ERROR_MESSAGES);

      expect(registry['required']).toBe('');
    });

    it('should preserve function references in registry', () => {
      const minLengthMessage = (error: MinLengthValidationError) =>
        `Min ${error.minLength}`;
      const maxLengthMessage = (error: MaxLengthValidationError) =>
        `Max ${error.maxLength}`;

      TestBed.configureTestingModule({
        providers: [
          provideErrorMessages({
            minLength: minLengthMessage,
            maxLength: maxLengthMessage,
          }),
        ],
      });

      const registry = TestBed.inject(NGX_ERROR_MESSAGES);

      expect(registry['minLength']).toBe(minLengthMessage);
      expect(registry['maxLength']).toBe(maxLengthMessage);
    });
  });
});
