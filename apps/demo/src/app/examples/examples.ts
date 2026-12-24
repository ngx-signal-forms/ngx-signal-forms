import { yourFirstForm } from '../01-getting-started/your-first-form/your-first-form.example';
import type { Example } from './define-example';

/**
 * Every example that has a definition, in navigation order. The routes, the
 * navigation, the page titles and the e2e route lists come from this list.
 *
 * The e2e suite loads this file in Node, so a definition must not import
 * Angular code at the top level. Use `import type` and lazy `import()`.
 */
export const EXAMPLES: readonly Example[] = [yourFirstForm];
