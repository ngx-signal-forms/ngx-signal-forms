import { Component, signal } from '@angular/core';
import {
  FormField,
  disabled,
  form,
  required,
  validate,
} from '@angular/forms/signals';
import { NgxSignalFormControl } from '@ngx-signal-forms/toolkit';
import { render } from '@testing-library/angular';
import { afterEach, describe, expect, it } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { NgxFormFieldWrapper } from './form-field-wrapper';

@Component({
  selector: 'ngx-test-state-precedence',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <button id="before" type="button">Before</button>
    <ngx-form-field-wrapper
      [appearance]="appearance"
      [formField]="field.value"
      strategy="immediate"
      warningStrategy="immediate"
      style="--ngx-form-field-invalid-color: rgb(170, 0, 0); --ngx-form-field-warning-color: rgb(140, 70, 0); --ngx-form-field-color-primary: rgb(0, 0, 170); --ngx-form-field-color-border-hover: rgb(0, 120, 0); --ngx-form-field-focus-box-shadow: 0 0 0 3px blue;"
    >
      <label for="value">Value</label>
      <button prefix id="prefix" type="button">Prefix</button>
      <input id="value" [formField]="field.value" />
      <button suffix id="suffix" type="button">Suffix</button>
    </ngx-form-field-wrapper>
  `,
})
class StateFixture {
  appearance: 'standard' | 'outline' = 'standard';
  readonly value = signal({ value: '' });
  readonly field = form(this.value, (path) => {
    required(path.value, { message: 'Required' });
    validate(path.value, ({ value }) =>
      value() === 'warn' ? { kind: 'warn:test', message: 'Warning' } : null,
    );
  });
}

const boxOf = (container: HTMLElement) =>
  container.querySelector<HTMLElement>(
    '.ngx-signal-form-field-wrapper__content',
  )!;

const styles = (element: HTMLElement) => {
  const computed = getComputedStyle(element);
  return {
    border: computed.borderColor,
    shadow: computed.boxShadow,
    outline: computed.outlineStyle,
  };
};

describe('field state precedence (#763)', () => {
  it.each(['standard', 'outline'] as const)(
    'keeps validation borders while hovered (%s)',
    async (appearance) => {
      const { container, fixture } = await render(StateFixture, {
        componentProperties: { appearance },
      });
      const box = boxOf(container);
      box.style.transition = 'none';
      expect(styles(box).border).toBe('rgb(170, 0, 0)');
      await userEvent.hover(box);
      expect(styles(box).border).toBe('rgb(170, 0, 0)');

      fixture.componentInstance.value.set({ value: 'warn' });
      await fixture.whenStable();
      await expect.poll(() => styles(box).border).toBe('rgb(140, 70, 0)');
    },
  );

  it.each(['standard', 'outline'] as const)(
    'does not apply field focus chrome when keyboard focus reaches either affix (%s)',
    async (appearance) => {
      const { container, fixture } = await render(StateFixture, {
        componentProperties: { appearance },
      });
      fixture.componentInstance.value.set({ value: 'valid' });
      await fixture.whenStable();
      const box = boxOf(container);
      box.style.transition = 'none';
      await userEvent.click(container.querySelector<HTMLElement>('#before')!);
      const before = styles(box);
      await userEvent.tab();
      expect(document.activeElement?.id).toBe('prefix');
      expect(styles(box)).toEqual(before);
      await userEvent.tab();
      await userEvent.tab();
      expect(document.activeElement?.id).toBe('suffix');
      expect(styles(box)).toEqual(before);
    },
  );

  it.each(['', 'warn'] as const)(
    'preserves feedback without wrapper focus chrome on affixes for value %s',
    async (value) => {
      const { container, fixture } = await render(StateFixture);
      fixture.componentInstance.value.set({ value });
      await fixture.whenStable();
      const box = boxOf(container);
      box.style.transition = 'none';
      await userEvent.click(container.querySelector<HTMLElement>('#before')!);
      const before = styles(box);
      expect(before.border).toBe(value ? 'rgb(140, 70, 0)' : 'rgb(170, 0, 0)');
      await userEvent.tab();
      expect(document.activeElement?.id).toBe('prefix');
      expect(styles(box)).toEqual(before);
      await userEvent.tab();
      await userEvent.tab();
      expect(document.activeElement?.id).toBe('suffix');
      expect(styles(box)).toEqual(before);
    },
  );
});

@Component({
  selector: 'ngx-test-disabled-state',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <button id="anchor" type="button">Before</button>
    <ngx-form-field-wrapper appearance="outline" [formField]="field.native">
      <label for="native">Native</label>
      <button id="native" type="button" role="combobox" disabled>Native</button>
    </ngx-form-field-wrapper>
    <ngx-form-field-wrapper
      appearance="outline"
      [formField]="field.aria"
      strategy="immediate"
    >
      <label for="aria">ARIA</label>
      <button id="aria" type="button" role="combobox" aria-disabled="true">
        ARIA
      </button>
    </ngx-form-field-wrapper>
    <ngx-form-field-wrapper appearance="outline" [formField]="field.enabled">
      <label for="enabled">Enabled</label>
      <input id="enabled" [formField]="field.enabled" />
      <button suffix type="button" disabled>Disabled suffix</button>
    </ngx-form-field-wrapper>
  `,
})
class DisabledFixture {
  readonly field = form(
    signal({ native: '', aria: '', enabled: '' }),
    (path) => {
      required(path.aria, { message: 'ARIA required' });
    },
  );
}

