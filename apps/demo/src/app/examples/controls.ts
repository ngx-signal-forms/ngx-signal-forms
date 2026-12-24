import type { InputSignalWithTransform } from '@angular/core';
import type {
  FormFieldAppearance,
  FormFieldOrientation,
  ResolvedErrorDisplayStrategy,
} from '@ngx-signal-forms/toolkit';

/** The value of each standard display control. */
export interface ControlValues {
  errorMode: ResolvedErrorDisplayStrategy;
  appearance: FormFieldAppearance;
  orientation: FormFieldOrientation;
}

export type ControlId = keyof ControlValues;

/** The input that each control sets on the form component. */
export const CONTROL_INPUTS = {
  errorMode: 'errorDisplayMode',
  appearance: 'appearance',
  orientation: 'orientation',
} as const satisfies Record<ControlId, string>;

interface ControlConfigs {
  errorMode: {
    readonly default: ControlValues['errorMode'];
    /** The modes on offer. All modes when left out. */
    readonly modes?: readonly ControlValues['errorMode'][];
  };
  appearance: { readonly default: ControlValues['appearance'] };
  orientation: { readonly default: ControlValues['orientation'] };
}

export type ExampleControls = {
  readonly [K in ControlId]?: ControlConfigs[K];
};

/** `true` when component `C` has an input that takes every value of `K`. */
type Offers<C, K extends ControlId> = (typeof CONTROL_INPUTS)[K] extends keyof C
  ? C[(typeof CONTROL_INPUTS)[K]] extends InputSignalWithTransform<
      infer _Read,
      infer Write
    >
    ? [ControlValues[K]] extends [Write]
      ? true
      : false
    : false
  : false;

/**
 * The controls that an example with component `C` may turn on. A control
 * without a matching input on `C` does not compile.
 */
export type ControlsFor<C> = {
  readonly [
    K in ControlId as Offers<C, K> extends true ? K : never
  ]?: ControlConfigs[K];
};
