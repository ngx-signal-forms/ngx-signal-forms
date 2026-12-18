import type { FieldState } from '@angular/forms/signals';

/**
 * Minimal FieldState contract required to read Angular's native form-field
 * binding registry.
 *
 * Picked from the real `FieldState` so the type stays in lock-step with the
 * framework, while keeping the surface this module touches small enough to be
 * satisfied by partial/mock field states in tests. `formFieldBindings` is a
 * signal of the `[formField]` (and custom-control) directive instances Angular
 * has registered against this field — each exposes the DOM `element` hosting
 * the binding.
 *
 * @internal
 */
export type FormFieldBindingsState = Pick<
  FieldState<unknown>,
  'formFieldBindings'
>;
