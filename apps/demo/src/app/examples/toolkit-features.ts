export interface ToolkitFeature {
  /** Backticks mark code. */
  readonly name: string;
  /** A guide, with its path from the `docs` folder of the repository. */
  readonly docs: { readonly file: string; readonly label: string };
}

const FORM_FIELD_THEMING = {
  file: '../packages/toolkit/form-field/THEMING.md',
  label: 'Theming guide',
} as const;

/** The toolkit features that an example can list, each with its guide. */
export const TOOLKIT_FEATURES = {
  formContext: {
    name: '`ngxSignalForm`',
    docs: { file: 'ANGULAR_VS_TOOLKIT.md', label: 'Angular and the toolkit' },
  },
  autoAria: {
    name: 'Automatic ARIA',
    docs: { file: 'BEST_PRACTICES.md', label: 'Best practices' },
  },
  fieldError: {
    name: '`ngx-form-field-error`',
    docs: { file: 'TIMING_AND_MESSAGES.md', label: 'Timing and messages' },
  },
  errorStrategy: {
    name: '`errorStrategy`',
    docs: { file: 'TIMING_AND_MESSAGES.md', label: 'Timing and messages' },
  },
  focusInvalid: {
    name: '`createOnInvalidHandler()`',
    docs: { file: 'ANGULAR_VS_TOOLKIT.md', label: 'Angular and the toolkit' },
  },
  formFieldWrapper: {
    name: '`ngx-form-field-wrapper`',
    docs: { file: 'BEST_PRACTICES.md', label: 'Best practices' },
  },
  errorVisibility: {
    name: '`createErrorVisibility()`',
    docs: { file: 'CUSTOM_CONTROLS.md', label: 'Custom controls' },
  },
  warnings: {
    name: '`warn:` kinds',
    docs: { file: 'WARNINGS_SUPPORT.md', label: 'Warnings' },
  },
  onlyWarnings: {
    name: '`hasOnlyWarnings()`',
    docs: { file: 'WARNINGS_SUPPORT.md', label: 'Warnings' },
  },
  headlessErrorSummary: {
    name: '`ngxHeadlessErrorSummary`',
    docs: { file: 'COMPLEX_NESTED_FORMS.md', label: 'Complex nested forms' },
  },
  headlessFieldset: {
    name: '`ngxHeadlessFieldset`',
    docs: { file: 'FAQ.md', label: 'FAQ' },
  },
  headlessErrorState: {
    name: '`ngxHeadlessErrorState`',
    docs: { file: 'CUSTOM_WRAPPERS.md', label: 'Custom wrappers' },
  },
  headlessFieldName: {
    name: '`ngxHeadlessFieldName`',
    docs: { file: 'FAQ.md', label: 'FAQ' },
  },
  errorState: {
    name: '`createErrorState()`',
    docs: { file: 'FAQ.md', label: 'FAQ' },
  },
  characterCountState: {
    name: '`createCharacterCount()`',
    docs: { file: 'FAQ.md', label: 'FAQ' },
  },
  fieldStateFlags: {
    name: '`createFieldStateFlags()`',
    docs: { file: 'FAQ.md', label: 'FAQ' },
  },
  errorMessageSignal: {
    name: '`createErrorMessageSignal()`',
    docs: { file: 'FAQ.md', label: 'FAQ' },
  },
  errorMessages: {
    name: 'Error message registry',
    docs: { file: 'TIMING_AND_MESSAGES.md', label: 'Timing and messages' },
  },
  fieldLayout: {
    name: '`appearance` and `orientation`',
    docs: FORM_FIELD_THEMING,
  },
  themeTokens: { name: 'Theme tokens', docs: FORM_FIELD_THEMING },
  fieldMarking: { name: '`showMarkerWhen`', docs: FORM_FIELD_THEMING },
  markingLegend: {
    name: '`ngx-form-marking-legend`',
    docs: FORM_FIELD_THEMING,
  },
  fieldset: {
    name: '`ngxFormFieldset`',
    docs: {
      file: 'COMPLEX_NESTED_FORMS.md',
      label: 'Complex and nested forms',
    },
  },
  nestedErrors: {
    name: '`includeNestedErrors`',
    docs: {
      file: 'COMPLEX_NESTED_FORMS.md',
      label: 'Complex and nested forms',
    },
  },
  fieldsetSurface: {
    name: '`appearance` and `surfaceTone`',
    docs: FORM_FIELD_THEMING,
  },
  validationSurface: { name: '`validationSurface`', docs: FORM_FIELD_THEMING },
  groupedFeedback: { name: '`feedbackAppearance`', docs: FORM_FIELD_THEMING },
  errorPlacement: { name: '`errorPlacement`', docs: FORM_FIELD_THEMING },
  controlKind: {
    name: '`ngxSignalFormControl`',
    docs: { file: 'CUSTOM_CONTROLS.md', label: 'Custom controls' },
  },
  controlPresets: {
    name: '`provideNgxSignalFormControlPresetsForComponent()`',
    docs: { file: 'CUSTOM_CONTROLS.md', label: 'Custom controls' },
  },
  describedBy: {
    name: '`buildAriaDescribedBy()`',
    docs: { file: 'CUSTOM_CONTROLS.md', label: 'Custom controls' },
  },
  fieldIdentity: {
    name: '`NgxFieldIdentityProvider`',
    docs: { file: 'CUSTOM_WRAPPERS.md', label: 'Custom wrappers' },
  },
  hintRegistry: {
    name: '`NGX_SIGNAL_FORM_HINT_REGISTRY`',
    docs: { file: 'CUSTOM_WRAPPERS.md', label: 'Custom wrappers' },
  },
} as const satisfies Record<string, ToolkitFeature>;

export type ToolkitFeatureId = keyof typeof TOOLKIT_FEATURES;
