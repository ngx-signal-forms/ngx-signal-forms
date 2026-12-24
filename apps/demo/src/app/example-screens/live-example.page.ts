import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  computed,
  input,
  linkedSignal,
  type Type,
  viewChild,
} from '@angular/core';
import { NgxSignalFormDebugger } from '@ngx-signal-forms/debugger';
import {
  CONTROL_INPUTS,
  type ControlId,
  type ControlValues,
  type Example,
} from '../examples';
import {
  AppearanceToggleComponent,
  type DisplayControlChip,
  DisplayControlsCardComponent,
  DisplayControlsSectionComponent,
  ErrorDisplayModeSelectorComponent,
  NgxPageControlsDirective,
  OrientationToggleComponent,
  SplitLayoutComponent,
} from '../ui';
import { APPEARANCE_LABELS } from '../ui/appearance-toggle';
import { ERROR_DISPLAY_MODE_LABELS } from '../ui/error-display-mode-selector/error-display-mode-selector';
import {
  normalizeOrientationForAppearance,
  ORIENTATION_LABELS,
} from '../ui/orientation-toggle';
import { ExampleGuideComponent } from './example-guide';
import { ExampleHeaderComponent } from './example-header';

/**
 * Runs an example: the guide, the form with the debugger, and the display
 * controls. This page owns the values of the controls and passes them to the
 * form through its inputs.
 */
@Component({
  selector: 'ngx-live-example-page',
  imports: [
    AppearanceToggleComponent,
    DisplayControlsCardComponent,
    DisplayControlsSectionComponent,
    ErrorDisplayModeSelectorComponent,
    ExampleGuideComponent,
    ExampleHeaderComponent,
    NgComponentOutlet,
    NgxPageControlsDirective,
    NgxSignalFormDebugger,
    OrientationToggleComponent,
    SplitLayoutComponent,
  ],
  template: `
    @if (chips().length > 0) {
      <ng-template ngxPageControls>
        <ngx-display-controls-card title="Adjust this form" [chips]="chips()">
          @if (example().controls.errorMode; as control) {
            <ngx-error-display-mode-selector
              [modes]="control.modes ?? null"
              [(selectedMode)]="errorMode"
              [embedded]="true"
              display-controls-primary
              class="block min-w-0"
            />
          }
          @if (example().controls.appearance) {
            <ngx-display-controls-section title="Field appearance">
              <ngx-appearance-toggle [(value)]="appearance" />
            </ngx-display-controls-section>
          }
          @if (example().controls.orientation) {
            <ngx-display-controls-section title="Field orientation">
              <ngx-orientation-toggle
                [appearance]="appearance()"
                [(value)]="orientation"
              />
            </ngx-display-controls-section>
          }
        </ngx-display-controls-card>
      </ng-template>
    }

    <ngx-example-header [example]="example()" view="live" />
    <ngx-example-guide [content]="example().content" />

    @if (example().fieldTree) {
      <ngx-split-layout>
        <div left>
          <ng-container
            [ngComponentOutlet]="component()"
            [ngComponentOutletInputs]="componentInputs()"
          />
        </div>
        @if (fieldTree(); as tree) {
          <div right>
            @defer (on idle) {
              <ngx-signal-form-debugger
                [formTree]="tree"
                [errorStrategy]="debuggerStrategy()"
              />
            } @placeholder {
              <div class="debugger-placeholder" aria-hidden="true"></div>
            } @error {
              <p class="debugger-placeholder">
                The form debugger failed to load.
              </p>
            }
          </div>
        }
      </ngx-split-layout>
    } @else {
      <ng-container
        [ngComponentOutlet]="component()"
        [ngComponentOutletInputs]="componentInputs()"
      />
    }
  `,
})
export class LiveExamplePage {
  /** From the route data. */
  readonly example = input.required<Example>();
  /** The form or live-area class, loaded by the route's resolver. */
  readonly component = input.required<Type<unknown>>();

  protected readonly errorMode = linkedSignal(
    () => this.example().controls.errorMode?.default ?? 'on-touch',
  );
  protected readonly appearance = linkedSignal(
    () => this.example().controls.appearance?.default ?? 'standard',
  );
  /** Snaps to a supported value when the appearance changes. */
  protected readonly orientation = linkedSignal<
    ControlValues['appearance'],
    ControlValues['orientation']
  >({
    source: this.appearance,
    computation: (appearance, previous) =>
      normalizeOrientationForAppearance(
        appearance,
        previous?.value ??
          this.example().controls.orientation?.default ??
          'vertical',
      ),
  });

  /** One entry for each control that the example turns on. */
  readonly #active = computed(() => {
    const { controls } = this.example();
    const errorMode = this.errorMode();
    const appearance = this.appearance();
    const orientation = this.orientation();
    const all: readonly {
      id: ControlId;
      value: string;
      chip: DisplayControlChip;
    }[] = [
      {
        id: 'errorMode',
        value: errorMode,
        chip: { label: 'Mode', value: ERROR_DISPLAY_MODE_LABELS[errorMode] },
      },
      {
        id: 'appearance',
        value: appearance,
        chip: { label: 'Appearance', value: APPEARANCE_LABELS[appearance] },
      },
      {
        id: 'orientation',
        value: orientation,
        chip: { label: 'Orientation', value: ORIENTATION_LABELS[orientation] },
      },
    ];
    return all.filter(({ id }) => controls[id] !== undefined);
  });

  protected readonly chips = computed(() =>
    this.#active().map(({ chip }) => chip),
  );
  protected readonly componentInputs = computed(() =>
    Object.fromEntries(
      this.#active().map(({ id, value }) => [CONTROL_INPUTS[id], value]),
    ),
  );
  protected readonly debuggerStrategy = computed(() =>
    this.example().controls.errorMode ? this.errorMode() : undefined,
  );

  // Not a `#` field: a private field on a query breaks in the dev server.
  // RightRailComponent has the details.
  private readonly outlet = viewChild(NgComponentOutlet);

  protected readonly fieldTree = computed(() => {
    const form: unknown = this.outlet()?.componentInstance;
    if (form === null || form === undefined) return null;
    return this.example().fieldTree?.(form) ?? null;
  });
}
