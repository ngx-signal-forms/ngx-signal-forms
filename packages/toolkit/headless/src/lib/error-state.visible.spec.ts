import {
  ApplicationRef,
  Component,
  computed,
  signal,
  viewChild,
  type Signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  form,
  FormField,
  schema,
  validate,
  type ValidationError,
} from '@angular/forms/signals';
import {
  NgxSignalFormToolkit,
  warningError,
  type ErrorDisplayStrategy,
  type WarningDisplayStrategy,
} from '@ngx-signal-forms/toolkit';
import {
  NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
  type NgxSignalFormFieldVisibilityDescriptor,
  type NgxSignalFormFieldVisibilityRegistry,
} from '@ngx-signal-forms/toolkit/core';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import {
  createErrorState,
  NgxHeadlessErrorState,
  type NgxHeadlessErrorChannels,
} from './error-state';

/**
 * #761: the headless error state owns the visible message state. These specs
 * pin `errorsVisible()` and `warningsVisible()` for every combination of
 * message timing, message presence, the `renders` channel, and direct-errors
 * mode, plus the one registry entry each renderer publishes.
 */

const blockingError: ValidationError = {
  kind: 'required',
  message: 'Password is required',
};
const weakPassword = warningError('weak', 'Consider a stronger password');

/**
 * Timing is "on" with `'immediate'` and "off" with `'on-submit'` before a
 * submit, so each channel's timing can be set on its own.
 */
const errorTiming = (on: boolean): ErrorDisplayStrategy =>
  on ? 'immediate' : 'on-submit';
const warningTiming = (on: boolean): WarningDisplayStrategy =>
  on ? 'immediate' : 'on-submit';

function buildPasswordForm(hasError: boolean, hasWarning: boolean) {
  return TestBed.runInInjectionContext(() =>
    form(
      signal({ password: '' }),
      schema<{ password: string }>((path) => {
        validate(path.password, () => (hasError ? blockingError : null));
        validate(path.password, () => (hasWarning ? weakPassword : null));
      }),
    ),
  );
}

interface Row {
  readonly errorTimingOn: boolean;
  readonly warningTimingOn: boolean;
  readonly hasError: boolean;
  readonly hasWarning: boolean;
}

const BOOLS = [true, false] as const;
const ROWS: readonly Row[] = BOOLS.flatMap((errorTimingOn) =>
  BOOLS.flatMap((warningTimingOn) =>
    BOOLS.flatMap((hasError) =>
      BOOLS.map((hasWarning) => ({
        errorTimingOn,
        warningTimingOn,
        hasError,
        hasWarning,
      })),
    ),
  ),
);

const presence = (hasError: boolean, hasWarning: boolean) =>
  [
    hasError ? 'an error' : 'no error',
    hasWarning ? 'a warning' : 'no warning',
  ].join(', ');

const label = (row: Row) =>
  `error timing ${row.errorTimingOn ? 'on' : 'off'}, ` +
  `warning timing ${row.warningTimingOn ? 'on' : 'off'}, ` +
  presence(row.hasError, row.hasWarning);

describe('createErrorState — visible messages', () => {
  for (const row of ROWS) {
    const errorsVisible = row.errorTimingOn && row.hasError;
    const warningsVisible =
      !errorsVisible && row.warningTimingOn && row.hasWarning;

    it(`${label(row)} → errors ${errorsVisible}, warnings ${warningsVisible}`, () => {
      const passwordForm = buildPasswordForm(row.hasError, row.hasWarning);
      const state = TestBed.runInInjectionContext(() =>
        createErrorState({
          field: passwordForm.password,
          fieldName: 'password',
          strategy: errorTiming(row.errorTimingOn),
          warningStrategy: warningTiming(row.warningTimingOn),
          submittedStatus: 'unsubmitted',
        }),
      );

      expect(state.errorsVisible()).toBe(errorsVisible);
      expect(state.warningsVisible()).toBe(warningsVisible);
    });
  }

  it('accepts getters for strategy and submittedStatus and tracks them', () => {
    const strategy = signal<ErrorDisplayStrategy>('on-submit');
    const submittedStatus = signal<'unsubmitted' | 'submitted'>('unsubmitted');
    const passwordForm = buildPasswordForm(true, false);

    const state = TestBed.runInInjectionContext(() =>
      createErrorState({
        field: passwordForm.password,
        fieldName: 'password',
        strategy: () => strategy(),
        submittedStatus: () => submittedStatus(),
      }),
    );

    expect(state.errorsVisible()).toBe(false);

    submittedStatus.set('submitted');
    expect(state.errorsVisible()).toBe(true);
  });
});

