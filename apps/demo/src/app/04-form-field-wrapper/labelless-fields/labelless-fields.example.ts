import { defineExample } from '../../examples/define-example';

export const labellessFields = defineExample({
  path: '/form-field-wrapper/labelless-fields',
  title: 'Labelless Fields',
  loadForm: () =>
    import('./labelless-fields.form').then(
      (m) => m.LabellessFieldsFormComponent,
    ),
  fieldTree: (form) => form.labellessForm,
  controls: {
    errorMode: { default: 'on-touch' },
    appearance: { default: 'standard' },
    orientation: { default: 'vertical' },
  },
  content: {
    purpose:
      'Fields without a visible label that screen readers can still name.',
    why: [
      'A search box with an icon, or a phone number in three parts, often has no label for each input.',
      'When you leave out the label, the wrapper removes the space for it. You must then name the input with `aria-label`, because a placeholder goes away when someone types.',
    ],
    features: [
      {
        feature: 'formFieldWrapper',
        use: 'Removes the space for the label when there is none.',
      },
      {
        feature: 'fieldLayout',
        use: 'Work the same with and without a label.',
      },
      {
        feature: 'autoAria',
        use: 'Links each message to its input, also without a label.',
      },
      {
        feature: 'focusInvalid',
        use: 'Moves focus to the first invalid field after a failed submit.',
      },
    ],
    tryThis: [
      {
        action:
          'In the display controls, set Field orientation to Horizontal and look at section 4.',
        watchFor:
          'The field with a label has a label column. The other field uses the full width.',
      },
      {
        action: 'Type "555" in the middle phone number field, then press Tab.',
        watchFor: '"Phone number must be at least 7 digits" appears below it.',
      },
      {
        action: 'Click the amount field, then press Tab.',
        watchFor: '"Amount must be greater than 0" appears.',
      },
      {
        action: 'Type "1234" in the zip field, then press Tab.',
        watchFor:
          '"Format: 12345 or 12345-6789" appears. The text is wider than the input.',
      },
    ],
    howItsUsed: [
      {
        feature: 'formFieldWrapper',
        where:
          'Around each input, with no `<label>` inside. Only one field in section 4 has a label.',
      },
      {
        feature: 'fieldLayout',
        where:
          'On each wrapper. The amount field always has the outline appearance.',
      },
      {
        feature: 'autoAria',
        where:
          'On each input with `[formField]`. The template adds the `aria-label` itself.',
      },
      {
        feature: 'focusInvalid',
        where: 'In the `submission` options of `form()`, as `onInvalid`.',
      },
    ],
  },
});
