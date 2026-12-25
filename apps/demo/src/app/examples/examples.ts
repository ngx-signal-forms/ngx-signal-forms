import { yourFirstForm } from '../01-getting-started/your-first-form/your-first-form.example';
import { errorDisplayModes } from '../02-toolkit-core/error-display-modes/error-display-modes.example';
import { warningSupport } from '../02-toolkit-core/warning-support/warning-support.example';
import { errorMessageSignal } from '../03-headless/error-message-signal/error-message-signal.example';
import { fieldsetUtilities } from '../03-headless/fieldset-utilities/fieldset-utilities.example';
import { brandTheming } from '../04-form-field-wrapper/brand-theming/brand-theming.example';
import { complexForms } from '../04-form-field-wrapper/complex-forms/complex-forms.example';
import { customControls } from '../04-form-field-wrapper/custom-controls/custom-controls.example';
import { fieldIdentity } from '../04-form-field-wrapper/field-identity/field-identity.example';
import { fieldMarking } from '../04-form-field-wrapper/field-marking/field-marking.example';
import { fieldsetAppearance } from '../04-form-field-wrapper/fieldset-appearance/fieldset-appearance.example';
import { fieldsetComposition } from '../04-form-field-wrapper/fieldset-appearance/fieldset-composition.example';
import { groupedFeedback } from '../04-form-field-wrapper/fieldset-appearance/grouped-feedback.example';
import { labellessFields } from '../04-form-field-wrapper/labelless-fields/labelless-fields.example';
import type { Example } from './define-example';

/**
 * Every example that has a definition, in navigation order. The routes, the
 * navigation, the page titles and the e2e route lists come from this list.
 *
 * The e2e suite loads this file in Node, so a definition must not import
 * Angular code at the top level. Use `import type` and lazy `import()`.
 */
export const EXAMPLES: readonly Example[] = [
  yourFirstForm,
  errorDisplayModes,
  warningSupport,
  fieldsetUtilities,
  errorMessageSignal,
  complexForms,
  fieldsetComposition,
  fieldsetAppearance,
  groupedFeedback,
  customControls,
  labellessFields,
  fieldIdentity,
  fieldMarking,
  brandTheming,
];