@Component({
  selector: 'ngx-test-visible-host',
  imports: [NgxHeadlessErrorState],
  template: `
    <div
      ngxHeadlessErrorState
      #state="errorState"
      [field]="field()"
      [errorsOverride]="override()"
      [renders]="renders()"
      [strategy]="strategy()"
      [warningStrategy]="warningStrategy()"
      submittedStatus="unsubmitted"
      fieldName="password"
    ></div>
  `,
})
class VisibleHost {
  readonly state = viewChild.required(NgxHeadlessErrorState);
  readonly field = signal<
    ReturnType<typeof buildPasswordForm>['password'] | undefined
  >(undefined);
  readonly override = signal<readonly ValidationError[] | undefined>(undefined);
  readonly renders = signal<NgxHeadlessErrorChannels>('both');
  readonly strategy = signal<ErrorDisplayStrategy>('immediate');
  readonly warningStrategy = signal<WarningDisplayStrategy>('immediate');
}

const CHANNELS: readonly NgxHeadlessErrorChannels[] = [
  'both',
  'errors',
  'warnings',
];

async function renderVisibleHost(
  configure: (host: VisibleHost) => void,
): Promise<NgxHeadlessErrorState> {
  const { fixture } = await render(VisibleHost);
  configure(fixture.componentInstance);
  fixture.detectChanges();
  await TestBed.inject(ApplicationRef).whenStable();
  return fixture.componentInstance.state();
}

describe('NgxHeadlessErrorState — visible messages from the field', () => {
  for (const renders of CHANNELS) {
    for (const row of ROWS) {
      const errorsShown = row.errorTimingOn && row.hasError;
      const errorsVisible = renders !== 'warnings' && errorsShown;
      // In field mode the warning's message timing already waits while the
      // field shows an error, rendered by this template or not (ADR-0007).
      const warningsVisible =
        renders !== 'errors' &&
        !errorsShown &&
        row.warningTimingOn &&
        row.hasWarning;

      it(`renders="${renders}", ${label(row)} → errors ${errorsVisible}, warnings ${warningsVisible}`, async () => {
        const state = await renderVisibleHost((host) => {
          host.field.set(
            buildPasswordForm(row.hasError, row.hasWarning).password,
          );
          host.renders.set(renders);
          host.strategy.set(errorTiming(row.errorTimingOn));
          host.warningStrategy.set(warningTiming(row.warningTimingOn));
        });

        expect(state.errorsVisible()).toBe(errorsVisible);
        expect(state.warningsVisible()).toBe(warningsVisible);
      });
    }
  }
});

describe('NgxHeadlessErrorState — visible messages in direct-errors mode', () => {
  for (const renders of CHANNELS) {
    for (const hasError of BOOLS) {
      for (const hasWarning of BOOLS) {
        // Direct-errors mode leaves timing to the caller, so timing is always
        // "on" here. The rule that a visible error hides the warning still
        // applies.
        const errorsVisible = renders !== 'warnings' && hasError;
        const warningsVisible =
          renders !== 'errors' && !errorsVisible && hasWarning;
        const messages = [
          ...(hasError ? [blockingError] : []),
          ...(hasWarning ? [weakPassword] : []),
        ];
        const messageList = presence(hasError, hasWarning);

        it(`renders="${renders}", ${messageList} → errors ${errorsVisible}, warnings ${warningsVisible}`, async () => {
          const state = await renderVisibleHost((host) => {
            host.override.set(messages);
            host.renders.set(renders);
            // Timing that would hide both channels: direct-errors mode
            // ignores it.
            host.strategy.set('on-submit');
            host.warningStrategy.set('on-submit');
          });

          expect(state.errorsVisible()).toBe(errorsVisible);
          expect(state.warningsVisible()).toBe(warningsVisible);
        });
      }
    }
  }

  it('keeps shouldShowWarnings() on message timing while the error hides the warning', async () => {
    const state = await renderVisibleHost((host) => {
      host.override.set([blockingError, weakPassword]);
    });

    expect(state.shouldShowWarnings()).toBe(true);
    expect(state.warningsVisible()).toBe(false);
  });
});

/**
 * A registry that keeps only active entries, so a spec can see how many
 * entries each field has and when they leave.
 */
function createRecordingRegistry() {
  const active: NgxSignalFormFieldVisibilityDescriptor[] = [];
  let registrations = 0;
  const registry: NgxSignalFormFieldVisibilityRegistry = {
    register(descriptor) {
      registrations++;
      active.push(descriptor);
      return () => {
        const index = active.indexOf(descriptor);
        if (index !== -1) active.splice(index, 1);
      };
    },
    get: (fieldName) =>
      active.findLast((entry) => entry.fieldName === fieldName),
  };
  return {
    registry,
    activeNames: () => active.map((entry) => entry.fieldName),
    registrations: () => registrations,
    entry: (fieldName: string) => registry.get(fieldName),
  };
}

