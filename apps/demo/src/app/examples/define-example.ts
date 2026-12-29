import type { Type } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';
import type { ResolvedErrorDisplayStrategy } from '@ngx-signal-forms/toolkit';
import type { ControlsFor, ExampleControls, InputsOf } from './controls';
import type { ToolkitFeatureId } from './toolkit-features';

type NonEmpty<T> = readonly [T, ...T[]];

/** The teaching text of an example. Backticks mark code in every string. */
export interface ExampleContent {
  /** One line, shown at the top of both screens. */
  readonly purpose: string;
  /** The paragraphs of "Why this example". */
  readonly why: NonEmpty<string>;
  readonly features: NonEmpty<{
    readonly feature: ToolkitFeatureId;
    /** What the feature does in this example. */
    readonly use: string;
  }>;
  readonly tryThis: NonEmpty<{
    readonly action: string;
    readonly watchFor: string;
  }>;
  readonly howItsUsed: NonEmpty<{
    readonly feature: ToolkitFeatureId;
    /** The place in the form that uses the feature. */
    readonly where: string;
  }>;
}

interface ExampleBase {
  /** The URL of the example overview. The live example adds `/live`. */
  readonly path: `/${string}/${string}`;
  readonly title: string;
  readonly content: ExampleContent;
}

/** The form shows beside the debugger. */
interface FormSource<C> {
  readonly loadForm: () => Promise<Type<C>>;
  /** Finds the field tree that the debugger shows. */
  readonly fieldTree: (form: C) => FieldTree<unknown>;
  /**
   * The strategy that the form template sets itself. The debugger is outside
   * the form, so it cannot read this. Leave it out when the example has the
   * `errorMode` control.
   */
  readonly errorStrategy?: ResolvedErrorDisplayStrategy;
}

/** The component takes the place of the form and the debugger. */
interface LiveAreaSource<C> {
  readonly loadLiveArea: () => Promise<Type<C>>;
}

export type ExampleDefinition<C> = ExampleBase &
  (FormSource<C> | LiveAreaSource<C>) & {
    readonly controls: NoInfer<ControlsFor<C>>;
    /** Input values that no control changes. */
    readonly inputs?: NoInfer<InputsOf<C>>;
  };

/** A definition without its component type, so that one list can hold all. */
export interface Example extends ExampleBase {
  readonly controls: ExampleControls;
  readonly inputs: Readonly<Record<string, unknown>>;
  readonly loadComponent: () => Promise<Type<unknown>>;
  /** `null` when the example supplies its own live area. */
  readonly fieldTree: ((component: unknown) => FieldTree<unknown>) | null;
  readonly errorStrategy?: ResolvedErrorDisplayStrategy | undefined;
}

/** Checks a definition against its component, then drops the component type. */
export function defineExample<C>(definition: ExampleDefinition<C>): Example {
  const { path, title, content } = definition;
  const controls: ExampleControls = definition.controls;
  const inputs: Readonly<Record<string, unknown>> = definition.inputs ?? {};
  const base = { path, title, content, controls, inputs };

  if ('loadLiveArea' in definition) {
    return { ...base, loadComponent: definition.loadLiveArea, fieldTree: null };
  }
  const { loadForm, fieldTree, errorStrategy } = definition;
  return {
    ...base,
    loadComponent: loadForm,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the live example passes an instance of the class that `loadForm` returned.
    fieldTree: (component) => fieldTree(component as C),
    errorStrategy,
  };
}
