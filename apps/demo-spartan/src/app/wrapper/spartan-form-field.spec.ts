import {
  Component,
  provideZonelessChangeDetection,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormField,
  FormRoot,
  form,
  required,
  schema,
  validate,
} from '@angular/forms/signals';
import {
  NgxSignalForm,
  NgxSignalFormAutoAria,
  provideNgxSignalFormsConfig,
  warningError,
} from '@ngx-signal-forms/toolkit';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { NgxFormFieldHint } from '@ngx-signal-forms/toolkit/assistive';
import { describe, expect, it } from 'vitest';
// The guard is test-only and no toolkit entry point exports it.
// oxlint-disable-next-line @nx/enforce-module-boundaries
import { expectConsole } from '../../../../../packages/toolkit/core/utilities/testing/console-guard';
import { provideNgxSpartanForms } from './index';
import {
  NgxSpartanFormBundle,
  NgxSpartanFormField,
} from './spartan-form-field';

interface WarningTimingModel {
  nickname: string;
}

const warningTimingSchema = schema<WarningTimingModel>((path) => {
  validate(path.nickname, (ctx) => {
    const trimmed = (ctx.value() ?? '').trim();
    if (trimmed.length > 0 && trimmed.length < 3) {
      return warningError(
        'short-nickname',
        'Short nicknames are easy to confuse.',
      );
    }
    return null;
  });
});

/**
 * Host harness with the form's blocking-error strategy set to `on-submit`
 * (`NgxSpartanFormField` has no `strategy` input of its own — the wrapper
 * only resolves it from the ambient `[ngxSignalForm]` context) and the
 * field's own `warningStrategy="immediate"` explicit, so the two cascades
 * can only agree by chance — never because one reads the other (ADR-0007;
 * see issue #506).
 */
@Component({
  selector: 'ngx-warning-timing-host',
  imports: [
    FormField,
    FormRoot,
    NgxSignalForm,
    NgxSignalFormAutoAria,
    NgxSpartanFormBundle,
    HlmInput,
    HlmLabel,
  ],
  template: `
    <form [formRoot]="nicknameForm" ngxSignalForm errorStrategy="on-submit">
      <spartan-form-field
        [ngxSpartanFormField]="nicknameForm.nickname"
        fieldName="nickname"
        warningStrategy="immediate"
      >
        <label hlmLabel for="nickname">Nickname</label>
        <input
          hlmInput
          id="nickname"
          type="text"
          [formField]="nicknameForm.nickname"
          ngxSignalFormControl="input-like"
        />
      </spartan-form-field>
    </form>
  `,
})
class WarningTimingHostComponent {
  protected readonly model = signal<WarningTimingModel>({ nickname: '' });
  readonly nicknameForm = form<WarningTimingModel>(
    this.model,
    warningTimingSchema,
  );

  readonly wrapper = viewChild.required(NgxSpartanFormField<string>);
}

describe('NgxSpartanFormField warning timing (#506)', () => {
  it('shows the warning before submit under warningStrategy="immediate" even though the form-level blocking-error strategy is "on-submit"', async () => {
    const user = userEvent.setup();
    const view = await render(WarningTimingHostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({
          defaultErrorStrategy: 'on-touch',
        }),
      ],
    });

    const wrapper = view.fixture.componentInstance.wrapper();
    const nicknameInput = view.getByLabelText(/nickname/iu);

    // Type a warning-triggering value without blurring or submitting. The
    // field has no blocking error, so the form's on-submit error strategy
    // never gates anything here — this isolates the warning cascade.
    await user.type(nicknameInput, 'Al');

    // `warningVisible` is computed via `createWarningVisibility()`, timed by
    // `effectiveWarningStrategy` — independent of the blocking-error
    // cascade (ADR-0007). It resolves `warningStrategy="immediate"` and
    // shows before submit regardless of the form's on-submit error timing.
    //
    // `waitFor` re-runs change detection on every poll, and this wrapper
    // writes attributes on every render — under a reverted fix that keeps
    // `warningVisible()` permanently `false`, that combination starves the
    // event loop and `waitFor` never times out (not even `--testTimeout`).
    // A single `whenStable()` + direct assertion fails fast instead.
    await view.fixture.whenStable();
    expect(wrapper.warningVisible()).toBe(true);
    // The rendered warning and the control's description agree with it.
    expect(
      view.getByText(/short nicknames are easy to confuse/iu),
    ).toBeVisible();
    expect(nicknameInput).toHaveAttribute(
      'aria-describedby',
      'nickname-warning',
    );
  });
});

