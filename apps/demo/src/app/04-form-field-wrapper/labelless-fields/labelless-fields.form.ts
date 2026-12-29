import { Component, input, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import {
  createOnInvalidHandler,
  NgxSignalFormToolkit,
  type ResolvedErrorDisplayStrategy,
  type FormFieldAppearance,
  type FormFieldOrientation,
} from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';
import { initialLabellessFieldsModel } from './labelless-fields.model';
import { labellessFieldsSchema } from './labelless-fields.validations';

/**
 * Labelless Fields Demo Form.
 *
 * Renders five sections, each demonstrating a legitimate UI pattern where
 * a per-wrapper <label> would feel redundant:
 * 1. Search input with an icon prefix (accessible name via aria-label).
 * 2. Grouped fields under a shared heading (phone number split).
 * 3. Amount input labelled by its card heading.
 * 4. Side-by-side "with vs without label" comparison across appearances.
 * 5. Narrow inputs whose error messages must wrap beyond the input width.
 */
@Component({
  selector: 'ngx-labelless-fields',

  imports: [FormField, NgxSignalFormToolkit, NgxFormField],
  templateUrl: './labelless-fields.html',
  styles: `
    :host {
      display: block;
    }

    .labelless-section {
      border: 1px solid rgb(0 0 0 / 0.08);
      border-radius: 0.5rem;
      padding: 1rem;
      margin-bottom: 1.5rem;
    }

    .labelless-section h3 {
      font-size: var(--text-base);
      font-weight: 600;
      margin: 0 0 0.75rem;
    }

    .phone-row {
      display: grid;
      /* Fixed side columns: a text input has an intrinsic width of about 20
         characters, so 'auto' leaves no space for the phone number. */
      grid-template-columns: 5.5rem minmax(0, 1fr) 4.5rem;
      gap: 0.5rem;
      align-items: start;
    }

    /* Flat 2x2 grid: captions in row 1, wrappers in row 2, so both
       inputs land on the same row baseline even though the left wrapper
       reserves label space and the right one collapses it. */
    .comparison-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: 1rem;
      row-gap: 0.25rem;
      align-items: end;
    }

    .comparison-grid > p {
      font-size: var(--text-xs);
      color: var(--color-text-muted);
      margin: 0;
    }

    /* Shrink the wrapper itself to hug the narrow input, from the app's own
       styling layer -- selecting the toolkit's host tag directly, with no
       view-encapsulation-piercing selector reaching into its internal DOM.
       This narrows the whole field -- label, content, and assistive/error
       area -- rather than only the bordered content box, so long error text
       wraps into a narrower column instead of staying on one full-width
       line. */
    /* Container-owned spacing (#471): these three fields used to get their
       vertical rhythm "for free" from the field wrapper's own default
       margin. Now that the wrapper's margin defaults to 0, this stack
       supplies the gap itself. */
    .narrow-inputs-stack {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .narrow-age ngx-form-field-wrapper,
    .narrow-zip ngx-form-field-wrapper {
      inline-size: fit-content;
      align-self: flex-start;
    }
    .narrow-age input[id='age'] {
      max-width: 5ch;
    }

    .narrow-zip input[id='zipCode'] {
      max-width: 9ch;
    }

    .form-actions {
      display: flex;
      gap: 1rem;
      margin-top: 1rem;
    }
  `,
})
export class LabellessFieldsFormComponent {
  readonly #submitAttempted = signal(false);

  readonly #handleInvalidSubmission = createOnInvalidHandler();

  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');
  readonly appearance = input<FormFieldAppearance>('standard');
  readonly orientation = input<FormFieldOrientation>('vertical');

  readonly #model = signal(initialLabellessFieldsModel);

  readonly labellessForm = form(this.#model, labellessFieldsSchema, {
    submission: {
      action: () => Promise.resolve(null),
      onInvalid: (formTree) => {
        this.#submitAttempted.set(true);
        this.#handleInvalidSubmission(formTree);
      },
    },
  });
}
