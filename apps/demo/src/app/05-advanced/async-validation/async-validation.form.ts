import { JsonPipe } from '@angular/common';
import {
  Component,
  computed,
  inject,
  Injector,
  input,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import {
  debounce,
  form,
  FormField,
  minLength,
  required,
  schema,
  validateHttp,
} from '@angular/forms/signals';
import {
  type ResolvedErrorDisplayStrategy,
  type FormFieldAppearance,
  type FormFieldOrientation,
  createOnInvalidHandler,
  hasOnlyWarnings,
  NgxSignalFormToolkit,
  warningError,
} from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';
import { filter, firstValueFrom } from 'rxjs';
import { SubmitStatusComponent } from '../../ui/submit-status/submit-status';
import { BusyButtonDirective } from '../../shared/busy-button.directive';

interface Registration {
  username: string;
  usernameOnBlur: string;
}

interface UsernameAvailabilityResponse {
  username: string;
  available: boolean;
}

const registrationSchema = schema<Registration>((path) => {
  required(path.username, { message: 'Username is required' });
  minLength(path.username, 3, {
    message: 'Enter at least 3 characters before checking availability',
  });

  // Async validator simulating API check
  validateHttp(path.username, {
    request: ({ value }) => {
      const username = value().trim();
      return username.length >= 3
        ? `fake-api/check-user/${username}`
        : undefined;
    },
    debounce: 350,
    onSuccess: (response: UsernameAvailabilityResponse, ctx) => {
      if (!response.available) {
        return {
          kind: 'usernameTaken',
          message: `The username "${ctx.value()}" is already taken`,
        };
      }
      return null;
    },
    onError: () =>
      warningError(
        'availabilityUnknown',
        'Could not verify availability — you can still submit, but the name may be taken.',
      ),
  });

  required(path.usernameOnBlur, { message: 'Username is required' });
  minLength(path.usernameOnBlur, 3, {
    message: 'Enter at least 3 characters before checking availability',
  });

  debounce(path.usernameOnBlur, 'blur');

  validateHttp(path.usernameOnBlur, {
    request: ({ value }) => {
      const username = value().trim();
      return username.length >= 3
        ? `fake-api/check-user/${username}`
        : undefined;
    },
    onSuccess: (response: UsernameAvailabilityResponse, ctx) => {
      if (!response.available) {
        return {
          kind: 'usernameTakenOnBlur',
          message: `The username "${ctx.value()}" is already taken`,
        };
      }
      return null;
    },
    onError: () =>
      warningError(
        'availabilityUnknown',
        'Could not verify availability — you can still submit, but the name may be taken.',
      ),
  });
});

@Component({
  selector: 'ngx-async-validation',

  imports: [
    BusyButtonDirective,
    FormField,
    NgxSignalFormToolkit,
    NgxFormField,
    JsonPipe,
    SubmitStatusComponent,
  ],
  template: `
    <div class="px-6 pt-0 pb-6">
      <h2 class="mb-4 text-xl font-semibold text-balance">
        Async Validation Demo
      </h2>
      <p class="mb-6 text-gray-600 dark:text-gray-400">
        Compare two remote-validation timings side by side: typed debounce vs
        blur debounce. Try "admin" in both fields.
      </p>

      <div
        class="mb-6 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100"
      >
        <p class="font-semibold">Angular 22 pattern in use</p>
        <ul class="mt-2 list-disc space-y-1 pl-5">
          <li>
            <code>validateHttp(..., &#123; debounce: 350 &#125;)</code>
            waits for typing to settle before issuing the remote check.
          </li>
          <li>
            For blur-only timing, Angular 22 supports
            <code>debounce(field, 'blur')</code> when the value itself should
            settle only after focus leaves the control.
          </li>
          <li>
            <code>reloadValidation()</code> lets the UI re-run async validators
            after something outside the field changes.
          </li>
          <li>
            <code>getError()</code> reads the latest async error without
            manually searching the error array.
          </li>
          <li>
            <code>onError</code> returns a <code>warningError()</code> instead
            of <code>null</code>. A network failure produces a warning.
            Submission can continue when no blocking errors remain.
          </li>
        </ul>
      </div>

      <form
        [formRoot]="regForm"
        ngxSignalForm
        [errorStrategy]="errorDisplayMode()"
        class="max-w-md space-y-6"
      >
        <ngx-form-field-wrapper
          [formField]="regForm.username"
          [appearance]="appearance()"
          [orientation]="orientation()"
        >
          <label for="username">Username</label>
          <input
            id="username"
            type="text"
            autocomplete="username"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            [formField]="regForm.username"
            placeholder="Try typing 'admin'"
          />

          <!-- Custom suffix for loading state -->
          @if (regForm.username().pending()) {
            <span
              suffix
              class="animate-pulse text-sm text-gray-500 dark:text-gray-400"
            >
              Checking…
            </span>
          }

          <ngx-form-field-hint>
            Debounced while typing (350ms)
          </ngx-form-field-hint>
        </ngx-form-field-wrapper>

        <ngx-form-field-wrapper
          [formField]="regForm.usernameOnBlur"
          [appearance]="appearance()"
          [orientation]="orientation()"
        >
          <label for="usernameOnBlur">Username (blur debounce)</label>
          <input
            id="usernameOnBlur"
            type="text"
            autocomplete="username"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
            [formField]="regForm.usernameOnBlur"
            placeholder="Type, then tab away"
          />

          @if (regForm.usernameOnBlur().pending()) {
            <span
              suffix
              class="animate-pulse text-sm text-gray-500 dark:text-gray-400"
            >
              Checking…
            </span>
          }

          <ngx-form-field-hint>
            Updates on blur via <code>debounce(field, 'blur')</code>
          </ngx-form-field-hint>
        </ngx-form-field-wrapper>

        <div class="flex flex-wrap gap-4">
          <button
            type="submit"
            class="btn-primary"
            [ngxBusy]="regForm().submitting()"
          >
            @if (regForm().pending()) {
              Validating…
            } @else if (regForm().submitting()) {
              Registering…
            } @else {
              Register
            }
          </button>

          <button
            type="button"
            (click)="resetForm()"
            [disabled]="regForm().submitting()"
            class="btn-secondary"
          >
            Reset
          </button>

          <button
            type="button"
            class="btn-secondary"
            [disabled]="!canReloadValidation()"
            (click)="reloadUsernameValidation()"
          >
            Recheck both
          </button>
        </div>

        <div role="status" class="empty:mb-0">
          @if (usernameTakenMessage(); as usernameTakenMessage) {
            <div
              class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100"
            >
              Typing debounce async error via <code>getError()</code>:
              {{ usernameTakenMessage }}
            </div>
          }
        </div>

        <div role="status" class="empty:mb-0">
          @if (usernameTakenOnBlurMessage(); as usernameTakenOnBlurMessage) {
            <div
              class="rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-100"
            >
              Blur debounce async error via <code>getError()</code>:
              {{ usernameTakenOnBlurMessage }}
            </div>
          }
        </div>

        <ngx-submit-status [message]="successMessage()" />

        <!-- State Debugger -->
        <div
          class="mt-8 rounded bg-gray-100 p-4 font-mono text-xs dark:bg-gray-800"
        >
          <div>Typing-debounce pending: {{ regForm.username().pending() }}</div>
          <div>
            Blur-debounce pending: {{ regForm.usernameOnBlur().pending() }}
          </div>
          <div>
            Typing debounce:
            <code>validateHttp(..., &#123; debounce: 350 &#125;)</code>
          </div>
          <div>Blur debounce: <code>debounce(field, 'blur')</code></div>
          <div>
            Typing-debounce errors: {{ regForm.username().errors() | json }}
          </div>
          <div>
            Blur-debounce errors: {{ regForm.usernameOnBlur().errors() | json }}
          </div>
        </div>
      </form>
    </div>
  `,
})
export class AsyncValidationComponent {
  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');
  readonly appearance = input<FormFieldAppearance>('outline');
  readonly orientation = input<FormFieldOrientation>('vertical');

  readonly #model = signal({ username: '', usernameOnBlur: '' });
  readonly #onInvalid = createOnInvalidHandler();
  readonly #injector = inject(Injector);
  protected readonly successMessage = signal('');
  readonly regForm = form(this.#model, registrationSchema, {
    submission: {
      ignoreValidators: 'all',
      action: async (regForm) => {
        this.successMessage.set('');
        // Finish the running checks first. Returning here would drop the
        // submit without telling the user.
        await firstValueFrom(
          toObservable(regForm().pending, { injector: this.#injector }).pipe(
            filter((pending) => !pending),
          ),
        );
        if (!hasOnlyWarnings(regForm().errorSummary())) {
          this.#onInvalid(regForm);
          return;
        }

        // Simulate actual registration delay
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 1000);
        });
        this.successMessage.set('Registration submitted.');
      },
    },
  });
  protected readonly usernameTakenMessage = computed(
    () => this.regForm.username().getError('usernameTaken')?.message ?? null,
  );
  protected readonly usernameTakenOnBlurMessage = computed(
    () =>
      this.regForm.usernameOnBlur().getError('usernameTakenOnBlur')?.message ??
      null,
  );
  protected readonly canReloadValidation = computed(() => {
    const model = this.#model();
    const username = model.username.trim();
    const usernameOnBlur = model.usernameOnBlur.trim();
    const canReloadTyping =
      username.length >= 3 && !this.regForm.username().pending();
    const canReloadBlur =
      usernameOnBlur.length >= 3 && !this.regForm.usernameOnBlur().pending();

    return canReloadTyping || canReloadBlur;
  });

  protected resetForm(): void {
    this.regForm().reset();
    this.#model.set({ username: '', usernameOnBlur: '' });
    this.successMessage.set('');
  }

  protected reloadUsernameValidation(): void {
    this.regForm.username().reloadValidation();
    this.regForm.usernameOnBlur().reloadValidation();
  }
}
