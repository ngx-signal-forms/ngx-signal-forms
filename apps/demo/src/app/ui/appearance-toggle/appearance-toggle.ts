import { Component, model } from '@angular/core';
import type { FormFieldAppearance } from '@ngx-signal-forms/toolkit';
import { SegmentedToggleComponent } from '../segmented-toggle';
import { APPEARANCE_LABELS, APPEARANCE_OPTIONS } from './appearance.constants';

@Component({
  selector: 'ngx-appearance-toggle',
  imports: [SegmentedToggleComponent],
  template: `
    <ngx-segmented-toggle
      label="Field appearance"
      [options]="options"
      [(value)]="value"
    />
  `,
})
export class AppearanceToggleComponent {
  protected readonly options = APPEARANCE_OPTIONS.map((value) => ({
    value,
    label: APPEARANCE_LABELS[value],
  }));

  readonly value = model.required<FormFieldAppearance>();
}
