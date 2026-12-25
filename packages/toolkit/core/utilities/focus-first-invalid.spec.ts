import { Component, signal } from '@angular/core';
import {
  FormField,
  form,
  required,
  type FieldTree,
  type ValidationError,
} from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusFirstInvalid } from './focus-first-invalid';
import { createMockFieldTree } from './testing/mock-field-tree';
import { expectConsole } from './testing/console-guard';

/**
 * Test suite for focus-first-invalid utility.
 *
 * Focus management for accessibility (WCAG 2.2) on top of Angular's native
 * focusBoundControl(). The mock-tree cases cover the decision logic. The
 * "with a real form" cases check it against Angular's own FieldState.
 */
describe('focusFirstInvalid', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    for (const element of Array.from(
      document.body.querySelectorAll('[data-mock-focus-target]'),
    )) {
      element.remove();
    }
  });

  describe('Happy Path', () => {
    it('should call focusBoundControl on first invalid field and return true', () => {
      // Arrange
      const focusBoundControlSpy = vi.fn();
      const mockField = createMockFieldWithErrors([
        createMockError(() => {
          focusBoundControlSpy();
        }),
      ]);

      // Act
      const result = focusFirstInvalid(mockField);

      // Assert
      expect(result).toBe(true);
      expect(focusBoundControlSpy).toHaveBeenCalledOnce();
    });

    it('should focus first error when multiple errors exist', () => {
      // Arrange
      const firstFocusSpy = vi.fn();
      const secondFocusSpy = vi.fn();
      const mockField = createMockFieldWithErrors([
        createMockError(() => {
          firstFocusSpy();
        }),
        createMockError(() => {
          secondFocusSpy();
        }),
      ]);

      // Act
      const result = focusFirstInvalid(mockField);

      // Assert
      expect(result).toBe(true);
      expect(firstFocusSpy).toHaveBeenCalledOnce();
      expect(secondFocusSpy).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases - Valid Form', () => {
    it('should return false when form has no errors', () => {
      // Arrange
      const mockField = createMockFieldWithErrors([]);

      // Act
      const result = focusFirstInvalid(mockField);

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('Edge Cases - Missing fieldTree', () => {
    it('should return false when first error has no fieldTree', () => {
      expectConsole('warn', 'could not focus any of them');
      const errorWithoutFieldTree = {
        kind: 'required',
        message: 'Required',
      } satisfies ValidationError.WithOptionalFieldTree;

      const mockField = createMockFieldWithErrors([errorWithoutFieldTree]);

      // Act
      const result = focusFirstInvalid(mockField);

      // Assert
      expect(result).toBe(false);
    });

    it('should skip error with missing fieldTree and focus the next focusable one', () => {
      const errorWithoutFieldTree = {
        kind: 'required',
        message: 'Required',
      } satisfies ValidationError.WithOptionalFieldTree;

      const nextFocusSpy = vi.fn();
      const mockField = createMockFieldWithErrors([
        errorWithoutFieldTree,
        createMockError(() => {
          nextFocusSpy();
        }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(nextFocusSpy).toHaveBeenCalledOnce();
    });

    it('should return false when fieldTree returns invalid state', () => {
      expectConsole('warn', 'could not focus any of them');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This test intentionally simulates a malformed runtime error payload.
      const errorWithNullFieldTree = {
        kind: 'required',
        message: 'Required',
        fieldTree: () => null,
      } as unknown as ValidationError.WithOptionalFieldTree;

      const mockField = createMockFieldWithErrors([errorWithNullFieldTree]);

      // Act
      const result = focusFirstInvalid(mockField);

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('Non-interactive fields (hidden/disabled)', () => {
    it('should skip errors on hidden fields and focus the next visible one', () => {
      const hiddenFocusSpy = vi.fn();
      const visibleFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockError(
          () => {
            hiddenFocusSpy();
          },
          { hidden: true },
        ),
        createMockError(() => {
          visibleFocusSpy();
        }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(hiddenFocusSpy).not.toHaveBeenCalled();
      expect(visibleFocusSpy).toHaveBeenCalledOnce();
    });

    it('should skip errors on disabled fields and focus the next enabled one', () => {
      const disabledFocusSpy = vi.fn();
      const enabledFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockError(
          () => {
            disabledFocusSpy();
          },
          { disabled: true },
        ),
        createMockError(() => {
          enabledFocusSpy();
        }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(disabledFocusSpy).not.toHaveBeenCalled();
      expect(enabledFocusSpy).toHaveBeenCalledOnce();
    });

    it('returns false and warns once when every error is on a hidden or disabled field', () => {
      // Unit tests run in Angular dev mode (isDevMode() === true), so the
      // diagnostic warning is expected to fire exactly once.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {
        // suppress the warning output during the test run
      });
      const hiddenSpy = vi.fn<() => void>();
      const disabledSpy = vi.fn<() => void>();

      const mockField = createMockFieldWithErrors([
        createMockError(hiddenSpy, { hidden: true }),
        createMockError(disabledSpy, { disabled: true }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(false);
      expect(hiddenSpy).not.toHaveBeenCalled();
      expect(disabledSpy).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0]?.[0]).toContain('focusFirstInvalid');

      warnSpy.mockRestore();
    });

    it('skips an error whose malformed state has no focusBoundControl method', () => {
      const nextFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockErrorWithoutFocusBoundControl(),
        createMockError(() => {
          nextFocusSpy();
        }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(nextFocusSpy).toHaveBeenCalledOnce();
    });

    it('returns false when the only error has a malformed state without focusBoundControl', () => {
      expectConsole('warn', 'could not focus any of them');
      const mockField = createMockFieldWithErrors([
        createMockErrorWithoutFocusBoundControl(),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(false);
    });

    it('should still focus readonly fields — their errors are user-actionable', () => {
      const readonlyFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockError(
          () => {
            readonlyFocusSpy();
          },
          { readonly: true },
        ),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(readonlyFocusSpy).toHaveBeenCalledOnce();
    });
  });

  describe('Non-blocking warnings (#785)', () => {
    it('skips warning-only fields and focuses the first field with a blocking error', () => {
      const warningFocusSpy = vi.fn();
      const blockingFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockError(
          () => {
            warningFocusSpy();
          },
          { kind: 'warn:weak-password', message: 'Consider a stronger value' },
        ),
        createMockError(() => {
          blockingFocusSpy();
        }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(warningFocusSpy).not.toHaveBeenCalled();
      expect(blockingFocusSpy).toHaveBeenCalledOnce();
    });

    it('returns false without a dev-mode warning when errorSummary contains only warnings', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {
        // suppress expected/unexpected dev diagnostics during assertion
      });
      const warningFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockError(
          () => {
            warningFocusSpy();
          },
          { kind: 'warn:weak-password', message: 'Consider a stronger value' },
        ),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(false);
      expect(warningFocusSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });

    it('still focuses a field that has both a warning and a blocking error', () => {
      const fieldFocusSpy = vi.fn();
      const sharedTarget = createFocusTarget();
      const sharedTree = createMockFieldTree({
        errors: [],
        focusBoundControl: (): void => {
          fieldFocusSpy();
          sharedTarget.focus();
        },
        invalid: true,
        valid: false,
        value: '',
      });

      const mockField = createMockFieldWithErrors([
        {
          kind: 'warn:weak-password',
          message: 'Consider a stronger value',
          fieldTree: sharedTree,
        },
        {
          kind: 'required',
          message: 'Password is required',
          fieldTree: sharedTree,
        },
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(fieldFocusSpy).toHaveBeenCalledOnce();
    });
  });

  describe('Silent no-op focusBoundControl (unregistered custom control binding)', () => {
    it('skips a field whose focusBoundControl() call does not move focus and focuses the next native field', () => {
      const noopFocusSpy = vi.fn();
      const nativeFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockNoopError(() => {
          noopFocusSpy();
        }),
        createMockError(() => {
          nativeFocusSpy();
        }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(noopFocusSpy).toHaveBeenCalledOnce();
      expect(nativeFocusSpy).toHaveBeenCalledOnce();
    });

    it('returns false and warns once when every focusBoundControl() call is a silent no-op', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {
        // suppress the warning output during the test run
      });

      const mockField = createMockFieldWithErrors([
        createMockNoopError(() => undefined),
        createMockNoopError(() => undefined),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(false);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      warnSpy.mockRestore();
    });
  });

  describe('Already-focused control (submit triggered from within the invalid field)', () => {
    it('treats the already-focused first invalid control as success and does not advance to the next error', () => {
      // Submitting via Enter from inside the first invalid control leaves it
      // already focused: focusBoundControl() is then a same-element no-op,
      // so document.activeElement never changes even though focus is
      // already correct. That must still count as success.
      const alreadyFocusedElement = createFocusTarget();
      alreadyFocusedElement.focus();

      const nextFocusSpy = vi.fn();

      const mockField = createMockFieldWithErrors([
        createMockAlreadyFocusedError(alreadyFocusedElement),
        createMockError(() => {
          nextFocusSpy();
        }),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
      expect(nextFocusSpy).not.toHaveBeenCalled();
    });

    it('still counts as a hit when the already-focused element is a descendant of the registered binding', () => {
      const bindingElement = document.createElement('div');
      bindingElement.setAttribute('data-mock-focus-target', '');
      const descendant = document.createElement('input');
      bindingElement.append(descendant);
      document.body.append(bindingElement);
      descendant.focus();

      const mockField = createMockFieldWithErrors([
        createMockAlreadyFocusedError(bindingElement),
      ]);

      const result = focusFirstInvalid(mockField);

      expect(result).toBe(true);
    });
  });

  describe('with a real form', () => {
    // These run against Angular's own FieldState, whose focusBoundControl()
    // focuses the first registered binding or does nothing.
    @Component({
      selector: 'ngx-test-focus-real-form',
      imports: [FormField],
      template: `
        <input id="first" [formField]="testForm.first" />
        <input id="second" [formField]="testForm.second" />
      `,
    })
    class RealFormHost {
      readonly #model = signal({ first: '', second: '' });
      readonly testForm = form(this.#model, (path) => {
        required(path.first);
        required(path.second);
      });
    }

    @Component({
      selector: 'ngx-test-focus-unbound',
      imports: [FormField],
      template: `<input id="bound" [formField]="testForm.bound" />`,
    })
    class UnboundHost {
      readonly #model = signal({ bound: 'ok', unbound: '' });
      readonly testForm = form(this.#model, (path) => {
        required(path.unbound);
      });
    }

    it('focuses the first invalid control', async () => {
      const { fixture } = await render(RealFormHost);

      expect(focusFirstInvalid(fixture.componentInstance.testForm)).toBe(true);

      expect(document.activeElement?.id).toBe('first');
    });

    it('keeps focus on the first invalid control when the submit came from inside it', async () => {
      const { fixture } = await render(RealFormHost);
      document.querySelector<HTMLInputElement>('input#first')?.focus();

      expect(focusFirstInvalid(fixture.componentInstance.testForm)).toBe(true);

      expect(document.activeElement?.id).toBe('first');
    });

    it('returns false and warns when the invalid field has no bound control', async () => {
      expectConsole('warn', 'could not focus any of them');
      const { fixture } = await render(UnboundHost);

      expect(focusFirstInvalid(fixture.componentInstance.testForm)).toBe(false);

      expect(document.activeElement).toBe(document.body);
    });
  });
});

/**
 * Helper: Create mock FieldTree with specified errors in errorSummary.
 */
function createMockFieldWithErrors(
  errors: readonly ValidationError.WithOptionalFieldTree[],
): FieldTree<unknown> {
  return createMockFieldTree({
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- These edge-case tests intentionally feed malformed runtime errors into errorSummary().
    errors: [...errors] as ValidationError.WithFieldTree[],
    valid: errors.length === 0,
    invalid: errors.length > 0,
    value: {},
  });
}

/**
 * Helper: Create mock ValidationError whose `focusBoundControl()` actually
 * moves DOM focus (as a real bound native control would), plus a spy so
 * tests can also assert call counts.
 */
function createMockError(
  focusBoundControlSpy: () => void,
  stateOverrides: Readonly<{
    hidden?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    kind?: string;
    message?: string;
  }> = {},
): ValidationError.WithFieldTree {
  const target = createFocusTarget();
  return {
    kind: stateOverrides.kind ?? 'required',
    message: stateOverrides.message ?? 'Required',
    fieldTree: createMockFieldTree({
      errors: [],
      focusBoundControl: (_options?: FocusOptions): void => {
        focusBoundControlSpy();
        target.focus();
      },
      invalid: true,
      valid: false,
      value: '',
      hidden: stateOverrides.hidden ?? false,
      disabled: stateOverrides.disabled ?? false,
      isReadonly: stateOverrides.readonly ?? false,
    }),
  } satisfies ValidationError.WithFieldTree;
}

/**
 * Helper: Create a mock ValidationError whose resolved `FieldState` has no
 * `focusBoundControl` method. A real `FieldState` always has one, so this is
 * a malformed runtime payload. `focusFirstInvalid()` must skip such errors.
 * The real unbound-control case is the silent no-op below.
 */
function createMockErrorWithoutFocusBoundControl(): ValidationError.WithFieldTree {
  return {
    kind: 'required',
    message: 'Required',
    fieldTree: createMockFieldTree({
      errors: [],
      omitFocusBoundControl: true,
      invalid: true,
      valid: false,
      value: '',
    }),
  } satisfies ValidationError.WithFieldTree;
}

/**
 * Helper: Create a mock ValidationError whose `focusBoundControl()` method
 * exists (a real `FieldState` always has it) but is a **silent no-op** —
 * reproducing Angular's own `focusBoundControl()` behavior when the field
 * has no registered binding (`getBindingForFocus()` finds nothing to call
 * `.focus()` on). `focusFirstInvalid()` must detect that focus did not move
 * and continue to the next candidate.
 */
function createMockNoopError(
  focusBoundControlSpy: () => void,
): ValidationError.WithFieldTree {
  return {
    kind: 'required',
    message: 'Required',
    fieldTree: createMockFieldTree({
      errors: [],
      focusBoundControl: (_options?: FocusOptions): void => {
        focusBoundControlSpy();
        // Deliberately does not touch document.activeElement — mirrors
        // Angular's silent no-op for an unbound custom control.
      },
      invalid: true,
      valid: false,
      value: '',
    }),
  } satisfies ValidationError.WithFieldTree;
}

/**
 * Helper: Create a mock ValidationError whose field state already has
 * `boundElement` registered as a `formFieldBindings()` entry and whose
 * `focusBoundControl()` is a no-op (mirroring focusing an element that is
 * already focused: the browser does not fire a focus change). Simulates
 * submitting from within the invalid control itself.
 */
function createMockAlreadyFocusedError(
  boundElement: HTMLElement,
): ValidationError.WithFieldTree {
  return {
    kind: 'required',
    message: 'Required',
    fieldTree: createMockFieldTree({
      errors: [],
      focusBoundControl: (_options?: FocusOptions): void => undefined,
      invalid: true,
      valid: false,
      value: '',
      formFieldBindings: [boundElement],
    }),
  } satisfies ValidationError.WithFieldTree;
}

/**
 * Helper: Append a focusable element to the document so tests can assert on
 * real `document.activeElement` transitions. Cleaned up in `afterEach`.
 */
function createFocusTarget(): HTMLElement {
  const element = document.createElement('button');
  element.setAttribute('data-mock-focus-target', '');
  document.body.append(element);
  return element;
}