const contrast = (first: string, second: string): number => {
  const luminance = (color: string) => {
    const channels = color
      .match(/\d+/gu)!
      .slice(0, 3)
      .map((value) => {
        const channel = Number(value) / 255;
        return channel <= 0.04045
          ? channel / 12.92
          : ((channel + 0.055) / 1.055) ** 2.4;
      });
    return (
      0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
    );
  };
  const values = [luminance(first), luminance(second)].toSorted(
    (a, b) => b - a,
  );
  return (values[0]! + 0.05) / (values[1]! + 0.05);
};

describe('disabled field ownership (#763)', () => {
  it('styles disabled custom buttons while leaving an enabled field with a disabled suffix usable', async () => {
    const { container } = await render(DisabledFixture);
    const boxes = container.querySelectorAll<HTMLElement>(
      '.ngx-signal-form-field-wrapper__content',
    );
    expect(Number(getComputedStyle(boxes[0]!).opacity)).toBeLessThan(1);
    expect(getComputedStyle(boxes[1]!).backgroundColor).toBe(
      getComputedStyle(boxes[0]!).backgroundColor,
    );
    expect(getComputedStyle(boxes[1]!).backgroundColor).not.toBe(
      getComputedStyle(boxes[2]!).backgroundColor,
    );
    expect(Number(getComputedStyle(boxes[2]!).opacity)).toBe(1);

    await userEvent.click(container.querySelector<HTMLElement>('#anchor')!);
    await userEvent.tab();
    expect(document.activeElement?.id).toBe('aria');
    const outline = getComputedStyle(boxes[1]!);
    expect(outline.outlineStyle).not.toBe('none');
    expect(outline.outlineWidth).not.toBe('0px');
    expect(container.textContent).toContain('ARIA required');
    expect(
      contrast(outline.outlineColor, 'rgb(255, 255, 255)'),
    ).toBeGreaterThanOrEqual(3);
    expect(Number(outline.opacity)).toBe(1);
  });
});

