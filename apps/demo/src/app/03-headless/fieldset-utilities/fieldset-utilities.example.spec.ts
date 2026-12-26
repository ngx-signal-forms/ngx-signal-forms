import { render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fieldsetUtilities } from './fieldset-utilities.example';
import { HeadlessFieldsetUtilitiesComponent } from './fieldset-utilities.form';

describe('Fieldset + Utilities educational copy', () => {
  it.each([
    { label: 'Contact email *', value: '' },
    { label: 'Street *', value: 'ab' },
    { label: 'Postal code *', value: 'ABCDE' },
    { label: 'Delivery notes', value: 'Ring twice' },
  ])('quotes the message of $label', async ({ label, value }) => {
    const copy = fieldsetUtilities.content.tryThis
      .map(({ action, watchFor }) => `${action} ${watchFor}`)
      .join('\n');
    const user = userEvent.setup();
    await render(HeadlessFieldsetUtilitiesComponent);
    const input = screen.getByLabelText(label);

    await user.click(input);
    if (value) await user.keyboard(value);
    await user.tab();

    // The field's own message is the last id. The notes list a counter first.
    const messageId = input.getAttribute('aria-describedby')?.split(' ').at(-1);
    const message = document.querySelector(`#${messageId}`)?.textContent.trim();
    expect(message).toBeTruthy();
    expect(copy).toContain(`"${message}"`);
  });

  it('accepts a request with warnings and rejects one with an error', async () => {
    const user = userEvent.setup();
    await render(HeadlessFieldsetUtilitiesComponent);
    const email = screen.getByLabelText('Contact email *');
    const submit = screen.getByRole('button', { name: 'Submit' });

    await user.type(screen.getByLabelText('Street *'), 'Keizersgracht');
    await user.type(screen.getByLabelText('City *'), 'Amsterdam');
    await user.type(screen.getByLabelText('Postal code *'), 'ABCDE');
    await user.type(screen.getByLabelText('Delivery notes'), 'Ring twice');
    await user.click(submit);
    expect(email).toHaveFocus();

    await user.type(email, 'ada@example.com');
    await user.click(submit);
    expect(
      await screen.findByText('Delivery request submitted.'),
    ).toBeInTheDocument();
  });
});
