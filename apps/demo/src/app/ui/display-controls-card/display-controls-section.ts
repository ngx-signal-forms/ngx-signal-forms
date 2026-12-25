import { Component, inject, input } from '@angular/core';
import { PanelHelpService } from './panel-help.service';

let nextId = 0;

@Component({
  selector: 'ngx-display-controls-section',

  styles: `
    :host {
      display: grid;
      gap: 0.5rem;
    }

    :host + :host {
      padding-top: 0.8rem;
      border-top: 1px solid var(--color-border);
    }

    .control-panel__title {
      margin: 0;
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--color-text);
    }

    .control-panel__description {
      margin: -0.1rem 0 0.1rem;
      font-size: var(--text-xs);
      line-height: 1.5;
      color: var(--color-text-muted);
    }
  `,
  template: `
    <h3 class="control-panel__title">
      @if (labelsInput()) {
        <label [attr.for]="inputId">{{ title() }}</label>
      } @else {
        {{ title() }}
      }
    </h3>
    @if (description() && help.showDetails()) {
      <p class="control-panel__description">{{ description() }}</p>
    }
    <ng-content />
  `,
})
export class DisplayControlsSectionComponent {
  protected readonly help = inject(PanelHelpService);

  readonly title = input.required<string>();
  readonly description = input('');
  /** Makes the title the label of the content's input with id `inputId`. */
  readonly labelsInput = input(false);
  /** One per section: the rail and the phone dialog can both hold a copy. */
  readonly inputId = `display-control-${nextId++}`;
}
