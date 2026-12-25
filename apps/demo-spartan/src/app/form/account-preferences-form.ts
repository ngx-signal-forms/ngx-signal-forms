import {
  afterNextRender,
  Component,
  inject,
  Injector,
  signal,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
  schema,
  validate,
} from '@angular/forms/signals';
import {
  createOnInvalidHandler,
  hasOnlyWarnings,
  NgxSignalForm,
  NgxSignalFormAutoAria,
} from '@ngx-signal-forms/toolkit';
import { NgxFormFieldHint } from '@ngx-signal-forms/toolkit/assistive';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import {
  HlmSelect,
  HlmSelectContent,
  HlmSelectItem,
  HlmSelectPortal,
  HlmSelectTrigger,
  HlmSelectValue,
} from '@spartan-ng/helm/select';
import { NgxSpartanFormBundle } from '../wrapper/spartan-form-field';

const plans = [
  { value: 'starter', label: 'Starter' },
  { value: 'pro', label: 'Pro' },
  { value: 'enterprise', label: 'Enterprise' },
] as const;

interface AccountPreferences {
  readonly displayName: string;
  readonly plan: '' | (typeof plans)[number]['value'];
  readonly newsletter: boolean;
}

const accountSchema = schema<AccountPreferences>((path) => {
  required(path.displayName, { message: 'Display name is required' });
  minLength(path.displayName, 3, {
    message: 'Display name must be at least 3 characters',
  });

  // Warning rendered by returning a `ValidationError` whose `kind` starts
  // with `warn:` from inside `validate()`. Surfaces in
  // `<spartan-form-field-error>` via `isWarningError` without blocking submission.
  validate(path.displayName, (ctx) => {
    const value = ctx.value();
    if (value.length >= 3 && value.length < 5) {
      return {
        kind: 'warn:short-display-name',
        message: 'Short names are accepted but easy to confuse with handles',
      };
    }
    return null;
  });

  required(path.plan, { message: 'Choose a plan' });
});

/**
 * Single representative form: text input + select + checkbox composed
 * with real `@spartan-ng/helm` components scaffolded into `packages/demo/spartan-ui`.
 *
 * Each control declares `NgxSignalFormControl` (re-exported
 * from `NgxSpartanFormBundle`) alongside Spartan's helm directives — the
 * toolkit reads control semantics through DI (not DOM heuristics), so
 * combining `[hlmInput] ngxSignalFormControl="…"` is the canonical
 * "alongside" composition the PRD asks the reference to exercise.
 *
 * The wrapper's bound-control discovery
 * (`contentChildren(NgxSignalFormControl)`) relies on
 * the directive being mounted on every helm input — without it, the
 * dev-mode missing-control assertion fires and tier-3 field-name
 * resolution stalls on `null`.
 */
