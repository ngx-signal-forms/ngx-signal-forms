import { Component, input, model } from '@angular/core';
import type {
  FormFieldAppearance,
  FormFieldOrientation,
} from '@ngx-signal-forms/toolkit';
import {
  isOrientationDisabledForAppearance,
  ORIENTATION_LABELS,
  ORIENTATION_OPTIONS,
} from './orientation.constants';

@Component({
  selector: 'ngx-orientation-toggle',

  template: `
    <div
      class="border-border bg-bg-elevated inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border p-1 shadow-sm [corner-shape:squircle]"
      role="group"
      aria-label="Field orientation"
    >
      @for (orientation of orientationOptions; track orientation) {
        <button
          type="button"
          (click)="value.set(orientation)"
          [disabled]="isDisabled(orientation)"
          [attr.aria-pressed]="value() === orientation"
          [class.bg-selected]="value() === orientation"
          [class.shadow-sm]="value() === orientation"
          [class.text-on-selected]="value() === orientation"
          [class.text-text-muted]="value() !== orientation"
          [class.hover:text-text]="value() !== orientation"
          class="focus-visible:outline-border-focus rounded-xl px-3 py-1.5 text-sm font-medium transition-colors [corner-shape:squircle] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {{ orientationLabels[orientation] }}
        </button>
      }
    </div>
  `,
})
export class OrientationToggleComponent {
  protected readonly orientationLabels = ORIENTATION_LABELS;
  protected readonly orientationOptions = ORIENTATION_OPTIONS;

  readonly appearance = input<FormFieldAppearance>('standard');
  readonly value = model.required<FormFieldOrientation>();

  protected isDisabled(orientation: FormFieldOrientation): boolean {
    return isOrientationDisabledForAppearance(this.appearance(), orientation);
  }
}
