import { Component, signal, ViewEncapsulation } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { afterEach, assert, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';
import { NgxFormFieldWrapper } from './form-field-wrapper';

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulatePointer: (pointer: 'coarse' | 'fine' | null) => Promise<void>;
  }
}

@Component({
  selector: 'ngx-test-suffix-sizing-host',
  imports: [FormField, NgxFormFieldWrapper],
  encapsulation: ViewEncapsulation.None,
  styles: `
    /* Match Tailwind / modern CSS resets where outline's border-box height is 46px
       (rather than content-box 70px) so sibling height inflation is exposed. */
    .border-box-reset,
    .border-box-reset * {
      box-sizing: border-box;
    }
  `,
  template: `
    <div
      class="border-box-reset"
      style="display: grid; grid-template-columns: 1fr 150px; gap: 1rem"
    >
      <ngx-form-field-wrapper
        [formField]="skillForm.name"
        [appearance]="appearance()"
      >
        @if (showLabels()) {
          <label for="skill-name">Skill Name</label>
        }
        @if (slot() === 'prefix') {
          <button prefix type="button" aria-label="Search skill">🔍</button>
        }
        <input
          id="skill-name"
          type="text"
          [formField]="skillForm.name"
          placeholder="e.g., Angular"
        />
        @if (slot() === 'suffix') {
          <button suffix type="button" aria-label="Remove skill">✕</button>
        }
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
  readonly slot = signal<'prefix' | 'suffix'>('suffix');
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

interface SiblingMeasurements {
  readonly withButtonRect: DOMRect;
  readonly plainRect: DOMRect;
  readonly nameInputTop: number;
  readonly levelInputTop: number;
  readonly buttonRect: DOMRect;
}

function measureSiblings(
  container: Element,
  slot: 'prefix' | 'suffix',
): SiblingMeasurements {
  const [withButtonShell, plainShell] = getShells(container);
  const nameInput = queryElement(container, '#skill-name');
  const levelInput = queryElement(container, '#skill-level');
  const button = queryElement(container, `button[${slot}]`);

  return {
    withButtonRect: withButtonShell.getBoundingClientRect(),
    plainRect: plainShell.getBoundingClientRect(),
    nameInputTop: nameInput.getBoundingClientRect().top,
    levelInputTop: levelInput.getBoundingClientRect().top,
    buttonRect: button.getBoundingClientRect(),
  };
}

describe('NgxFormFieldWrapper — sibling height alignment with interactive prefix/suffix buttons', () => {
  afterEach(async () => {
    await commands.emulatePointer(null);
  });

  it('matches outline height and input baseline with a suffix button', async () => {
    const { container } = await render(SuffixSizingHostComponent);

    const m = measureSiblings(container, 'suffix');
    expect(m.withButtonRect.height).toBeCloseTo(m.plainRect.height, 1);
    expect(m.nameInputTop).toBeCloseTo(m.levelInputTop, 1);
    expect(m.buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(m.buttonRect.height).toBeGreaterThanOrEqual(28);
    expect(m.buttonRect.top).toBeGreaterThanOrEqual(m.withButtonRect.top);
    expect(m.buttonRect.bottom).toBeLessThanOrEqual(m.withButtonRect.bottom);
  });

  it('matches outline height, input baseline, and label clearance with a prefix button', async () => {
    const { container, fixture } = await render(SuffixSizingHostComponent);
    fixture.componentInstance.slot.set('prefix');
    fixture.detectChanges();

    const m = measureSiblings(container, 'prefix');
    const label = queryElement(container, 'label[for="skill-name"]');
    expect(m.withButtonRect.height).toBeCloseTo(m.plainRect.height, 1);
    expect(m.nameInputTop).toBeCloseTo(m.levelInputTop, 1);
    expect(m.buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(m.buttonRect.height).toBeGreaterThanOrEqual(28);
    expect(m.buttonRect.top).toBeGreaterThanOrEqual(m.withButtonRect.top);
    expect(m.buttonRect.bottom).toBeLessThanOrEqual(m.withButtonRect.bottom);
    expect(label.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      m.buttonRect.right,
    );
  });

  it('matches standard height and input baseline with prefix and suffix buttons', async () => {
    const { container, fixture } = await render(SuffixSizingHostComponent);
    fixture.componentInstance.appearance.set('standard');
    fixture.detectChanges();

    const suffix = measureSiblings(container, 'suffix');
    expect(suffix.withButtonRect.height).toBeCloseTo(
      suffix.plainRect.height,
      1,
    );
    expect(suffix.nameInputTop).toBeCloseTo(suffix.levelInputTop, 1);
    expect(suffix.buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(suffix.buttonRect.height).toBeGreaterThanOrEqual(28);

    fixture.componentInstance.slot.set('prefix');
    fixture.detectChanges();

    const prefix = measureSiblings(container, 'prefix');
    expect(prefix.withButtonRect.height).toBeCloseTo(
      prefix.plainRect.height,
      1,
    );
    expect(prefix.nameInputTop).toBeCloseTo(prefix.levelInputTop, 1);
    expect(prefix.buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(prefix.buttonRect.height).toBeGreaterThanOrEqual(28);
  });

  it('matches labelless outline height with prefix and suffix buttons', async () => {
    const { container, fixture } = await render(SuffixSizingHostComponent);
    fixture.componentInstance.showLabels.set(false);
    fixture.detectChanges();

    const suffix = measureSiblings(container, 'suffix');
    expect(suffix.withButtonRect.height).toBeCloseTo(
      suffix.plainRect.height,
      1,
    );
    expect(suffix.nameInputTop).toBeCloseTo(suffix.levelInputTop, 1);
    expect(suffix.buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(suffix.buttonRect.height).toBeGreaterThanOrEqual(28);

    fixture.componentInstance.slot.set('prefix');
    fixture.detectChanges();

    const prefix = measureSiblings(container, 'prefix');
    expect(prefix.withButtonRect.height).toBeCloseTo(
      prefix.plainRect.height,
      1,
    );
    expect(prefix.nameInputTop).toBeCloseTo(prefix.levelInputTop, 1);
    expect(prefix.buttonRect.width).toBeGreaterThanOrEqual(28);
    expect(prefix.buttonRect.height).toBeGreaterThanOrEqual(28);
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

  it('keeps sibling fields aligned under coarse pointer (44px touch targets)', async () => {
    await commands.emulatePointer('coarse');
    expect(window.matchMedia('(pointer: coarse)').matches).toBe(true);

    const { container, fixture } = await render(SuffixSizingHostComponent);

    // Labelled outline: suffix
    const outlineSuffix = measureSiblings(container, 'suffix');
    expect(outlineSuffix.withButtonRect.height).toBeCloseTo(
      outlineSuffix.plainRect.height,
      1,
    );
    expect(outlineSuffix.nameInputTop).toBeCloseTo(
      outlineSuffix.levelInputTop,
      1,
    );
    expect(outlineSuffix.buttonRect.width).toBeGreaterThanOrEqual(44);
    expect(outlineSuffix.buttonRect.height).toBeGreaterThanOrEqual(44);
    expect(outlineSuffix.buttonRect.top).toBeGreaterThanOrEqual(
      outlineSuffix.withButtonRect.top,
    );
    expect(outlineSuffix.buttonRect.bottom).toBeLessThanOrEqual(
      outlineSuffix.withButtonRect.bottom,
    );

    // Labelled outline: prefix (also clears label)
    fixture.componentInstance.slot.set('prefix');
    fixture.detectChanges();
    const outlinePrefix = measureSiblings(container, 'prefix');
    const label = queryElement(container, 'label[for="skill-name"]');
    expect(outlinePrefix.withButtonRect.height).toBeCloseTo(
      outlinePrefix.plainRect.height,
      1,
    );
    expect(outlinePrefix.nameInputTop).toBeCloseTo(
      outlinePrefix.levelInputTop,
      1,
    );
    expect(outlinePrefix.buttonRect.width).toBeGreaterThanOrEqual(44);
    expect(outlinePrefix.buttonRect.height).toBeGreaterThanOrEqual(44);
    expect(label.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      outlinePrefix.buttonRect.right,
    );

    // Standard: prefix and suffix
    fixture.componentInstance.appearance.set('standard');
    fixture.detectChanges();
    const standardPrefix = measureSiblings(container, 'prefix');
    expect(standardPrefix.withButtonRect.height).toBeCloseTo(
      standardPrefix.plainRect.height,
      1,
    );
    expect(standardPrefix.nameInputTop).toBeCloseTo(
      standardPrefix.levelInputTop,
      1,
    );
    expect(standardPrefix.buttonRect.height).toBeGreaterThanOrEqual(44);

    fixture.componentInstance.slot.set('suffix');
    fixture.detectChanges();
    const standardSuffix = measureSiblings(container, 'suffix');
    expect(standardSuffix.withButtonRect.height).toBeCloseTo(
      standardSuffix.plainRect.height,
      1,
    );
    expect(standardSuffix.nameInputTop).toBeCloseTo(
      standardSuffix.levelInputTop,
      1,
    );
    expect(standardSuffix.buttonRect.height).toBeGreaterThanOrEqual(44);

    // Labelless outline: suffix and prefix
    fixture.componentInstance.appearance.set('outline');
    fixture.componentInstance.showLabels.set(false);
    fixture.detectChanges();
    const labellessSuffix = measureSiblings(container, 'suffix');
    expect(labellessSuffix.withButtonRect.height).toBeCloseTo(
      labellessSuffix.plainRect.height,
      1,
    );
    expect(labellessSuffix.nameInputTop).toBeCloseTo(
      labellessSuffix.levelInputTop,
      1,
    );
    expect(labellessSuffix.buttonRect.height).toBeGreaterThanOrEqual(44);

    fixture.componentInstance.slot.set('prefix');
    fixture.detectChanges();
    const labellessPrefix = measureSiblings(container, 'prefix');
    expect(labellessPrefix.withButtonRect.height).toBeCloseTo(
      labellessPrefix.plainRect.height,
      1,
    );
    expect(labellessPrefix.nameInputTop).toBeCloseTo(
      labellessPrefix.levelInputTop,
      1,
    );
    expect(labellessPrefix.buttonRect.height).toBeGreaterThanOrEqual(44);
  });
});
