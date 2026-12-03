import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { FormField } from '@angular/forms/signals';

import {
  focusFirstInvalid,
  type FormFieldAppearance,
  type FormFieldOrientation,
  NgxSignalFormToolkit,
  submitWithWarnings,
} from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';
import {
  dayAfter,
  type Destination,
  lastDepartureDate,
  todayPlainDate,
} from '../schemas/wizard.schemas';

import { createTravelerStepForm } from '../forms/traveler-step.form';
import { WizardStore } from '../stores/wizard.store';
import { WizardStepInterface } from '../wizard-step.interface';

type ReadonlyRequirement = Readonly<
  Destination['activities'][number]['requirements'][number]
>;
type ReadonlyActivity = Readonly<
  Omit<Destination['activities'][number], 'requirements'>
> & {
  readonly requirements: readonly ReadonlyRequirement[];
};
type ReadonlyDestination = Readonly<Omit<Destination, 'activities'>> & {
  readonly activities: readonly ReadonlyActivity[];
};

@Component({
  selector: 'ngx-traveler-step',

  imports: [FormField, NgxSignalFormToolkit, NgxFormField],
  template: `
    <div class="traveler-step">
      <h2 #stepHeading class="mb-4 text-xl font-semibold" tabindex="-1">
        Traveler Information
      </h2>

      <form [formRoot]="travelerForm" class="space-y-4">
        <!-- First Name -->
        <ngx-form-field-wrapper
          [formField]="travelerForm.firstName"
          [appearance]="appearance()"
          [orientation]="orientation()"
        >
          <label for="firstName">First Name</label>
          <input
            id="firstName"
            type="text"
            autocomplete="given-name"
            [formField]="travelerForm.firstName"
          />
          <ngx-form-field-hint>
            Enter your legal first name as shown on passport
          </ngx-form-field-hint>
        </ngx-form-field-wrapper>

        <!-- Last Name -->
        <ngx-form-field-wrapper
          [formField]="travelerForm.lastName"
          [appearance]="appearance()"
          [orientation]="orientation()"
        >
          <label for="lastName">Last Name</label>
          <input
            id="lastName"
            type="text"
            autocomplete="family-name"
            [formField]="travelerForm.lastName"
          />
        </ngx-form-field-wrapper>

        <!-- Email -->
        <ngx-form-field-wrapper
          [formField]="travelerForm.email"
          [appearance]="appearance()"
          [orientation]="orientation()"
        >
          <label for="email">Email</label>
          <input
            id="email"
            type="email"
            autocomplete="email"
            [formField]="travelerForm.email"
          />
          <ngx-form-field-hint>
            We'll send booking confirmation to this address
          </ngx-form-field-hint>
        </ngx-form-field-wrapper>

        <!-- Nationality -->
        <ngx-form-field-wrapper
          [formField]="travelerForm.nationality"
          [appearance]="appearance()"
          [orientation]="orientation()"
        >
          <label for="nationality">Nationality</label>
          <input
            id="nationality"
            type="text"
            [formField]="travelerForm.nationality"
          />
        </ngx-form-field-wrapper>

        <fieldset class="mt-4 border-t pt-4">
          <legend class="mb-3 text-lg font-medium">Passport Information</legend>

          <div class="grid grid-cols-1 gap-4 @md:grid-cols-2">
            <!-- Passport Number -->
            <ngx-form-field-wrapper
              [formField]="travelerForm.passportNumber"
              [appearance]="appearance()"
              [orientation]="orientation()"
            >
              <label for="passportNumber">Passport Number</label>
              <input
                id="passportNumber"
                type="text"
                autocapitalize="characters"
                spellcheck="false"
                [formField]="travelerForm.passportNumber"
              />
            </ngx-form-field-wrapper>

            <!-- Passport Expiry with cross-field validation -->
            <ngx-form-field-wrapper
              [formField]="travelerForm.passportExpiry"
              [appearance]="appearance()"
              [orientation]="orientation()"
            >
              <label for="passportExpiry">Expiry Date</label>
              <input
                id="passportExpiry"
                type="date"
                [attr.min]="passportExpiryMin"
                [formField]="travelerForm.passportExpiry"
              />
              <ngx-form-field-hint>
                Must be valid 6 months after trip ends
              </ngx-form-field-hint>
            </ngx-form-field-wrapper>
          </div>
        </fieldset>
      </form>
    </div>
  `,
  styles: `
    .traveler-step {
      padding: 1rem;
    }
  `,
})
export class TravelerStepComponent implements WizardStepInterface {
  readonly appearance = input<FormFieldAppearance>('outline');
  readonly orientation = input<FormFieldOrientation>('vertical');

  readonly #store = inject(WizardStore);
  protected readonly stepHeading =
    viewChild<ElementRef<HTMLHeadingElement>>('stepHeading');

  /**
   * Native `min` for the date picker. A passport that expires today counts as
   * expired, so the first valid day is tomorrow. Zod stays the source of truth.
   */
  protected readonly passportExpiryMin = dayAfter(todayPlainDate().toString());

  // Latest departure date for the passport cross-step rule. It reads the live
  // trip draft, not the committed trip: the user may have edited a date on the
  // trip step and pressed Previous without committing.
  readonly #lastDepartureDate = computed(() =>
    lastDepartureDate(this.#store.destinationsDraft()),
  );

  // Create form using factory function
  readonly #travelerStepForm = createTravelerStepForm(
    this.#store,
    this.#lastDepartureDate,
  );

  // Expose form and computed signals to template
  readonly travelerForm = this.#travelerStepForm.form;
  /** Surfaced for the wizard's live form-state debugger. */
  readonly formTree = this.travelerForm;
  readonly #model = this.#travelerStepForm.model;
  readonly isValid = this.#travelerStepForm.isValid;

  /**
   * Commit form data to store.
   * Transfers local linkedSignal data to store's committed state.
   */
  commitToStore(): void {
    this.#store.setTraveler(this.#model());
  }

  async validateAndFocus(): Promise<boolean> {
    await submitWithWarnings(this.travelerForm, () => Promise.resolve());

    if (this.travelerForm().invalid()) {
      focusFirstInvalid(this.travelerForm);
      return false;
    }

    return true;
  }

  focusHeading(): void {
    this.stepHeading()?.nativeElement.focus();
  }
}