@Component({
  selector: 'ngx-account-preferences-form',

  imports: [
    FormField,
    FormRoot,
    HlmCheckbox,
    HlmInput,
    HlmLabel,
    HlmSelect,
    HlmSelectContent,
    HlmSelectItem,
    HlmSelectPortal,
    HlmSelectTrigger,
    HlmSelectValue,
    NgxFormFieldHint,
    NgxSignalForm,
    NgxSignalFormAutoAria,
    NgxSpartanFormBundle,
  ],
  template: `
    <form [formRoot]="form" ngxSignalForm novalidate>
      <!--
        Text input. The wrapper's selector requires [ngxSpartanFormField]
        (rather than [formField]) so Angular's FormField directive does
        not double-bind to <spartan-form-field>'s host element.
      -->
      <spartan-form-field [ngxSpartanFormField]="form.displayName">
        <label hlmLabel for="display-name">Display name</label>
        <input
          hlmInput
          ngxSignalFormControl="input-like"
          id="display-name"
          type="text"
          placeholder="e.g. Ada Lovelace"
          [formField]="form.displayName"
        />
        <ngx-form-field-hint position="start">
          Public name shown on your profile
        </ngx-form-field-hint>
      </spartan-form-field>

      <!--
        Select. The hlm-select element hosts BrnSelect (the actual form
        control), so [formField] binds there. The native focusable surface
        lives on the hlm-select-trigger button — so the visible <label
        for="plan-trigger"> targets it, while [fieldName]="plan" pins the
        wrapper's id namespace explicitly (rather than relying on tier-3
        falling through to the hlm-select host id, which is invisible to
        the label and easy to forget when refactoring).
      -->
      <!--
        The plan field lives inside a collapsible container so the demo can
        take a bound control's layout box away on demand.

        \`[open]\` + \`(toggle)\` keeps \`planExpanded\` authoritative. A bare
        \`<details>\` toggles without going through Angular, so no change
        detection runs and the layout probe never re-reads. Collapsing the
        section makes \`NgxSpartanFormField\`'s probe report \`false\`, and
        \`data-spartan-invalid\` drops off the wrapper.
      -->
      <details
        class="mt-5 rounded-md border p-4"
        [open]="planExpanded()"
        (toggle)="onPlanToggle($event)"
        data-testid="plan-details"
      >
        <summary class="cursor-pointer text-sm font-medium">
          Plan selection
        </summary>

        <spartan-form-field [ngxSpartanFormField]="form.plan" fieldName="plan">
          <label hlmLabel for="plan-trigger">Plan</label>
          <hlm-select
            id="plan"
            ngxSignalFormControl="input-like"
            [itemToString]="planLabel"
            [formField]="form.plan"
          >
            <hlm-select-trigger buttonId="plan-trigger" class="w-full">
              <hlm-select-value placeholder="Select a plan" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal ariaLabel="Plan">
              @for (plan of plans; track plan.value) {
                <hlm-select-item [value]="plan.value">{{
                  plan.label
                }}</hlm-select-item>
              }
            </hlm-select-content>
          </hlm-select>
        </spartan-form-field>
      </details>

      <!--
        Checkbox. hlm-checkbox's host is display:contents (invisible to
        the accessibility tree) — the real role="checkbox" button lives
        inside <brn-checkbox>. The toolkit-managed describedby chain (hint
        + error/warning ids) only reaches that button through hlm-checkbox's
        own [aria-describedby] *input*, so it's fed explicitly here from
        the wrapper's toolkitAriaDescribedBy signal via the template
        reference (#newsletterField="ngxSpartanFormField"). Brain's
        BrnFieldControlDescribedBy host directive on <hlm-checkbox> writes
        the same chain onto the display:contents host too, which is
        harmless (AT never sees it) but not sufficient on its own.
      -->
      <spartan-form-field
        [ngxSpartanFormField]="form.newsletter"
        #newsletterField="ngxSpartanFormField"
      >
        <div class="flex items-start gap-3">
          <hlm-checkbox
            ngxSignalFormControl="checkbox"
            inputId="newsletter"
            [formField]="form.newsletter"
            [aria-describedby]="newsletterField.toolkitAriaDescribedBy()"
          />
          <div class="flex flex-col gap-1">
            <label hlmLabel for="newsletter">Send me product updates</label>
            <ngx-form-field-hint position="start">
              You can unsubscribe at any time
            </ngx-form-field-hint>
          </div>
        </div>
      </spartan-form-field>

      <button
        type="submit"
        class="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring/40 mt-6 inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium shadow-xs transition-colors outline-none focus-visible:ring-2"
        data-testid="submit-button"
      >
        Save preferences
      </button>
    </form>

    <!-- Always mounted: a live region announces content inserted into it. -->
    <p role="status" class="mt-4 text-sm">
      @if (lastSubmission()) {
        Preferences saved.
      }
    </p>

    @if (lastSubmission(); as snapshot) {
      <pre class="shell__result" data-testid="last-submission">{{
        snapshot
      }}</pre>
    }
  `,
})
export class AccountPreferencesForm {
  readonly #onInvalid = createOnInvalidHandler();
  readonly #injector = inject(Injector);

  protected readonly form = form(
    signal<AccountPreferences>({
      displayName: '',
      plan: '',
      newsletter: false,
    }),
    accountSchema,
    {
      submission: {
        ignoreValidators: 'all',
        action: async () => {
          if (!hasOnlyWarnings(this.form().errorSummary())) {
            this.#revealFirstInvalid();
            return;
          }

          this.lastSubmission.set(JSON.stringify(this.form().value(), null, 2));
        },
      },
    },
  );

  protected readonly lastSubmission = signal<string | null>(null);

  protected readonly plans = plans;

  /** The select trigger shows this label, not the stored value. */
  protected readonly planLabel = (value: string): string =>
    plans.find((plan) => plan.value === value)?.label ?? value;

  /**
   * Drives the `<details>` around the plan select. Bound both ways so a
   * browser-initiated toggle still runs change detection — see the template
   * comment on the `<details>` for why.
   */
  protected readonly planExpanded = signal(true);

  /**
   * A control inside a closed `<details>` cannot take focus, so open the
   * section first and move focus after it has rendered.
   */
  #revealFirstInvalid(): void {
    if (this.form.plan().invalid()) {
      this.planExpanded.set(true);
    }
    afterNextRender(
      () => {
        this.#onInvalid(this.form);
      },
      { injector: this.#injector },
    );
  }

  protected onPlanToggle(event: Event): void {
    if (event.target instanceof HTMLDetailsElement) {
      this.planExpanded.set(event.target.open);
    }
  }
}
