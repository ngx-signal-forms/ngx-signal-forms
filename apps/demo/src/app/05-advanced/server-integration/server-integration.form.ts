import {
  Component,
  afterNextRender,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  resource,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  form,
  FormField,
  type TreeValidationResult,
} from '@angular/forms/signals';
import {
  type ResolvedErrorDisplayStrategy,
  type FormFieldAppearance,
  type FormFieldOrientation,
  createOnInvalidHandler,
  NgxSignalFormToolkit,
} from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';

import { ProfileApiService, TAKEN_EMAIL } from './server-integration.api';
import {
  createEmptyProfileFormModel,
  type ProfileFormModel,
} from './server-integration.model';
import { profileSchema } from './server-integration.validations';
import { BusyButtonDirective } from '../../shared/busy-button.directive';

/**
 * Explicit, statically-typed key list for `ProfileFormModel` — used to walk
 * the server's `fieldErrors` payload without `Object.entries`/`Object.keys`,
 * which widen to `string` and would need an unsafe cast back to
 * `keyof ProfileFormModel`.
 */
const PROFILE_FIELD_KEYS: readonly (keyof ProfileFormModel)[] = [
  'name',
  'email',
];

/**
 * Server Integration Component
 *
 * The real-world "edit record" flow: `resource()` prefills the form from a
 * fake API, `[formRoot]`'s declarative `submission` sends it back, and the
 * `action` maps a rejected save onto both a field error (email) and a
 * form-level banner (general message) via a native `TreeValidationResult` —
 * no toolkit-specific glue required for that mapping.
 */