/**
 * Host harness mounting the real `NgxSpartanFormFieldError` renderer (via
 * `provideNgxSpartanForms()`). The test-local config sets
 * `defaultWarningStrategy: 'immediate'` — deliberately different from the
 * app's own `main.ts` (which keeps the ADR-0007 default, `'on-touch'`) — so
 * the field's explicit `warningStrategy="on-touch"` override can only win
 * by actually reaching the renderer, not by matching an ambient default.
 */
@Component({
  selector: 'ngx-renderer-warning-timing-host',
  imports: [
    FormField,
    FormRoot,
    NgxSignalForm,
    NgxSignalFormAutoAria,
    NgxSpartanFormBundle,
    HlmInput,
    HlmLabel,
  ],
  template: `
    <form [formRoot]="nicknameForm" ngxSignalForm>
      <spartan-form-field
        [ngxSpartanFormField]="nicknameForm.nickname"
        fieldName="nickname"
        warningStrategy="on-touch"
      >
        <label hlmLabel for="nickname">Nickname</label>
        <input
          hlmInput
          id="nickname"
          type="text"
          [formField]="nicknameForm.nickname"
          ngxSignalFormControl="input-like"
        />
      </spartan-form-field>
    </form>
  `,
})
class RendererWarningTimingHostComponent {
  protected readonly model = signal<WarningTimingModel>({ nickname: '' });
  readonly nicknameForm = form<WarningTimingModel>(
    this.model,
    warningTimingSchema,
  );
}

describe('NgxSpartanFormFieldError follows the wrapper-resolved warningStrategy (#506)', () => {
  it('does not show the warning after typing only, and shows it after blur, under warningStrategy="on-touch"', async () => {
    const user = userEvent.setup();
    await render(RendererWarningTimingHostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({
          defaultErrorStrategy: 'on-touch',
          // Test-local default is 'immediate' (the app's own main.ts keeps
          // 'on-touch') — this field's explicit warningStrategy="on-touch"
          // must still win, proving the wrapper's resolved value reaches
          // the renderer rather than the renderer re-deciding warning
          // timing on its own.
          defaultWarningStrategy: 'immediate',
        }),
        ...provideNgxSpartanForms(),
      ],
    });

    const nicknameInput = screen.getByLabelText(/nickname/iu);

    await user.type(nicknameInput, 'Al');
    expect(
      screen.queryByText(/short nicknames are easy to confuse/iu),
    ).toBeNull();
    // The app default is 'immediate', so auto-ARIA would link the warning id
    // here if the renderer did not publish what it shows.
    expect(nicknameInput).not.toHaveAttribute('aria-describedby');

    await user.tab();
    expect(
      await screen.findByText(/short nicknames are easy to confuse/iu),
    ).toBeTruthy();
    expect(nicknameInput).toHaveAttribute(
      'aria-describedby',
      'nickname-warning',
    );
  });
});

/**
 * Host harness with no explicit strategy overrides — both channels resolve
 * to the toolkit default, `'on-touch'`. Used to pin the C2 regression: a
 * `warn:`-only field is still `invalid()` (Angular's validation pipeline has
 * no non-invalidating channel), so a naive `errorVisibility` gate built from
 * `createErrorVisibility()` alone reads "blocking error visible" as soon as
 * the field is touched — even though there is no blocking error — and would
 * suppress the field's own warning.
 */
