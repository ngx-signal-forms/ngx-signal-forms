import { defineExample } from '../../examples/define-example';

export const customControls = defineExample({
  path: '/form-field-wrapper/custom-controls',
  title: 'Custom Controls',
  loadForm: () =>
    import('./custom-controls.form').then((m) => m.CustomControlsFormComponent),
  fieldTree: (form) => form.reviewForm,
  controls: {
    errorMode: { default: 'on-touch' },
    appearance: { default: 'standard' },
    orientation: { default: 'vertical' },
  },
  content: {
    purpose:
      'A product review form with star ratings, a combobox and a date picker, all in the same wrapper as a native input.',
    why: [
      'A star rating or a date picker from another library is not a native input. People still expect a label, a hint and an error around it, at the same time as for the other fields.',
      'The rating and the date picker implement `FormValueControl` from Angular. The toolkit adds the wrapper and the error timing. Each control decides who sets its ARIA attributes: the toolkit or the control itself.',
    ],
    features: [
      {
        feature: 'formFieldWrapper',
        use: 'Gives each control its label, hint and messages.',
      },
      {
        feature: 'controlKind',
        use: 'Tells the wrapper what kind of control it holds, such as a slider or an input.',
      },
      {
        feature: 'controlPresets',
        use: 'Lets every star rating in this form set its own ARIA attributes.',
      },
      {
        feature: 'errorVisibility',
        use: 'Tells the form when the errors of a rating show.',
      },
      {
        feature: 'describedBy',
        use: 'Builds the `aria-describedby` value for the controls that set their own ARIA.',
      },
    ],
    tryThis: [
      {
        action: 'Select Submit Review on the empty form.',
        watchFor:
          'All errors show at once, and focus moves to Product Name with "Product name is required".',
      },
      {
        action:
          'Click a star in Product Rating, or focus the stars and press the right arrow key.',
        watchFor: '"Rating must be at least 1 star" goes away.',
      },
      {
        action: 'Type "not-a-date" in Date of Birth, then press Tab.',
        watchFor:
          'An error says that the text is not a date in YYYY-MM-DD format.',
      },
      {
        action: 'Choose a country, then select the clear button in the field.',
        watchFor: '"Choose a country" appears again.',
      },
    ],
    howItsUsed: [
      {
        feature: 'formFieldWrapper',
        where:
          'Around each control. A control with its own inner input gets its name from `fieldName`.',
      },
      {
        feature: 'controlKind',
        where:
          'On the ratings as `slider`, on the framework select as `input-like` and on the checkbox as `checkbox`.',
      },
      {
        feature: 'controlPresets',
        where:
          'In the `providers` of the form component, with `ariaMode` set to `manual` for sliders.',
      },
      {
        feature: 'errorVisibility',
        where:
          'In one helper of the form component, which the ratings and the date picker share.',
      },
      {
        feature: 'describedBy',
        where:
          'In the same helper. Each control receives the result through its `describedBy` input.',
      },
    ],
  },
});