@Component({
  selector: 'ngx-test-nested-state',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <button id="start" type="button">Start</button>
    <ngx-form-field-wrapper
      appearance="outline"
      [formField]="field.outer"
      style="--ngx-form-field-color-primary: rgb(0, 0, 170)"
    >
      <label for="outer">Outer</label>
      <input id="outer" [formField]="field.outer" />
      <ngx-form-field-wrapper appearance="outline" [formField]="field.inner">
        <label for="inner">Inner</label>
        <input id="inner" [formField]="field.inner" />
      </ngx-form-field-wrapper>
    </ngx-form-field-wrapper>
  `,
})
class NestedFixture {
  readonly field = form(signal({ outer: '', inner: '', innerTo: '' }));
}

describe('nested field ownership (#763)', () => {
  it('keeps focus and disabled presentation on the owning wrapper', async () => {
    const { container } = await render(NestedFixture);
    const boxes = container.querySelectorAll<HTMLElement>(
      '.ngx-signal-form-field-wrapper__content',
    );
    const outer = boxes[0]!;
    const inner = boxes[1]!;
    outer.style.transition = 'none';
    inner.style.transition = 'none';
    await userEvent.click(container.querySelector<HTMLElement>('#start')!);
    await userEvent.tab();
    expect(document.activeElement?.id).toBe('outer');
    expect(getComputedStyle(outer).outlineStyle).not.toBe('none');
    expect(getComputedStyle(inner).outlineStyle).toBe('none');
    await userEvent.tab();
    expect(document.activeElement?.id).toBe('inner');
    expect(getComputedStyle(outer).outlineStyle).toBe('none');
    expect(getComputedStyle(inner).outlineStyle).not.toBe('none');
    expect(getComputedStyle(inner).outlineColor).toBe('rgb(0, 0, 170)');

    const input = container.querySelector<HTMLInputElement>('#inner')!;
    input.disabled = true;
    await expect
      .poll(() => Number(getComputedStyle(inner).opacity))
      .toBeLessThan(1);
    expect(Number(getComputedStyle(outer).opacity)).toBe(1);
  });
});

@Component({
  selector: 'ngx-test-independent-warning',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <ngx-form-field-wrapper
      appearance="outline"
      [formField]="field.value"
      strategy="on-touch"
      warningStrategy="immediate"
      style="--ngx-form-field-invalid-color: rgb(170, 0, 0); --ngx-form-field-warning-color: rgb(140, 70, 0)"
    >
      <label for="timing">Value</label>
      <input id="timing" [formField]="field.value" />
    </ngx-form-field-wrapper>
  `,
})
class IndependentWarningFixture {
  readonly field = form(signal({ value: '' }), (path) => {
    required(path.value, { message: 'Required' });
    validate(path.value, () => ({ kind: 'warn:test', message: 'Warning' }));
  });
}

describe('independent feedback timing (#763)', () => {
  it('shows an immediate warning while an untouched blocking error is hidden', async () => {
    const { container } = await render(IndependentWarningFixture);
    const box = boxOf(container);
    box.style.transition = 'none';
    expect(getComputedStyle(box).borderColor).toBe('rgb(140, 70, 0)');
    expect(container.textContent).toContain('Warning');
    expect(container.textContent).not.toContain('Required');
    await userEvent.click(container.querySelector<HTMLElement>('#timing')!);
    await userEvent.tab();
    await expect
      .poll(() => getComputedStyle(box).borderColor)
      .toBe('rgb(170, 0, 0)');
    expect(container.textContent).toContain('Required');
    expect(container.textContent).not.toContain('Warning');
  });
});

