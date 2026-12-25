import { Injector, signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import type {
  ResolvedErrorDisplayStrategy,
  ResolvedWarningDisplayStrategy,
  SubmittedStatus,
} from '../types';
import type { NgxSignalFormContext } from '../directives/ngx-signal-form';
import { NGX_SIGNAL_FORM_CONTEXT } from '../tokens';
import { injectFormContext } from './inject-form-context';
import { createMockFieldTree } from './testing/mock-field-tree';

describe('injectFormContext', () => {
  it('should return form context when available', () => {
    const mockForm = createMockFieldTree({ value: { email: '' } });
    const mockContext: NgxSignalFormContext = {
      form: mockForm,
      submittedStatus: signal<SubmittedStatus>('unsubmitted'),
      errorStrategy: signal<ResolvedErrorDisplayStrategy>('on-touch'),
      warningStrategy: signal<ResolvedWarningDisplayStrategy>('on-touch'),
    };

    const injector = Injector.create({
      providers: [{ provide: NGX_SIGNAL_FORM_CONTEXT, useValue: mockContext }],
    });

    const result = injectFormContext(injector);
    expect(result).toBe(mockContext);
    expect(result?.form).toBe(mockForm);
  });

  it('should return undefined when form context not found', () => {
    const injector = Injector.create({ providers: [] });

    const result = injectFormContext(injector);
    expect(result).toBeUndefined();
  });

  it('should throw when called outside injection context without injector', () => {
    expect(() => {
      injectFormContext();
    }).toThrow(/can only be used within an injection context/iu);
  });

  it('should access submittedStatus signal from context', () => {
    const submittedStatusSignal = signal<SubmittedStatus>('submitted');
    const mockContext: NgxSignalFormContext = {
      form: createMockFieldTree({ value: {} }),
      submittedStatus: submittedStatusSignal,
      errorStrategy: signal<ResolvedErrorDisplayStrategy>('immediate'),
      warningStrategy: signal<ResolvedWarningDisplayStrategy>('on-touch'),
    };

    const injector = Injector.create({
      providers: [{ provide: NGX_SIGNAL_FORM_CONTEXT, useValue: mockContext }],
    });

    const result = injectFormContext(injector);
    expect(result?.submittedStatus()).toBe('submitted');
  });
});
