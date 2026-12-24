import { Component, model } from '@angular/core';
import type { FormFieldAppearance } from '@ngx-signal-forms/toolkit';
import { APPEARANCE_LABELS, APPEARANCE_OPTIONS } from './appearance.constants';

@Component({
  selector: 'ngx-appearance-toggle',

  template: `
    <div
      class="border-border bg-bg-elevated inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border p-1 shadow-sm [corner-shape:squircle]"
      role="group"
      aria-label="Field appearance"
    >
      @for (appearance of appearanceOptions; track appearance) {
        <button
          type="button"
          (click)="value.set(appearance)"
          [attr.aria-pressed]="value() === appearance"
          [class.bg-selected]="value() === appearance"
          [class.shadow-sm]="value() === appearance"
          [class.text-on-selected]="value() === appearance"
          [class.text-text-muted]="value() !== appearance"
          [class.hover:text-text]="value() !== appearance"
          class="focus-visible:outline-border-focus rounded-xl px-3 py-1.5 text-sm font-medium transition-colors [corner-shape:squircle] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {{ appearanceLabels[appearance] }}
        </button>
      }
    </div>
  `,
})
export class AppearanceToggleComponent {
  protected readonly appearanceLabels = APPEARANCE_LABELS;
  protected readonly appearanceOptions = APPEARANCE_OPTIONS;

  readonly value = model.required<FormFieldAppearance>();
}
