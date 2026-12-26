import { defineExample } from '../../examples/define-example';

export const complexForms = defineExample({
  path: '/form-field-wrapper/complex-forms',
  title: 'Complex Forms (Nested + Arrays)',
  loadForm: () =>
    import('./complex-forms.form').then((m) => m.ComplexFormsComponent),
  fieldTree: (form) => form.complexForm,
  controls: {
    errorMode: { default: 'on-touch' },
    appearance: { default: 'outline' },
    orientation: { default: 'vertical' },
    errorPlacement: { default: 'bottom' },
  },
  content: {
    purpose:
      'An application form with nested groups, rows that you can add and remove, and error messages for a whole group.',
    why: [
      'A long form mixes text fields, selects, switches, radio buttons and repeating rows. Each one needs a label, a message and the right ARIA attributes.',
      'Here the wrapper gives each field those parts. A fieldset shows the errors that belong to a group and not to one field, such as two passwords that differ.',
    ],
    features: [
      {
        feature: 'formFieldWrapper',
        use: 'Lays out the label, the control and the messages of each field.',
      },
      {
        feature: 'fieldset',
        use: 'Groups the fields of a section and shows the errors of the group.',
      },
      {
        feature: 'controlKind',
        use: 'Tells the wrapper to lay out a checkbox as a row with its label.',
      },
      {
        feature: 'warnings',
        use: 'Shows advice about a choice with the style of a warning, not of an error.',
      },
      {
        feature: 'focusInvalid',
        use: 'Moves focus to the first invalid field after a failed submit.',
      },
    ],
    tryThis: [
      {
        action:
          'Type "secret12" in Password and "secret13" in Confirm Password, then press Tab.',
        watchFor:
          '"Passwords must match" appears below the group, not below one of the fields.',
      },
      {
        action:
          'In the display controls, set Grouped message placement to Top.',
        watchFor: 'The message moves above the two password fields.',
      },
      {
        action:
          'Select Add Skill, change Level in the new row to 11, then press Tab.',
        watchFor: '"Level must be 1-10" appears in that row only.',
      },
      {
        action: 'Select SMS as the contact method, then press Tab.',
        watchFor:
          '"SMS messages may incur carrier charges" appears as a warning.',
      },
    ],
    howItsUsed: [
      {
        feature: 'formFieldWrapper',
        where:
          'Around each control. Some fields add an icon or a button with the `prefix` and `suffix` attributes.',
      },
      {
        feature: 'fieldset',
        where:
          'Around each section, as the `ngx-form-fieldset` element, with `[field]` set to that part of the form.',
      },
      {
        feature: 'controlKind',
        where:
          'On the notifications checkbox. The newsletter switch does not need it, because its input has `role="switch"`.',
      },
      {
        feature: 'warnings',
        where: 'In `complexFormSchema`, as the kind `warn:sms-rate`.',
      },
      {
        feature: 'focusInvalid',
        where: 'In the submit action, when the form has a blocking error.',
      },
    ],
  },
});
