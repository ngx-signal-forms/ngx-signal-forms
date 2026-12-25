import { Component, input, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { assert, describe, expect, it } from 'vitest';
import {
  NgxFormFieldCharacterCount,
  NgxFormFieldHint,
} from '@ngx-signal-forms/toolkit/assistive';
import { NgxFormFieldWrapper } from './form-field-wrapper';

/**
 * Resolves the owning `<ngx-form-field-wrapper>` host for a row element, so
 * tests can set the wrapper-scoped CSS custom properties that control it.
 */
const wrapperOf = (row: Element): HTMLElement =>
  row.closest('ngx-form-field-wrapper') as HTMLElement;

/**
 * Regression coverage for #246: the assistive row reserved 1.25rem plus
 * 0.25rem top/bottom margins on every field, which is more space than a
 * single caption line needs. The row must stay reserved (no layout shift when
 * an error replaces a hint) but only as tall as one caption line.
 */
describe('NgxFormFieldWrapper — assistive row reserved space', () => {
  @Component({
    selector: 'ngx-test-assistive-space',
    imports: [NgxFormFieldWrapper, NgxFormFieldHint, FormField],
    template: `
      <ngx-form-field-wrapper appearance="outline" [formField]="testForm.bare">
        <label for="bare">Bare</label>
        <input id="bare" [formField]="testForm.bare" placeholder=" " />
      </ngx-form-field-wrapper>

      <ngx-form-field-wrapper [formField]="testForm.hinted">
        <label for="hinted">Hinted</label>
        <input id="hinted" [formField]="testForm.hinted" />
        <ngx-form-field-hint>Some guidance</ngx-form-field-hint>
      </ngx-form-field-wrapper>
    `,
  })
  class Host {
    protected readonly testForm = form(signal({ bare: '', hinted: '' }));
  }

  const assistiveRows = (container: Element) =>
    Array.from(
      container.querySelectorAll<HTMLElement>(
        '.ngx-signal-form-field-wrapper__assistive',
      ),
    );

  // Destructuring the first row yielded `HTMLElement | undefined`, and
  // `closest()` returns `Element | null`. Both were fed straight into
  // `getComputedStyle`/`style.setProperty`, so a fixture that stopped
  // rendering the row would have thrown deep inside an assertion instead of
  // reporting a missing element. Resolve each node once, loudly.
  const firstAssistiveRow = (container: Element): HTMLElement => {
    const [row] = assistiveRows(container);
    assert(row, 'expected the fixture to render an assistive row');
    return row;
  };

  const closestWrapper = (row: Element): HTMLElement => {
    const wrapper = row.closest<HTMLElement>('ngx-form-field-wrapper');
    if (!wrapper) {
      throw new Error('Expected the assistive row to sit inside a wrapper.');
    }
    return wrapper;
  };

  it('keeps the assistive row reserved even without assistive content', async () => {
    const { container } = await render(Host);

    const bare = firstAssistiveRow(container);

    expect(getComputedStyle(bare).display).toBe('flex');
    expect(bare.getBoundingClientRect().height).toBeCloseTo(16, 1);
  });

  it('reserves exactly one caption line without adding feedback spacing', async () => {
    const { container } = await render(Host);

    for (const row of assistiveRows(container)) {
      const styles = getComputedStyle(row);

      expect(parseFloat(styles.minHeight)).toBeCloseTo(16, 1);
      expect(parseFloat(styles.marginTop)).toBe(0);
      expect(parseFloat(styles.marginBottom)).toBeCloseTo(0, 1);
    }
  });

  it('does not add an outline grid gap before assistive feedback', async () => {
    const { container } = await render(Host);

    const bare = firstAssistiveRow(container);
    const wrapper = closestWrapper(bare);

    expect(getComputedStyle(wrapper).rowGap).toBe('0px');
  });

  it('uses the body-2 line-height for standard textual controls', async () => {
    const { container } = await render(Host);

    const input = container.querySelector<HTMLInputElement>('#hinted');
    if (input === null) {
      throw new Error('Expected the standard hinted input to render.');
    }

    expect(getComputedStyle(input).lineHeight).toBe('20px');
  });

  it('follows the shared feedback line-height token', async () => {
    const { container } = await render(Host);

    const bare = firstAssistiveRow(container);
    const wrapper = closestWrapper(bare);
    wrapper.style.setProperty('--ngx-form-field-assistive-transition', 'none');
    wrapper.style.setProperty('--ngx-signal-form-feedback-line-height', '2rem');

    expect(parseFloat(getComputedStyle(bare).minHeight)).toBeCloseTo(32, 1);
  });

  it('lets consumers collapse the reserved row with custom properties', async () => {
    const { container } = await render(Host);

    const bare = firstAssistiveRow(container);
    const wrapper = closestWrapper(bare);
    wrapper.style.setProperty('--ngx-form-field-assistive-transition', 'none');
    wrapper.style.setProperty('--ngx-form-field-assistive-min-height', '0');
    wrapper.style.setProperty('--ngx-form-field-assistive-margin-top', '0');

    const styles = getComputedStyle(bare);
    expect(parseFloat(styles.minHeight)).toBe(0);
    expect(parseFloat(styles.marginTop)).toBe(0);
  });

  it('transitions reservation changes', async () => {
    const { container } = await render(Host);

    const bare = firstAssistiveRow(container);
    expect(getComputedStyle(bare).transition).toContain('min-height');
  });
});

/**
 * Regression coverage for #297: PR #248's description advertised
 * `--ngx-form-field-assistive-empty-display`, a token that was never
 * shipped. This locks in the token that actually ships,
 * `--ngx-form-field-assistive-empty-behavior`, defaulting to `reserve`
 * (today's rendering, unchanged) with an opt-in `collapse` value.
 */
describe('NgxFormFieldWrapper — assistive empty-row behavior (#297)', () => {
  @Component({
    selector: 'ngx-test-assistive-empty-behavior',
    imports: [NgxFormFieldWrapper, NgxFormFieldHint, FormField],
    template: `
      <ngx-form-field-wrapper [formField]="testForm.bare">
        <label for="bare">Bare</label>
        <input id="bare" [formField]="testForm.bare" />
      </ngx-form-field-wrapper>

      <ngx-form-field-wrapper [formField]="testForm.hinted">
        <label for="hinted">Hinted</label>
        <input id="hinted" [formField]="testForm.hinted" />
        <ngx-form-field-hint>Some guidance</ngx-form-field-hint>
      </ngx-form-field-wrapper>
    `,
  })
  class Host {
    protected readonly testForm = form(signal({ bare: '', hinted: '' }));
  }

  const assistiveRows = (container: Element) =>
    Array.from(
      container.querySelectorAll<HTMLElement>(
        '.ngx-signal-form-field-wrapper__assistive',
      ),
    );

  it('collapses a content-less row to zero when opted in, without affecting a hinted row', async () => {
    const { container } = await render(Host);

    const [bare, hinted] = assistiveRows(container);
    assert(bare && hinted, 'expected bare and hinted to exist');
    const wrapper = wrapperOf(bare);
    // Disable the reservation transition (as the other override tests in
    // this file do) so the height change applies synchronously instead of
    // animating over 150ms.
    wrapper.style.setProperty('--ngx-form-field-assistive-transition', 'none');
    wrapper.style.setProperty(
      '--ngx-form-field-assistive-empty-behavior',
      'collapse',
    );

    expect(bare.getBoundingClientRect().height).toBe(0);
    expect(hinted.getBoundingClientRect().height).toBeGreaterThan(0);
  });

  it('drops the consumer row margins when a content-less row collapses', async () => {
    const { container } = await render(Host);

    const [bare] = assistiveRows(container);
    assert(bare, 'expected bare to exist');
    const wrapper = wrapperOf(bare);
    wrapper.style.setProperty('--ngx-form-field-assistive-transition', 'none');
    wrapper.style.setProperty('--ngx-form-field-assistive-margin-top', '4px');
    wrapper.style.setProperty(
      '--ngx-form-field-assistive-margin-bottom',
      '4px',
    );

    // Reserved, the row keeps the consumer margins.
    expect(getComputedStyle(bare).marginTop).toBe('4px');
    expect(getComputedStyle(bare).marginBottom).toBe('4px');

    wrapper.style.setProperty(
      '--ngx-form-field-assistive-empty-behavior',
      'collapse',
    );

    expect(getComputedStyle(bare).marginTop).toBe('0px');
    expect(getComputedStyle(bare).marginBottom).toBe('0px');
  });

  it('reverts to the reserved height once content-less collapse is switched back to reserve', async () => {
    const { container } = await render(Host);

    const [bare] = assistiveRows(container);
    assert(bare, 'expected bare to exist');
    const wrapper = wrapperOf(bare);
    wrapper.style.setProperty('--ngx-form-field-assistive-transition', 'none');
    wrapper.style.setProperty(
      '--ngx-form-field-assistive-empty-behavior',
      'collapse',
    );
    wrapper.style.setProperty(
      '--ngx-form-field-assistive-empty-behavior',
      'reserve',
    );

    expect(bare.getBoundingClientRect().height).toBeCloseTo(16, 1);
  });

  /**
   * The invariant `collapse` exists to protect: a row opted into collapsing
   * when content-less must NOT collapse once an error or warning actually
   * renders into it. The CSS `:has()` guard checks the hint slot *and* the
   * absence of any other left-slot child (the error/warning renderer), so a
   * rendered error/warning keeps the row reserved even under `collapse`.
   * Without this test, a regression that collapsed the row out from under a
   * live announced error/warning would go undetected.
   */
  it('does not collapse a row opted into collapse while it shows a blocking error', async () => {
    const invalidField = signal({
      invalid: () => true,
      touched: () => true,
      errors: () => [{ kind: 'required', message: 'This field is required' }],
    });

    const { container } = await render(
      `<ngx-form-field-wrapper [formField]="field" fieldName="agree">
        <label for="agree">Agree</label>
        <input id="agree" type="text" />
      </ngx-form-field-wrapper>`,
      {
        imports: [NgxFormFieldWrapper],
        componentProperties: { field: invalidField },
      },
    );

    const row = container.querySelector<HTMLElement>(
      '.ngx-signal-form-field-wrapper__assistive',
    )!;
    const wrapper = wrapperOf(row);
    wrapper.style.setProperty('--ngx-form-field-assistive-transition', 'none');
    wrapper.style.setProperty(
      '--ngx-form-field-assistive-empty-behavior',
      'collapse',
    );

    expect(container.querySelector('[id="agree-error"]')).toMatchTextContent(
      'This field is required',
    );
    expect(row.getBoundingClientRect().height).toBeGreaterThan(0);
    // The error text alone gives the row height. The reserved minimum proves
    // the collapse rule skipped this row.
    expect(parseFloat(getComputedStyle(row).minHeight)).toBeCloseTo(16, 1);
  });

  it('does not collapse a row opted into collapse while it shows a warning', async () => {
    const warningField = signal({
      invalid: () => true,
      touched: () => true,
      errors: () => [
        { kind: 'warn:weak-value', message: 'Consider a stronger value' },
      ],
    });

    const { container } = await render(
      `<ngx-form-field-wrapper [formField]="field" fieldName="value">
        <label for="value">Value</label>
        <input id="value" type="text" />
      </ngx-form-field-wrapper>`,
      {
        imports: [NgxFormFieldWrapper],
        componentProperties: { field: warningField },
      },
    );

    const wrapper = container.querySelector('ngx-form-field-wrapper');
    const row = container.querySelector<HTMLElement>(
      '.ngx-signal-form-field-wrapper__assistive',
    )!;
    wrapperOf(row).style.setProperty(
      '--ngx-form-field-assistive-transition',
      'none',
    );
    wrapperOf(row).style.setProperty(
      '--ngx-form-field-assistive-empty-behavior',
      'collapse',
    );

    expect(
      wrapper?.classList.contains('ngx-signal-form-field-wrapper--warning'),
    ).toBe(true);
    expect(row.getBoundingClientRect().height).toBeGreaterThan(0);
    expect(parseFloat(getComputedStyle(row).minHeight)).toBeCloseTo(16, 1);
  });
});

/**
 * The assistive row has a left slot (hint, error, warning) and a right slot
 * (character count). The wrapper stylesheet hides an empty right slot, and
 * aligns the hint to the start while the right slot holds a count, so the two never
 * crowd one side.
 */
describe('NgxFormFieldWrapper — assistive row slots', () => {
  @Component({
    selector: 'ngx-test-assistive-slots',
    imports: [
      NgxFormFieldWrapper,
      NgxFormFieldHint,
      NgxFormFieldCharacterCount,
      FormField,
    ],
    template: `
      <ngx-form-field-wrapper [formField]="testForm.hinted">
        <label for="hinted">Hinted</label>
        <input id="hinted" [formField]="testForm.hinted" />
        <ngx-form-field-hint>Some guidance</ngx-form-field-hint>
      </ngx-form-field-wrapper>

      <ngx-form-field-wrapper [formField]="testForm.counted">
        <label for="counted">Counted</label>
        <textarea id="counted" [formField]="testForm.counted"></textarea>
        <ngx-form-field-hint>Some guidance</ngx-form-field-hint>
        <ngx-form-field-character-count
          [formField]="testForm.counted"
          [maxLength]="10"
        />
      </ngx-form-field-wrapper>

      <ngx-form-field-wrapper [formField]="testForm.countOnly">
        <label for="count-only">Count only</label>
        <textarea id="count-only" [formField]="testForm.countOnly"></textarea>
        <ngx-form-field-character-count
          [formField]="testForm.countOnly"
          [maxLength]="10"
        />
      </ngx-form-field-wrapper>
    `,
  })
  class Host {
    protected readonly testForm = form(
      signal({ hinted: '', counted: '', countOnly: '' }),
    );
  }

  const rightSlots = (container: Element) =>
    Array.from(
      container.querySelectorAll<HTMLElement>(
        '.ngx-signal-form-field-wrapper__assistive-right',
      ),
    );

  const hints = (container: Element) =>
    Array.from(container.querySelectorAll<HTMLElement>('ngx-form-field-hint'));

  it('hides the right slot while it has no character count', async () => {
    const { container } = await render(Host);

    const [hintedRight, countedRight] = rightSlots(container);
    assert(
      hintedRight && countedRight,
      'expected hintedRight and countedRight to exist',
    );

    expect(getComputedStyle(hintedRight).display).toBe('none');
    expect(getComputedStyle(countedRight).display).not.toBe('none');
  });

  it('aligns the hint to the start while a character count fills the right slot', async () => {
    const { container } = await render(Host);

    // A consumer asks for right-aligned hints on both fields.
    for (const hint of hints(container)) {
      wrapperOf(hint).style.setProperty('--ngx-form-field-hint-align', 'right');
    }

    const [hintedHint, countedHint] = hints(container);
    assert(
      hintedHint && countedHint,
      'expected hintedHint and countedHint to exist',
    );

    expect(getComputedStyle(hintedHint).textAlign).toBe('right');
    expect(getComputedStyle(countedHint).textAlign).toBe('start');
  });

  it('keeps a row with a hint or a character count reserved when opted into collapse', async () => {
    const { container } = await render(Host);

    const rows = Array.from(
      container.querySelectorAll<HTMLElement>(
        '.ngx-signal-form-field-wrapper__assistive',
      ),
    );
    for (const row of rows) {
      wrapperOf(row).style.setProperty(
        '--ngx-form-field-assistive-transition',
        'none',
      );
      wrapperOf(row).style.setProperty(
        '--ngx-form-field-assistive-empty-behavior',
        'collapse',
      );
    }

    // Content gives each row height anyway. The reserved minimum proves the
    // collapse rule skipped the row.
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(parseFloat(getComputedStyle(row).minHeight)).toBeCloseTo(16, 1);
    }
  });
});