@Component({
  selector: 'ngx-server-integration',

  imports: [BusyButtonDirective, FormField, NgxSignalFormToolkit, NgxFormField],
  template: `
    <div class="px-6 pt-0 pb-6">
      <h2 class="mb-4 text-xl font-semibold text-balance">
        Server Integration Demo
      </h2>
      <p class="text-text-muted mb-6">
        Prefill from a server record, submit an edit, and map server-side
        field/form errors back onto the form — the flow behind almost every
        "edit profile" screen.
      </p>

      <div
        class="border-info-border bg-info-soft text-text mb-6 rounded-lg border p-4 text-sm"
      >
        <p class="font-semibold">Angular 22 pattern in use</p>
        <ul class="mt-2 list-disc space-y-1 pl-5">
          <li>
            <code>resource()</code> loads the profile. An
            <code>effect()</code> calls <code>reset(record)</code> to set the
            values and clear the dirty and touched states.
          </li>
          <li>
            <code>form(model, schema, &#123; submission &#125;)</code>'s
            <code>action</code> returns a native
            <code>TreeValidationResult</code> — an array of
            <code>&#123; kind, message, fieldTree &#125;</code> — so Angular
            attaches each error to the right field itself, no toolkit-specific
            error-mapping API needed.
          </li>
          <li>
            An error with <strong>no</strong>&ngsp;<code>fieldTree</code>
            attaches to the submitted field itself (the form root here), which
            is how the form-level banner below is populated.
          </li>
          <li>
            Try saving with an empty name. Angular calls
            <code>onInvalid</code> and the toolkit focuses the first invalid
            field. During a save, <code>submitting()</code> prevents a second
            save.
          </li>
        </ul>
      </div>

      <!-- Load-failure announcement. The live region stays rendered (an empty
           div has no height) so it is in the accessibility tree before the
           message is inserted, which is what makes screen readers announce it. -->
      <div role="alert">
        @if (loadFailed()) {
          <div
            class="border-error-border bg-error-soft mb-4 rounded-lg border p-4"
          >
            <div class="flex items-start gap-3">
              <span class="text-2xl" aria-hidden="true">⚠️</span>
              <div>
                <h3 class="text-error mb-1 font-semibold">
                  Could not load profile
                </h3>
                <p class="text-error text-sm">
                  The server did not return your profile. Try again.
                </p>
              </div>
            </div>
          </div>
        }
      </div>

      @if (loadFailed()) {
        <button
          #retryButton
          type="button"
          class="btn-primary"
          (click)="reloadFromServer()"
        >
          Retry
        </button>
      } @else if (isInitialLoad()) {
        <div
          class="border-border bg-bg mb-6 flex items-center gap-3 rounded-lg border p-4"
          role="status"
        >
          <span class="bg-icon-muted h-2 w-2 animate-pulse rounded-full"></span>
          <span class="text-text-muted text-sm">
            Loading profile from server…
          </span>
        </div>
      } @else {
        <form
          [formRoot]="profileForm"
          ngxSignalForm
          [errorStrategy]="errorDisplayMode()"
          class="max-w-md space-y-6"
        >
          <!-- Success banner -->
          <div role="status" class="empty:mb-0">
            @if (saveSucceeded()) {
              <div
                class="border-success-border bg-success-soft rounded-lg border p-4"
              >
                <div class="flex items-start gap-3">
                  <span class="text-2xl" aria-hidden="true">✅</span>
                  <div>
                    <h3 class="text-success mb-1 font-semibold">
                      Profile saved
                    </h3>
                    <p class="text-success text-sm">
                      The server accepted the update.
                      <code>reset(value)</code> cleared <code>dirty</code>/<code
                        >touched</code
                      >
                      without clearing the fields.
                    </p>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Form-level banner: the "formError" half of the rejected save,
               attached to the root field (no fieldTree on the returned error). -->
          <div role="alert" class="empty:mb-0">
            @if (formLevelError(); as formLevelErrorMessage) {
              <div
                class="border-error-border bg-error-soft rounded-lg border p-4"
              >
                <div class="flex items-start gap-3">
                  <span class="text-2xl" aria-hidden="true">⚠️</span>
                  <div>
                    <h3 class="text-error mb-1 font-semibold">
                      Could not save profile
                    </h3>
                    <p class="text-error text-sm">
                      {{ formLevelErrorMessage }}
                    </p>
                  </div>
                </div>
              </div>
            }
          </div>

          <ngx-form-field-wrapper
            [formField]="profileForm.name"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="server-integration-name">Name</label>
            <input
              #nameInput
              autocomplete="name"
              id="server-integration-name"
              type="text"
              [formField]="profileForm.name"
            />
          </ngx-form-field-wrapper>

          <!-- Email field: renders the server's field error through the
               normal wrapper error UI — no special-case markup needed. -->
          <ngx-form-field-wrapper
            [formField]="profileForm.email"
            [appearance]="appearance()"
            [orientation]="orientation()"
          >
            <label for="server-integration-email">Email</label>
            <input
              id="server-integration-email"
              autocomplete="email"
              type="email"
              [formField]="profileForm.email"
            />
            <ngx-form-field-hint>
              Try <code>{{ takenEmail }}</code> to trigger a server rejection.
              Editing this field afterwards clears its server error
              automatically.
            </ngx-form-field-hint>
          </ngx-form-field-wrapper>

          <div
            class="border-border bg-bg rounded-lg border p-4 font-mono text-xs"
          >
            <div>invalid(): {{ profileForm().invalid() }}</div>
            <div>submitting(): {{ profileForm().submitting() }}</div>
            <div>dirty(): {{ profileForm().dirty() }}</div>
            <div>touched(): {{ profileForm().touched() }}</div>
          </div>

          <div class="flex flex-wrap gap-4">
            <button
              type="submit"
              class="btn-primary"
              [ngxBusy]="profileForm().submitting()"
            >
              @if (profileForm().submitting()) {
                Saving…
              } @else {
                Save profile
              }
            </button>

            <button
              type="button"
              class="btn-secondary"
              [ngxBusy]="profileForm().submitting()"
              (click)="resetForm()"
            >
              Reset
            </button>

            <button
              type="button"
              class="btn-secondary"
              [disabled]="
                profileForm().submitting() || profileResource.isLoading()
              "
              (click)="reloadFromServer()"
            >
              @if (profileResource.isLoading()) {
                Reloading…
              } @else {
                Reload from server
              }
            </button>
          </div>
        </form>
      }
    </div>
  `,
})
export class ServerIntegrationComponent {
  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');
  readonly appearance = input<FormFieldAppearance>('outline');
  readonly orientation = input<FormFieldOrientation>('vertical');

  protected readonly takenEmail = TAKEN_EMAIL;