describe('NgxHeadlessErrorState — registry entry', () => {
  it('registers one entry per field and removes it on rename and destroy', async () => {
    const recording = createRecordingRegistry();

    @Component({
      selector: 'ngx-test-visible-registry',
      imports: [NgxHeadlessErrorState],
      providers: [
        {
          provide: NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
          useValue: recording.registry,
        },
      ],
      template: `
        @if (mounted()) {
          <div
            ngxHeadlessErrorState
            [errorsOverride]="errors"
            [fieldName]="name()"
          ></div>
        }
      `,
    })
    class RegistryHost {
      readonly mounted = signal(true);
      readonly name = signal('email');
      readonly errors: readonly ValidationError[] = [blockingError];
    }

    const { fixture } = await render(RegistryHost);
    await fixture.whenStable();

    expect(recording.activeNames()).toEqual(['email']);
    expect(recording.entry('email')?.errorContainerVisible()).toBe(true);
    expect(recording.entry('email')?.warningContainerVisible()).toBe(false);

    fixture.componentInstance.name.set('contact');
    fixture.detectChanges();
    await fixture.whenStable();

    expect(recording.activeNames()).toEqual(['contact']);

    fixture.componentInstance.mounted.set(false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(recording.activeNames()).toEqual([]);
  });

  it('publishes errorsVisible() and warningsVisible() as the registry entry', async () => {
    const recording = createRecordingRegistry();

    @Component({
      selector: 'ngx-test-visible-registry-signals',
      imports: [NgxHeadlessErrorState],
      providers: [
        {
          provide: NGX_SIGNAL_FORM_FIELD_VISIBILITY_REGISTRY,
          useValue: recording.registry,
        },
      ],
      template: `
        <div
          ngxHeadlessErrorState
          [errorsOverride]="errors()"
          fieldName="password"
        ></div>
      `,
    })
    class RegistryHost {
      readonly state = viewChild.required(NgxHeadlessErrorState);
      readonly errors = signal<readonly ValidationError[]>([
        blockingError,
        weakPassword,
      ]);
    }

    const { fixture } = await render(RegistryHost);
    await fixture.whenStable();
    const state = fixture.componentInstance.state();
    const entry = recording.entry('password');

    expect(entry?.errorContainerVisible()).toBe(state.errorsVisible());
    expect(entry?.warningContainerVisible()).toBe(state.warningsVisible());

    fixture.componentInstance.errors.set([weakPassword]);
    fixture.detectChanges();

    expect(state.warningsVisible()).toBe(true);
    expect(entry?.errorContainerVisible()).toBe(false);
    expect(entry?.warningContainerVisible()).toBe(true);
    expect(recording.registrations()).toBe(1);
  });
});

describe('NgxHeadlessErrorState — direct-errors regression (#761)', () => {
  it('shows only the error and links only the error id when given both errors and warnings', async () => {
    @Component({
      selector: 'ngx-test-direct-errors-template',
      imports: [FormField, NgxSignalFormToolkit, NgxHeadlessErrorState],
      template: `
        <form
          [formRoot]="signupForm"
          ngxSignalForm
          errorStrategy="immediate"
          warningStrategy="immediate"
        >
          <label for="password">Password</label>
          <input id="password" [formField]="signupForm.password" />
          <div
            ngxHeadlessErrorState
            #state="errorState"
            [errorsOverride]="passwordErrors"
            fieldName="password"
          >
            @if (state.errorsVisible()) {
              <p [attr.id]="state.errorId()" data-testid="error">
                {{ state.resolvedErrors()[0].message }}
              </p>
            }
            @if (state.warningsVisible()) {
              <p [attr.id]="state.warningId()" data-testid="warning">
                {{ state.resolvedWarnings()[0].message }}
              </p>
            }
          </div>
        </form>
      `,
    })
    class DirectErrorsHost {
      readonly signupForm = form(
        signal({ password: '' }),
        schema<{ password: string }>((path) => {
          validate(path.password, () => blockingError);
          validate(path.password, () => weakPassword);
        }),
      );
      readonly passwordErrors: Signal<readonly ValidationError[]> = computed(
        () => this.signupForm.password().errors(),
      );
    }

    const { container, fixture } = await render(DirectErrorsHost);
    await TestBed.inject(ApplicationRef).whenStable();
    fixture.detectChanges();

    expect(screen.getByTestId('error')).toHaveTextContent(
      'Password is required',
    );
    expect(screen.queryByTestId('warning')).toBeNull();

    const input = container.querySelector('#password');
    expect(input).toHaveAttribute(
      'aria-describedby',
      expect.stringContaining('password-error'),
    );
    expect(input).not.toHaveAttribute(
      'aria-describedby',
      expect.stringContaining('password-warning'),
    );
  });
});
