import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import type {
  ResolvedErrorDisplayStrategy,
  FormFieldAppearance,
  FormFieldOrientation,
} from '@ngx-signal-forms/toolkit';
import {
  createOnInvalidHandler,
  hasOnlyWarnings,
  NgxSignalFormToolkit,
} from '@ngx-signal-forms/toolkit';
import {
  type NgxFormFieldErrorPlacement,
  NgxFormField,
} from '@ngx-signal-forms/toolkit/form-field';
import { SwitchControlComponent } from '../../shared/controls';
import type { ComplexFormModel } from './complex-forms.model';
import { complexFormSchema } from './complex-forms.validations';
import { BusyButtonDirective } from '../../shared/busy-button.directive';

function createInitialComplexFormModel(): ComplexFormModel {
  return {
    personalInfo: {
      firstName: '',
      lastName: '',
      email: '',
      age: 0,
    },
    addressInfo: {
      street: '',
      city: '',
      zipCode: '',
      country: '',
    },
    skills: [{ name: '', level: 1 }],
    contacts: [{ type: 'email', value: '' }],
    credentials: {
      password: '',
      confirmPassword: '',
    },
    preferences: {
      newsletter: false,
      notifications: false,
      contactMethod: '',
    },
  };
}

/**
 * Complex Forms Component
 *
 * Demonstrates NgxFormField with:
 * - Nested object structures
 * - Dynamic arrays (add/remove items)
 * - Maximum code reduction with form field wrapper
 */
@Component({
  selector: 'ngx-complex-forms',

  imports: [
    BusyButtonDirective,
    FormField,
    NgxSignalFormToolkit,
    NgxFormField,
    SwitchControlComponent,
  ],
  styles: `
    :host {
      display: block;
    }

    .complex-form-fieldset {
      /* #471: the fieldset's own gap owns the rhythm between its fields now
         that the field margin defaults to 0. */
      --ngx-signal-form-fieldset-padding: 0;
      --ngx-signal-form-fieldset-border-width: 0;
      --ngx-signal-form-fieldset-content-offset: 0.5rem;
    }

    .complex-array-fieldset {
      /* The array rows own their own spacing via the
         .array-entry-grid + .array-entry-grid rule below, not the
         fieldset gap. */
      --ngx-signal-form-fieldset-gap: 0;
    }

    .complex-form-fieldset--credentials-summary {
      /* The intro paragraph and fields grid here sit close together by
         design, unrelated to #471. */
      --ngx-signal-form-fieldset-gap: 0;
      --ngx-signal-form-fieldset-content-offset: 0;
      --ngx-signal-form-fieldset-message-inset-inline-start: 0.875rem;
      --ngx-signal-form-fieldset-message-padding-inline-start: 0;
      --ngx-signal-form-fieldset-message-padding-inline-end: 0;
      --ngx-signal-form-fieldset-notification-list-style: disc outside;
      --ngx-signal-form-fieldset-message-list-padding-inline-start: 0;
    }

    .choice-group-field {
      --ngx-form-field-selection-group-invalid-bg: #fbdddd;
    }

    .choice-group-field__label {
      color: #324155;
    }

    /* #324155 is 1.94:1 on the dark surface */
    :host-context(.dark) .choice-group-field__label {
      color: var(--color-text-muted);
    }

    .array-empty {
      margin-block: 0.25rem 0.5rem;
      font-size: var(--text-sm);
      color: var(--color-text-muted);
    }

    .preferences-stack {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .array-entry-grid + .array-entry-grid {
      margin-top: 1rem;
    }

    .add-array-button {
      display: flex;
      inline-size: 100%;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      min-block-size: 2.75rem;
      margin-top: 0.5rem;
      margin-bottom: 0.75rem;
      padding: 0.625rem 0.875rem;
      border: 1.5px dotted color-mix(in srgb, #6366f1 55%, #cbd5e1);
      border-radius: 0.75rem;
      background: color-mix(in srgb, #eef2ff 75%, white);
      color: #4338ca;
      font-size: var(--text-sm);
      font-weight: 600;
      letter-spacing: 0.01em;
      transition:
        border-color 150ms ease,
        background-color 150ms ease,
        color 150ms ease,
        transform 150ms ease,
        box-shadow 150ms ease;
    }

    .add-array-button:hover {
      border-color: #4f46e5;
      background: color-mix(in srgb, #e0e7ff 78%, white);
      color: #3730a3;
      box-shadow: 0 10px 24px -18px rgb(79 70 229 / 0.65);
      transform: translateY(-1px);
    }

    .add-array-button:focus-visible {
      outline: 2px solid #6366f1;
      outline-offset: 2px;
    }

    .add-array-button__icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      inline-size: 1.25rem;
      block-size: 1.25rem;
      border-radius: 9999px;
      background: rgb(99 102 241 / 0.12);
      font-size: var(--text-sm);
      line-height: 1;
    }

    :host-context(.dark) {
      .add-array-button {
        border-color: color-mix(in srgb, #818cf8 60%, #475569);
        background: color-mix(in srgb, #312e81 24%, #0f172a);
        color: #c7d2fe;
      }

      .add-array-button:hover {
        border-color: #a5b4fc;
        background: color-mix(in srgb, #3730a3 30%, #0f172a);
        color: #e0e7ff;
        box-shadow: 0 12px 28px -20px rgb(165 180 252 / 0.45);
      }

      .add-array-button__icon {
        background: rgb(165 180 252 / 0.18);
      }
    }
  `,
  templateUrl: './complex-forms.form.html',
})
export class ComplexFormsComponent {
  /** Error display mode input */
  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');

