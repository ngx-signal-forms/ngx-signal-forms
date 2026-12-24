import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  Component,
  computed,
  contentChildren,
  input,
  model,
  output,
  signal,
} from '@angular/core';

import { WizardStepContext, WizardStepDirective } from './wizard-step';

/**
 * Event emitted when attempting to navigate between steps.
 */
export interface WizardNavigationEvent {
  /** The step being navigated from. */
  fromStep: string;
  /** The step being navigated to. */
  toStep: string;
  /** The index of the step being navigated from. */
  fromIndex: number;
  /** The index of the step being navigated to. */
  toIndex: number;
  /** Call to prevent navigation (e.g., if validation fails). */
  preventDefault: () => void;
  /** Whether preventDefault was called. */
  defaultPrevented: boolean;
}

/**
 * Async-aware guard invoked before the wizard commits navigation to a new
 * step. Return `false` (or resolve to `false`) to block the navigation.
 *
 * Prefer this over {@link WizardNavigationEvent.preventDefault} for guards
 * that need to `await` something (e.g. step validation) — `preventDefault`
 * is only checked *synchronously*, immediately after `stepChange` is
 * emitted, so a decision made after an `await` is already too late: the
 * wizard has moved on by the time it runs. `canNavigate` is awaited by
 * `goToStep` before `currentStep` is ever written, so it's safe to perform
 * async validation here.
 */
export type WizardCanNavigate = (
  event: WizardNavigationEvent,
) => boolean | Promise<boolean>;

/**
 * Event emitted when the wizard is submitted.
 */
export interface WizardSubmitEvent {
  /** All step IDs in order. */
  steps: string[];
  /** Steps marked as completed. */
  completedSteps: string[];
}

/**
 * Reusable wizard component with template-based step projection.
 *
 * Uses `ng-template` with `NgTemplateOutlet` for lazy step rendering.
 * Only the active step's content is instantiated, reducing initial load
 * and enabling `@defer` within step templates.
 *
 * @example
 * ```html
 * <ngx-wizard
 *   [(currentStep)]="currentStep"
 *   [completedSteps]="completedSteps()"
 *   (stepChange)="onStepChange($event)"
 *   (wizardSubmit)="onSubmit($event)"
 * >
 *   <ng-template wizardStep="step1" label="Personal Info">
 *     <app-personal-info-form />
 *   </ng-template>
 *
 *   <ng-template wizardStep="step2" label="Address">
 *     @defer {
 *       <app-address-form />
 *     }
 *   </ng-template>
 *
 *   <ng-template wizardStep="review" label="Review">
 *     <app-review />
 *   </ng-template>
 * </ngx-wizard>
 * ```
 */
/**
 * Input types where Enter should advance the wizard. Other types (date,
 * number, range, color, checkbox, …) keep their native Enter behaviour.
 */
const TEXT_LIKE_INPUT_TYPES = new Set([
  'email',
  'password',
  'search',
  'tel',
  'text',
  'url',
]);

@Component({
  selector: 'ngx-wizard',

  imports: [NgTemplateOutlet],
  templateUrl: './wizard.html',
  styleUrl: './wizard.scss',
})
export class WizardComponent {
  // ══════════════════════════════════════════════════════════════════════════
  // Content Children
  // ══════════════════════════════════════════════════════════════════════════

  /** All wizard step directives projected via ng-template. */
  protected readonly steps = contentChildren(WizardStepDirective);

  // ══════════════════════════════════════════════════════════════════════════
  // Inputs
  // ══════════════════════════════════════════════════════════════════════════

  /** Current active step ID (two-way bindable). */
  readonly currentStep = model('');

  /** Array of step IDs that are marked as completed. */
  readonly completedSteps = input<string[]>([]);

  /** Whether to show the built-in navigation buttons. */
  readonly showNavigation = input(true, { transform: booleanAttribute });

  /** Label for the previous button. */
  readonly previousLabel = input('Previous');

