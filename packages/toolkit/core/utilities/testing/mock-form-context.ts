import { signal } from '@angular/core';
import type { NgxSignalFormContext } from '../../directives/ngx-signal-form';
import type {
  ResolvedErrorDisplayStrategy,
  ResolvedWarningDisplayStrategy,
  SubmittedStatus,
} from '../../types';
import { createMockFieldTree } from './mock-field-tree';

/**
 * Builds the form context that `ngxSignalForm` provides, with writable
 * signals so a spec can move the strategy or the submit status afterwards.
 * Strategies default to `'on-touch'`, the status to `'unsubmitted'`.
 *
 * Not exported from any package barrel. Import it from this file.
 *
 * @internal
 */
export function createMockFormContext(
  overrides: Partial<{
    errorStrategy: ResolvedErrorDisplayStrategy;
    warningStrategy: ResolvedWarningDisplayStrategy;
    submittedStatus: SubmittedStatus;
  }> = {},
) {
  return {
    form: createMockFieldTree<unknown>({ value: {} }),
    errorStrategy: signal<ResolvedErrorDisplayStrategy>(
      overrides.errorStrategy ?? 'on-touch',
    ),
    warningStrategy: signal<ResolvedWarningDisplayStrategy>(
      overrides.warningStrategy ?? 'on-touch',
    ),
    submittedStatus: signal<SubmittedStatus>(
      overrides.submittedStatus ?? 'unsubmitted',
    ),
  } satisfies NgxSignalFormContext;
}
