import type { InputSignalWithTransform } from '@angular/core';
import type {
  FieldMarkingMode,
  FormFieldAppearance,
  FormFieldOrientation,
  ResolvedErrorDisplayStrategy,
} from '@ngx-signal-forms/toolkit';
import type { NgxFormFieldListStyle } from '@ngx-signal-forms/toolkit/assistive';
import type {
  NgxFormFieldErrorPlacement,
  NgxFormFieldsetAppearance,
  NgxFormFieldsetFeedbackAppearance,
  NgxFormFieldsetSurfaceTone,
  NgxFormFieldsetValidationSurface,
} from '@ngx-signal-forms/toolkit/form-field';

/** The value of each standard display control. */
export interface ControlValues {
  errorMode: ResolvedErrorDisplayStrategy;
  brandTheme: boolean;
  markingMode: FieldMarkingMode;
  appearance: FormFieldAppearance;
  orientation: FormFieldOrientation;
  fieldsetAppearance: NgxFormFieldsetAppearance;
  surfaceTone: NgxFormFieldsetSurfaceTone;
  validationSurface: NgxFormFieldsetValidationSurface;
  feedbackAppearance: NgxFormFieldsetFeedbackAppearance;
  notificationTitle: 'Review the grouped fields below' | null;
  listStyle: NgxFormFieldListStyle;
  errorPlacement: NgxFormFieldErrorPlacement;
  includeNestedErrors: boolean;
  requiredMarker: string;
  optionalMarker: string;
  legendText: string;
  phoneRequired: boolean;
}

export type ControlId = keyof ControlValues;

interface ControlEntryBase {
  /** The input that the control sets. `null` when it styles the live area. */
  readonly input: string | null;
  /** The heading of the control, and the accessible name of its element. */
  readonly title: string;
  /** Shows when the reader turns on "Details" in the panel. */
  readonly description: string;
  /** The label in the summary chips. Each control has its own. */
  readonly chip: string;
}

/** A row of buttons, one for each value. */
export interface ChoiceEntry<V = unknown> extends ControlEntryBase {
  readonly kind: 'choice';
  readonly options: readonly {
    readonly value: V;
    readonly label: string;
    /** The value in the summary chip, when it differs from the label. */
    readonly chip?: string;
  }[];
}

/** A checkbox. */
export interface ToggleEntry extends ControlEntryBase {
  readonly kind: 'toggle';
  readonly label: string;
  readonly on: string;
  readonly off: string;
}

/** A text box. */
export interface TextEntry extends ControlEntryBase {
  readonly kind: 'text';
  /** The value in the summary chip when the text is empty. */
  readonly empty: string;
}

/** The live example has its own component for this control. */
export interface OwnEntry extends ControlEntryBase {
  readonly kind: 'own';
}

export type ControlEntry<V = unknown> =
  | ChoiceEntry<V>
  | ToggleEntry
  | TextEntry
  | OwnEntry;

/**
 * Every standard control, in the order of the controls panel. To add one, add
 * its value to `ControlValues` and its entry here.
 */
