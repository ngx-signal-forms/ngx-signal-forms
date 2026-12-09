import { provideZonelessChangeDetection } from '@angular/core';
import { fireEvent, render, screen } from '@testing-library/angular';
import { describe, expect, it, vi } from 'vitest';
import { SingleModelWizardComponent } from './single-model-wizard.form';

/** Matches the simulated submit delay in `SingleModelWizardComponent.confirmOrder()`. */
const CONFIRM_DELAY_MS = 600;

describe('SingleModelWizardComponent', () => {
  it('starts a new order with untouched, pristine fields', async () => {
    const { fixture } = await render(SingleModelWizardComponent, {
      providers: [provideZonelessChangeDetection()],
    });
    const fill = (label: string, value: string) => {
      const input = screen.getByLabelText(label);
      fireEvent.input(input, { target: { value } });
      fireEvent.blur(input);
    };
    fill('Full name', 'Ada Lovelace');
    fill('Email', 'ada@example.com');
    fireEvent.click(screen.getByRole('button', { name: /next/iu }));
    await screen.findByLabelText('Street address');
    fill('Street address', '1 Main Street');
    fill('City', 'Amsterdam');
    fill('Postal code', '1234 AB');
    fireEvent.click(screen.getByRole('button', { name: /next/iu }));
    const confirmButton = await screen.findByRole('button', {
      name: 'Confirm order',
    });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      fireEvent.click(confirmButton);
      await vi.advanceTimersByTimeAsync(CONFIRM_DELAY_MS);
    } finally {
      vi.useRealTimers();
    }
    await fixture.whenStable();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Start a new order' }),
    );
    await fixture.whenStable();

    const tree = fixture.componentInstance.formTree;
    expect(tree().touched()).toBe(false);
    expect(tree().dirty()).toBe(false);
    expect(screen.getByLabelText('Full name')).toHaveValue('');
    expect(screen.queryByText('Full name is required')).not.toBeInTheDocument();
  });
});
