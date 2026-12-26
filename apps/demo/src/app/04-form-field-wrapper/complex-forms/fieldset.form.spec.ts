import { provideZonelessChangeDetection } from '@angular/core';
import { provideNgxSignalFormsConfig } from '@ngx-signal-forms/toolkit';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FieldsetFormComponent } from './fieldset.form';

describe('Fieldset preview feedback', () => {
  const cases = [
    {
      mode: 'on-touch' as const,
      initialInvalid: false,
      reveal: async (
        user: ReturnType<typeof userEvent.setup>,
        street: HTMLElement,
      ) => {
        await user.click(street);
        await user.tab();
      },
    },
    {
      mode: 'immediate' as const,
      initialInvalid: true,
      reveal: () => Promise.resolve(),
    },
    {
      mode: 'on-submit' as const,
      initialInvalid: false,
      reveal: (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: 'Validate preview' })),
    },
  ];

  it.each(cases)(
    'keeps grouped feedback and control ARIA consistent in $mode mode',
    async ({ mode, initialInvalid, reveal }) => {
      const user = userEvent.setup();
      const { container } = await render(FieldsetFormComponent, {
        inputs: {
          example: 'feedback',
          includeNestedErrors: true,
          errorDisplayMode: mode,
        },
        providers: [provideZonelessChangeDetection()],
      });
      const street = screen.getByRole('textbox', { name: 'Street' });
      const groupError = () =>
        container.querySelector('#placement-preview-address-error');

      await waitFor(() => {
        expect(groupError() !== null).toBe(initialInvalid);
        expect(street).toHaveAttribute('aria-invalid', String(initialInvalid));
      });
      await reveal(user, street);

      await waitFor(() => {
        expect(groupError()).toHaveTextContent('Street is required');
        expect(street).toHaveAttribute('aria-invalid', 'true');
        expect(
          street.getAttribute('aria-describedby')?.split(/\s+/u),
        ).toContain('placementPreviewStreet-error');
      });

      await user.click(
        screen.getByRole('button', { name: 'Fill valid values' }),
      );
      await waitFor(() => {
        expect(groupError()).toBeNull();
        expect(street).toHaveAttribute('aria-invalid', 'false');
      });

      await user.click(screen.getByRole('button', { name: 'Reset preview' }));
      await waitFor(() => {
        expect(street).toHaveValue('');
        expect(street).toHaveAttribute('aria-invalid', String(initialInvalid));
      });
    },
  );

  it('validates the appearance example without requiring controls from the feedback example', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(FieldsetFormComponent, {
      inputs: { example: 'appearance' },
      providers: [provideZonelessChangeDetection()],
    });
    const preview = fixture.componentInstance.placementPreviewForm;

    // Submitting the empty preview shows the address errors.
    await user.click(screen.getByRole('button', { name: 'Validate preview' }));
    expect(await screen.findAllByText('Street is required')).not.toHaveLength(
      0,
    );
    expect(preview().valid()).toBe(false);

    // The email and delivery controls are not rendered in this example, and
    // their empty values do not keep the form invalid.
    expect(screen.queryByRole('textbox', { name: 'Email address' })).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    await user.type(
      screen.getByRole('textbox', { name: 'Street' }),
      'Keizersgracht 120',
    );
    await user.type(screen.getByRole('textbox', { name: 'City' }), 'Amsterdam');
    await waitFor(() => {
      expect(preview().valid()).toBe(true);
    });
    expect(preview.email().value()).toBe('');
  });
});

describe('FieldsetFormComponent — billing-same-as-shipping checkbox', () => {
  it('renders as a labelled, checked wrapped checkbox with toolkit checkbox semantics', async () => {
    const { container } = await render(FieldsetFormComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({
          defaultErrorStrategy: 'on-touch',
        }),
      ],
    });

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', {
      name: /billing address is the same as shipping/iu,
    });

    expect(checkbox).toBeInTheDocument();
    expect(checkbox.type).toBe('checkbox');
    // Checked by the model's default (`billingSameAsShipping: true`).
    expect(checkbox.checked).toBe(true);
    expect(checkbox.id).toBeTruthy();

    const label = container.querySelector(`label[for="${checkbox.id}"]`);
    expect(label?.textContent).toMatch(
      /billing address is the same as shipping/iu,
    );

    const wrapper = checkbox.closest('ngx-form-field-wrapper');
    expect(wrapper).toHaveAttribute(
      'data-ngx-signal-form-control-kind',
      'checkbox',
    );
    expect(wrapper).toHaveClass('ngx-signal-form-field-wrapper--checkbox');
  });
});

describe('FieldsetFormComponent submission status', () => {
  async function renderValidOrder() {
    const user = userEvent.setup();
    const { container, fixture } = await render(FieldsetFormComponent, {
      providers: [provideZonelessChangeDetection()],
    });
    const orderForm = fixture.componentInstance.fieldsetForm;
    orderForm().reset({
      ...orderForm().value(),
      shippingAddress: {
        street: 'Keizersgracht 120',
        city: 'Amsterdam',
        zipCode: '12345',
        country: 'US',
      },
      credentials: { password: 'password1', confirmPassword: 'password1' },
      delivery: { method: 'express' },
    });
    const status = container.querySelector('form > [role="status"]');
    return { user, status };
  }

  it('announces each order, also when it is unchanged and has a warning', async () => {
    const { user, status } = await renderValidOrder();

    for (let order = 0; order < 2; order += 1) {
      await user.click(screen.getByRole('button', { name: 'Submit Order' }));
      await waitFor(() => {
        expect(status).toBeEmptyDOMElement();
      });
      await waitFor(() => {
        expect(status).toHaveTextContent('Order submitted.');
      });
    }
  });

  it('stays silent when the form is reset during the request', async () => {
    const { user, status } = await renderValidOrder();

    await user.click(screen.getByRole('button', { name: 'Submit Order' }));
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await screen.findByRole('button', { name: 'Submit Order' });
    expect(status).toBeEmptyDOMElement();
  });
});
