import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { assert, describe, expect, it } from 'vitest';
import { NgxFormFieldWrapper } from './form-field-wrapper';

@Component({
  selector: 'ngx-test-suffix-sizing-host',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <div style="display: grid; grid-template-columns: 1fr 150px; gap: 1rem">
      <ngx-form-field-wrapper
        [formField]="skillForm.name"
        [appearance]="appearance()"
      >
        @if (showLabels()) {
          <label for="skill-name">Skill Name</label>
        }
        <input
          id="skill-name"
          type="text"
          [formField]="skillForm.name"
          placeholder="e.g., Angular"
        />
        <button suffix type="button" aria-label="Remove skill">✕</button>
      </ngx-form-field-wrapper>

      <ngx-form-field-wrapper
        [formField]="skillForm.level"
        [appearance]="appearance()"
      >
        @if (showLabels()) {
          <label for="skill-level">Level (1-10)</label>
        }
        <input id="skill-level" type="number" [formField]="skillForm.level" />
      </ngx-form-field-wrapper>
    </div>
  `,
})
class SuffixSizingHostComponent {
  readonly appearance = signal<'standard' | 'outline'>('outline');
  readonly showLabels = signal(true);
  readonly #model = signal({ name: '', level: 1 });
  readonly skillForm = form(this.#model);
}

@Component({
  selector: 'ngx-test-text-suffix-host',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <ngx-form-field-wrapper
      [formField]="amountForm.amount"
      appearance="outline"
    >
      <label for="amount">Amount</label>
      <input id="amount" type="number" [formField]="amountForm.amount" />
      <span suffix aria-hidden="true">.00</span>
    </ngx-form-field-wrapper>
  `,
})
class TextSuffixHostComponent {
  readonly #model = signal({ amount: 42 });
  readonly amountForm = form(this.#model);
}

function queryElement(container: Element, selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector);
  assert(element !== null, `expected element matching ${selector}`);
  return element;
}

function getShells(container: Element): [HTMLElement, HTMLElement] {
  const [first, second] = Array.from(
    container.querySelectorAll<HTMLElement>(
      '.ngx-signal-form-field-wrapper__content',
    ),
  );
  assert(
    first !== undefined && second !== undefined,
    'expected two wrapper content shells',
  );
  return [first, second];
}

describe('NgxFormFieldWrapper — sibling height alignment with interactive suffix buttons', () => {
  it('matches outline height and input baseline with a sibling field without a suffix button', async () => {
    const { container } = await render(SuffixSizingHostComponent);

    const [withSuffixShell, plainShell] = getShells(container);
    const withSuffixRect = withSuffixShell.getBoundingClientRect();
    const plainRect = plainShell.getBoundingClientRect();

    expect(withSuffixRect.height).toBeCloseTo(plainRect.height, 1);

    const nameInput = queryElement(container, '#skill-name');
    const levelInput = queryElement(container, '#skill-level');
    expect(nameInput.getBoundingClientRect().top).toBeCloseTo(
      levelInput.getBoundingClientRect().top,
      1,
    );

    const button = queryElement(container, 'button[suffix]');
    const buttonRect = button.getBoundingClientRect();
    expect(buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(buttonRect.height).toBeGreaterThanOrEqual(28);
    expect(buttonRect.top).toBeGreaterThanOrEqual(withSuffixRect.top);
    expect(buttonRect.bottom).toBeLessThanOrEqual(withSuffixRect.bottom);
  });

  it('matches standard height and input baseline with a sibling field without a suffix button', async () => {
    const { container, fixture } = await render(SuffixSizingHostComponent);
    fixture.componentInstance.appearance.set('standard');
    fixture.detectChanges();

    const [withSuffixShell, plainShell] = getShells(container);
    const withSuffixRect = withSuffixShell.getBoundingClientRect();
    const plainRect = plainShell.getBoundingClientRect();

    expect(withSuffixRect.height).toBeCloseTo(plainRect.height, 1);

    const nameInput = queryElement(container, '#skill-name');
    const levelInput = queryElement(container, '#skill-level');
    expect(nameInput.getBoundingClientRect().top).toBeCloseTo(
      levelInput.getBoundingClientRect().top,
      1,
    );

    const button = queryElement(container, 'button[suffix]');
    const buttonRect = button.getBoundingClientRect();
    expect(buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(buttonRect.height).toBeGreaterThanOrEqual(28);
  });

  it('matches labelless outline height with a sibling field without a suffix button', async () => {
    const { container, fixture } = await render(SuffixSizingHostComponent);
    fixture.componentInstance.showLabels.set(false);
    fixture.detectChanges();

    const [withSuffixShell, plainShell] = getShells(container);
    const withSuffixRect = withSuffixShell.getBoundingClientRect();
    const plainRect = plainShell.getBoundingClientRect();

    expect(withSuffixRect.height).toBeCloseTo(plainRect.height, 1);

    const button = queryElement(container, 'button[suffix]');
    const buttonRect = button.getBoundingClientRect();
    expect(buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(buttonRect.height).toBeGreaterThanOrEqual(28);
  });

  it('keeps non-interactive text suffix aligned with the input row in outline appearance', async () => {
    const { container } = await render(TextSuffixHostComponent);

    const input = queryElement(container, '#amount');
    const suffix = queryElement(container, 'span[suffix]');
    expect(suffix.getBoundingClientRect().top).toBeCloseTo(
      input.getBoundingClientRect().top,
      1,
    );
  });
});