@Component({
  selector: 'ngx-test-partly-disabled-group',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <ngx-form-field-wrapper [formField]="field.choice">
      <span>Choice</span>
      <div>
        <label
          ><input type="radio" name="choice" value="one" disabled /> One</label
        >
        <label
          ><input id="two" type="radio" name="choice" value="two" /> Two</label
        >
      </div>
    </ngx-form-field-wrapper>
  `,
})
class PartlyDisabledGroupFixture {
  readonly field = form(signal({ choice: '' }));
}

describe('partly disabled selection group (#763)', () => {
  it('keeps the enabled option usable and the group undimmed', async () => {
    const { container } = await render(PartlyDisabledGroupFixture);
    const wrapper = container.querySelector<HTMLElement>(
      'ngx-form-field-wrapper',
    )!;
    expect(
      wrapper.classList.contains(
        'ngx-signal-form-field-wrapper--selection-group',
      ),
    ).toBe(true);
    expect(Number(getComputedStyle(boxOf(container)).opacity)).toBe(1);
    const enabled = container.querySelector<HTMLInputElement>('#two')!;
    await userEvent.click(enabled);
    expect(enabled.checked).toBe(true);
  });
});

@Component({
  selector: 'ngx-test-textual-controls',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <button id="start-native" type="button">Start</button>
    <ngx-form-field-wrapper
      appearance="outline"
      [formField]="field.notes"
      strategy="immediate"
      style="--ngx-form-field-invalid-color: rgb(170, 0, 0)"
    >
      <label for="notes">Notes</label
      ><textarea id="notes" [formField]="field.notes"></textarea>
    </ngx-form-field-wrapper>
    <ngx-form-field-wrapper
      appearance="outline"
      [formField]="field.choice"
      strategy="immediate"
      style="--ngx-form-field-invalid-color: rgb(170, 0, 0)"
    >
      <label for="choice">Choice</label
      ><select id="choice" [formField]="field.choice">
        <option value="">Choose</option>
        <option value="one">One</option>
      </select>
    </ngx-form-field-wrapper>
  `,
})
class TextualControlsFixture {
  readonly field = form(signal({ notes: '', choice: '' }), (path) => {
    required(path.notes, { message: 'Notes required' });
    required(path.choice, { message: 'Choice required' });
  });
}

describe('textarea and select feedback (#763)', () => {
  it('keeps invalid borders on hover and a visible state outline on keyboard focus', async () => {
    const { container } = await render(TextualControlsFixture);
    const boxes = container.querySelectorAll<HTMLElement>(
      '.ngx-signal-form-field-wrapper__content',
    );
    for (const box of boxes) {
      box.style.transition = 'none';
      await userEvent.hover(box);
      expect(getComputedStyle(box).borderColor).toBe('rgb(170, 0, 0)');
    }
    await userEvent.click(
      container.querySelector<HTMLElement>('#start-native')!,
    );
    for (const [index, id] of ['notes', 'choice'].entries()) {
      await userEvent.tab();
      expect(document.activeElement?.id).toBe(id);
      const style = getComputedStyle(boxes[index]!);
      expect(style.outlineStyle).not.toBe('none');
      expect(style.outlineColor).toBe('rgb(170, 0, 0)');
    }
  });
});

describe('forced colors feedback (#763)', () => {
  afterEach(async () => {
    await commands.emulateForcedColors(null);
  });

  it('retains a validation boundary and separate focus outline', async () => {
    const { container } = await render(StateFixture);
    await commands.emulateForcedColors('active');
    const box = boxOf(container);
    box.style.transition = 'none';
    await userEvent.hover(box);
    expect(getComputedStyle(box).borderStyle).not.toBe('none');
    expect(getComputedStyle(box).borderWidth).not.toBe('0px');
    expect(container.textContent).toContain('Required');
    await userEvent.click(container.querySelector<HTMLElement>('#before')!);
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement?.id).toBe('value');
    expect(getComputedStyle(box).borderStyle).not.toBe('none');
    expect(getComputedStyle(box).outlineStyle).not.toBe('none');
    expect(getComputedStyle(box).outlineWidth).not.toBe('0px');
  });
});

@Component({
  selector: 'ngx-test-composite-field',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <ngx-form-field-wrapper [formField]="range.from">
      <label for="from">Price range</label>
      <input id="from" [formField]="range.from" />
      <input id="to" aria-label="To" [formField]="range.to" />
    </ngx-form-field-wrapper>
  `,
})
class CompositeFixture {
  readonly range = form(signal({ from: '', to: '' }));
}

describe('composite field reset (#763)', () => {
  it('removes native chrome from every input in the field, not only the focus target', async () => {
    const { container } = await render(CompositeFixture);
    for (const id of ['from', 'to']) {
      const style = getComputedStyle(container.querySelector(`#${id}`)!);
      expect(style.borderTopStyle).toBe('none');
      expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
    }
  });
});

