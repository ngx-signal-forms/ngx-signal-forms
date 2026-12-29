import { defineExample } from '../../examples/define-example';

export const brandTheming = defineExample({
  path: '/form-field-wrapper/brand-theming',
  title: 'Brand Theming',
  loadForm: () =>
    import('./brand-theming.form').then((m) => m.BrandThemingFormComponent),
  fieldTree: (form) => form.brandThemingForm,
  errorStrategy: 'immediate',
  controls: { brandTheme: { default: true } },
  content: {
    purpose:
      'The wrapper in the colors of a brand, for light and dark, with only CSS custom properties.',
    why: [
      'A theme that changes only the primary color leaves the errors, warnings and disabled fields in the stock colors.',
      'This theme sets every color of the wrapper, once for light and once for dark. The text and border colors meet the contrast rules of WCAG 2.2 AA.',
    ],
    features: [
      {
        feature: 'themeTokens',
        use: 'Set the colors, the border radius and the message colors.',
      },
      {
        feature: 'formFieldWrapper',
        use: 'Uses the tokens for each state: focus, error, warning and disabled.',
      },
      {
        feature: 'errorStrategy',
        use: 'Shows the errors on load, so you see the error color at once.',
      },
      {
        feature: 'warnings',
        use: 'Shows a message in the warning color.',
      },
    ],
    tryThis: [
      {
        action: 'In the display controls, select Stock theme.',
        watchFor:
          'The colors and the corners change back to the default. The form stays the same.',
      },
      {
        action: 'Select Brand theme. Type "Acme" in Team name.',
        watchFor:
          '"Team name is required" goes away, and the border changes to the brand color.',
      },
      {
        action: 'Type "7500" in Monthly budget, then press Tab.',
        watchFor:
          '"Budgets above $5,000/mo need finance sign-off" appears in the warning color.',
      },
      {
        action: 'Switch to dark mode with the button below the navigation.',
        watchFor: 'The brand colors change to their dark versions.',
      },
    ],
    howItsUsed: [
      {
        feature: 'themeTokens',
        where:
          'In `brand-theming.theme.css`, on one element around the form. The rest of the page keeps its colors.',
      },
      {
        feature: 'formFieldWrapper',
        where: 'Around the four fields. The template has no theme code.',
      },
      {
        feature: 'errorStrategy',
        where: 'On the `<form>` element, set to `immediate`.',
      },
      {
        feature: 'warnings',
        where: 'On Monthly budget, with `warningError()`.',
      },
    ],
  },
});
