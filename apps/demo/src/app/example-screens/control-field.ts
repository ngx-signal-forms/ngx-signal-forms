import { Component, input, model } from '@angular/core';
import type { ChoiceEntry, TextEntry, ToggleEntry } from '../examples';

/** Draws one standard display control: a choice, a checkbox or a text box. */
@Component({
  selector: 'ngx-control-field',
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .choice {
      display: inline-flex;
      max-width: 100%;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem;
      border: 1px solid
        light-dark(
          color-mix(in oklab, var(--color-gray-200) 80%, transparent),
          var(--color-gray-700)
        );
      border-radius: 1rem;
      corner-shape: squircle;
      background: light-dark(
        color-mix(in oklab, var(--color-white) 80%, transparent),
        color-mix(in oklab, var(--color-gray-800) 90%, transparent)
      );
      padding: 0.25rem;
      box-shadow: 0 1px 2px rgb(15 23 42 / 0.08);
      backdrop-filter: blur(10px);
    }

    button {
      border: 0;
      border-radius: 0.75rem;
      corner-shape: squircle;
      background: transparent;
      padding: 0.375rem 1rem;
      font-size: var(--text-sm);
      line-height: 1.25rem;
      font-weight: 500;
      color: light-dark(var(--color-gray-600), var(--color-gray-300));
      transition:
        color 150ms ease,
        background-color 150ms ease,
        box-shadow 150ms ease;

      &:hover {
        color: light-dark(var(--color-gray-900), var(--color-white));
      }

      &[aria-pressed='true'] {
        background: var(--color-selected);
        box-shadow: 0 1px 2px rgb(15 23 42 / 0.08);
        color: var(--color-on-selected);
      }
    }

    button:focus-visible,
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

    @media (forced-colors: active) {
      button[aria-pressed='true'] {
        outline: 2px solid;
        outline-offset: -2px;
      }
    }
  `,
  template: `
    @let control = entry();
    @switch (control.kind) {
      @case ('choice') {
        <div class="choice" role="group" [attr.aria-label]="control.title">
          @for (option of control.options; track option.value) {
            <button
              type="button"
              [attr.aria-pressed]="option.value === value()"
              (click)="value.set(option.value)"
            >
              {{ option.label }}
            </button>
          }
        </div>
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
          [attr.aria-label]="control.title"
          [value]="value()"
          (input)="value.set(text.value)"
        />
      }
    }
  `,
})
export class ControlFieldComponent {
  readonly entry = input.required<ChoiceEntry | ToggleEntry | TextEntry>();
  readonly value = model.required<unknown>();
}
