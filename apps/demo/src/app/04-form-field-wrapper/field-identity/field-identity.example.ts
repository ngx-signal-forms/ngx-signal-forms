import { defineExample } from '../../examples/define-example';

export const fieldIdentity = defineExample({
  path: '/form-field-wrapper/field-identity',
  title: 'Field Identity (Custom Wrapper)',
  loadForm: () =>
    import('./field-identity.form').then((m) => m.FieldIdentityFormComponent),
  fieldTree: (form) => form.identityForm,
  // Both fields start invalid, so the ARIA attributes are there on load.
  controls: { errorMode: { default: 'immediate' } },
  content: {
    purpose:
      'A custom wrapper that names its field, so messages stay linked to a control that makes its own `id`.',
    why: [
      'Some widget libraries generate the `id` of their input. If the message ids follow that `id`, they change when the library changes its numbering.',
      'This wrapper gives the field a fixed name. The box below each field shows the ARIA attributes that the toolkit set.',
    ],
    features: [
      {
        feature: 'fieldIdentity',
        use: 'Gives everything inside the wrapper the same field name.',
      },
      {
        feature: 'hintRegistry',
        use: 'Tells the toolkit which hints belong to the field.',
      },
      {
        feature: 'fieldError',
        use: 'Renders the messages, with ids that start with the field name.',
      },
      {
        feature: 'autoAria',
        use: 'Links the control to its hint and errors, and removes `aria-invalid` while the control is hidden.',
      },
    ],
    tryThis: [
      {
        action: 'Read the box below Email address.',
        watchFor:
          'The control id is generated. `aria-describedby` still lists `emailAddress-hint` and `emailAddress-error`.',
      },
      {
        action: 'Type "you@example.com" in Email address.',
        watchFor:
          '`emailAddress-error` leaves the list, and `emailAddress-hint` stays.',
      },
      {
        action:
          'Clear Email address, then set the error display mode to On Submit.',
        watchFor:
          'The error goes away and `emailAddress-error` leaves the list, until you select Submit.',
      },
      {
        action:
          'Inspect the Delivery note input in the developer tools, then close Delivery instructions.',
        watchFor:
          'The input loses `aria-invalid`. It comes back when you open the section again.',
      },
    ],
    howItsUsed: [
      {
        feature: 'fieldIdentity',
        where:
          'In the `hostDirectives` of the wrapper component, with its `fieldName` input.',
      },
      {
        feature: 'hintRegistry',
        where:
          'In the `providers` of the wrapper, filled from the hints inside it.',
      },
      {
        feature: 'fieldError',
        where:
          'In the template of the wrapper. It takes the error strategy from the form.',
      },
      {
        feature: 'autoAria',
        where: 'In the template of the widget, on its own input.',
      },
    ],
  },
});