@Component({
  selector: 'ngx-warning-only-touch-host',
  imports: [
    FormField,
    FormRoot,
    NgxSignalForm,
    NgxSignalFormAutoAria,
    NgxSpartanFormBundle,
    HlmInput,
    HlmLabel,
  ],
  template: `
    <form [formRoot]="nicknameForm" ngxSignalForm>
      <spartan-form-field
        [ngxSpartanFormField]="nicknameForm.nickname"
        fieldName="nickname"
      >
        <label hlmLabel for="nickname">Nickname</label>
        <input
          hlmInput
          id="nickname"
          type="text"
          [formField]="nicknameForm.nickname"
          ngxSignalFormControl="input-like"
        />
      </spartan-form-field>
    </form>
  `,
})
class WarningOnlyTouchHostComponent {
  protected readonly model = signal<WarningTimingModel>({ nickname: '' });
  readonly nicknameForm = form<WarningTimingModel>(
    this.model,
    warningTimingSchema,
  );

  readonly wrapper = viewChild.required(NgxSpartanFormField<string>);
}

describe('NgxSpartanFormField does not suppress a warning-only field (#506 C2)', () => {
  it('shows the warning after touch when the field has a warning and no blocking error', async () => {
    const user = userEvent.setup();
    const view = await render(WarningOnlyTouchHostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({
          defaultErrorStrategy: 'on-touch',
        }),
      ],
    });

    const wrapper = view.fixture.componentInstance.wrapper();
    const nicknameInput = view.getByLabelText(/nickname/iu);

    // Touching a field that is invalid() only because of a `warn:` error —
    // never a real blocking error — must not suppress the warning.
    await user.type(nicknameInput, 'Al');
    await user.tab();

    // `waitFor` re-runs change detection on every poll, and this wrapper
    // writes attributes on every render — under a reverted fix that keeps
    // `warningVisible()` permanently `false` (the warning suppressing
    // itself), that combination starves the event loop and `waitFor`
    // never times out (not even `--testTimeout`). A single `whenStable()`
    // + direct assertion fails fast instead.
    await view.fixture.whenStable();
    expect(wrapper.warningVisible()).toBe(true);
    expect(
      view.getByText(/short nicknames are easy to confuse/iu),
    ).toBeVisible();
    expect(nicknameInput).toHaveAttribute(
      'aria-describedby',
      'nickname-warning',
    );
  });
});

describe('NgxSpartanFormField toolkitAriaDescribedBy tracks the warning region (#506 C3)', () => {
  it('includes the warning id in aria-describedby when the warning renders, even while the form-level error strategy still gates on submit', async () => {
    const user = userEvent.setup();
    // Reuses `WarningTimingHostComponent`: form errorStrategy="on-submit"
    // (blocking-error visibility stays false pre-submit) + field
    // warningStrategy="immediate" (warning visibility is true immediately).
    // This is the scenario that actually distinguishes the fix: with no
    // `warningVisibility` passed, `createAriaDescribedBySignal` falls back
    // to `visibility` (the blocking-error gate), which is false here even
    // though the warning is genuinely rendering — a missing reference
    // (WCAG 1.3.1). A same-strategy scenario (both on-touch) cannot catch
    // this, because the fallback and the real warning gate happen to agree.
    const view = await render(WarningTimingHostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({
          defaultErrorStrategy: 'on-touch',
        }),
      ],
    });

    const wrapper = view.fixture.componentInstance.wrapper();
    const nicknameInput = view.getByLabelText(/nickname/iu);

    // No blocking error and nothing typed yet — no warning id expected.
    expect(wrapper.toolkitAriaDescribedBy() ?? '').not.toContain(
      'nickname-warning',
    );

    // Type only — no blur, no submit. The warning shows immediately
    // (warningStrategy="immediate"), while the blocking-error gate stays
    // false (errorStrategy="on-submit", unsubmitted).
    await user.type(nicknameInput, 'Al');

    // `waitFor` re-runs change detection on every poll, and this wrapper
    // writes attributes on every render — under a reverted fix that keeps
    // the composed id permanently missing, that combination starves the
    // event loop and `waitFor` never times out (not even `--testTimeout`).
    // A single `whenStable()` + direct assertions fail fast instead.
    await view.fixture.whenStable();
    expect(wrapper.warningVisible()).toBe(true);
    expect(wrapper.toolkitAriaDescribedBy()).toContain('nickname-warning');
  });
});

