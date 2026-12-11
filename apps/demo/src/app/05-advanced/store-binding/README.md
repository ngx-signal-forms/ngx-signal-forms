# Store binding

## Intent

This example shows direct two-way binding between a Signal Form and an `@ngrx/signals` store with no draft or commit buffer. Every form edit writes straight into `SettingsStore` via `patchState`, and external store mutations flow back into the form through `linkedSignal`.

Compare this with [Advanced wizard](../advanced-wizard/README.md), where edits write to `destinationsDraft` and committed state changes only when the user commits. Use a draft buffer for cancelable editing sessions; use direct binding when the store should always match the form.

## How the binding works

`StoreBindingFormComponent` builds its form model with Angular 22.1+ `linkedSignal({ source, computation, set })`, which returns a `WritableSignal<Settings>` with no extra helper. See [docs/FAQ.md](../../../../../../docs/FAQ.md#complex--dynamic-forms) for the short recipe.

- **Read path.** `source` reads `displayName`, `email`, `theme`, and `newsletter` from `SettingsStore`, and `computation` returns that slice. Any external store mutation triggers a reactive update in the form.
- **Write path.** `set` forwards each form update to `store.updateSettings(value)`, which calls `patchState`.
- **No `rawSet` call.** `set` intentionally omits `rawSet`. Because `patchState` updates the store signals that `source` tracks, the next read re-runs `computation` against the fresh store state without keeping a local mirror in sync.

## Key files

- [settings.store.ts](settings.store.ts) defines `SettingsStore` with `updateSettings()` and `simulateRemoteSync()`.
- [store-binding.form.ts](store-binding.form.ts) binds `settingsForm` to `SettingsStore` via `linkedSignal({ source, computation, set })`.
- [store-binding.page.ts](store-binding.page.ts) renders wrapper display controls, the form, and the state debugger.
- [store-binding.form.spec.ts](store-binding.form.spec.ts) verifies the `linkedSignal` read and write contract against `SettingsStore`.
- [store-binding.page.spec.ts](store-binding.page.spec.ts) tests appearance and orientation toggle behavior in the page controls.

## How to test

1. Run the demo and go to `/advanced-scenarios/store-binding`.
2. Edit any field and confirm the live store snapshot updates on every keystroke with no commit step.
3. Select **Simulate remote sync** and confirm the form inputs reflect the out-of-band store update.
4. Select **Reset store** and confirm both the store and the form return to `INITIAL_SETTINGS`.

## Related

- [Advanced wizard](../advanced-wizard/README.md) uses a draft and commit buffer instead of direct store writes.
- [Autosave](../autosave/README.md) persists valid, dirty edits as the user types without a submit button.