@Component({
  selector: 'ngx-test-schema-disabled',
  imports: [NgxFormFieldWrapper],
  template: `
    <ngx-form-field-wrapper [formField]="field.value">
      <label for="schema-disabled">Value</label>
      <input id="schema-disabled" />
    </ngx-form-field-wrapper>
  `,
})
class SchemaDisabledFixture {
  readonly field = form(signal({ value: '' }), (path) => {
    disabled(path.value);
  });
}

describe('schema-disabled field (#763)', () => {
  it('sets the disabled class from the field state, without a disabled control', async () => {
    const { container } = await render(SchemaDisabledFixture);
    const input =
      container.querySelector<HTMLInputElement>('#schema-disabled')!;
    expect(input.disabled).toBe(false);
    expect(container.querySelector('ngx-form-field-wrapper')).toHaveClass(
      'ngx-signal-form-field-wrapper--disabled',
    );
    expect(Number(getComputedStyle(boxOf(container)).opacity)).toBeLessThan(1);
  });
});

@Component({
  selector: 'ngx-test-composite-state',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <button id="composite-start" type="button">Start</button>
    <fieldset id="outer-fieldset">
      <fieldset id="composite-fieldset">
        <ngx-form-field-wrapper
          [formField]="range.from"
          style="--ngx-form-field-color-primary: rgb(0, 0, 170)"
        >
          <label for="range-from">Price range</label>
          <input id="range-from" [formField]="range.from" />
          <input id="range-to" aria-label="To" [formField]="range.to" />
        </ngx-form-field-wrapper>
      </fieldset>
    </fieldset>
  `,
})
class CompositeStateFixture {
  readonly range = form(signal({ from: '', to: '' }));
}

describe('composite field state (#763)', () => {
  it('draws the focus indicator for every input, not only the first', async () => {
    const { container } = await render(CompositeStateFixture);
    const box = boxOf(container);
    box.style.transition = 'none';
    await userEvent.click(
      container.querySelector<HTMLElement>('#composite-start')!,
    );
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement?.id).toBe('range-to');
    expect(getComputedStyle(box).outlineStyle).not.toBe('none');
    expect(getComputedStyle(box).borderColor).toBe('rgb(0, 0, 170)');
  });

  it('is disabled only when every input is disabled', async () => {
    const { container } = await render(CompositeStateFixture);
    const wrapper = container.querySelector('ngx-form-field-wrapper')!;
    const from = container.querySelector<HTMLInputElement>('#range-from')!;
    const to = container.querySelector<HTMLInputElement>('#range-to')!;
    from.disabled = true;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(wrapper).not.toHaveClass('ngx-signal-form-field-wrapper--disabled');
    to.disabled = true;
    await expect
      .poll(() =>
        wrapper.classList.contains('ngx-signal-form-field-wrapper--disabled'),
      )
      .toBe(true);
  });

  for (const id of ['composite-fieldset', 'outer-fieldset']) {
    it(`follows a disabled ancestor fieldset (#${id}) changed outside Angular`, async () => {
      const { container } = await render(CompositeStateFixture);
      const wrapper = container.querySelector('ngx-form-field-wrapper')!;
      const fieldset = container.querySelector<HTMLFieldSetElement>(`#${id}`)!;
      fieldset.disabled = true;
      await expect
        .poll(() =>
          wrapper.classList.contains('ngx-signal-form-field-wrapper--disabled'),
        )
        .toBe(true);
      fieldset.disabled = false;
      await expect
        .poll(() =>
          wrapper.classList.contains('ngx-signal-form-field-wrapper--disabled'),
        )
        .toBe(false);
    });
  }
});