  readonly #api = inject(ProfileApiService);
  readonly #injector = inject(Injector);
  private readonly retryButton =
    viewChild<ElementRef<HTMLButtonElement>>('retryButton');
  private readonly nameInput =
    viewChild<ElementRef<HTMLInputElement>>('nameInput');
  readonly #model = signal<ProfileFormModel>(createEmptyProfileFormModel());
  protected readonly model = this.#model.asReadonly();

  /**
   * `resource()` fetches the profile record. No `params` function is given,
   * so it loads once on creation and again only when `.reload()` is called
   * explicitly (the "Reload from server" button below).
   */
  protected readonly profileResource = resource({
    loader: () => this.#api.loadProfile(),
  });

  /** True only for the very first load — reloads reuse the form UI shell. */
  protected readonly isInitialLoad = computed(
    () => this.profileResource.isLoading() && !this.profileResource.hasValue(),
  );

  /** True while the last load failed; the form is replaced by an error and Retry. */
  protected readonly loadFailed = computed(
    () => this.profileResource.status() === 'error',
  );

  protected readonly saveSucceeded = linkedSignal({
    source: this.#model,
    computation: () => false,
  });

  readonly #onInvalid = createOnInvalidHandler();

  readonly profileForm = form(this.#model, profileSchema, {
    submission: {
      action: async (formData) => {
        this.saveSucceeded.set(false);
        const submitted = formData().value();
        const result = await this.#api.saveProfile(submitted);
        const current = formData().value();
        const changed = PROFILE_FIELD_KEYS.some(
          (key) => current[key] !== submitted[key],
        );

        if (!result.ok) {
          // A field error belongs to the submitted value. The banner belongs
          // to the whole record, so any edit clears it.
          const errors: TreeValidationResult = PROFILE_FIELD_KEYS.flatMap(
            (key) => {
              const message = result.fieldErrors[key];
              if (
                current[key] !== submitted[key] ||
                message === undefined ||
                message === ''
              )
                return [];
              return [
                {
                  kind: 'server-field-error',
                  message,
                  fieldTree: formData[key],
                },
              ];
            },
          );
          if (changed) return errors.length > 0 ? errors : undefined;
          return [
            ...errors,
            { kind: 'server-error', message: result.formError },
          ];
        }

        if (!changed) {
          formData().reset(submitted);
          this.saveSucceeded.set(true);
        }
        return undefined;
      },
      onInvalid: this.#onInvalid,
    },
  });

  /** Root-only errors: the general "formError" lands here (no `fieldTree`). */
  protected readonly formLevelError = computed(
    () =>
      this.profileForm()
        .errors()
        .find((error) => error.kind === 'server-error')?.message ?? null,
  );

  /** True after the visitor asked for a reload; keeps focus moves off page load. */
  #userReload = false;
  /** True after a load failed and until the form is back. */
  #recovering = false;

  constructor() {
    /// Focus follows the swap between the form and the error state: a failed
    /// reload destroys the focused Reload button, and Retry destroys itself,
    /// so without this focus would drop to <body>. Only user-triggered
    /// loads move focus; the first page load must not steal it.
    effect(() => {
      const status = this.profileResource.status();
      untracked(() => {
        if (status === 'error') {
          this.#recovering = true;
          if (this.#userReload) this.#focusAfterRender(this.retryButton);
        } else if (status === 'resolved' || status === 'local') {
          if (this.#recovering && this.#userReload) {
            this.#focusAfterRender(this.nameInput);
          }
          this.#recovering = false;
          this.#userReload = false;
        }
      });
    });

    /// Prefill: whenever the resource resolves (initial load or a manual
    /// `.reload()`), copy the record into the form model and reset touched/
    /// dirty so the freshly loaded values read as pristine.
    effect(() => {
      /// `value()` throws while the resource is in its error state, so guard
      /// on `hasValue()` first.
      if (!this.profileResource.hasValue()) return;
      const record = this.profileResource.value();

      untracked(() => {
        this.profileForm().reset(record);
        this.saveSucceeded.set(false);
      });
    });
  }

  protected resetForm(): void {
    this.profileForm().reset();
  }

  #focusAfterRender(target: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => target()?.nativeElement.focus(), {
      injector: this.#injector,
    });
  }

  protected reloadFromServer(): void {
    this.#userReload = true;
    this.saveSucceeded.set(false);
    this.profileResource.reload();
  }
}
