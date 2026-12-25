import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNgxSignalFormsConfig } from '@ngx-signal-forms/toolkit';
import { fireEvent, within } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { CrossFieldValidationComponent } from './cross-field-validation.form';
import { hostElement } from '../../../testing/dom';

describe('CrossFieldValidationComponent', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [CrossFieldValidationComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideNgxSignalFormsConfig({ defaultErrorStrategy: 'on-touch' }),
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(CrossFieldValidationComponent);
    const flush = (times = 6): void => {
      for (let i = 0; i < times; i++) {
        fixture.detectChanges();
      }
    };
    flush();

    const root = hostElement(fixture);
    return { fixture, flush, root, queries: within(root) };
  }

  function setValue(
    input: HTMLInputElement,
    value: string,
    flush: () => void,
  ): void {
    fireEvent.input(input, { target: { value } });
    fireEvent.blur(input);
    fireEvent.focusOut(input);
    flush();
  }

  it('rejects check-out on or before check-in by calendar date and clears when valid', async () => {
    const { flush, queries } = await setup();

    const checkIn = queries.getByLabelText<HTMLInputElement>(/check-in/iu);
    const checkOut = queries.getByLabelText<HTMLInputElement>(/check-out/iu);

    setValue(checkIn, '2026-08-10', flush);
    setValue(checkOut, '2026-08-10', flush);

    expect(
      queries.getByText(/check-out must be after check-in/iu),
    ).toBeInTheDocument();
    expect(checkOut).toHaveAttribute('aria-invalid', 'true');

    setValue(checkOut, '2026-08-09', flush);
    expect(
      queries.getByText(/check-out must be after check-in/iu),
    ).toBeInTheDocument();

    setValue(checkOut, '2026-08-11', flush);
    expect(
      queries.queryByText(/check-out must be after check-in/iu),
    ).not.toBeInTheDocument();
    expect(checkOut.getAttribute('aria-invalid')).not.toBe('true');
  });

  it('rejects SMALLGROUP promo when guests exceed 4 and resets cleanly', async () => {
    const { flush, queries } = await setup();

    const guests = queries.getByLabelText<HTMLInputElement>(/guests/iu);
    const promo = queries.getByLabelText<HTMLInputElement>(/promo code/iu);

    setValue(guests, '5', flush);
    setValue(promo, 'SMALLGROUP', flush);

    expect(
      queries.getByText(/promo valid only for small groups \(max 4\)/iu),
    ).toBeInTheDocument();

    fireEvent.click(queries.getByRole('button', { name: /reset/iu }));
    flush();

    expect(
      queries.queryByText(/promo valid only for small groups/iu),
    ).not.toBeInTheDocument();
    expect(promo.value).toBe('');
    expect(guests.value).toBe('1');
  });
});