interface ErrorAndWarningModel {
  nickname: string;
}

/**
 * `required` (blocking) plus a warning that fires whenever the trimmed
 * value is under 5 characters — including the empty string, so a blank,
 * touched field carries both a visible blocking error and a warning at
 * once. That overlap is exactly the case Copilot review flagged: the
 * renderer must apply blocking-error precedence itself
 * (`NgxSpartanFormFieldError.firstWarning`), because
 * `createErrorMessageSignal`'s own warning cascade times presence and
 * strategy but not that precedence.
 */
const errorAndWarningSchema = schema<ErrorAndWarningModel>((path) => {
  required(path.nickname, { message: 'Nickname is required' });
  validate(path.nickname, (ctx) => {
    const trimmed = (ctx.value() ?? '').trim();
    if (trimmed.length < 5) {
      return warningError(
        'short-nickname',
        'Nicknames under 5 characters are easy to confuse.',
      );
    }
    return null;
  });
});

@Component({
  selector: 'ngx-error-and-warning-host',
  imports: [
    FormField,
    FormRoot,
    NgxSignalForm,
    NgxSignalFormAutoAria,
    NgxSpartanFormBundle,
    HlmInput,
    HlmLabel,
  ],
  template: `
    <form [formRoot]="nicknameForm" ngxSignalForm>
      <spartan-form-field
        [ngxSpartanFormField]="nicknameForm.nickname"
        fieldName="nickname"
      >
        <label hlmLabel for="nickname">Nickname</label>
        <input
          hlmInput
          id="nickname"
          type="text"
          [formField]="nicknameForm.nickname"
          ngxSignalFormControl="input-like"
        />
      </spartan-form-field>
    </form>
  `,
})
class ErrorAndWarningHostComponent {
  protected readonly model = signal<ErrorAndWarningModel>({ nickname: '' });
  readonly nicknameForm = form<ErrorAndWarningModel>(
    this.model,
    errorAndWarningSchema,
  );
}

describe('NgxSpartanFormFieldError applies blocking-error precedence to the rendered warning', () => {
  it('renders only the error (and its id) while a blocking error is visible, then swaps to the warning once the error clears', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(ErrorAndWarningHostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({
          defaultErrorStrategy: 'on-touch',
        }),
        ...provideNgxSpartanForms(),
      ],
    });

    const nicknameInput = screen.getByLabelText(/nickname/iu);

    // Touch an empty field: `required` fails (blocking, visible on-touch)
    // and the warning condition (`trimmed.length < 5`) is also true.
    await user.click(nicknameInput);
    await user.tab();
    await fixture.whenStable();

    expect(screen.getByText(/nickname is required/iu)).toBeTruthy();
    expect(screen.queryByText(/easy to confuse/iu)).toBeNull();
    const describedByWithError =
      nicknameInput.getAttribute('aria-describedby') ?? '';
    expect(describedByWithError).toContain('nickname-error');
    expect(describedByWithError).not.toContain('nickname-warning');

    // Fix the blocking error ("Al" satisfies `required`) without clearing
    // the warning condition (2 chars is still under 5).
    await user.type(nicknameInput, 'Al');
    await user.tab();
    await fixture.whenStable();

    expect(screen.queryByText(/nickname is required/iu)).toBeNull();
    expect(screen.getByText(/easy to confuse/iu)).toBeTruthy();
    const describedByWithWarning =
      nicknameInput.getAttribute('aria-describedby') ?? '';
    expect(describedByWithWarning).not.toContain('nickname-error');
    expect(describedByWithWarning).toContain('nickname-warning');
  });
});