  /** Label for the next button. */
  readonly nextLabel = input('Next');

  /** Label for the submit button. */
  readonly submitLabel = input('Submit');

  /** Whether users can navigate to any visited step by clicking. */
  readonly allowStepClick = input(true, { transform: booleanAttribute });

  /**
   * Optional async-aware navigation guard, checked for every attempted
   * transition — direct step selection (`goToStep`, e.g. progress-header
   * clicks) and sequential navigation (`next()`/`previous()`) alike. Both
   * paths run the guard through the shared `#navigateToStep` step; only
   * `goToStep` also checks `canNavigateToStep` first. See
   * {@link WizardCanNavigate}.
   */
  readonly canNavigate = input<WizardCanNavigate | null>(null);

  // ══════════════════════════════════════════════════════════════════════════
  // Outputs
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Emitted before navigating to a different step. Can be prevented via
   * `event.preventDefault()`, but only for *synchronous* guards — the check
   * happens immediately after this emits, before any `canNavigate` promise
   * has settled. Async guards must use the `canNavigate` input instead.
   */
  readonly stepChange = output<WizardNavigationEvent>();

  /** Emitted when the submit button is clicked on the last step. */
  readonly wizardSubmit = output<WizardSubmitEvent>();

  /**
   * Emitted when Enter is pressed in a step's text input while the built-in
   * navigation is hidden (`showNavigation` false), so a host with its own
   * buttons can run its own Next/Submit.
   */
  readonly enterPress = output();

  // ══════════════════════════════════════════════════════════════════════════
  // Internal State
  // ══════════════════════════════════════════════════════════════════════════

  readonly #visitedSteps = signal(new Set());

  // ══════════════════════════════════════════════════════════════════════════
  // Computed Values
  // ══════════════════════════════════════════════════════════════════════════

  protected readonly currentStepIndex = computed(() => {
    const stepId = this.currentStep();
    const allSteps = this.steps();
    const idx = allSteps.findIndex((s) => s.stepId() === stepId);
    // Default to first step if not found
    return Math.max(idx, 0);
  });

  protected readonly activeStep = computed(() => {
    const allSteps = this.steps();
    const idx = this.currentStepIndex();
    return allSteps[idx];
  });

  protected readonly activeStepContext = computed<WizardStepContext>(() => {
    const idx = this.currentStepIndex();
    const step = this.activeStep();
    return {
      $implicit: idx,
      stepNumber: idx + 1,
      isActive: true,
      isCompleted: step ? this.isStepCompleted(step.stepId()) : false,
      canNavigate: true,
    };
  });

  protected readonly progress = computed(() => {
    const allSteps = this.steps();
    if (allSteps.length === 0) return 0;
    // Progress based on completed steps
    const completed = this.completedSteps().length;
    return Math.round((completed / allSteps.length) * 100);
  });

  protected readonly isFirstStep = computed(
    () => this.currentStepIndex() === 0,
  );

