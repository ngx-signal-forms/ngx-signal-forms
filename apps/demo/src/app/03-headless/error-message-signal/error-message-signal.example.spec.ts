import { render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { errorMessageSignal } from './error-message-signal.example';
import { ErrorMessageSignalComponent } from './error-message-signal.form';

describe('Error Message Signal educational copy', () => {
  it('quotes the messages and the id that the form shows', async () => {
    const copy = errorMessageSignal.content.tryThis
      .map(({ watchFor }) => watchFor)
      .join('\n');
    const user = userEvent.setup();
    await render(ErrorMessageSignalComponent);
    const input = screen.getByTestId('password-input');

    await user.type(input, 'abcde');
    await user.tab();
    const error = screen.getByTestId('blocking-error-minLength');
    const verbose = error.textContent.trim();
    expect(verbose).not.toBe('');
    expect(copy).toContain(`"${verbose}"`);
    expect(copy).toContain(`\`${input.getAttribute('aria-describedby')}\``);

    await user.click(screen.getByRole('button', { name: 'Swap registry' }));
    const terse = error.textContent.trim();
    expect(terse).not.toBe(verbose);
    expect(copy).toContain(`"${terse}"`);
  });

  it('accepts a password with warnings and rejects one with an error', async () => {
    const user = userEvent.setup();
    await render(ErrorMessageSignalComponent);
    const input = screen.getByTestId('password-input');
    const submit = screen.getByRole('button', { name: 'Submit' });

    await user.type(input, 'abcde');
    await user.click(submit);
    expect(input).toHaveFocus();

    await user.type(input, 'fgh');
    await user.click(submit);
    expect(await screen.findByText('Password accepted.')).toBeInTheDocument();
  });
});
