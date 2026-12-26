---
title: 'Warnings'
sidebarTitle: 'Warnings'
---

Warnings give advice. Angular blocks submission by default even if the only
validation results are warnings. Use one of the two submission patterns below
to allow warnings through. Read this guide when you add an advisory rule (such as "weak
password" or "use a company email") or configure warning-aware submission.

For error and warning display timing, message resolution, i18n, and field
labels, see [Error timing, messages, and field labels](/docs/TIMING_AND_MESSAGES).

- [The `warn:` convention](#the-warn-convention)
- [Form submission behavior](#form-submission-behavior)
- [Timing and configuration](#timing-and-configuration)
- [Rendering and ARIA](#rendering-and-aria)

<a id="the-warn-convention"></a>

## The `warn:` convention

An Angular validation error has a `kind` and an optional `message`. The toolkit
treats a kind that starts with `warn:` as a warning. Angular still counts a
warning as an error for `invalid()` and for ordinary submission.

| Kind            | Toolkit display                | Ordinary Angular submission | Warning-aware submission |
| --------------- | ------------------------------ | --------------------------- | ------------------------ |
| Without `warn:` | Blocking error, `role="alert"` | Blocks                      | Blocks                   |
| With `warn:`    | Warning, `role="status"`       | Blocks                      | Passes                   |

```typescript
import { validate } from '@angular/forms/signals';
import { warningError } from '@ngx-signal-forms/toolkit';

// In the schema function
validate(path.password, ({ value }) =>
  value().length < 12
    ? warningError('short-password', 'Use 12 or more characters')
    : undefined,
);
```

Pass the bare kind to `warningError()`. It adds the `warn:` prefix, and it does
not add it twice. A validator can also return a plain
`{ kind: 'warn:short-password', message: '...' }`. The Vest adapter adds the
prefix to Vest warnings. See the [Vest reference](/packages/toolkit/vest/README).

### When a warning is the wrong tool

Use a blocking error when saving would break a required rule. Use a hint for
static advice that does not depend on the value. Use a warning only for advice
that the user may ignore. A warning is never a way to skip a security or
business check.

## Form submission behavior

A warning is still an Angular validation error, so Angular's `submit()` blocks
it by default. You have two ways to let warnings through. Prefer pattern A.

### A. Declarative: `[formRoot]` with a warnings guard (preferred)

Keep `[formRoot]` and `ngxSignalForm` on the form. Set
`ignoreValidators: 'all'` in the submission options, and check for blocking
errors at the start of the action:

```typescript
import { Component, signal } from '@angular/core';
import { form, FormField, required, validate } from '@angular/forms/signals';
import {
  createOnInvalidHandler,
  hasOnlyWarnings,
  NgxSignalFormToolkit,
  warningError,
} from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';

@Component({
  selector: 'app-signup',
  imports: [FormField, NgxSignalFormToolkit, NgxFormField],
  templateUrl: './signup.html',
})
export class SignupComponent {
  readonly #model = signal({ password: '' });
  readonly #onInvalid = createOnInvalidHandler();

  readonly signupForm = form(
    this.#model,
    (path) => {
      required(path.password, { message: 'Enter a password' });
      validate(path.password, ({ value }) =>
        value().length < 12
          ? warningError('short-password', 'Use 12 or more characters')
          : undefined,
      );
    },
    {
      submission: {
        ignoreValidators: 'all',
        action: async (tree) => {
          if (!hasOnlyWarnings(tree().errorSummary())) {
            this.#onInvalid(tree);
            return;
          }
          // Save tree().value() here.
        },
      },
    },
  );
}
```

```html
<!-- signup.html -->
<form [formRoot]="signupForm" ngxSignalForm>
  <ngx-form-field-wrapper [formField]="signupForm.password">
    <label for="signup-password">Password</label>
    <input
      id="signup-password"
      type="password"
      autocomplete="new-password"
      [formField]="signupForm.password"
    />
  </ngx-form-field-wrapper>
  <button
    type="submit"
    [attr.aria-disabled]="signupForm().submitting() ? 'true' : null"
  >
    {{ signupForm().submitting() ? 'Creating account…' : 'Create account' }}
  </button>
</form>
```

Prefer this pattern. Angular owns the submit event, `submitting()` works, and
`ngxSignalForm` records every submit attempt, so `on-submit` timing and the
error summary work with no extra code. Using `aria-disabled` with busy label
text keeps focus on the button while Angular's `submit()` ignores re-entry. The
[warning-support demo](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/apps/demo/src/app/02-toolkit-core/warning-support/README.md)
uses this pattern.

Never use `ignoreValidators: 'all'` without the `hasOnlyWarnings()` check. It
would also skip real errors. Check `errorSummary()`, not `errors()`:
`errors()` holds only the root's own errors, and `errorSummary()` includes
every descendant. `hasOnlyWarnings([])` returns `true`.

Do not call `submitWithWarnings()` from inside `submission.action`. It returns
`false` while `submitting()` is `true`, so it does nothing there.

### B. Imperative: `submitWithWarnings()` with a native `(submit)` handler

Use this when you do not use `[formRoot]`, for example when you must run other
code before submit. Write one native `(submit)` handler, and do not add
`[formRoot]` to the same form:

```typescript
import { Component, signal } from '@angular/core';
import { form, FormField, required, validate } from '@angular/forms/signals';
import { submitWithWarnings, warningError } from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';

@Component({
  selector: 'app-profile',
  imports: [FormField, NgxFormField],
  templateUrl: './profile.html',
})
export class ProfileComponent {
  readonly #model = signal({ displayName: '' });
  readonly profileForm = form(this.#model, (path) => {
    required(path.displayName, { message: 'Enter a display name' });
    validate(path.displayName, ({ value }) =>
      value().trim().length < 3
        ? warningError('short-name', 'Consider a longer display name')
        : undefined,
    );
  });

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    await submitWithWarnings(this.profileForm, async () => {
      // Save this.profileForm().value() here.
    });
  }
}
```

```html
<!-- profile.html -->
<form novalidate (submit)="save($event)">
  <ngx-form-field-wrapper [formField]="profileForm.displayName">
    <label for="profile-name">Display name</label>
    <input id="profile-name" [formField]="profileForm.displayName" />
  </ngx-form-field-wrapper>
  <button type="submit">Save</button>
</form>
```

`submitWithWarnings(formTree, action)` does these steps:

1. Returns `false` at once if the form is already submitting or another call
   for the same form is still running.
2. Marks the form and all descendants touched.
3. Waits one microtask, so synchronous validation results are up to date.
4. Returns `false` if `errorSummary()` holds a blocking error.
5. Calls Angular `submit()` with `ignoreValidators: 'all'`, which runs your
   action and sets `submitting()` while it runs.

It returns `Promise<boolean>`: `true` after the action finishes, `false` when
it refused or dropped the call. If the action throws, the error reaches the
caller, and the form can be submitted again. `true` means only that your action
ran.

This form has no `ngxSignalForm`, so nothing records a refused submit. For
`on-submit` timing, pass your own flag to
`createSubmittedStatusTracker(form, submitAttempted)` and set it to `true` when
`submitWithWarnings()` returns `false`. Do not read every `false` as a
validation failure. A dropped double-click also returns `false`.

Prefer keeping the submit button enabled so keyboard users can trigger
validation feedback (see [Accessibility](/ACCESSIBILITY)). If your design
explicitly disables the submit button while blocking errors remain, use
`canSubmitWithWarnings(form)`: it returns `false` while submitting or while
blocking errors remain, and stays `true` for warning-only forms.

### Pending async validators

Neither pattern waits for async validators. A pending validator does not block
`hasOnlyWarnings()`, `canSubmitWithWarnings()`, or `submitWithWarnings()`, and
the one-microtask wait in `submitWithWarnings()` does not wait for async
results. If a check must finish before you save, wait for it in your action.
Do not return early while `pending()` is `true`: the user then submits and
nothing happens.

```typescript
import { inject, Injector } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom } from 'rxjs';

readonly #injector = inject(Injector);

// at the start of submission.action, before the hasOnlyWarnings() guard
await firstValueFrom(
  toObservable(form().pending, { injector: this.#injector }).pipe(
    filter((pending) => !pending),
  ),
);
```

The [async-validation demo](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/apps/demo/src/app/05-advanced/async-validation/README.md)
uses this pattern. Always validate the submitted data on the server too.

## Timing and configuration

Warnings use their own `warningStrategy` cascade (`warningStrategy` input →
form `warningStrategy` → `defaultWarningStrategy` → `'on-touch'`), independent
of the error strategy. While a field shows a blocking error, its warning stays
hidden.

See [Error timing, messages, and field labels](/docs/TIMING_AND_MESSAGES#timing-and-configuration)
for the full timing cascade, message resolution (`provideErrorMessages()`),
runtime i18n, and field labels (`provideFieldLabels()`).

## Rendering and ARIA

The wrapper renders errors and warnings for you. In your own layout, import
`NgxFormFieldError` from `@ngx-signal-forms/toolkit/assistive`. Give the
control a label and a stable `id`, and pass that `id` as `fieldName`:

```html
<label for="email">Email</label>
<input id="email" type="email" autocomplete="email" [formField]="form.email" />
<ngx-form-field-error [formField]="form.email" fieldName="email" />
```

If you render feedback yourself or build a wrapper, see
[custom wrappers](/docs/CUSTOM_WRAPPERS) for the element IDs, live regions, and
ARIA rules. Always test the finished form with a screen reader.

## Related

- [Error timing, messages, and field labels](/docs/TIMING_AND_MESSAGES)
- [Grouped fields, arrays, and error summaries](/docs/COMPLEX_NESTED_FORMS)
- [Headless API](/packages/toolkit/headless/README)
- [Custom wrappers](/docs/CUSTOM_WRAPPERS)
- [Theming](/packages/toolkit/form-field/THEMING)
- [Migration from ngx-vest-forms](/docs/MIGRATING_FROM_NGX_VEST_FORMS)
