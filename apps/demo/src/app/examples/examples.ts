import { yourFirstForm } from '../01-getting-started/your-first-form/your-first-form.example';
import { errorDisplayModes } from '../02-toolkit-core/error-display-modes/error-display-modes.example';
import { warningSupport } from '../02-toolkit-core/warning-support/warning-support.example';
import { errorMessageSignal } from '../03-headless/error-message-signal/error-message-signal.example';
import { fieldsetUtilities } from '../03-headless/fieldset-utilities/fieldset-utilities.example';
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
];
