import { Component, computed, input, signal } from '@angular/core';
import {
  form,
  FormField,
  type SchemaFn,
  type SchemaPathTree,
  validateStandardSchema,
} from '@angular/forms/signals';
import {
  type ResolvedErrorDisplayStrategy,
  type FormFieldAppearance,
  type FormFieldOrientation,
  createOnInvalidHandler,
  NgxSignalFormToolkit,
  requiredFromStandardSchema,
} from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';
import {
  createZodValidationModel,
  zodBaselineAccountSchema,
  type ZodValidationModel,
} from './zod-validation.schemas';

const zodValidationSchema: SchemaFn<Readonly<ZodValidationModel>> = (
  path: Readonly<SchemaPathTree<Readonly<ZodValidationModel>>>,
) => {
  validateStandardSchema(path, zodBaselineAccountSchema);

  // `validateStandardSchema` registers tree-level errors only — Zod's shape is
  // not statically introspectable, so `aria-required` and the wrapper's auto
  // marker need required-ness wired explicitly per field (issue #118).
  requiredFromStandardSchema(path.firstName, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.lastName, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.email, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.password, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.accountType, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.country, zodBaselineAccountSchema);
};

@Component({
  selector: 'ngx-zod-validation',

  imports: [FormField, NgxSignalFormToolkit, NgxFormField],
  styles: `
    @container (width >= 32rem) {
      .zod-validation-form__pair-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .zod-validation-form--single-column .zod-validation-form__pair-grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <div class="px-6 pt-0 pb-6">
      <h2 class="mb-4 text-xl font-semibold text-balance">
        Zod-Only Validation Demo
      </h2>
      <p class="text-text-muted mb-6">
        This baseline keeps validation intentionally focused: one Zod schema
        supplies structural rules through Angular Signal Forms via
        <code>validateStandardSchema</code>. It is the clean reference before
        adding business policy layers like Vest.
      </p>

      <form
        [formRoot]="accountForm"
        ngxSignalForm
        [errorStrategy]="errorDisplayMode()"
        class="max-w-3xl space-y-6"
        [class.zod-validation-form--single-column]="useSingleColumnFieldRows()"
      >
        <div class="zod-validation-form__pair-grid grid gap-4 @lg:grid-cols-2">
          <ngx-form-field-wrapper
            [formField]="accountForm.firstName"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="zod-only-first-name">First name</label>
            <input
              id="zod-only-first-name"
              autocomplete="given-name"
              type="text"
              [formField]="accountForm.firstName"
            />
          </ngx-form-field-wrapper>

          <ngx-form-field-wrapper
            [formField]="accountForm.lastName"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="zod-only-last-name">Last name</label>
            <input
              id="zod-only-last-name"
              autocomplete="family-name"
              type="text"
              [formField]="accountForm.lastName"
            />
          </ngx-form-field-wrapper>
        </div>

        <div class="zod-validation-form__pair-grid grid gap-4 @lg:grid-cols-2">
          <ngx-form-field-wrapper
            [formField]="accountForm.email"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="zod-only-email">Email</label>
            <input
              id="zod-only-email"
              autocomplete="email"
              type="email"
              [formField]="accountForm.email"
              placeholder="name@example.com"
            />
          </ngx-form-field-wrapper>

          <ngx-form-field-wrapper
            [formField]="accountForm.password"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="zod-only-password">Password</label>
            <input
              id="zod-only-password"
              type="password"
              autocomplete="new-password"
              [formField]="accountForm.password"
            />
            <ngx-form-field-hint> At least 12 characters. </ngx-form-field-hint>
          </ngx-form-field-wrapper>
        </div>

        <div class="zod-validation-form__pair-grid grid gap-4 @lg:grid-cols-2">
          <ngx-form-field-wrapper
            [formField]="accountForm.accountType"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="zod-only-account-type">Account type</label>
            <select
              id="zod-only-account-type"
              [formField]="accountForm.accountType"
            >
              <option value="">Choose one</option>
              <option value="personal">Personal</option>
              <option value="business">Business</option>
            </select>
          </ngx-form-field-wrapper>

          <ngx-form-field-wrapper
            [formField]="accountForm.country"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="zod-only-country">Country</label>
            <select
              id="zod-only-country"
              autocomplete="country"
              [formField]="accountForm.country"
            >
              <option value="">Choose one</option>
              <option value="US">United States</option>
              <option value="DE">Germany</option>
              <option value="NL">Netherlands</option>
              <option value="BE">Belgium</option>
            </select>
          </ngx-form-field-wrapper>
        </div>

        <div
          class="border-info-border bg-info-soft text-text rounded-lg border p-4 text-sm"
        >
          <p class="font-semibold">Zod baseline wiring</p>
          <p>
            Angular maps Zod issues to field errors. Call
            <code>requiredFromStandardSchema</code> for each required field so
            the wrapper shows its marker and the control exposes
            <code>aria-required</code>.
          </p>
          <pre
            class="mt-2 overflow-x-auto"
            tabindex="0"
          ><code>{{ baselineCode }}</code></pre>
        </div>

        @if (submissionMessage()) {
          <div
            class="border-success-border bg-success-soft text-text rounded-lg border p-4 text-sm"
            role="status"
          >
            {{ submissionMessage() }}
          </div>
        }

        <div class="flex gap-4">
          <button type="submit" class="btn-primary">
            @if (accountForm().submitting()) {
              Saving…
            } @else {
              Save baseline form
            }
          </button>

          <button type="button" (click)="resetForm()" class="btn-secondary">
            Reset
          </button>
        </div>
      </form>
    </div>
  `,
})
export class ZodValidationComponent {
  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');
  readonly appearance = input<FormFieldAppearance>('outline');
  readonly orientation = input<FormFieldOrientation>('vertical');

  readonly #model = signal(createZodValidationModel());
  protected readonly submissionMessage = signal<string | null>(null);

  readonly accountForm = form(this.#model, zodValidationSchema, {
    submission: {
      onInvalid: createOnInvalidHandler(),
      action: async () => {
        this.submissionMessage.set(null);
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 500);
        });
        this.submissionMessage.set(
          'Saved. This route uses only Zod structural validation through validateStandardSchema.',
        );
      },
    },
  });

  protected readonly baselineCode = `form(model, (path) => {
  validateStandardSchema(path, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.firstName, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.lastName, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.email, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.password, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.accountType, zodBaselineAccountSchema);
  requiredFromStandardSchema(path.country, zodBaselineAccountSchema);
});`;

  protected readonly useSingleColumnFieldRows = computed(
    () =>
      this.appearance() === 'standard' && this.orientation() === 'horizontal',
  );

  protected resetForm(): void {
    this.accountForm().reset(createZodValidationModel());
    this.submissionMessage.set(null);
  }
}
