# @ngx-signal-forms/toolkit

[![npm](https://img.shields.io/npm/v/@ngx-signal-forms/toolkit)](https://www.npmjs.com/package/@ngx-signal-forms/toolkit)
[![CI](https://img.shields.io/github/actions/workflow/status/ngx-signal-forms/ngx-signal-forms/ci.yml?branch=main&label=CI)](https://github.com/ngx-signal-forms/ngx-signal-forms/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/npm/l/@ngx-signal-forms/toolkit)](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/LICENSE)
[![Context7](https://img.shields.io/badge/Context7-docs-blue)](https://context7.com/ngx-signal-forms/ngx-signal-forms)

**Accessible, consistent field feedback for Angular Signal Forms.**

Angular handles the model, validation and submission. Your application decides
when to show errors, how to connect messages to controls and where to move
focus after an invalid submit.

The toolkit lets you make those decisions once and reuse them across forms.
Keep your `form()`, `[formRoot]` and `[formField]` bindings. Start with one
styled field, add feedback to your own layout, or use [headless directives](/packages/toolkit/headless/README)
with your design system.

[Docs](https://ngx-signal-forms-ngx-signal-forms.docs7.io/) ·
[Live demo](https://ngx-signal-forms.github.io/ngx-signal-forms/) ·
[npm](https://www.npmjs.com/package/@ngx-signal-forms/toolkit) ·
[API reference](/packages/toolkit/README)

## Why use it

Consider an email field that shows errors after blur. With Angular alone,
you can use the field signals to render messages and set the ARIA attributes
yourself. Here is one implementation:

```html
<label for="email">Email</label>
<input
  id="email"
  [formField]="form.email"
  [attr.aria-invalid]="form.email().touched() && form.email().invalid()"
  [attr.aria-describedby]="
    form.email().touched() && form.email().invalid() ? 'email-error' : null
  "
/>
@if (form.email().touched() && form.email().invalid()) {
<div id="email-error" role="alert">
  @for (error of form.email().errors(); track `${error.kind}:${$index}`) {
  <p>{{ error.message }}</p>
  }
</div>
}
```

With Angular's `FormField` and the toolkit's `NgxFormField` bundle, the wrapper
renders the messages and auto-ARIA connects them to the input:

```html
<ngx-form-field-wrapper [formField]="form.email">
  <label for="email">Email</label>
  <input id="email" [formField]="form.email" />
</ngx-form-field-wrapper>
```

The default also hides errors while someone edits a touched field. The manual
example above keeps displaying them. You can change the [timing](#when-errors-show)
for a whole form without editing each input.

The toolkit adds:

- **Error timing.** Errors show after the user leaves a field, after submit, or
  at once. You pick one rule per app, form, or field.
- **ARIA wiring.** On eligible controls, `aria-invalid` follows visible errors,
  `aria-required` reflects required state and `aria-describedby` links the
  control to its hints and messages.
- **Warnings.** Show advice in a polite live region. Angular still treats
  warnings as errors. Use [warning-aware submission](#warnings-that-do-not-block-submit)
  to let users submit with warnings.
- **Focus.** Set `submission.onInvalid` to `createOnInvalidHandler()` to focus
  the first focusable field with a blocking error.
- **Hints, character counts, and required markers**, linked to the control.
- **Theming** through CSS custom properties, with light and dark mode.

For a small form, a few lines of accessible markup may be enough. The toolkit
is most useful when you repeat the same feedback rules across fields or forms.
See [Angular and toolkit ownership](/docs/ANGULAR_VS_TOOLKIT) for the
full split.

## Install

```bash
npm install @ngx-signal-forms/toolkit
```

Use Angular 22. See [compatibility](/docs/COMPATIBILITY) for supported Angular,
TypeScript, Node, and browser versions. `vest` and `axe-core` are optional peer
dependencies. Install them only if you use `/vest` or `/testing`.

The styled components include their own CSS. You do not import a stylesheet.

## Quick start

Copy this component into an Angular application and render `<app-contact />`.
It stores the submitted email locally. Replace the action with your API call.

<!-- documentation-starter:start -->

```typescript
import { Component, signal } from '@angular/core';
import { email, form, FormField, required } from '@angular/forms/signals';
import {
  createOnInvalidHandler,
  NgxSignalFormToolkit,
} from '@ngx-signal-forms/toolkit';
import { NgxFormField } from '@ngx-signal-forms/toolkit/form-field';

@Component({
  selector: 'app-contact',
  imports: [FormField, NgxSignalFormToolkit, NgxFormField],
  template: `
    <form [formRoot]="contactForm">
      <ngx-form-field-wrapper [formField]="contactForm.email">
        <label for="contact-email">Email</label>
        <input
          id="contact-email"
          type="email"
          autocomplete="email"
          [formField]="contactForm.email"
        />
      </ngx-form-field-wrapper>
      <button
        type="submit"
        [attr.aria-disabled]="contactForm().submitting() ? 'true' : null"
      >
        {{ contactForm().submitting() ? 'Sending…' : 'Send' }}
      </button>
    </form>
    <p role="status">{{ savedEmail() ? 'Saved: ' + savedEmail() : '' }}</p>
  `,
})
export class ContactComponent {
  readonly model = signal({ email: '' });
  readonly savedEmail = signal('');
  readonly contactForm = form(
    this.model,
    (path) => {
      required(path.email, { message: 'Email is required' });
      email(path.email, { message: 'Enter a valid email address' });
    },
    {
      submission: {
        action: async (tree) => {
          this.savedEmail.set(tree().value().email);
        },
        onInvalid: createOnInvalidHandler(),
      },
    },
  );
}
```

<!-- documentation-starter:end -->

What each import does:

| Import                 | From                                   | Gives you                                                                    |
| ---------------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| `FormField`            | `@angular/forms/signals`               | Angular's `[formField]` binding on the control                               |
| `NgxSignalFormToolkit` | `@ngx-signal-forms/toolkit`            | Angular's `FormRoot`, `ngxSignalForm`, auto-ARIA, and `NgxSignalFormControl` |
| `NgxFormField`         | `@ngx-signal-forms/toolkit/form-field` | The wrapper, fieldset, error, hint, and character count                      |

`[formField]` appears twice. On the `<input>`, it is Angular's binding. On the
wrapper, it tells the wrapper which field's state to show.

For a single input, match the label's `for` to the input's stable `id`.
The wrapper uses that ID to build ARIA links. See [grouped controls](/packages/toolkit/form-field/README#grouped-radio-and-checkbox-controls)
for radios and checkboxes.

Try it:

1. Select **Send** with an empty field. The error shows and focus moves to the
   input.
2. Type an invalid email and leave the field. The error updates.
3. Type `reader@example.com` and select **Send**. The saved value shows below
   the form.

## Choose your level

The toolkit has three UI levels. Start at the top. Go down a level only when
the level above does not fit your markup.

| Level             | Import from                                              | Use it when                                                                               | You write              |
| ----------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------- |
| 1. Styled wrapper | [`/form-field`](/packages/toolkit/form-field/README) | You accept the toolkit's field layout and theme it with CSS variables.                    | Label and control      |
| 2. Feedback parts | [`/assistive`](/packages/toolkit/assistive/README)   | You keep your own field layout but want ready-made error, summary, and legend components. | Layout, label, control |
| 3. State only     | [`/headless`](/packages/toolkit/headless/README)     | You render every element yourself and need only the signals.                              | All markup and styles  |

The root entry point, `@ngx-signal-forms/toolkit`, sits under all three levels.
It holds configuration, error timing, auto-ARIA, submission helpers, and
warnings. Import `NgxSignalFormToolkit` for `FormRoot` and `ngxSignalForm`.
If you already import Angular's `FormRoot` and only need the styled fields,
`NgxFormField` includes auto-ARIA and the control directive.

Other cases:

| You want to…                                                                         | Use                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wrap Angular Material, PrimeNG, Spartan, or your own design system once and reuse it | A [custom wrapper](/docs/CUSTOM_WRAPPERS). See the reference wrappers for [Material](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/apps/demo-material/README.md), [PrimeNG](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/apps/demo-primeng/README.md), and [Spartan](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/apps/demo-spartan/README.md). These are examples, not published packages. |
| Put a custom input or widget inside the wrapper                                      | [Custom controls](/docs/CUSTOM_CONTROLS)                                                                                                                                                                                                                  |
| Validate with Vest business rules                                                    | [`/vest`](/packages/toolkit/vest/README)                                                                                                                                                                                                                  |
| Assert WCAG 2.2 AA rules in component tests                                          | [`/testing`](/packages/toolkit/testing/README)                                                                                                                                                                                                            |

Start with Angular validators. Add a Standard Schema library, such as Zod, when
you share a data contract. Add Vest when you need its business-rule model. You
do not need all three. See [validation choices](/docs/VALIDATION_STRATEGY).

## When errors show

Pick one of three strategies:

| Strategy    | Errors show                                                |
| ----------- | ---------------------------------------------------------- |
| `on-touch`  | After the user leaves the field, or after submit. Default. |
| `on-submit` | Only after the first submit.                               |
| `immediate` | As soon as validation reports them.                        |

Set it at the level you need. The most specific setting wins:

```typescript
// App-wide, in app.config.ts providers
provideNgxSignalFormsConfig({ defaultErrorStrategy: 'on-submit' });
```

```html
<!-- One form: add ngxSignalForm next to [formRoot] -->
<form [formRoot]="form" ngxSignalForm errorStrategy="on-submit">
  <!-- One field -->
  <ngx-form-field-wrapper [formField]="form.email" strategy="immediate">
    <!-- label and input -->
  </ngx-form-field-wrapper>
</form>
```

The quick start works without `ngxSignalForm`. The app-wide setting times the
visible message and `aria-invalid` together, and Angular's `submit()` marks the field tree touched.
`FormRoot` calls it when you configure a submission action. Add `ngxSignalForm` to the form when you
use `on-submit`, set the timing for one form, set the timing on an error
message outside a wrapper, or show an error summary.
`on-submit` needs the directive because the directive tracks the submit. The
directive is already in `NgxSignalFormToolkit`, so you only add the attribute.

With `on-touch`, a touched field hides its error while the user types in it,
and an `on-touch` warning waits too.
The toolkit checks again on blur or submit to reduce repeated screen reader announcements.

Warnings have their own `warningStrategy` with the same three values. The
default is `on-touch`, so a form can hold errors until submit and still show
warnings early. See [timing and messages](/docs/TIMING_AND_MESSAGES)
for the full precedence rules.

## Warnings that do not block submit

Return `warningError()` from a validator. The toolkit shows it as advice, in
amber, with `role="status"`:

```typescript
import { validate } from '@angular/forms/signals';
import {
  createOnInvalidHandler,
  hasOnlyWarnings,
  warningError,
} from '@ngx-signal-forms/toolkit';

// In the schema function
validate(path.password, ({ value }) =>
  value().length < 12
    ? warningError('short-password', 'Use 12 or more characters')
    : undefined,
);
```

A warning is still an Angular validation error. Angular's `submit()` blocks
it by default. To let warnings through, ignore validators in the submission
options and check for blocking errors yourself:

```typescript
readonly #onInvalid = createOnInvalidHandler();

readonly signupForm = form(this.model, signupSchema, {
  submission: {
    ignoreValidators: 'all',
    action: async (tree) => {
      if (!hasOnlyWarnings(tree().errorSummary())) {
        this.#onInvalid(tree);
        return;
      }
      await this.api.save(tree().value());
    },
  },
});
```

Never use `ignoreValidators: 'all'` without that check. It would also skip
real errors. Pending async validators do not block this path, so validate the
data on the server too. See [warnings](/docs/WARNINGS_SUPPORT) for
`submitWithWarnings()`, the imperative alternative.

## Accessibility

The toolkit wires ARIA. You still own some parts:

- Give each control a visible label and a stable `id`.
- Let one party write ARIA on a control. If a custom control or library sets
  its own `aria-invalid` or `aria-describedby`, add
  `ngxSignalFormControlAria="manual"` to it. See
  [custom controls](/docs/CUSTOM_CONTROLS).
- Keep native semantics such as `type`, `autocomplete`, and `inputmode`.
- Test contrast, keyboard use, and screen readers in your finished app.
  Automated checks cover markup and ARIA rules, not full WCAG conformance.

Native `:invalid` and `:user-invalid` styles do not follow toolkit timing, and
they do not see schema errors, server errors, or warnings. To style invalid
fields, use the toolkit's `aria-invalid`. See
[CSS integration](/docs/CSS_FRAMEWORK_INTEGRATION).

## Guides

Build forms:

- [Theming](/packages/toolkit/form-field/THEMING): style fields, fieldsets,
  messages, hints, counters and error summaries with CSS custom properties.
- [Grouped fields, arrays, and error summaries](/docs/COMPLEX_NESTED_FORMS):
  fieldsets, nested arrays, wizards, and a summary that links to each field.
- [Error timing, messages, and field labels](/docs/TIMING_AND_MESSAGES):
  set when feedback shows, customize messages, translate text, and label fields.
- [Warnings](/docs/WARNINGS_SUPPORT): add non-blocking advice and submit
  forms that have only warnings.
- [Validation choices](/docs/VALIDATION_STRATEGY): pick Angular
  validators, a Standard Schema library such as Zod, or Vest.
- [CSS framework integration](/docs/CSS_FRAMEWORK_INTEGRATION): style
  invalid fields in Bootstrap, Tailwind CSS, and Angular Material.
- [Testing form components](/docs/TESTING): check error text and ARIA
  in Vitest with Testing Library.
- [Accessibility statement](/ACCESSIBILITY): what the toolkit does for
  accessibility, what CI tests, known limitations, and how to report a barrier.
- [Best practices](/docs/BEST_PRACTICES): what to do, what to avoid,
  and why.
- [FAQ](/docs/FAQ): short answers to "how do I…" questions, with links
  to demos.

Extend the toolkit:

- [Custom controls](/docs/CUSTOM_CONTROLS): bind a combobox, switch,
  datepicker, or third-party widget, and keep its ARIA correct.
- [Custom wrappers](/docs/CUSTOM_WRAPPERS): wrap Material, PrimeNG,
  Spartan, or your design system once and reuse it in every form.

Migrate:

- [From Reactive Forms](/docs/MIGRATING_FROM_REACTIVE_FORMS): the
  toolkit parts of a move off `ReactiveFormsModule`. Angular's own guide
  covers the rest.
- [From ngx-vest-forms](/docs/MIGRATING_FROM_NGX_VEST_FORMS): move to
  `/vest`. Upgrade to Vest 6 first.
- [Versioned migration notes](/docs/migrations/README): upgrade steps for
  future breaking toolkit releases.

## AI agent skill

The `ngx-signal-forms` skill teaches coding agents to use the toolkit. Install
it with one of these CLIs:

- **skills.sh:** `npx skills add ngx-signal-forms/ngx-signal-forms --skill ngx-signal-forms`
- **Context7:** `npx ctx7 skills install /ngx-signal-forms/ngx-signal-forms ngx-signal-forms --universal`

The Context7 command installs to `.agents/skills/`, which GitHub Copilot, Codex,
and other agents read. See the [skills.sh CLI](https://skills.sh/docs/cli) and
[Context7 skill commands](https://github.com/upstash/context7/blob/master/skills/context7-cli/references/skills.md)
for other agents and global installs.

The [skill](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/.agents/skills/ngx-signal-forms/SKILL.md) covers forms,
warnings, custom controls, wrappers, accessibility checks, and migrations. It
does not need this repository or Nx. Keep its supporting files together. Ask
your agent, for example: "Use ngx-signal-forms to add a profile form with
validation feedback."

## For maintainers and contributors

- [Contributing](/docs/CONTRIBUTING): setup and commands
- [Package architecture](/docs/PACKAGE_ARCHITECTURE): repository layout,
  build, and publishing
- [Angular public API policy](/docs/ANGULAR_PUBLIC_API_POLICY): which
  Angular APIs the toolkit may use
- [Architecture decisions](https://github.com/ngx-signal-forms/ngx-signal-forms/tree/fddd0af24bbad32720926c90720efc5a6a42a2ba/docs/decisions)
- [Test coverage](/docs/COVERAGE)

The quick start above is a tested contract. The
[starter check](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/fddd0af24bbad32720926c90720efc5a6a42a2ba/tools/scripts/check-documentation-starter.mjs) compiles the
marked block and runs its submission action. Run it with
`pnpm nx run toolkit:check-documentation-starter`.
