import { Component, computed, input, model } from '@angular/core';
import type {
  FormFieldAppearance,
  FormFieldOrientation,
} from '@ngx-signal-forms/toolkit';
import { SegmentedToggleComponent } from '../segmented-toggle';
import {
  isOrientationDisabledForAppearance,
  ORIENTATION_LABELS,
  ORIENTATION_OPTIONS,
} from './orientation.constants';

@Component({
  selector: 'ngx-orientation-toggle',
  imports: [SegmentedToggleComponent],
  template: `
    <ngx-segmented-toggle
      label="Field orientation"
      [options]="options()"
      [(value)]="value"
    />
  `,
})
export class OrientationToggleComponent {
  readonly appearance = input<FormFieldAppearance>('standard');
  readonly value = model.required<FormFieldOrientation>();

  protected readonly options = computed(() =>
    ORIENTATION_OPTIONS.map((value) => ({
      value,
      label: ORIENTATION_LABELS[value],
      disabled: isOrientationDisabledForAppearance(this.appearance(), value),
    })),
  );
}
