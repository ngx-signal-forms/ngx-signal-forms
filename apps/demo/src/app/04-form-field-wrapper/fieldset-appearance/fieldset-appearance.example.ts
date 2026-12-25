import { defineExample } from '../../examples/define-example';

export const fieldsetAppearance = defineExample({
  path: '/form-field-wrapper/fieldset-appearance',
  title: 'Fieldset Appearance',
  loadForm: () =>
    import('../complex-forms/fieldset.form').then(
      (m) => m.FieldsetFormComponent,
    ),
  fieldTree: (form) => form.placementPreviewForm,
  inputs: {
    example: 'appearance',
    includeNestedErrors: true,
    notificationTitle: 'Review the grouped fields below',
  },
  controls: {
    errorMode: { default: 'on-touch' },
    appearance: { default: 'standard' },
    orientation: { default: 'vertical' },
    fieldsetAppearance: { default: 'outline' },
    surfaceTone: { default: 'default' },
    validationSurface: { default: 'never' },
  },
  content: {
    purpose:
      'One address group. You can change its frame, its color and how it shows an error.',
    why: [
      'A group of fields does not always need a box around it. Sometimes the legend is enough, and sometimes a color helps the group stand out.',
      'The toolkit has a separate setting for each of these. A color that you choose for the design does not look like a validation error.',
    ],
    features: [
      {
        feature: 'fieldset',
        use: 'Groups the street and city fields under one legend.',
      },
      {
        feature: 'fieldsetSurface',
        use: 'Set the frame and the color of the group.',
      },
      {
        feature: 'validationSurface',
        use: 'Tints the whole group while it shows an error or a warning.',
      },
    ],
    tryThis: [
      {
        action:
          'In the display controls, set Fieldset appearance to Semantic only.',
        watchFor: 'The frame goes away. The legend and the fields stay.',
      },
      {
        action:
          'Set Fieldset appearance to Bordered and Fieldset surface tone to Info.',
        watchFor: 'The group gets a color, and no error appears.',
      },
      {
        action:
          'Set Validation surface behavior to Tint surface, then select Validate preview.',
        watchFor:
          'The error color replaces the Info color. The summary lists "Street is required" and "City is required".',
      },
      {
        action: 'Select Fill valid values.',
        watchFor: 'The errors go away, and the Info color comes back.',
      },
    ],
    howItsUsed: [
      {
        feature: 'fieldset',
        where:
          'On the `<fieldset>` element, with `[field]` set to the address.',
      },
      {
        feature: 'fieldsetSurface',
        where:
          'On the same element. The fields inside have their own `appearance`.',
      },
      {
        feature: 'validationSurface',
        where: 'On the same element. The default is `never`.',
      },
    ],
  },
});