// #954: the defaults follow the text direction. `left` and `right` do not.
describe('NgxFormFieldWrapper — hint and character count alignment by direction', () => {
  @Component({
    selector: 'ngx-test-assistive-direction',
    imports: [
      NgxFormFieldWrapper,
      NgxFormFieldHint,
      NgxFormFieldCharacterCount,
      FormField,
    ],
    template: `
      <div [dir]="dir()" style="inline-size: 400px">
        <ngx-form-field-wrapper [formField]="testForm.hinted">
          <label for="dir-hinted">Hinted</label>
          <input id="dir-hinted" [formField]="testForm.hinted" />
          <ngx-form-field-hint data-testid="hint">Help</ngx-form-field-hint>
        </ngx-form-field-wrapper>

        <ngx-form-field-wrapper [formField]="testForm.counted">
          <label for="dir-counted">Counted</label>
          <input id="dir-counted" [formField]="testForm.counted" />
          <ngx-form-field-hint data-testid="row-hint">Help</ngx-form-field-hint>
          <ngx-form-field-character-count
            data-testid="row-count"
            [formField]="testForm.counted"
            [maxLength]="10"
          />
        </ngx-form-field-wrapper>

        <ngx-form-field-character-count
          data-testid="count"
          style="display: block"
          [formField]="testForm.counted"
          [maxLength]="10"
        />
        <ngx-form-field-hint data-testid="end" position="end"
          >Help</ngx-form-field-hint
        >
        <ngx-form-field-hint data-testid="left" position="left"
          >Help</ngx-form-field-hint
        >
        <ngx-form-field-hint data-testid="right" position="right"
          >Help</ngx-form-field-hint
        >
      </div>
    `,
  })
  class Host {
    readonly dir = input<'ltr' | 'rtl'>('ltr');
    protected readonly testForm = form(signal({ hinted: '', counted: '' }));
  }

  it.each([
    { dir: 'ltr', start: 'left', end: 'right' },
    { dir: 'rtl', start: 'right', end: 'left' },
  ] as const)('follows dir="$dir"', async ({ dir, start, end }) => {
    const rendered = await render(Host, { inputs: { dir } });
    const frame = rendered.container.querySelector('[dir]');
    assert(frame, 'expected the fixture to render the direction container');
    const frameBox = frame.getBoundingClientRect();
    const center = frameBox.left + frameBox.width / 2;

    // The side of the drawn text. The element box can fill the whole row.
    const textSide = (testId: string): 'left' | 'right' => {
      const range = document.createRange();
      range.selectNodeContents(rendered.getByTestId(testId));
      const box = range.getBoundingClientRect();
      expect(box.width).toBeGreaterThan(0);
      expect(box.width).toBeLessThan(frameBox.width / 2);
      return box.left + box.width / 2 < center ? 'left' : 'right';
    };

    expect(textSide('hint')).toBe(start);
    expect(textSide('row-hint')).toBe(start);
    expect(textSide('row-count')).toBe(end);
    expect(textSide('count')).toBe(end);
    expect(textSide('end')).toBe(end);
    expect(textSide('left')).toBe('left');
    expect(textSide('right')).toBe('right');
  });
});
