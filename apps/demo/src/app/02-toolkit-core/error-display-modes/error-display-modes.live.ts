import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { NgxSignalFormDebugger } from '@ngx-signal-forms/debugger';
import type { ResolvedErrorDisplayStrategy } from '@ngx-signal-forms/toolkit';
import { SplitLayoutComponent } from '../../ui';
import { ErrorDisplayModesFormComponent } from './error-display-modes.form';

/** Mounts a new form for each error mode, so that every mode starts untouched. */
@Component({
  selector: 'ngx-error-display-modes-live',
  imports: [
    ErrorDisplayModesFormComponent,
    NgTemplateOutlet,
    NgxSignalFormDebugger,
    SplitLayoutComponent,
  ],
  template: `
    <!-- One case for each mode. A single outlet would keep the same form. -->
    @switch (errorDisplayMode()) {
      @case ('immediate') {
        <ng-container [ngTemplateOutlet]="formAndDebugger" />
      }
      @case ('on-touch') {
        <ng-container [ngTemplateOutlet]="formAndDebugger" />
      }
      @case ('on-submit') {
        <ng-container [ngTemplateOutlet]="formAndDebugger" />
      }
    }

    <ng-template #formAndDebugger>
      <ngx-split-layout>
        <ngx-error-display-modes-form
          #formComponent
          [errorDisplayMode]="errorDisplayMode()"
          left
        />
        <div right>
          @defer (on idle) {
            <ngx-signal-form-debugger
              [formTree]="formComponent.productForm"
              [errorStrategy]="errorDisplayMode()"
            />
          } @placeholder {
            <div class="debugger-placeholder" aria-hidden="true"></div>
          } @error {
            <p class="debugger-placeholder">
              The form debugger failed to load.
            </p>
          }
        </div>
      </ngx-split-layout>
    </ng-template>
  `,
})
export class ErrorDisplayModesLiveComponent {
  readonly errorDisplayMode = input.required<ResolvedErrorDisplayStrategy>();
}
