import { defineExample } from '../../examples/define-example';

export const errorDisplayModes = defineExample({
  path: '/toolkit-core/error-display-modes',
  title: 'Error Display Modes',
  loadLiveArea: () =>
    import('./error-display-modes.live').then(
      (m) => m.ErrorDisplayModesLiveComponent,
    ),
  controls: { errorMode: { default: 'on-touch' } },
  content: {
    purpose:
      'One product feedback form in three error modes, so you can compare when the messages appear.',
    why: [
      'The rules of a form say what is wrong. The error mode says when the reader sees it.',
      '`immediate` shows an error as soon as the value is invalid. `on-touch` waits until the reader leaves the field. `on-submit` waits for the first submit.',
      'Start with `on-touch`, the default. Use `immediate` when the reader needs feedback on each keystroke, for example for password rules. Use `on-submit` for a short form that should not interrupt the reader.',
      'A change of mode starts a new, empty form here. Each mode then begins with untouched fields.',
    ],
    features: [
      {
        feature: 'errorStrategy',
        use: 'Sets the error mode once for the whole form.',
      },
      {
        feature: 'formContext',
        use: 'Passes the mode and the submit status to every field in the form.',
      },
      {
        feature: 'formFieldWrapper',
        use: 'Shows the label, hint, character count and messages of a field.',
      },
      {
        feature: 'errorVisibility',
        use: 'Tells your own component whether the errors of a field are visible.',
      },
      {
        feature: 'focusInvalid',
        use: 'Moves focus to the first invalid field after a failed submit.',
      },
    ],
    tryThis: [
      {
        action: 'Type "A" in Full Name, then press Tab.',
        watchFor:
          '"Name must be at least 2 characters" appears when you leave the field, not while you type.',
      },
      {
        action: 'Change Overall Rating to "2", then press Tab.',
        watchFor:
          'A new required field appears. Type "meh" in it and press Tab to see "Please provide at least 10 characters of feedback".',
      },
      {
        action: 'Choose Immediate in the display controls.',
        watchFor:
          'The form is empty again, and the required fields show their errors before you type.',
      },
      {
        action: 'Choose On Submit, then press Submit Feedback.',
        watchFor:
          'No errors show until you submit. Then all of them show, and focus moves to Full Name.',
      },
    ],
    howItsUsed: [
      {
        feature: 'errorStrategy',
        where:
          'On the `<form>` element, bound to the `errorDisplayMode` input of the component.',
      },
      {
        feature: 'formFieldWrapper',
        where:
          'Around every field except the two checkboxes. No wrapper sets its own error mode.',
      },
      {
        feature: 'errorVisibility',
        where:
          'In the "Toolkit helpers" panel, which gets the mode from `injectFormContext()`.',
      },
      {
        feature: 'focusInvalid',
        where: 'In the `submission` options of `form()`, as `onInvalid`.',
      },
    ],
  },
});
