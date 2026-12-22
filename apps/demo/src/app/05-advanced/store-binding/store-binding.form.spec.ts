import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { INITIAL_SETTINGS, SettingsStore } from './settings.store';
import { StoreBindingFormComponent } from './store-binding.form';

/**
 * The form model is a `linkedSignal` over the store, so edits write straight
 * to the store and store changes flow back into the inputs.
 */
describe('StoreBindingFormComponent', () => {
  async function setup() {
    await render(StoreBindingFormComponent, {
      providers: [provideZonelessChangeDetection()],
    });
    return {
      user: userEvent.setup(),
      store: TestBed.inject(SettingsStore),
      displayName: screen.getByLabelText('Display name'),
      email: screen.getByLabelText('Email'),
      theme: screen.getByLabelText('Theme'),
      newsletter: screen.getByLabelText('Newsletter'),
    };
  }

  it('shows the store values in the inputs', async () => {
    const { displayName, email, theme, newsletter } = await setup();

    expect(displayName).toHaveValue(INITIAL_SETTINGS.displayName);
    expect(email).toHaveValue(INITIAL_SETTINGS.email);
    expect(theme).toHaveValue(INITIAL_SETTINGS.theme);
    expect(newsletter).toBeChecked();
  });

  it('writes each edit straight into the store, with no commit step', async () => {
    const { user, store, displayName, theme, newsletter } = await setup();

    await user.clear(displayName);
    await user.type(displayName, 'Grace Hopper');
    await user.selectOptions(theme, 'dark');
    await user.click(newsletter);

    expect(store.displayName()).toBe('Grace Hopper');
    expect(store.theme()).toBe('dark');
    expect(store.newsletter()).toBe(false);
    expect(store.email()).toBe(INITIAL_SETTINGS.email);
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
  });

  it('writes the store once per edit', async () => {
    const { user, store, displayName } = await setup();
    const updateSettings = vi.spyOn(store, 'updateSettings');

    await user.type(displayName, '!');

    expect(updateSettings).toHaveBeenCalledTimes(1);
  });

  it('shows a change made to the store from outside the form', async () => {
    const { user, store, displayName, email, theme, newsletter } =
      await setup();

    await user.click(
      screen.getByRole('button', { name: 'Simulate remote sync' }),
    );

    await waitFor(() => {
      expect(displayName).toHaveValue('Remote Admin');
    });
    expect(theme).toHaveValue('dark');
    expect(newsletter).not.toBeChecked();
    expect(email).toHaveValue(INITIAL_SETTINGS.email);
    expect(store.displayName()).toBe('Remote Admin');
  });

  it('puts the initial values back in the store and the inputs on reset', async () => {
    const { user, store, displayName, newsletter } = await setup();
    await user.type(displayName, ' Jr');
    await user.click(newsletter);

    await user.click(screen.getByRole('button', { name: 'Reset store' }));

    await waitFor(() => {
      expect(displayName).toHaveValue(INITIAL_SETTINGS.displayName);
    });
    expect(newsletter).toBeChecked();
    expect(store.displayName()).toBe(INITIAL_SETTINGS.displayName);
  });
});