@Component({
  selector: 'ngx-test-composite-member-declaration',
  imports: [FormField, NgxFormFieldWrapper, NgxSignalFormControl],
  template: `
    <ngx-form-field-wrapper [formField]="range.from">
      <label for="member-from">Price range</label>
      <input
        id="member-from"
        ngxSignalFormControl="input-like"
        [formField]="range.from"
      />
      <input id="member-to" aria-label="To" [formField]="range.to" />
    </ngx-form-field-wrapper>
  `,
})
class CompositeMemberDeclarationFixture {
  readonly range = form(signal({ from: '', to: '' }));
}

@Component({
  selector: 'ngx-test-composite-wrapping-host',
  imports: [FormField, NgxFormFieldWrapper, NgxSignalFormControl],
  template: `
    <ngx-form-field-wrapper [formField]="range.from">
      <label for="host-from">Price range</label>
      <div id="range-host" ngxSignalFormControl="input-like">
        <input id="host-from" [formField]="range.from" />
        <input id="host-to" aria-label="To" [formField]="range.to" />
      </div>
    </ngx-form-field-wrapper>
  `,
})
class CompositeWrappingHostFixture {
  readonly range = form(signal({ from: '', to: '' }));
}

describe('composite field with a declared control (#763)', () => {
  it('is disabled when the declared host that wraps the inputs is', async () => {
    const { container } = await render(CompositeWrappingHostFixture);
    const wrapper = container.querySelector('ngx-form-field-wrapper')!;
    const from = container.querySelector<HTMLInputElement>('#host-from')!;
    from.disabled = true;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(wrapper).not.toHaveClass('ngx-signal-form-field-wrapper--disabled');
    container
      .querySelector<HTMLElement>('#range-host')!
      .setAttribute('aria-disabled', 'true');
    await expect
      .poll(() =>
        wrapper.classList.contains('ngx-signal-form-field-wrapper--disabled'),
      )
      .toBe(true);
  });

  it('is disabled only when every input is disabled', async () => {
    const { container } = await render(CompositeMemberDeclarationFixture);
    const wrapper = container.querySelector('ngx-form-field-wrapper')!;
    const from = container.querySelector<HTMLInputElement>('#member-from')!;
    const to = container.querySelector<HTMLInputElement>('#member-to')!;
    from.disabled = true;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(wrapper).not.toHaveClass('ngx-signal-form-field-wrapper--disabled');
    to.disabled = true;
    await expect
      .poll(() =>
        wrapper.classList.contains('ngx-signal-form-field-wrapper--disabled'),
      )
      .toBe(true);
  });
});

@Component({
  selector: 'ngx-test-nested-plain',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <button id="plain-start" type="button">Start</button>
    <ngx-form-field-wrapper appearance="outline" [formField]="field.outer">
      <label for="plain-outer">Outer</label>
      <input id="plain-outer" [formField]="field.outer" />
      <ngx-form-field-wrapper appearance="plain" [formField]="field.inner">
        <label for="plain-inner">Inner</label>
        <input id="plain-inner" [formField]="field.inner" />
        <input
          id="plain-inner-to"
          aria-label="To"
          [formField]="field.innerTo"
        />
      </ngx-form-field-wrapper>
    </ngx-form-field-wrapper>
  `,
})
class NestedPlainFixture {
  readonly field = form(signal({ outer: '', inner: '', innerTo: '' }));
}

describe('plain field nested in a bordered field (#763)', () => {
  it('keeps the focus outline on every plain input', async () => {
    const { container } = await render(NestedPlainFixture);
    await userEvent.click(
      container.querySelector<HTMLElement>('#plain-start')!,
    );
    await userEvent.tab();
    for (const id of ['plain-inner', 'plain-inner-to']) {
      await userEvent.tab();
      const inner = container.querySelector<HTMLElement>(`#${id}`)!;
      expect(document.activeElement).toBe(inner);
      expect(getComputedStyle(inner).outlineStyle).not.toBe('none');
      expect(getComputedStyle(inner).outlineWidth).toBe('2px');
    }
  });
});
