import {
  computed,
  signal,
  type EnvironmentProviders,
  type Provider,
  type Type,
} from '@angular/core';
import type { FieldTree, ValidationError } from '@angular/forms/signals';
import { render, type RenderResult } from '@testing-library/angular';
import { createMockFieldTree } from '../../core/utilities/testing/mock-field-tree';
import { NgxFormFieldWrapper } from '../form-field-wrapper';

/**
 * Shared fixtures for the `form-field-wrapper.*.spec.ts` files.
 *
 * Test-only: nothing in the package imports this folder, so ng-packagr never
 * reaches it (it bundles the import graph of `index.ts`). Keep it that way.
 */

const FLAG_NAMES = ['touched', 'required', 'hidden', 'disabled'] as const;

/** The field state a wrapper spec can set, and later change with `update`. */
export interface WrapperFieldState {
  readonly errors?: readonly { kind: string; message?: string }[];
  readonly touched?: boolean;
  readonly required?: boolean;
  readonly hidden?: boolean;
  readonly disabled?: boolean;
}

export interface WrapperField {
  readonly tree: FieldTree<unknown>;
  /** Changes the given members. The wrapper reacts like it does to a real field. */
  update(patch: WrapperFieldState): void;
}

/**
 * A full `FieldTree` mock (via `createMockFieldTree`, so every `FieldState`
 * member exists with the real shape) whose `errors`, `touched`, `required`,
 * `hidden` and `disabled` are writable. `invalid` and `valid` follow the
 * errors, as they do on a real field, where a warning is also an error.
 */
export function createWrapperField(
  initial: WrapperFieldState = {},
): WrapperField {
  const tree = createMockFieldTree<unknown>({ value: '' });
  const errors = signal<readonly ValidationError.WithFieldTree[]>([]);
  const flags = {
    touched: signal(false),
    required: signal(false),
    hidden: signal(false),
    disabled: signal(false),
  };

  // `FieldState` members are read-only in the type, plain properties at run time.
  Object.assign(tree(), {
    ...flags,
    errors,
    errorSummary: errors,
    invalid: computed(() => errors().length > 0),
    valid: computed(() => errors().length === 0),
  });

  const update = (patch: WrapperFieldState): void => {
    if (patch.errors !== undefined) {
      errors.set(patch.errors.map((error) => ({ ...error, fieldTree: tree })));
    }
    for (const key of FLAG_NAMES) {
      const value = patch[key];
      if (value !== undefined) {
        flags[key].set(value);
      }
    }
  };
  update(initial);

  return { tree, update };
}

/** A touched field with one blocking error, the common "error is visible" case. */
export function createInvalidField(
  message = 'Required',
  kind = 'required',
): WrapperField {
  return createWrapperField({ errors: [{ kind, message }], touched: true });
}

export interface RenderWrapperOptions {
  /** Bound as `field` in the template. Defaults to a valid, untouched field. */
  readonly field?: WrapperField;
  /** Extra imports next to `NgxFormFieldWrapper`. */
  readonly imports?: readonly Type<unknown>[];
  readonly providers?: readonly (Provider | EnvironmentProviders)[];
  /** More template bindings, next to `field`. */
  readonly componentProperties?: Readonly<Record<string, unknown>>;
}

/**
 * Renders a template with `NgxFormFieldWrapper` imported and `field` bound.
 * Use `[formField]="field"` on the wrapper.
 */
export function renderWrapper(
  template: string,
  options: RenderWrapperOptions = {},
): Promise<RenderResult<unknown>> {
  const field = options.field ?? createWrapperField();
  return render(template, {
    imports: [NgxFormFieldWrapper, ...(options.imports ?? [])],
    providers: [...(options.providers ?? [])],
    componentProperties: { field: field.tree, ...options.componentProperties },
  });
}

/**
 * The first wrapper host in `container`. Throws when there is none, so an
 * assertion cannot pass against a missing element.
 */
export function getWrapper(container: ParentNode): HTMLElement {
  const wrapper = container.querySelector<HTMLElement>(
    'ngx-form-field-wrapper',
  );
  if (!wrapper) {
    throw new Error('Expected the template to render ngx-form-field-wrapper.');
  }
  return wrapper;
}

/**
 * Builds the wrapper's structural DOM (`host > layout > label + content >
 * main`) with the given inputs in `main`, or the first one inside a `<label>`
 * in the label slot with `inLabel`. Not attached to the document.
 */
export function buildWrapperHost(
  inputs: readonly HTMLElement[],
  options: { inLabel?: boolean } = {},
): HTMLElement {
  const host = document.createElement('ngx-form-field-wrapper');
  const layout = document.createElement('div');
  layout.className = 'ngx-signal-form-field-wrapper__layout';
  host.append(layout);

  const labelSlot = document.createElement('div');
  labelSlot.className = 'ngx-signal-form-field-wrapper__label';
  layout.append(labelSlot);

  const content = document.createElement('div');
  content.className = 'ngx-signal-form-field-wrapper__content';
  layout.append(content);

  const main = document.createElement('div');
  main.className = 'ngx-signal-form-field-wrapper__main';
  content.append(main);

  const [first, ...rest] = inputs;
  if (first) {
    if (options.inLabel) {
      const label = document.createElement('label');
      label.append(first);
      labelSlot.append(label);
    } else {
      main.append(first);
    }
  }
  main.append(...rest);

  return host;
}

export function textInput(id = 'email'): HTMLInputElement {
  const el = document.createElement('input');
  el.id = id;
  return el;
}