export const CONTROLS = {
  errorMode: {
    kind: 'own',
    input: 'errorDisplayMode',
    title: 'Error display mode',
    description: '',
    chip: 'Mode',
  },
  brandTheme: {
    kind: 'choice',
    // The palette covers the form and the debugger, so no form input sets it.
    input: null,
    title: 'Brand theme',
    description:
      'Switches the palette of this example only. The theme switcher below the navigation changes between light and dark.',
    chip: 'Theme',
    options: [
      { value: true, label: 'Brand theme', chip: 'Brand' },
      { value: false, label: 'Stock theme', chip: 'Stock' },
    ],
  },
  markingMode: {
    kind: 'choice',
    input: 'markingMode',
    title: 'Marking mode',
    description: 'Chooses which fields carry a marker.',
    chip: 'Marking',
    options: [
      { value: 'required', label: 'Mark required', chip: 'Required' },
      { value: 'optional', label: 'Mark optional', chip: 'Optional' },
      { value: 'none', label: 'Mark none', chip: 'None' },
    ],
  },
  appearance: {
    kind: 'own',
    input: 'appearance',
    title: 'Field appearance',
    description: '',
    chip: 'Appearance',
  },
  orientation: {
    kind: 'own',
    input: 'orientation',
    title: 'Field orientation',
    description: '',
    chip: 'Orientation',
  },
  fieldsetAppearance: {
    kind: 'choice',
    input: 'fieldsetAppearance',
    title: 'Fieldset appearance',
    description:
      'Bordered draws a frame around the group. Semantic only keeps the legend and the group, without a frame.',
    chip: 'Shell',
    options: [
      { value: 'outline', label: 'Bordered' },
      { value: 'plain', label: 'Semantic only' },
    ],
  },
  surfaceTone: {
    kind: 'choice',
    input: 'surfaceTone',
    title: 'Fieldset surface tone',
    description: 'Colors the group. It does not depend on validation.',
    chip: 'Tone',
    options: [
      { value: 'default', label: 'Default' },
      { value: 'neutral', label: 'Neutral' },
      { value: 'info', label: 'Info' },
      { value: 'success', label: 'Success' },
      { value: 'warning', label: 'Warning' },
      { value: 'danger', label: 'Danger' },
    ],
  },
  validationSurface: {
    kind: 'choice',
    input: 'validationSurface',
    title: 'Validation surface behavior',
    description:
      'Tints the whole group while it shows an error or a warning, or shows the message alone.',
    chip: 'Validation surface',
    options: [
      { value: 'never', label: 'Message only' },
      { value: 'always', label: 'Tint surface' },
    ],
  },
  feedbackAppearance: {
    kind: 'choice',
    input: 'feedbackAppearance',
    title: 'Grouped feedback appearance',
    description:
      'Plain shows compact text. Notification shows a card. Auto shows the card for a group.',
    chip: 'Feedback',
    options: [
      { value: 'auto', label: 'Auto' },
      { value: 'plain', label: 'Plain' },
      { value: 'notification', label: 'Notification' },
    ],
  },
  notificationTitle: {
    kind: 'choice',
    input: 'notificationTitle',
    title: 'Notification title visibility',
    description: 'The title shows in the card only, not in plain feedback.',
    chip: 'Title',
    options: [
      {
        value: 'Review the grouped fields below',
        label: 'Title on',
        chip: 'On',
      },
      { value: null, label: 'Title off', chip: 'Off' },
    ],
  },
  listStyle: {
    kind: 'choice',
    input: 'listStyle',
    title: 'Grouped summary list style',
    description: 'Applies when a group shows more than one message.',
    chip: 'List',
    options: [
      { value: 'bullets', label: 'Bullets' },
      { value: 'plain', label: 'Plain text' },
    ],
  },
  errorPlacement: {
    kind: 'choice',
    input: 'errorPlacement',
    title: 'Grouped message placement',
    description: 'Puts the messages of a group above or below its fields.',
    chip: 'Placement',
    options: [
      { value: 'top', label: 'Top' },
      { value: 'bottom', label: 'Bottom' },
    ],
  },
  includeNestedErrors: {
    kind: 'choice',
    input: 'includeNestedErrors',
    title: 'Grouped error aggregation mode',
    description:
      'Group only shows the errors of the group itself. Include nested adds the errors of its fields.',
    chip: 'Aggregation',
    options: [
      { value: false, label: 'Group only' },
      { value: true, label: 'Include nested' },
    ],
  },
  requiredMarker: {
    kind: 'text',
    input: 'requiredMarkerText',
    title: 'Required marker',
    description: 'The legend uses the same text.',
    chip: 'Required marker',
    empty: 'None',
  },
  optionalMarker: {
    kind: 'text',
    input: 'optionalMarkerText',
    title: 'Optional marker',
    description: 'The legend uses the same text.',
    chip: 'Optional marker',
    empty: 'None',
  },
  legendText: {
    kind: 'text',
    input: 'legendText',
    title: 'Legend text override',
    description:
      'Leave it empty for the default text. The marker replaces {marker}.',
    chip: 'Legend',
    empty: 'Default',
  },
  phoneRequired: {
    kind: 'toggle',
    input: 'phoneRequired',
    title: 'Conditional required',
    description: 'Changes a validation rule while the form runs.',
    chip: 'Phone',
    label: 'Make the phone field required',
    on: 'Required',
    off: 'Optional',
  },
} as const satisfies {
  readonly [K in ControlId]: ControlEntry<ControlValues[K]>;
};

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `Object.keys` loses the key type. The object above has exactly these keys.
const CONTROL_IDS = Object.keys(CONTROLS) as readonly ControlId[];

type ControlConfig<K extends ControlId> = {
  readonly default: ControlValues[K];
} & (K extends 'errorMode'
  ? {
      /** The modes on offer. All modes when left out. */
      readonly modes?: readonly ControlValues['errorMode'][];
    }
  : unknown);

export type ExampleControls = {
  readonly [K in ControlId]?: ControlConfig<K>;
};

/** The controls that an example turns on, in the order of the panel. */
export function controlIdsIn(controls: ExampleControls): readonly ControlId[] {
  return CONTROL_IDS.filter((id) => controls[id] !== undefined);
}

/** The values that input `T` accepts. */
type Accepts<T> =
  T extends InputSignalWithTransform<infer _Read, infer Write> ? Write : never;

/** The inputs of component `C`, with the values that they accept. */
export type InputsOf<C> = {
  readonly [
    P in keyof C as C[P] extends InputSignalWithTransform<
      infer _Read,
      infer _Write
    >
      ? P
      : never
  ]?: Accepts<C[P]>;
};

/** `true` when component `C` has input `I` and it takes every value `V`. */
type HasInput<C, I, V> = I extends keyof C
  ? [V] extends [Accepts<C[I]>]
    ? true
    : false
  : false;

/** `true` when component `C` can offer `K`. The live area is always there. */
type Offers<C, K extends ControlId> = (typeof CONTROLS)[K]['input'] extends null
  ? true
  : HasInput<C, (typeof CONTROLS)[K]['input'], ControlValues[K]>;

/**
 * The controls that an example with component `C` may turn on. A control
 * without a matching input on `C` does not compile.
 */
export type ControlsFor<C> = {
  readonly [
    K in ControlId as Offers<C, K> extends true ? K : never
  ]?: ControlConfig<K>;
};