@Component({
  selector: 'ngx-hinted-host',
  imports: [
    FormField,
    FormRoot,
    NgxSignalForm,
    NgxSignalFormAutoAria,
    NgxSpartanFormBundle,
    NgxFormFieldHint,
    HlmInput,
    HlmLabel,
  ],
  template: `
    <form [formRoot]="nicknameForm" ngxSignalForm>
      <spartan-form-field
        [ngxSpartanFormField]="nicknameForm.nickname"
        fieldName="nickname"
      >
        <label hlmLabel for="nickname">Nickname</label>
        <input
          hlmInput
          id="nickname"
          type="text"
          [formField]="nicknameForm.nickname"
          ngxSignalFormControl="input-like"
        />
        <ngx-form-field-hint>Shown on your profile.</ngx-form-field-hint>
      </spartan-form-field>
    </form>
  `,
})
class HintedHostComponent {
  protected readonly model = signal<ErrorAndWarningModel>({ nickname: '' });
  readonly nicknameForm = form<ErrorAndWarningModel>(
    this.model,
    errorAndWarningSchema,
  );
}

describe('NgxSpartanFormField hint and message wiring', () => {
  it('lists the projected hint in aria-describedby, then the error once it shows', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(HintedHostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({ defaultErrorStrategy: 'on-touch' }),
        ...provideNgxSpartanForms(),
      ],
    });
    const nicknameInput = screen.getByLabelText(/nickname/iu);
    const hint = screen.getByText('Shown on your profile.');
    const hintId = hint.closest('ngx-form-field-hint')?.id;
    expect(hintId).toBeTruthy();

    await fixture.whenStable();
    expect(nicknameInput).toHaveAttribute('aria-describedby', hintId);

    await user.click(nicknameInput);
    await user.tab();
    await fixture.whenStable();

    expect(await screen.findByText(/nickname is required/iu)).toBeTruthy();
    expect(nicknameInput).toHaveAttribute(
      'aria-describedby',
      `${hintId} nickname-error`,
    );
  });

  it('keeps the alert and status regions mounted and empty until a message shows', async () => {
    const user = userEvent.setup();
    const { fixture, container } = await render(ErrorAndWarningHostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({ defaultErrorStrategy: 'on-touch' }),
        ...provideNgxSpartanForms(),
      ],
    });
    const alert = container.querySelector<HTMLElement>('[role="alert"]');
    const status = container.querySelector<HTMLElement>('[role="status"]');
    expect(alert).not.toBeNull();
    expect(status).not.toBeNull();
    expect(alert).toBeEmptyDOMElement();
    expect(alert).not.toHaveAttribute('id');
    expect(status).toBeEmptyDOMElement();

    const nicknameInput = screen.getByLabelText(/nickname/iu);
    await user.click(nicknameInput);
    await user.tab();
    await fixture.whenStable();

    // The same element gets the content and the id, so a screen reader
    // announces the change.
    expect(container.querySelector('[role="alert"]')).toBe(alert);
    expect(alert).toHaveTextContent('Nickname is required');
    expect(alert).toHaveAttribute('id', 'nickname-error');
    expect(container.querySelector('[role="status"]')).toBe(status);
    expect(status).toBeEmptyDOMElement();
  });
});

@Component({
  selector: 'ngx-bare-control-host',
  imports: [
    FormField,
    FormRoot,
    NgxSignalForm,
    NgxSignalFormAutoAria,
    NgxSpartanFormBundle,
    HlmInput,
    HlmLabel,
  ],
  template: `
    <form [formRoot]="nicknameForm" ngxSignalForm>
      <spartan-form-field
        [ngxSpartanFormField]="nicknameForm.nickname"
        fieldName="nickname"
      >
        <label hlmLabel for="nickname">Nickname</label>
        <input
          hlmInput
          id="nickname"
          type="text"
          [formField]="nicknameForm.nickname"
        />
      </spartan-form-field>
    </form>
  `,
})
class BareControlHostComponent {
  protected readonly model = signal<WarningTimingModel>({ nickname: '' });
  readonly nicknameForm = form<WarningTimingModel>(
    this.model,
    warningTimingSchema,
  );
}

describe('NgxSpartanFormField dev-mode missing-control error', () => {
  // expectConsole fails the test when the error never comes.
  // oxlint-disable-next-line vitest/expect-expect
  it('logs an error when no ngxSignalFormControl is projected', async () => {
    expectConsole('error', 'No NgxSignalFormControl matched');
    await render(BareControlHostComponent, {
      providers: [provideZonelessChangeDetection()],
    });
  });
});
