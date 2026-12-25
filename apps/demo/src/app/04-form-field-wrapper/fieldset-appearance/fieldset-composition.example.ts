import { defineExample } from '../../examples/define-example';

export const fieldsetComposition = defineExample({
  path: '/form-field-wrapper/complex-forms/fieldset',
  title: 'Fieldset Composition',
  loadForm: () =>
    import('../complex-forms/fieldset.form').then(
      (m) => m.FieldsetFormComponent,
    ),
  fieldTree: (form) => form.fieldsetForm,
  inputs: { example: 'composition' },
  controls: {
    errorMode: { default: 'on-touch' },
    appearance: { default: 'standard' },
    orientation: { default: 'vertical' },
    fieldsetAppearance: { default: 'outline' },
    surfaceTone: { default: 'default' },
    validationSurface: { default: 'never' },
    feedbackAppearance: { default: 'auto' },
    notificationTitle: { default: 'Review the grouped fields below' },
    listStyle: { default: 'bullets' },
    errorPlacement: { default: 'bottom' },
    includeNestedErrors: { default: true },
  },
  content: {
    purpose:
      'An order form where each group can collect the errors of its fields in one summary.',
    why: [
      'A message below each field works well in a short form. In a long form, a summary for each group shows which part still needs work.',
      'A group can also show only its own errors. This example lets you compare the two with address, radio button and password groups.',
    ],
    features: [
      {
        feature: 'fieldset',
        use: 'Connects a native `<fieldset>` to a part of the form and shows its messages.',
      },
      {
        feature: 'nestedErrors',
        use: 'Adds the errors of the fields to the summary of the group.',
      },
      {
        feature: 'groupedFeedback',
        use: 'Shows the summary as a card or as plain text.',
      },
      {
        feature: 'warnings',
        use: 'Shows advice about the delivery option with the style of a warning.',
      },
    ],
    tryThis: [
      {
        action: 'Click Street Address, then press Tab.',
        watchFor:
          'A summary below the group lists four errors, with "Shipping street is required" first.',
      },
      {
        action:
          'In the display controls, set Grouped error aggregation mode to Group only.',
        watchFor:
          'The summary goes away, because the group has no errors of its own.',
      },
      {
        action: 'Clear the checkbox for the billing address.',
        watchFor: 'A Billing Address group appears, with its own summary.',
      },
      {
        action: 'Select Express, then press Tab.',
        watchFor:
          '"Express delivery may incur extra fees" appears as a warning.',
      },
    ],
    howItsUsed: [
      {
        feature: 'fieldset',
        where:
          'On each `<fieldset>` element. The delivery options have a group inside a group.',
      },
      {
        feature: 'nestedErrors',
        where: 'On the two address groups and the password group.',
      },
      {
        feature: 'groupedFeedback',
        where:
          'On each group, next to `notificationTitle`, `listStyle` and `errorPlacement`.',
      },
      {
        feature: 'warnings',
        where:
          'In `fieldsetDemoSchema`, as the kind `warn:expedited-shipping`.',
      },
    ],
  },
});
