import { Component, input, model } from '@angular/core';

export interface SegmentedToggleOption<V> {
  readonly value: V;
  readonly label: string;
  readonly disabled?: boolean;
}

/** A row of buttons that picks one value. */
@Component({
  selector: 'ngx-segmented-toggle',
  host: { role: 'group', '[attr.aria-label]': 'label()' },
  styles: `
    :host {
      display: inline-flex;
      max-width: 100%;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem;
      border: 1px solid var(--color-border);
      border-radius: 1rem;
      corner-shape: squircle;
      background: var(--color-bg-elevated);
      padding: 0.25rem;
      box-shadow: 0 1px 2px
        color-mix(in srgb, var(--color-shadow) 8%, transparent);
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
      color: var(--color-text-muted);
      transition:
        color 150ms ease,
        background-color 150ms ease,
        box-shadow 150ms ease;

      &:hover {
        color: var(--color-text);
      }

      &:focus-visible {
        outline: 2px solid var(--color-border-focus);
        outline-offset: 2px;
      }

      &:disabled {
        cursor: not-allowed;
        opacity: 0.5;
      }

      &[aria-pressed='true'] {
        background: var(--color-selected);
        box-shadow: 0 1px 2px
          color-mix(in srgb, var(--color-shadow) 8%, transparent);
        color: var(--color-on-selected);
      }
    }

    @media (forced-colors: active) {
      button[aria-pressed='true'] {
        outline: 2px solid;
        outline-offset: -2px;
      }
    }
  `,
  template: `
    @for (option of options(); track option.value) {
      <button
        type="button"
        [disabled]="option.disabled ?? false"
        [attr.aria-pressed]="option.value === value()"
        (click)="value.set(option.value)"
      >
        {{ option.label }}
      </button>
    }
  `,
})
export class SegmentedToggleComponent<V> {
  /** The accessible name of the group. */
  readonly label = input.required<string>();
  readonly options = input.required<readonly SegmentedToggleOption<V>[]>();
  readonly value = model.required<V>();
}
