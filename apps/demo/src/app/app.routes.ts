import { Routes } from '@angular/router';
import { getRouteTitle, SITE_NAME } from '@ngx-signal-forms/demo-shared';

/**
 * Demo Application Routes
 *
 * The target shape, an overview route and a live route per example, is in
 * docs/decisions/0016-demo-examples-are-definitions-with-overview-and-live-routes.md.
 *
 * Organized into sections showing progression from onboarding to advanced:
 * 1. Getting Started - Toolkit onboarding and setup best practices
 * 2. Toolkit Core - Error strategy and warning behavior
 * 3. Headless - Renderless primitives and utilities for custom UI systems
 * 4. Form Field Wrapper - Complex forms and custom control integration
 * 5. Validation - Standard Schema baselines and layered validation strategies
 * 6. Advanced Scenarios - Configuration, submission patterns, async state, and orchestration
 */

export const appRoutes: Routes = [
  // Default redirect to onboarding example
  {
    path: '',
    redirectTo: 'getting-started/your-first-form',
    pathMatch: 'full',
  },

  // ========================================
  // GETTING STARTED
  // ========================================
  {
    path: 'getting-started',
    children: [
      { path: '', redirectTo: 'your-first-form', pathMatch: 'full' },
      {
        path: 'your-first-form',
        loadComponent: () =>
          import('./01-getting-started/your-first-form/your-first-form.page').then(
            (m) => m.YourFirstFormPageComponent,
          ),
        title: getRouteTitle('/getting-started/your-first-form'),
      },
    ],
  },

  // ========================================
  // TOOLKIT CORE FEATURES
  // ========================================
  {
    path: 'toolkit-core',
    children: [
      { path: '', redirectTo: 'error-display-modes', pathMatch: 'full' },
      {
        path: 'error-display-modes',
        loadComponent: () =>
          import('./02-toolkit-core/error-display-modes/error-display-modes.page').then(
            (m) => m.ErrorDisplayModesPageComponent,
          ),
        title: getRouteTitle('/toolkit-core/error-display-modes'),
      },
      {
        path: 'warning-support',
        loadComponent: () =>
          import('./02-toolkit-core/warning-support/warning-support.page').then(
            (m) => m.WarningsSupportPageComponent,
          ),
        title: getRouteTitle('/toolkit-core/warning-support'),
      },
    ],
  },

  // ========================================
  // HEADLESS
  // ========================================
  {
    path: 'headless',
    children: [
      { path: '', redirectTo: 'fieldset-utilities', pathMatch: 'full' },
      {
        path: 'fieldset-utilities',
        loadComponent: () =>
          import('./03-headless/fieldset-utilities/fieldset-utilities.page').then(
            (m) => m.HeadlessFieldsetUtilitiesPageComponent,
          ),
        title: getRouteTitle('/headless/fieldset-utilities'),
      },
      {
        path: 'error-message-signal',
        loadComponent: () =>
          import('./03-headless/error-message-signal/error-message-signal.page').then(
            (m) => m.ErrorMessageSignalPageComponent,
          ),
        title: getRouteTitle('/headless/error-message-signal'),
      },
    ],
  },

  // ========================================
  // FORM FIELD WRAPPER
  // ========================================
  {
    path: 'form-field-wrapper',
    children: [
      { path: '', redirectTo: 'complex-forms', pathMatch: 'full' },
      {
        path: 'complex-forms',
        loadComponent: () =>
          import('./04-form-field-wrapper/complex-forms/complex-forms.page').then(
            (m) => m.ComplexFormsPage,
          ),
        title: getRouteTitle('/form-field-wrapper/complex-forms'),
      },
      {
        path: 'complex-forms/fieldset',
        loadComponent: () =>
          import('./04-form-field-wrapper/fieldset-appearance/fieldset-appearance.page').then(
            (m) => m.FieldsetAppearancePage,
          ),
        data: { example: 'composition' },
        title: getRouteTitle('/form-field-wrapper/complex-forms/fieldset'),
      },
      {
        path: 'fieldset-appearance/feedback',
        loadComponent: () =>
          import('./04-form-field-wrapper/fieldset-appearance/fieldset-appearance.page').then(
            (m) => m.FieldsetAppearancePage,
          ),
        data: { example: 'feedback' },
        title: getRouteTitle(
          '/form-field-wrapper/fieldset-appearance/feedback',
        ),
      },
      {
        path: 'fieldset-appearance',
        loadComponent: () =>
          import('./04-form-field-wrapper/fieldset-appearance/fieldset-appearance.page').then(
            (m) => m.FieldsetAppearancePage,
          ),
        title: getRouteTitle('/form-field-wrapper/fieldset-appearance'),
        data: { example: 'appearance' },
      },
      {
        path: 'custom-controls',
        loadComponent: () =>
          import('./04-form-field-wrapper/custom-controls/custom-controls.page').then(
            (m) => m.CustomControlsPage,
          ),
        title: getRouteTitle('/form-field-wrapper/custom-controls'),
      },
      {
        path: 'labelless-fields',
        loadComponent: () =>
          import('./04-form-field-wrapper/labelless-fields/labelless-fields.page').then(
            (m) => m.LabellessFieldsPage,
          ),
        title: getRouteTitle('/form-field-wrapper/labelless-fields'),
      },
      {
        path: 'field-identity',
        loadComponent: () =>
          import('./04-form-field-wrapper/field-identity/field-identity.page').then(
            (m) => m.FieldIdentityPage,
          ),
        title: getRouteTitle('/form-field-wrapper/field-identity'),
      },
      {
        path: 'field-marking',
        loadComponent: () =>
          import('./04-form-field-wrapper/field-marking/field-marking.page').then(
            (m) => m.FieldMarkingPage,
          ),
        title: getRouteTitle('/form-field-wrapper/field-marking'),
      },
      {
        path: 'brand-theming',
        loadComponent: () =>
          import('./04-form-field-wrapper/brand-theming/brand-theming.page').then(
            (m) => m.BrandThemingPage,
          ),
        title: getRouteTitle('/form-field-wrapper/brand-theming'),
      },
    ],
  },

  // ========================================
  // VALIDATION
  // ========================================
  {
    path: 'validation',
    children: [
      { path: '', redirectTo: 'zod-validation', pathMatch: 'full' },
      {
        path: 'zod-validation',
        loadComponent: () =>
          import('./05-advanced/zod-validation/zod-validation.page').then(
            (m) => m.ZodValidationPage,
          ),
        title: getRouteTitle('/validation/zod-validation'),
      },
      {
        path: 'vest-validation',
        loadComponent: () =>
          import('./05-advanced/vest-validation/vest-validation.page').then(
            (m) => m.VestValidationPage,
          ),
        title: getRouteTitle('/validation/vest-validation'),
      },
      {
        path: 'zod-vest-validation',
        loadComponent: () =>
          import('./05-advanced/zod-vest-validation/zod-vest-validation.page').then(
            (m) => m.ZodVestValidationPage,
          ),
        title: getRouteTitle('/validation/zod-vest-validation'),
      },
    ],
  },

  // ========================================
  // ADVANCED SCENARIOS
  // ========================================
  {
    path: 'advanced-scenarios',
    children: [
      { path: '', redirectTo: 'global-configuration', pathMatch: 'full' },
      {
        path: 'global-configuration',
        loadComponent: () =>
          import('./05-advanced/global-configuration/global-configuration.page').then(
            (m) => m.GlobalConfigurationPage,
          ),
        title: getRouteTitle('/advanced-scenarios/global-configuration'),
      },
      {
        path: 'submission-patterns',
        loadComponent: () =>
          import('./05-advanced/submission-patterns/submission-patterns.page').then(
            (m) => m.SubmissionPatternsPage,
          ),
        title: getRouteTitle('/advanced-scenarios/submission-patterns'),
      },
      {
        path: 'advanced-wizard',
        loadChildren: () =>
          import('./05-advanced/advanced-wizard/advanced-wizard.routes'),
      },
      {
        path: 'single-model-wizard',
        loadComponent: () =>
          import('./05-advanced/single-model-wizard/single-model-wizard.page').then(
            (m) => m.SingleModelWizardPageComponent,
          ),
        title: getRouteTitle('/advanced-scenarios/single-model-wizard'),
      },
      {
        path: 'routed-steps',
        loadChildren: () =>
          import('./05-advanced/routed-steps/routed-steps.routes'),
      },
      {
        path: 'async-validation',
        loadComponent: () =>
          import('./05-advanced/async-validation/async-validation.page').then(
            (m) => m.AsyncValidationPageComponent,
          ),
        title: getRouteTitle('/advanced-scenarios/async-validation'),
      },
      {
        path: 'field-state-patterns',
        loadComponent: () =>
          import('./05-advanced/field-state-patterns/field-state-patterns.page').then(
            (m) => m.FieldStatePatternsPageComponent,
          ),
        title: getRouteTitle('/advanced-scenarios/field-state-patterns'),
      },
      {
        path: 'cross-field-validation',
        loadComponent: () =>
          import('./05-advanced/cross-field-validation/cross-field-validation.page').then(
            (m) => m.CrossFieldValidationPageComponent,
          ),
        title: getRouteTitle('/advanced-scenarios/cross-field-validation'),
      },
      {
        path: 'store-binding',
        loadComponent: () =>
          import('./05-advanced/store-binding/store-binding.page').then(
            (m) => m.StoreBindingPage,
          ),
        title: getRouteTitle('/advanced-scenarios/store-binding'),
      },
      {
        path: 'server-integration',
        loadComponent: () =>
          import('./05-advanced/server-integration/server-integration.page').then(
            (m) => m.ServerIntegrationPage,
          ),
        title: getRouteTitle('/advanced-scenarios/server-integration'),
      },
      {
        path: 'autosave',
        loadComponent: () =>
          import('./05-advanced/autosave/autosave.page').then(
            (m) => m.AutosavePage,
          ),
        title: getRouteTitle('/advanced-scenarios/autosave'),
      },
      {
        path: 'i18n',
        loadComponent: () =>
          import('./05-advanced/i18n/i18n.page').then((m) => m.I18nDemoPage),
        title: getRouteTitle('/advanced-scenarios/i18n'),
      },
    ],
  },

  // Unknown URL: say so instead of silently showing the first example
  {
    path: '**',
    loadComponent: () =>
      import('./not-found/not-found.page').then((m) => m.NotFoundPageComponent),
    title: `Page not found · ${SITE_NAME}`,
  },
];
