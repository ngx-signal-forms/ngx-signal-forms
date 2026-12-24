import { defineExample } from '../../examples/define-example';

export const warningSupport = defineExample({
  path: '/toolkit-core/warning-support',
  title: 'Warning Support',
  loadForm: () =>
    import('./warning-support.form').then(
      (m) => m.WarningsSupportFormComponent,
    ),
  fieldTree: (form) => form.passwordForm,
  controls: {
    errorMode: { default: 'on-touch', modes: ['immediate', 'on-touch'] },
  },
  content: {
    purpose:
      'A sign-up form that gives advice with warnings and still lets the reader submit.',
    why: [
      'In Angular Signal Forms, every validation result is an error, and an error blocks the submit. Some rules are only advice, such as a longer password.',
      'The toolkit treats an error as a warning when its `kind` starts with `warn:`. It shows warnings in their own style, and the form can accept them.',
      'Use a blocking error for a rule that must hold, such as a required field or a valid email address. Use a warning for advice that the reader may ignore.',
    ],
    features: [
      {
        feature: 'warnings',
        use: 'Marks a validation result as advice.',
      },
      {
        feature: 'formFieldWrapper',
        use: 'Shows errors with `role="alert"` and warnings with `role="status"`. An error on a field hides its warnings.',
      },
      {
        feature: 'onlyWarnings',
        use: 'Tells the submit action that nothing blocks the form.',
      },
      {
        feature: 'errorStrategy',
        use: 'Chooses when errors appear. Warnings have their own strategy, which stays on `on-touch` here.',
      },
      {
        feature: 'focusInvalid',
        use: 'Moves focus to the first invalid field when an error blocks the submit.',
      },
    ],
    tryThis: [
      {
        action: 'Press Create Account on the empty form.',
        watchFor:
          'Errors such as "Username is required" stop the submit, and focus moves to Username.',
      },
      {
        action: 'Type "abcd" in Username, then press Tab.',
        watchFor:
          'A warning replaces the error: "Consider using 6+ characters for better security".',
      },
      {
        action: 'Type "password123" in Password, then press Tab.',
        watchFor:
          'Two warnings appear: "Consider using 12+ characters for better security" and "Consider mixing uppercase, lowercase, numbers, and special characters".',
      },
      {
        action: 'Type "ada@example.com" in Email, then press Create Account.',
        watchFor: 'The form submits, although the warnings are still there.',
      },
    ],
    howItsUsed: [
      {
        feature: 'warnings',
        where:
          'In the schema, in `validate()` rules that return a `kind` such as `warn:weak-password`.',
      },
      {
        feature: 'onlyWarnings',
        where:
          'At the start of the submit action. `ignoreValidators` is `"all"`, so the action also runs when the form has errors or warnings.',
      },
      {
        feature: 'focusInvalid',
        where: 'In the submit action, when the form has a blocking error.',
      },
      {
        feature: 'formFieldWrapper',
        where:
          'Around each input. The template has no separate markup for warnings.',
      },
    ],
  },
});
