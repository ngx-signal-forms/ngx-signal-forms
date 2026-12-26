import {
  booleanAttribute,
  Component,
  computed,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  apply,
  email,
  FormField,
  form,
  hidden,
  required,
  schema,
  validate,
} from '@angular/forms/signals';
import {
  createOnInvalidHandler,
  hasOnlyWarnings,
  NgxSignalFormToolkit,
  type ResolvedErrorDisplayStrategy,
  type FormFieldAppearance,
  type FormFieldOrientation,
} from '@ngx-signal-forms/toolkit';
import type { NgxFormFieldListStyle } from '@ngx-signal-forms/toolkit/assistive';
import {
  type NgxFormFieldsetAppearance,
  type NgxFormFieldsetFeedbackAppearance,
  type NgxFormFieldsetSurfaceTone,
  type NgxFormFieldsetValidationSurface,
  type NgxFormFieldErrorPlacement,
  NgxFormField,
} from '@ngx-signal-forms/toolkit/form-field';

import type { FieldsetDemoModel } from './fieldset.model';
import { fieldsetDemoSchema } from './fieldset.validations';
import { BusyButtonDirective } from '../../shared/busy-button.directive';

interface PlacementPreviewModel {
  email: string;
  address: {
    street: string;
    city: string;
  };
  deliveryMethod: string;
}

export type FieldsetExample = 'appearance' | 'feedback' | 'composition';

const createPlacementPreviewValue = (): PlacementPreviewModel => ({
  email: '',
  address: {
    street: '',
    city: '',
  },
  deliveryMethod: '',
});

const placementPreviewSchema = schema<PlacementPreviewModel>((path) => {
  required(path.email, { message: 'Email is required' });
  email(path.email, { message: 'Email format is invalid' });
  required(path.address.street, { message: 'Street is required' });
  required(path.address.city, { message: 'City is required' });
  required(path.deliveryMethod, { message: 'Delivery method is required' });
  validate(path.deliveryMethod, ({ value }) =>
    value() === 'express'
      ? {
          kind: 'warn:express-delivery',
          message: 'Express delivery may incur extra fees',
        }
      : null,
  );
});

/**
 * Fieldset Demo - Demonstrates NgxFormFieldset
 *
 * This example showcases how to group related form fields and display
 * aggregated validation errors using the NgxFormFieldset.
 *
 * 🎯 Key Features Demonstrated:
 * - Grouped address fields with shared validation display
 * - Error aggregation across multiple fields
 * - Deduplication of repeated error messages
 * - Cross-field validation (passwords must match)
 * - Conditional fieldset visibility (billing same as shipping)
 * - WCAG 2.2 compliant accessibility
 *
 * 📚 When to use NgxFormFieldset:
 * - Grouping logically related fields (addresses, password groups)
 * - Showing aggregated errors at the group level
 * - Reducing visual clutter with many field-level errors
 *
 * @example
 * ```html
 * <ngx-fieldset-form errorDisplayMode="on-touch" />
 * ```
 */
@Component({
  selector: 'ngx-fieldset-form',

  imports: [BusyButtonDirective, FormField, NgxSignalFormToolkit, NgxFormField],
  templateUrl: './fieldset.form.html',
  styleUrls: ['./fieldset.form.scss'],
})
export class FieldsetFormComponent {
  readonly example = input<FieldsetExample>('composition');
  /**
   * Error display mode input - controls when errors are shown
   */
  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');
  readonly appearance = input<FormFieldAppearance>('standard');
  readonly orientation = input<FormFieldOrientation>('vertical');
  readonly errorPlacement = input<NgxFormFieldErrorPlacement>('bottom');
  readonly fieldsetAppearance = input<NgxFormFieldsetAppearance>('outline');
  readonly feedbackAppearance =
    input<NgxFormFieldsetFeedbackAppearance>('auto');
  readonly listStyle = input<NgxFormFieldListStyle>('bullets');
  readonly surfaceTone = input<NgxFormFieldsetSurfaceTone>('default');
  readonly validationSurface = input<NgxFormFieldsetValidationSurface>('never');
  readonly notificationTitle = input<string | null | undefined>(null);
  readonly includeNestedErrors = input(false, {
    transform: booleanAttribute,
  });

  /** Plain feedback has no card, so it has no place for a title. */
  protected readonly cardTitle = computed(() =>
    this.feedbackAppearance() === 'plain'
      ? undefined
      : (this.notificationTitle() ?? undefined),
  );

  readonly #placementPreviewModel = signal(createPlacementPreviewValue());
  readonly #onInvalid = createOnInvalidHandler();

  readonly placementPreviewForm = form(
    this.#placementPreviewModel,
    (path) => {
      apply(path, placementPreviewSchema);
      hidden(path.email, { when: () => this.example() !== 'feedback' });
      hidden(path.deliveryMethod, {
        when: () => this.example() !== 'feedback',
      });
    },
    {
      submission: {
        // The action checks for errors itself, so that a warning does not block.
        ignoreValidators: 'all',
        action: (tree) => {
          if (!hasOnlyWarnings(tree().errorSummary())) this.#onInvalid(tree);
          return Promise.resolve();
        },
      },
    },
  );

  /**
   * Initial empty address template
   */
  readonly #emptyAddress = {
    street: '',
    city: '',
    zipCode: '',
    country: '',
  };

  /**
   * Form model signal with default values
   */
  readonly #model = signal<FieldsetDemoModel>({
    shippingAddress: { ...this.#emptyAddress },
    billingAddress: { ...this.#emptyAddress },
    credentials: {
      password: '',
      confirmPassword: '',
    },
    delivery: {
      method: '',
    },
    billingSameAsShipping: true,
  });

  protected readonly orderSubmitted = linkedSignal({
    source: this.#model,
    computation: () => false,
  });

  /**
   * Create form instance with validation schema
   * Exposed as public for debugger access
   */
  readonly fieldsetForm = form(this.#model, fieldsetDemoSchema, {
    submission: {
      ignoreValidators: 'all',
      action: async (tree) => {
        if (!hasOnlyWarnings(tree().errorSummary())) {
          this.#onInvalid(tree);
          return;
        }
        // Clear the status first. A live region announces only a change.
        this.orderSubmitted.set(false);
        const submitted = this.#model();
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 500);
        });
        // An edit or a reset during the request clears the status for good.
        if (this.#model() === submitted) this.orderSubmitted.set(true);
      },
    },
  });

  /**
   * Available countries for dropdown
   */
  protected readonly countries = [
    { value: '', label: 'Select a country' },
    { value: 'US', label: 'United States' },
    { value: 'UK', label: 'United Kingdom' },
    { value: 'CA', label: 'Canada' },
    { value: 'AU', label: 'Australia' },
    { value: 'DE', label: 'Germany' },
    { value: 'NL', label: 'Netherlands' },
  ];

  protected resetPlacementPreview(): void {
    this.placementPreviewForm().reset();
    this.#placementPreviewModel.set(createPlacementPreviewValue());
  }

  protected fillPlacementPreview(): void {
    this.placementPreviewForm().reset({
      email: 'reader@example.com',
      address: { street: 'Keizersgracht 120', city: 'Amsterdam' },
      deliveryMethod: 'express',
    });
  }

  /**
   * Reset form to initial values
   */
  protected resetForm(): void {
    this.fieldsetForm().reset({
      shippingAddress: { ...this.#emptyAddress },
      billingAddress: { ...this.#emptyAddress },
      credentials: {
        password: '',
        confirmPassword: '',
      },
      delivery: {
        method: '',
      },
      billingSameAsShipping: true,
    });
  }
}
