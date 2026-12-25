import { defineExample } from '../../examples/define-example';

export const fieldsetUtilities = defineExample({
  path: '/headless/fieldset-utilities',
  title: 'Fieldset + Utilities',
  loadForm: () =>
    import('./fieldset-utilities.form').then(
      (m) => m.HeadlessFieldsetUtilitiesComponent,
    ),
  fieldTree: (form) => form.deliveryForm,
  controls: { errorMode: { default: 'on-touch' } },
  content: {
    purpose:
      'A delivery form with its own markup, which gets its error state, ids and counts from the toolkit.',
    why: [
      'Use `ngx-form-field-wrapper` for standard inputs, selects, textareas and checkboxes, and for switches, sliders and radio groups. It gives you the layout, the messages and the ARIA attributes.',
      'Go headless when you need to own the markup. Examples are a date range picker, a third-party widget that manages its own focus and ARIA, or a layout that the grid of the wrapper cannot make.',
      'This form shows both headless styles. The email and address fields use directives in the template. The delivery notes use plain functions in the component class.',
    ],
    features: [
      {
        feature: 'headlessErrorSummary',
        use: 'Lists every error in the form, and moves focus to the field of an entry.',
      },
      {
        feature: 'headlessFieldset',
        use: 'Combines the state and the messages of the address fields.',
      },
      {
        feature: 'headlessErrorState',
        use: 'Gives one field its messages, their visibility and their ids.',
      },
      {
        feature: 'headlessFieldName',
        use: 'Gives the label, the input and the messages one shared name.',
      },
      {
        feature: 'errorState',
        use: 'Gives the same state as `ngxHeadlessErrorState`, without a directive.',
      },
      {
        feature: 'characterCountState',
        use: 'Counts the characters, and reports when the text gets close to the limit.',
      },
      {
        feature: 'fieldStateFlags',
        use: 'Gives the touched, dirty, invalid and pending state as signals.',
      },
      {
        feature: 'errorStrategy',
        use: 'Sets when errors appear, for the directives and the functions.',
      },
    ],
    tryThis: [
      {
        action: 'Press Submit, then press "Email is required" in the summary.',
        watchFor:
          'The summary lists every error, and the entry moves focus to Contact email.',
      },
      {
        action: 'Type "ab" in Street, then press Tab.',
        watchFor:
          '"Street must be at least 3 characters" appears below the field and at the top of Shipping address.',
      },
      {
        action: 'Type "ABCDE" in Postal code, then press Tab.',
        watchFor:
          'A warning appears below the field: "Consider the 5-digit ZIP format (optional 4-digit suffix)".',
      },
      {
        action: 'Type "Ring twice" in Delivery notes, then press Tab.',
        watchFor:
          '"Consider adding more detail (20+ characters)" appears, and both character counts show 10/200.',
      },
    ],
    howItsUsed: [
      {
        feature: 'headlessErrorSummary',
        where:
          'At the top of the form. Each entry is a button that calls `entry.focus()`.',
      },
      {
        feature: 'headlessFieldset',
        where:
          'On the Shipping address `<fieldset>`, with `includeNestedErrors` on.',
      },
      {
        feature: 'headlessErrorState',
        where:
          'Around the email and address fields. The template binds `aria-invalid` and `aria-describedby` to it.',
      },
      {
        feature: 'errorState',
        where:
          'In the component class, for the delivery notes. It gets the error mode as an option, because the class is outside the `<form>` element.',
      },
      {
        feature: 'characterCountState',
        where:
          'Above the delivery notes. The `ngx-form-field-character-count` component below them shows the same count.',
      },
    ],
  },
});
