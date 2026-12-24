export interface ToolkitFeature {
  /** Backticks mark code. */
  readonly name: string;
  /** A guide in the `docs` folder of the repository. */
  readonly docs: { readonly file: string; readonly label: string };
}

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
    docs: { file: 'COMPLEX_NESTED_FORMS.md', label: 'Complex nested forms' },
  },
  headlessErrorState: {
    name: '`ngxHeadlessErrorState`',
    docs: { file: 'CUSTOM_WRAPPERS.md', label: 'Custom wrappers' },
  },
  headlessFieldName: {
    name: '`ngxHeadlessFieldName`',
    docs: { file: 'CUSTOM_WRAPPERS.md', label: 'Custom wrappers' },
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
} as const satisfies Record<string, ToolkitFeature>;

export type ToolkitFeatureId = keyof typeof TOOLKIT_FEATURES;