  /** Form field appearance input */
  readonly appearance = input<FormFieldAppearance>('standard');

  readonly orientation = input<FormFieldOrientation>('vertical');

  readonly errorPlacement = input<NgxFormFieldErrorPlacement>('bottom');

  protected readonly personalInfoGridClass = computed(() =>
    this.isStandardHorizontalLayout()
      ? 'grid grid-cols-1 gap-x-4 gap-y-4'
      : 'grid grid-cols-1 gap-x-4 gap-y-4 @lg:grid-cols-2',
  );

  protected readonly addressPairGridClass = computed(() =>
    this.isStandardHorizontalLayout()
      ? 'grid grid-cols-1 gap-x-4 gap-y-4'
      : 'grid grid-cols-1 gap-x-4 gap-y-4 @lg:grid-cols-2',
  );

  /** Form data model */
  readonly #model = signal(createInitialComplexFormModel());
  readonly #host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly #injector = inject(Injector);
  private readonly addSkillButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('addSkillButton');
  private readonly addContactButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('addContactButton');

  readonly #onInvalid = createOnInvalidHandler();

  /** Create form with validation schema */
  readonly complexForm = form(this.#model, complexFormSchema, {
    submission: {
      // The action checks for errors itself, so that a warning does not block.
      ignoreValidators: 'all',
      action: async (tree) => {
        if (!hasOnlyWarnings(tree().errorSummary())) {
          this.#onInvalid(tree);
          return;
        }
        // Simulate async operation
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 500);
        });
        const submitted = tree().value();
        console.log('Complex form submitted:', {
          ...submitted,
          credentials: {
            password: '[redacted]',
            confirmPassword: '[redacted]',
          },
        });
      },
    },
  });

  protected readonly isStandardHorizontalLayout = computed(
    () =>
      this.appearance() === 'standard' && this.orientation() === 'horizontal',
  );

  /**
   * Add new skill to the array
   */
  protected addSkill(): void {
    this.#model.update((data) => ({
      ...data,
      skills: [...data.skills, { name: '', level: 1 }],
    }));
  }

  /**
   * Remove skill at index
   */
  protected removeSkill(index: number): void {
    this.#model.update((data) => ({
      ...data,
      skills: data.skills.filter((_, i) => i !== index),
    }));
    this.#focusAfterRemoval(
      'skill',
      'name',
      index,
      this.#model().skills.length,
      this.addSkillButton(),
    );
  }

  /**
   * Add new contact to the array
   */
  protected addContact(): void {
    this.#model.update((data) => ({
      ...data,
      contacts: [...data.contacts, { type: 'email', value: '' }],
    }));
  }

  /**
   * Remove contact at index
   */
  protected removeContact(index: number): void {
    this.#model.update((data) => ({
      ...data,
      contacts: data.contacts.filter((_, i) => i !== index),
    }));
    this.#focusAfterRemoval(
      'contact',
      'value',
      index,
      this.#model().contacts.length,
      this.addContactButton(),
    );
  }

  /**
   * The remove button leaves the DOM with its row, which drops focus to
   * <body>. Move it to the row that took its place, else the previous row,
   * else the Add button.
   */
  #focusAfterRemoval(
    prefix: string,
    field: string,
    removedIndex: number,
    remaining: number,
    addButton: ElementRef<HTMLButtonElement>,
  ): void {
    afterNextRender(
      () => {
        const target = Math.min(removedIndex, remaining - 1);
        const rowInput =
          target >= 0
            ? this.#host.nativeElement.querySelector<HTMLElement>(
                `#${prefix}-${target}-${field}`,
              )
            : null;
        (rowInput ?? addButton.nativeElement).focus();
      },
      { injector: this.#injector },
    );
  }

  /**
   * Reset form to initial state
   */
  protected resetForm(): void {
    this.#model.set(createInitialComplexFormModel());
    this.complexForm().reset();
  }
}
