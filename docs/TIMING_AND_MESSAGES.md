---
title: 'Error timing, messages, and field labels'
sidebarTitle: 'Timing & messages'
---

This guide covers three core feedback controls: when errors and warnings become
visible, how message text is resolved and translated, and how the error summary
labels each field.

- [Timing and configuration](#timing-and-configuration)
- [When warnings appear (`warningStrategy`)](#when-warnings-appear--warningstrategy)
- [Errors and message resolution](#errors-and-message-resolution)
- [Field label resolution](#field-label-resolution)

## Timing and configuration

A strategy decides when feedback shows:

| Value       | Feedback shows                                                                     |
| ----------- | ---------------------------------------------------------------------------------- |
| `immediate` | As soon as validation reports it                                                   |
| `on-touch`  | After the user leaves the field, or after submit. Hides again while the user types |
| `on-submit` | After the first submit attempt                                                     |

With `on-touch`, typing into an already-touched field hides its errors (and
`on-touch` warnings) until focus moves or the form submits. Screen readers then
announce errors once after editing stops instead of on every keystroke. Errors
and warnings each have their own strategy. They resolve separately, so a form
can hold errors until submit and still show warnings early.

For each field, the toolkit uses the first value it finds in this order:

| Step | Where you set it                                                       | Errors                 | Warnings                 |
| ---- | ---------------------------------------------------------------------- | ---------------------- | ------------------------ |
| 1    | Input on the wrapper, fieldset, error, or headless summary             | `strategy`             | `warningStrategy`        |
| 2    | `ngxSignalForm` on the `<form>`                                        | `errorStrategy`        | `warningStrategy`        |
| 3    | `provideNgxSignalFormsConfigForComponent()` in a component's providers | `defaultErrorStrategy` | `defaultWarningStrategy` |
| 4    | `provideNgxSignalFormsConfig()` in the app providers                   | `defaultErrorStrategy` | `defaultWarningStrategy` |
| 5    | Built-in default                                                       | `on-touch`             | `on-touch`               |

```typescript
// Step 4: app.config.ts
provideNgxSignalFormsConfig({
  defaultErrorStrategy: 'on-submit',
  defaultWarningStrategy: 'on-touch',
});
```

```html
<!-- Step 2: one form -->
<form [formRoot]="form" ngxSignalForm errorStrategy="on-submit">
  <!-- Step 1: one field -->
  <ngx-form-field-wrapper [formField]="form.email" strategy="immediate">
    <label for="email">Email</label>
    <input
      id="email"
      type="email"
      autocomplete="email"
      [formField]="form.email"
    />
  </ngx-form-field-wrapper>
</form>
```

Details:

- A field input set to `'inherit'` acts as if you left it out. The
  `ngxSignalForm` inputs and the config keys take only real values
  (`immediate`, `on-touch`, `on-submit`), not `'inherit'`.
- A component provider changes only the keys you pass. Other keys come from
  the provider above it.
- When the form has `ngxSignalForm`, step 2 always gives a value. If you do
  not set `errorStrategy`, it uses the configuration that the `<form>` element
  sees. A component provider below the form does not change timing for fields
  in that form.
- Visual settings, such as `appearance`, `orientation`, and required or
  optional markers, skip step 2. `ngxSignalForm` has no visual inputs, so the
  wrapper goes from its own input to the component provider, the app
  provider, and the built-in default.
- If you bind `errorsOverride` on `NgxHeadlessErrorState`, you own the timing.
  Both visibility signals are then `true`.

Add `ngxSignalForm` next to `[formRoot]` to share the submit status with every
field. A standalone factory that uses `on-submit` outside such a form must get
the submit status through its options.

The full list of configuration keys is in the
[toolkit configuration reference](/packages/toolkit/README#configuration).

Native `:user-invalid` uses the browser's own timing. It is not the same as
`on-touch`, and it cannot see schema errors, server errors, or warnings.

<a id="when-warnings-appear--warningstrategy"></a>

### When warnings appear (`warningStrategy`)

`warningStrategy` uses the same values and the same order as the error
strategy, with a separate built-in default of `on-touch`.

When a field has a visible blocking error, the field's feedback slot shows the
error and hides the warning. Other components handle both kinds like this:

- The styled fieldset shows errors when both errors and warnings are visible.
- The styled error summary shows blocking errors only.
- The headless directives keep separate visibility signals for errors and
  warnings, so you decide what to render.

See the [summary comparison](/docs/COMPLEX_NESTED_FORMS#error-summaries-across-the-whole-form)
and [Warnings](/docs/WARNINGS_SUPPORT).

## Errors and message resolution

`errors()` returns the field's own errors. `errorSummary()` also includes the
errors of every descendant field.

To separate warnings from blocking errors, use `splitByKind(errors)`, which
returns `{ blocking, warnings }`. For one error, use `isBlockingError()` or
`isWarningError()`. All three come from `@ngx-signal-forms/toolkit`.

### Message resolution

The toolkit picks the displayed text in this order:

1. The validator's `message`.
2. An entry in the error-message registry.
3. A built-in message for a known kind, or the kind turned into words for an
   unknown kind.

Step 3 can show an internal kind name to the user. Give every rule that users
see a `message` or a registry entry.

```typescript
import { provideErrorMessages } from '@ngx-signal-forms/toolkit';

provideErrorMessages({
  required: 'This field is required',
  email: 'Enter a valid email address',
  minLength: ({ minLength }) => `Use at least ${minLength} characters`,
});
```

In custom markup, render the resolved message, not `error.message`, which can
be empty.

### Runtime language changes

A provider factory runs once per injector. A string entry keeps the text it had
at that time. To change language at runtime, use function entries that read a
language signal each time they run. A call to a translation method that does
not read a signal does not update when the language changes. The
[i18n demo](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/e7ec6f208c81143de0a80fbe671399dd40639b0a/apps/demo/src/app/05-advanced/i18n/README.md) shows the pattern.

## Field label resolution

The error summary shows a label for each field. By default,
`humanizeFieldPath()` from `@ngx-signal-forms/toolkit/headless` builds it from
the field path. For example, `address.postalCode` becomes
`Address / Postal code`.

To set labels, pass a map to `provideFieldLabels()`:

```typescript
import { provideFieldLabels } from '@ngx-signal-forms/toolkit';

provideFieldLabels({
  contactEmail: 'Email address',
  'address.postalCode': 'Postal code',
});
```

An error on the form itself, such as “Passwords do not match”, has no field
path. The summary shows its message without a label. To add one, map the empty
path:

```typescript
provideFieldLabels({ '': 'This form' });
```

In a custom summary template, leave out the separator when `entry.fieldName` is
empty.

For paths that change, such as array indexes, pass a factory that returns a
resolver function. See
[field labels for deep paths](/docs/COMPLEX_NESTED_FORMS#field-labels-for-deep-paths).
To translate labels at runtime, the resolver must read a language signal, the
same as message functions. The
[i18n demo](https://github.com/ngx-signal-forms/ngx-signal-forms/blob/e7ec6f208c81143de0a80fbe671399dd40639b0a/apps/demo/src/app/05-advanced/i18n/README.md) translates both
messages and labels.

A label is display text only; summary entries are tracked by each field's
unique identity (`entry.key`), not by its label. Still, give distinct fields
clear, distinct labels so users can tell summary entries apart.

## Related

- [Warnings](/docs/WARNINGS_SUPPORT)
- [Grouped fields, arrays, and error summaries](/docs/COMPLEX_NESTED_FORMS)
- [Headless API](/packages/toolkit/headless/README)
- [Custom wrappers](/docs/CUSTOM_WRAPPERS)
- [Theming](/packages/toolkit/form-field/THEMING)
