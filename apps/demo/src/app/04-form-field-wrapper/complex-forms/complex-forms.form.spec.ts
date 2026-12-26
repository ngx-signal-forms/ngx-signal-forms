import { render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ComplexFormsComponent } from './complex-forms.form';

describe('ComplexFormsComponent submission', () => {
  it('accepts a form with a warning and rejects one with an error', async () => {
    const logged = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const user = userEvent.setup();
    const { fixture } = await render(ComplexFormsComponent);
    const { complexForm } = fixture.componentInstance;
    const submit = screen.getByRole('button', { name: 'Submit Application' });
    complexForm().value.set({
      personalInfo: {
        firstName: '',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        age: 36,
      },
      addressInfo: {
        street: 'Main Street 1',
        city: 'New York',
        zipCode: '10001',
        country: 'US',
      },
      skills: [],
      contacts: [],
      credentials: { password: 'password1', confirmPassword: 'password1' },
      preferences: {
        newsletter: false,
        notifications: false,
        contactMethod: 'sms',
      },
    });

    await user.click(submit);
    expect(complexForm().submitting()).toBe(false);
    const firstName = screen.getByRole('textbox', { name: /First name/iu });
    expect(firstName).toHaveFocus();

    await user.type(firstName, 'Ada');
    await user.click(submit);
    await vi.waitFor(() => {
      expect(logged).toHaveBeenCalledOnce();
    });
    logged.mockRestore();
  });
});
