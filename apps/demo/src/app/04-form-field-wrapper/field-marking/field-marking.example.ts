import { defineExample } from '../../examples/define-example';

export const fieldMarking = defineExample({
  path: '/form-field-wrapper/field-marking',
  title: 'Required / Optional Marking',
  loadForm: () =>
    import('./field-marking.form').then((m) => m.FieldMarkingFormComponent),
  fieldTree: (form) => form.markingForm,
  controls: {
    markingMode: { default: 'required' },
    appearance: { default: 'standard' },
    requiredMarker: { default: ' *' },
    optionalMarker: { default: ' (optional)' },
    legendText: { default: '' },
    phoneRequired: { default: false },
  },
  content: {
    purpose:
      'A profile form that marks its required fields, its optional fields, or none of them.',
    why: [
      'An asterisk on every field adds noise when most fields are required. It is then clearer to mark only the optional ones.',
      'The marker is for the eye only. Screen readers get `aria-required` in every mode, so the choice does not change what they announce.',
    ],
    features: [
      {
        feature: 'fieldMarking',
        use: 'Chooses which fields get a marker.',
      },
      {
        feature: 'markingLegend',
        use: 'Explains the marker, and hides when no field has one.',
      },
      {
        feature: 'autoAria',
        use: 'Sets `aria-required` from the validation rules.',
      },
    ],
    tryThis: [
      {
        action:
          'In the display controls, change Required marker to "(required)".',
        watchFor: 'The labels and the legend change together.',
      },
      {
        action: 'Set Marking mode to Mark optional.',
        watchFor:
          'Phone, Company and Short bio get a marker. The legend changes with them.',
      },
      {
        action: 'Select Make the phone field required.',
        watchFor: 'Phone loses its marker, because it is no longer optional.',
      },
      {
        action:
          'Set Marking mode to Mark none. Click Full name, then press Tab.',
        watchFor:
          'No field has a marker, and "Your name is required" still appears.',
      },
    ],
    howItsUsed: [
      {
        feature: 'fieldMarking',
        where:
          'On each `ngx-form-field-wrapper`, next to `requiredMarker` and `optionalMarker`.',
      },
      {
        feature: 'markingLegend',
        where:
          'At the top of the form, with `[formTree]` set to the whole form.',
      },
      {
        feature: 'autoAria',
        where:
          'On each input. The rule for Phone uses `when`, and the attribute follows it.',
      },
    ],
  },
});
