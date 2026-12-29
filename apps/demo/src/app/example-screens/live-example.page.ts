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
import { BrandThemeAreaComponent } from '../04-form-field-wrapper/brand-theming/brand-theme-area';
import {
  type ControlEntry,
  type ControlId,
  controlIdsIn,
  CONTROLS,
  type ControlValues,
  type Example,
  type ExampleControls,
} from '../examples';
import {
  AppearanceToggleComponent,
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
import { ControlFieldComponent } from './control-field';
import { ExampleGuideComponent } from './example-guide';
import { ExampleHeaderComponent } from './example-header';

/** The chip texts of the controls that have their own component. */
const OWN_LABELS: Partial<Record<ControlId, Readonly<Record<string, string>>>> =
  {
    errorMode: ERROR_DISPLAY_MODE_LABELS,
    appearance: APPEARANCE_LABELS,
    orientation: ORIENTATION_LABELS,
  };

function chipText(
  id: ControlId,
  entry: ControlEntry,
  values: Partial<ControlValues>,
): string {
  // Plain feedback has no card, so it shows no title.
  if (id === 'notificationTitle' && values.feedbackAppearance === 'plain') {
    return 'Hidden';
  }
  const value = values[id];
  switch (entry.kind) {
    case 'choice': {
      const option = entry.options.find((item) => item.value === value);
      return option?.chip ?? option?.label ?? '';
    }
    case 'toggle':
      return value === true ? entry.on : entry.off;
    case 'text':
      return String(value).trim() || entry.empty;
    case 'own':
      return OWN_LABELS[id]?.[String(value)] ?? '';
    default:
      return entry satisfies never;
  }
}

/** The one rule between controls: outline appearance needs vertical labels. */
function applyRules(values: Partial<ControlValues>): Partial<ControlValues> {
  const { appearance, orientation } = values;
  if (appearance === undefined || orientation === undefined) return values;
  return {
    ...values,
    orientation: normalizeOrientationForAppearance(appearance, orientation),
  };
}

function defaultsOf(controls: ExampleControls): Partial<ControlValues> {
  return applyRules(
    Object.fromEntries(
      controlIdsIn(controls).map((id) => [id, controls[id]?.default]),
    ),
  );
}

/**
 * Runs an example: the guide, the form with the debugger, and the display
 * controls. This page owns the values of the controls and passes them to the
 * form through its inputs.
 */
@Component({
  selector: 'ngx-live-example-page',
  imports: [
    AppearanceToggleComponent,
    BrandThemeAreaComponent,
    ControlFieldComponent,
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
          @if (values().errorMode; as mode) {
            <ngx-error-display-mode-selector
              [modes]="example().controls.errorMode?.modes ?? null"
              [selectedMode]="mode"
              (selectedModeChange)="setValue('errorMode', $event)"
              [embedded]="true"
              display-controls-primary
              class="block min-w-0"
            />
          }
          @for (control of sections(); track control.id) {
            <ngx-display-controls-section
              #section
              [title]="control.entry.title"
              [labelsInput]="control.entry.kind === 'text'"
              [description]="control.entry.description"
            >
              @if (control.entry.kind !== 'own') {
                <ngx-control-field
                  [entry]="control.entry"
                  [inputId]="section.inputId"
                  [value]="control.value"
                  (valueChange)="setValue(control.id, $event)"
                />
              } @else if (control.id === 'appearance') {
                <ngx-appearance-toggle
                  [value]="appearance()"
                  (valueChange)="setValue('appearance', $event)"
                />
              } @else if (control.id === 'orientation') {
                <ngx-orientation-toggle
                  [appearance]="appearance()"
                  [value]="values().orientation ?? 'vertical'"
                  (valueChange)="setValue('orientation', $event)"
                />
              }
            </ngx-display-controls-section>
          }
        </ngx-display-controls-card>
      </ng-template>
    }

    <ngx-example-header [example]="example()" view="live" />
    <ngx-example-guide [content]="example().content" />

    <ngx-brand-theme-area [brandTheme]="values().brandTheme ?? null">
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
                  [errorStrategy]="
                    values().errorMode ?? example().errorStrategy
                  "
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
    </ngx-brand-theme-area>
  `,
})
export class LiveExamplePage {
  /** From the route data. */
  readonly example = input.required<Example>();
  /** The form or live-area class, loaded by the route's resolver. */
  readonly component = input.required<Type<unknown>>();

  /** The value of each control that the example turns on. */
  protected readonly values = linkedSignal(() =>
    defaultsOf(this.example().controls),
  );
  protected readonly appearance = computed(
    () => this.values().appearance ?? 'standard',
  );

  readonly #active = computed(() => {
    const values = this.values();
    return controlIdsIn(this.example().controls).map((id) => {
      const entry: ControlEntry = CONTROLS[id];
      return { id, entry, value: values[id] };
    });
  });
  /** The error mode has its own place at the top of the panel. */
  protected readonly sections = computed(() =>
    this.#active().filter(({ id }) => id !== 'errorMode'),
  );
  protected readonly chips = computed(() =>
    this.#active().map(({ id, entry }) => ({
      label: entry.chip,
      value: chipText(id, entry, this.values()),
    })),
  );
  protected readonly componentInputs = computed(() => ({
    ...this.example().inputs,
    ...Object.fromEntries(
      this.#active().flatMap(({ entry, value }) =>
        entry.input === null ? [] : [[entry.input, value]],
      ),
    ),
  }));

  // Not a `#` field: a private field on a query breaks in the dev server.
  // RightRailComponent has the details.
  private readonly outlet = viewChild(NgComponentOutlet);

  protected readonly fieldTree = computed(() => {
    const form: unknown = this.outlet()?.componentInstance;
    if (form === null || form === undefined) return null;
    return this.example().fieldTree?.(form) ?? null;
  });

  protected setValue(id: ControlId, value: unknown): void {
    this.values.update((values) => applyRules({ ...values, [id]: value }));
  }
}
