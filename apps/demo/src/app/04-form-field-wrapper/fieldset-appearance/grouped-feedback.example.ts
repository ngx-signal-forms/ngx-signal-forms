import { defineExample } from '../../examples/define-example';

export const groupedFeedback = defineExample({
  path: '/form-field-wrapper/fieldset-appearance/feedback',
  title: 'Grouped Feedback and Placement',
  loadForm: () =>
    import('../complex-forms/fieldset.form').then(
      (m) => m.FieldsetFormComponent,
    ),
  fieldTree: (form) => form.placementPreviewForm,
  inputs: { example: 'feedback', includeNestedErrors: true },
  controls: {
    errorMode: { default: 'on-touch' },
    appearance: { default: 'standard' },
    orientation: { default: 'vertical' },
    feedbackAppearance: { default: 'auto' },
    notificationTitle: { default: 'Review the grouped fields below' },
    listStyle: { default: 'bullets' },
    errorPlacement: { default: 'bottom' },
  },
  content: {
    purpose:
      'The messages of a group as a card or as plain text, above or below its fields.',
    why: [
      'The messages of a group must be easy to find, but a large card is too much for a small form.',
      'You choose the form and the place of the messages. The validation rules and the ARIA links stay the same.',
    ],
    features: [
      {
        feature: 'groupedFeedback',
        use: 'Shows the messages of a group as a card or as plain text.',
      },
      {
        feature: 'errorPlacement',
        use: 'Puts the messages above or below the fields.',
      },
      {
        feature: 'nestedErrors',
        use: 'Adds the errors of the street and city fields to the group.',
      },
      {
        feature: 'warnings',
        use: 'Shows advice about the delivery option with the style of a warning.',
      },
    ],
    tryThis: [
      {
        action: 'Select Validate preview.',
        watchFor:
          'Each group shows a card. The address card lists "Street is required" and "City is required".',
      },
      {
        action:
          'In the display controls, set Grouped feedback appearance to Plain.',
        watchFor: 'The same messages show as text, without a card or a title.',
      },
      {
        action: 'Set Grouped message placement to Top.',
        watchFor:
          'The messages move above the fields, also for the single Email address field.',
      },
      {
        action: 'Select Fill valid values, click Express, then press Tab.',
        watchFor:
          '"Express delivery may incur extra fees" appears as a warning.',
      },
    ],
    howItsUsed: [
      {
        feature: 'groupedFeedback',
        where:
          'On the address and delivery groups, next to `notificationTitle` and `listStyle`.',
      },
      {
        feature: 'errorPlacement',
        where:
          'On both groups, and on the `ngx-form-field-wrapper` around the email field.',
      },
      {
        feature: 'nestedErrors',
        where:
          'On the address group. The delivery group is one field, so it does not need it.',
      },
      {
        feature: 'warnings',
        where:
          'In `placementPreviewSchema`, as the kind `warn:express-delivery`.',
      },
    ],
  },
});
