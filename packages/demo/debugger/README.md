# `@ngx-signal-forms/debugger`

Internal visual inspector for Angular Signal Forms state and validation. This package is private to the repository demos and is not published to npm.

## Import

```typescript
// Bundle import: includes the panel and badge directives
import { NgxSignalFormDebuggerToolkit } from '@ngx-signal-forms/debugger';

// Panel component only
import { NgxSignalFormDebugger } from '@ngx-signal-forms/debugger';
```

## Quick start

```typescript
import { Component, isDevMode, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { NgxSignalFormToolkit } from '@ngx-signal-forms/toolkit';
import { NgxSignalFormDebugger } from '@ngx-signal-forms/debugger';

@Component({
  imports: [FormField, NgxSignalFormToolkit, NgxSignalFormDebugger],
  template: `
    <form [formRoot]="userForm" ngxSignalForm>
      <input [formField]="userForm.email" />
      <button type="submit">Submit</button>

      @if (devMode) {
        <ngx-signal-form-debugger [formTree]="userForm" />
      }
    </form>
  `,
})
export class UserFormComponent {
  protected readonly devMode = isDevMode();
  readonly #data = signal({ email: '' });
  protected readonly userForm = form(this.#data, (path) => {
    required(path.email, { message: 'Email required' });
  });
}
```

Pass the `FieldTree` function (`userForm`), not the called `FieldState` (`userForm()`), so the debugger can walk descendant fields. The debugger reads `errorStrategy` and `submittedStatus` from the form's `ngxSignalForm`. You can place it inside or outside the form. Outside the form, it finds them through a field that `[formField]` binds.

## API

### `NgxSignalFormDebugger`

Selector: `ngx-signal-form-debugger`

| Input           | Type                                        | Default                        | Description                                                                       |
| --------------- | ------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------- |
| `formTree`      | `FieldTree<unknown> \| FieldState<unknown>` | Required                       | Form tree to inspect. Pass the `FieldTree` function to inspect descendant fields. |
| `errorStrategy` | `ErrorDisplayStrategy \| undefined`         | `undefined`                    | Optional override. Inherits the strategy from `ngxSignalForm` when omitted.       |
| `title`         | `string`                                    | `'Form State & Validation'`    | Panel header title.                                                               |
| `subtitle`      | `string`                                    | `'Live debugging information'` | Panel header subtitle.                                                            |

### Production usage

The debugger renders whenever `formTree` is usable so the deployed demo matches local development. To hide the panel in production builds, guard it with `@if (devMode)` in the template. A template guard stops rendering, not bundling, so omit debugger imports from production entry points when bundle size matters.

### `NgxSignalFormDebuggerToolkit` and badges

`NgxSignalFormDebuggerToolkit` exports `[NgxSignalFormDebugger, NgxSignalFormDebuggerBadge, NgxSignalFormDebuggerBadgeIcon] as const`.

You can also use `NgxSignalFormDebuggerBadge` (`ngx-signal-form-debugger-badge`) and `NgxSignalFormDebuggerBadgeIcon` (`[ngxSignalFormDebuggerBadgeIcon]`) directly for inline status chips. Badge inputs are `variant` (`'solid' | 'outline' | 'ghost'`, default `'solid'`) and `appearance` (`'neutral' | 'info' | 'success' | 'warning' | 'danger'`, default `'neutral'`).

## What it shows

- Status badges for valid, invalid, dirty, pending, and submission status
- Active error display strategy and message timing reason
- Live model values as JSON
- Blocking errors and warnings separated into root-level and field-level groups
- Collapsible sections and `.dark` theme support

## Theming

CSS custom properties use the `--ngx-debugger-*` prefix. The `ngx-signal-form-debugger-*` prefix is reserved for element and directive selectors.

```css
ngx-signal-form-debugger {
  --ngx-debugger-bg: #ffffff;
  --ngx-debugger-border-color: #e5e7eb;
  --ngx-debugger-text-color: #111827;
  --ngx-debugger-color-success: #22c55e;
  --ngx-debugger-color-warning: #a16207;
  --ngx-debugger-color-danger: #ef4444;
  --ngx-debugger-font-size-base: 0.875rem;
  --ngx-debugger-border-radius: 0.5rem;
}
```

## Run tests

```bash
pnpm nx test debugger
```

## Related documentation

- [Toolkit core](../../toolkit/README.md) for message timing, auto-ARIA, and submission helpers
