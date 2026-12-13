export const DEMO_PATHS = {
  yourFirstForm: '/getting-started/your-first-form',
  errorDisplayModes: '/toolkit-core/error-display-modes',
  warningSupport: '/toolkit-core/warning-support',
  fieldsetUtilities: '/headless/fieldset-utilities',
  errorMessageSignal: '/headless/error-message-signal',
  complexForms: '/form-field-wrapper/complex-forms',
  fieldsetAppearance: '/form-field-wrapper/fieldset-appearance',
  groupedFeedback: '/form-field-wrapper/fieldset-appearance/feedback',
  fieldsetComposition: '/form-field-wrapper/complex-forms/fieldset',
  customControls: '/form-field-wrapper/custom-controls',
  labellessFields: '/form-field-wrapper/labelless-fields',
  fieldIdentity: '/form-field-wrapper/field-identity',
  fieldMarking: '/form-field-wrapper/field-marking',
  brandTheming: '/form-field-wrapper/brand-theming',
  zodValidation: '/validation/zod-validation',
  vestValidation: '/validation/vest-validation',
  zodVestValidation: '/validation/zod-vest-validation',
  globalConfiguration: '/advanced-scenarios/global-configuration',
  submissionPatterns: '/advanced-scenarios/submission-patterns',
  advancedWizard: '/advanced-scenarios/advanced-wizard',
  singleModelWizard: '/advanced-scenarios/single-model-wizard',
  routedSteps: '/advanced-scenarios/routed-steps',
  asyncValidation: '/advanced-scenarios/async-validation',
  fieldStatePatterns: '/advanced-scenarios/field-state-patterns',
  crossFieldValidation: '/advanced-scenarios/cross-field-validation',
  storeBinding: '/advanced-scenarios/store-binding',
  serverIntegration: '/advanced-scenarios/server-integration',
  autosave: '/advanced-scenarios/autosave',
  i18n: '/advanced-scenarios/i18n',
} as const;

export const DEMO_CATEGORIES = [
  {
    id: 'getting-started',
    label: 'Getting Started',
    pattern: /^\/getting-started\//u,
    links: [
      {
        path: '/getting-started/your-first-form',
        label: 'Your First Form',
        hasControls: true,
      },
    ],
  },
  {
    id: 'toolkit-core',
    label: 'Toolkit Core',
    pattern: /^\/toolkit-core\//u,
    links: [
      {
        path: '/toolkit-core/error-display-modes',
        label: 'Error Display Modes',
        hasControls: true,
      },
      {
        path: '/toolkit-core/warning-support',
        label: 'Warning Support',
        hasControls: true,
      },
    ],
  },
  {
    id: 'headless',
    label: 'Headless',
    pattern: /^\/headless\//u,
    links: [
      {
        path: '/headless/fieldset-utilities',
        label: 'Fieldset + Utilities',
        hasControls: true,
      },
      {
        path: '/headless/error-message-signal',
        label: 'Error Message Signal',
        hasControls: false,
      },
    ],
  },
  {
    id: 'form-field-wrapper',
    label: 'Form Field Wrapper',
    pattern: /^\/form-field-wrapper\//u,
    links: [
      {
        path: '/form-field-wrapper/complex-forms',
        label: 'Complex Forms (Nested + Arrays)',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/complex-forms/fieldset',
        label: 'Fieldset Composition',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/fieldset-appearance',
        label: 'Fieldset Appearance',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/fieldset-appearance/feedback',
        label: 'Grouped Feedback and Placement',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/custom-controls',
        label: 'Custom Controls',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/labelless-fields',
        label: 'Labelless Fields',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/field-identity',
        label: 'Field Identity (Custom Wrapper)',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/field-marking',
        label: 'Required / Optional Marking',
        hasControls: true,
      },
      {
        path: '/form-field-wrapper/brand-theming',
        label: 'Brand Theming',
        hasControls: true,
      },
    ],
  },
  {
    id: 'validation',
    label: 'Validation',
    pattern: /^\/validation\//u,
    links: [
      {
        path: '/validation/zod-validation',
        label: 'Zod-Only Validation',
        hasControls: true,
      },
      {
        path: '/validation/vest-validation',
        label: 'Vest-Only Validation',
        hasControls: true,
      },
      {
        path: '/validation/zod-vest-validation',
        label: 'Zod + Vest Validation',
        hasControls: true,
      },
    ],
  },
  {
    id: 'advanced-scenarios',
    label: 'Advanced Scenarios',
    pattern: /^\/advanced-scenarios\//u,
    links: [
      {
        path: '/advanced-scenarios/global-configuration',
        label: 'Global Configuration',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/submission-patterns',
        label: 'Submission Patterns',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/advanced-wizard',
        label: 'Advanced Wizard (@ngrx/signals + Zod)',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/single-model-wizard',
        label: 'Single-Model Wizard',
        hasControls: false,
      },
      {
        path: '/advanced-scenarios/routed-steps',
        label: 'Routed Steps (Error Boundaries)',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/async-validation',
        label: 'Async Validation',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/field-state-patterns',
        label: 'Field State Patterns',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/cross-field-validation',
        label: 'Cross-Field Validation',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/store-binding',
        label: 'Store Binding (@ngrx/signals two-way)',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/server-integration',
        label: 'Server Integration',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/autosave',
        label: 'Autosave',
        hasControls: true,
      },
      {
        path: '/advanced-scenarios/i18n',
        label: 'i18n: Runtime Language Switch',
        hasControls: true,
      },
    ],
  },
] as const;

export const SITE_NAME = 'ngx-signal-forms';

/** Document title for a demo route: `<page label> · ngx-signal-forms`. */
export function getRouteTitle(path: string): string {
  for (const category of DEMO_CATEGORIES) {
    const link = category.links.find((l) => l.path === path);
    if (link) return `${link.label} · ${SITE_NAME}`;
  }
  return SITE_NAME;
}

/**
 * The example that owns a URL path: the path itself, or the longest
 * registered example path above it. A child route of an example, such as a
 * routed form step, belongs to that example. An unknown path returns
 * unchanged.
 */
export function getExamplePath(path: string): string {
  let owner = '';
  for (const examplePath of Object.values(DEMO_PATHS)) {
    const owns = path === examplePath || path.startsWith(`${examplePath}/`);
    if (owns && examplePath.length > owner.length) owner = examplePath;
  }
  return owner || path;
}