  protected readonly isLastStep = computed(() => {
    const allSteps = this.steps();
    return this.currentStepIndex() === allSteps.length - 1;
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Public Methods
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Navigate to a specific step by ID.
   *
   * Gated by {@link canNavigateToStep}: only the current step, an
   * already-visited step, or an already-completed step can be reached this
   * way. This is the guard used by the progress-header step buttons, where
   * jumping to an untouched future step should stay blocked. Sequential
   * navigation via `next()`/`previous()` does NOT go through this gate —
   * see {@link #navigateToStep}.
   *
   * Async by design: after the synchronous `stepChange`/`preventDefault`
   * check, this awaits the `canNavigate` guard (if one is bound) BEFORE
   * writing `currentStep` — so a consumer performing async validation there
   * can reliably block the transition. Callers that only need the
   * synchronous guard (e.g. a simple "booking already confirmed" check) can
   * ignore the returned promise, same as before.
   */
  async goToStep(stepId: string): Promise<void> {
    if (!this.canNavigateToStep(stepId)) {
      return;
    }

    await this.#navigateToStep(stepId);
  }

  /** Navigate to the next step. */
  async next(): Promise<void> {
    const allSteps = this.steps();
    const nextIndex = this.currentStepIndex() + 1;
    const nextStep = allSteps[nextIndex];
    if (nextStep) {
      await this.#navigateToStep(nextStep.stepId());
    }
  }

  /** Navigate to the previous step. */
  async previous(): Promise<void> {
    const allSteps = this.steps();
    const prevIndex = this.currentStepIndex() - 1;
    const prevStep = allSteps[prevIndex];
    if (prevStep) {
      await this.#navigateToStep(prevStep.stepId());
    }
  }

  /**
   * Enter in a text input goes to the next step, or submits on the last one,
   * like Enter in a single-page form. Steps have no submit button, so the
   * browser's implicit submission never fires on its own.
   */
  protected onContentEnter(event: Event): void {
    // Angular types the event of a key-filtered binding as `Event`.
    if (!(event instanceof KeyboardEvent)) return;
    const target = event.target;
    if (event.isComposing || !(target instanceof HTMLInputElement)) return;
    if (!TEXT_LIKE_INPUT_TYPES.has(target.type)) return;
    // An open combobox owns Enter: it picks the active option.
    if (
      target.getAttribute('role') === 'combobox' &&
      target.getAttribute('aria-expanded') === 'true'
    ) {
      return;
    }

    event.preventDefault();
    if (!this.showNavigation()) {
      this.enterPress.emit();
    } else if (this.isLastStep()) {
      this.submit();
    } else {
      void this.next();
    }
  }

  /** Submit the wizard. */
  submit(): void {
    const allSteps = this.steps();
    this.wizardSubmit.emit({
      steps: allSteps.map((s) => s.stepId()),
      completedSteps: this.completedSteps(),
    });
  }

  /** Check if a step is marked as completed. */
  isStepCompleted(stepId: string): boolean {
    return this.completedSteps().includes(stepId);
  }

  /** Check if user can navigate to a step (visited or current). */
  canNavigateToStep(stepId: string): boolean {
    if (!this.allowStepClick()) {
      return false;
    }

    return (
      this.currentStep() === stepId ||
      this.#visitedSteps().has(stepId) ||
      this.isStepCompleted(stepId)
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Private Methods
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Core navigation logic shared by `goToStep()`, `next()`, and
   * `previous()`. Does NOT check `canNavigateToStep()` — sequential
   * navigation by one step is always allowed as long as the `stepChange`
   * event isn't prevented and the `canNavigate` guard (if any) resolves
   * `true`. Callers that need the visited/completed gate (progress-header
   * clicks) must check `canNavigateToStep()` themselves before calling this.
   */
  async #navigateToStep(stepId: string): Promise<void> {
    const fromStep = this.currentStep();
    const fromIndex = this.currentStepIndex();
    const toIndex = this.steps().findIndex((s) => s.stepId() === stepId);

    if (toIndex < 0 || stepId === fromStep) {
      return;
    }

    const event = this.#createNavigationEvent(
      fromStep,
      stepId,
      fromIndex,
      toIndex,
    );
    this.stepChange.emit(event);

    if (event.defaultPrevented) {
      return;
    }

    const guard = this.canNavigate();
    if (guard && !(await guard(event))) {
      return;
    }

    this.#visitedSteps.update((visited) => new Set([...visited, stepId]));
    this.currentStep.set(stepId);
  }

  #createNavigationEvent(
    fromStep: string,
    toStep: string,
    fromIndex: number,
    toIndex: number,
  ): WizardNavigationEvent {
    let defaultPrevented = false;
    return {
      fromStep,
      toStep,
      fromIndex,
      toIndex,
      preventDefault: () => {
        defaultPrevented = true;
      },
      get defaultPrevented() {
        return defaultPrevented;
      },
    };
  }
}
