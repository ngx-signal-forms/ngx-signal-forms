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
} as const satisfies Record<string, ToolkitFeature>;

export type ToolkitFeatureId = keyof typeof TOOLKIT_FEATURES;
