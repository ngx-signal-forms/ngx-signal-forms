import { defineExample } from '../../examples/define-example';

export const errorMessageSignal = defineExample({
  path: '/headless/error-message-signal',
  title: 'Error Message Signal',
  loadForm: () =>
    import('./error-message-signal.form').then(
      (m) => m.ErrorMessageSignalComponent,
    ),
  fieldTree: (form) => form.passwordForm,
  controls: {},
  content: {
    purpose:
      'A password field that renders its own messages from one signal, `createErrorMessageSignal()`.',
    why: [
      'Use this signal when you want to render the messages yourself, for example in a component of your design system.',
      'It returns the messages that are visible now, each with its text and a stable `id`. When there is nothing to show, it returns an empty list, so the template needs only an `@for`.',
      'The form shows the messages of one password field three times, once for each value of `includeWarnings`.',
    ],
    features: [
      {
        feature: 'errorMessageSignal',
        use: 'Decides when messages show, finds their text and gives each one an `id`.',
      },
      {
        feature: 'warnings',
        use: 'Separates advice from blocking errors, so that `includeWarnings` can select them.',
      },
      {
        feature: 'errorMessages',
        use: 'Holds the message texts. It is a signal here, so the texts can change at runtime.',
      },
      {
        feature: 'focusInvalid',
        use: 'Moves focus to the password field after a failed submit.',
      },
    ],
    tryThis: [
      {
        action: 'Type "abcde" in Password, then press Tab.',
        watchFor:
          'Mode 1 shows "Password must be at least 8 characters long". Mode 3 shows two warnings. Mode 2 shows all three messages.',
      },
      {
        action: 'Press Swap registry.',
        watchFor:
          'Every message changes at once. The error is now "Min 8 chars".',
      },
      {
        action:
          'Inspect the password input in the developer tools of your browser.',
        watchFor:
          '`aria-describedby` is `password-error-minLength`, the `id` of the error in mode 1.',
      },
      {
        action: 'Change the password to "abcdefgh", then press Tab.',
        watchFor:
          'The error goes away. The two warnings stay in modes 2 and 3.',
      },
      {
        action: 'Press Submit.',
        watchFor: 'The form accepts the password. A warning does not block it.',
      },
    ],
    howItsUsed: [
      {
        feature: 'errorMessageSignal',
        where:
          'Three times in the component class, with `includeWarnings` left out, `true` and `"only"`.',
      },
      {
        feature: 'errorMessages',
        where:
          'In the `errorMessages` option of each signal, bound to `activeRegistry`.',
      },
      {
        feature: 'warnings',
        where: 'In the schema, in two `validate()` rules for the password.',
      },
      {
        feature: 'focusInvalid',
        where: 'In the submit action, when the form has a blocking error.',
      },
    ],
  },
});
