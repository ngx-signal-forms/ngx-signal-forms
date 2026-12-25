import { Component, input, model } from '@angular/core';
import type { ChoiceEntry, TextEntry, ToggleEntry } from '../examples';
import { SegmentedToggleComponent } from '../ui';

/** Draws one standard display control: a choice, a checkbox or a text box. */
@Component({
  selector: 'ngx-control-field',
  imports: [SegmentedToggleComponent],
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    input:focus-visible {
      outline: 2px solid var(--color-border-focus);
      outline-offset: 2px;
    }

    label {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      min-height: 2.75rem;
      font-size: var(--text-sm);
      cursor: pointer;
    }

    input[type='checkbox'] {
      flex: none;
      width: 1.125rem;
      height: 1.125rem;
    }

    input[type='text'] {
      width: 100%;
      min-height: 2.75rem;
      padding: 0.35rem 0.75rem;
      border: 1px solid var(--color-gray-500);
      border-radius: var(--radius-md);
      background: var(--color-bg-elevated);
      color: var(--color-text);
      font-size: var(--text-base);
    }
  `,
  template: `
    @let control = entry();
    @switch (control.kind) {
      @case ('choice') {
        <ngx-segmented-toggle
          [label]="control.title"
          [options]="control.options"
          [(value)]="value"
        />
      }
      @case ('toggle') {
        <label>
          <input
            #checkbox
            type="checkbox"
            [checked]="value()"
            (change)="value.set(checkbox.checked)"
          />
          {{ control.label }}
        </label>
      }
      @case ('text') {
        <input
          #text
          type="text"
          [id]="inputId()"
          [value]="value()"
          (input)="value.set(text.value)"
        />
      }
    }
  `,
})
export class ControlFieldComponent {
  readonly entry = input.required<ChoiceEntry | ToggleEntry | TextEntry>();
  /** The id of the text box, for the label that names it. */
  readonly inputId = input.required<string>();
  readonly value = model.required<unknown>();
}
