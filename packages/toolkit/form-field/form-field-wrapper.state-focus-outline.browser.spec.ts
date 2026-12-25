import { Component, signal } from '@angular/core';
import { FormField, form, required, validate } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { page, userEvent } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { NgxFormFieldError } from '@ngx-signal-forms/toolkit/assistive';
import { blendOverSurface, contrastRatio } from '../testing/contrast-internal';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import {
  requireElement,
  requireElementAt,
} from '../core/utilities/testing/require-element';

/**
 * Regression coverage for #495.
 *
 * An invalid or warning textual field kept the same border on focus and
 * only added a low-opacity box-shadow ring (25% state color) — 1.53:1 for
 * invalid, 1.40:1 for warning, both under the WCAG 2.2 SC 1.4.11 (Non-text
 * contrast) 3:1 floor. A keyboard user tabbing from the error summary into
 * an invalid field could not see where focus landed (SC 2.4.7).
 *
 * The fix adds a solid, offset outline when the control inside `__main`
 * matches `:focus-visible`, for every textual state (valid, invalid,
 * warning). Invalid and warning fields draw
 * it in their state color, so focusing a field repeats its state instead of
 * hiding it behind the brand color. The ring's default box-shadow is now
 * `none` so it does not visually collide with the outline.
 */
const contentOf = (container: Element): HTMLElement => {
  const content = container.querySelector<HTMLElement>(
    '.ngx-signal-form-field-wrapper__content',
  );
  if (!content) {
    throw new Error('Expected the fixture to render a field content wrapper.');
  }
  return content;
};

describe('NgxFormFieldWrapper — state focus outline contrast (#495)', () => {
  // Non-default colors, so a match proves which token drives the outline.
  const focusColor = 'rgb(120, 0, 80)';
  const invalidColor = 'rgb(170, 0, 0)';
  const warningColor = 'rgb(140, 70, 0)';

  @Component({
    selector: 'ngx-test-invalid-focus-outline',
    imports: [NgxFormFieldWrapper, NgxFormFieldError, FormField],
    template: `
      <div id="page" style="background-color: #ffffff; padding: 1rem;">
        <button type="button" id="anchor">Before</button>
        <ngx-form-field-wrapper
          appearance="outline"
          [formField]="field.username"
          fieldName="username"
        >
          <label for="username">Username</label>
          <input id="username" [formField]="field.username" />
          <ngx-form-field-error
            [formField]="field.username"
            fieldName="username"
          />
        </ngx-form-field-wrapper>
      </div>
    `,
  })
  class InvalidFocusOutlineComponent {
    protected readonly field = form(signal({ username: '' }), (path) => {
      required(path.username, { message: 'Username is required' });
    });
  }

  @Component({
    selector: 'ngx-test-warning-focus-outline',
    imports: [NgxFormFieldWrapper, NgxFormFieldError, FormField],
    template: `
      <button type="button" id="anchor">Before</button>
      <ngx-form-field-wrapper
        appearance="outline"
        [formField]="field.username"
        fieldName="username"
      >
        <label for="username">Username</label>
        <input id="username" [formField]="field.username" />
        <ngx-form-field-error
          [formField]="field.username"
          fieldName="username"
        />
      </ngx-form-field-wrapper>
    `,
  })
  class WarningFocusOutlineComponent {
    protected readonly field = form(signal({ username: 'ab' }), (path) => {
      validate(path.username, (ctx) => {
        const value = ctx.value();
        if (value.length > 0 && value.length < 3) {
          return {
            kind: 'warn:too-short',
            message: 'Consider 3+ characters',
          };
        }
        return null;
      });
    });
  }

  const tabIntoInput = async (container: HTMLElement) => {
    await userEvent.click(
      requireElement(container, '#anchor', HTMLButtonElement),
    );
    await userEvent.tab();
  };

  it('draws the focus outline in the invalid color, not the focus color', async () => {
    const { container } = await render(InvalidFocusOutlineComponent);

    const wrapper = requireElement(container, 'ngx-form-field-wrapper');
    wrapper.style.setProperty('--ngx-form-field-color-primary', focusColor);
    wrapper.style.setProperty('--ngx-form-field-invalid-color', invalidColor);

    const input = page.getByRole('textbox', { name: 'Username' });
    // Touch and blur without typing, so the required error shows (on-touch).
    await userEvent.click(input.element());
    await userEvent.tab();

    expect(
      wrapper.classList.contains('ngx-signal-form-field-wrapper--invalid'),
    ).toBe(true);

    await tabIntoInput(container);
    expect(document.activeElement).toBe(input.element());

    const styles = getComputedStyle(contentOf(container));
    expect(styles.outlineStyle).not.toBe('none');
    expect(styles.outlineWidth).not.toBe('0px');
    // A brand-colored outline next to a red border reads as "focused, fine".
    // The outline must keep saying "invalid" while the user edits the field.
    expect(styles.outlineColor).toBe(invalidColor);
  });

  it('meets 3:1 outline contrast against the page background with the default invalid color', async () => {
    const { container } = await render(InvalidFocusOutlineComponent);
    // No color override here — this exercises the shipped default, not a
    // test-only stand-in.

    const input = page.getByRole('textbox', { name: 'Username' });
    await userEvent.click(input.element());
    await userEvent.tab();

    await tabIntoInput(container);
    expect(document.activeElement).toBe(input.element());

    const contentStyles = getComputedStyle(contentOf(container));
    // A missing outline (`outlineStyle: 'none'`) still reports a computed
    // `outlineColor` — asserting the contrast ratio alone would pass even if
    // the outline never rendered. Assert presence first.
    expect(contentStyles.outlineStyle).not.toBe('none');

    const pageBackground = getComputedStyle(
      requireElement(container, '#page'),
    ).backgroundColor;

    expect(
      contrastRatio(contentStyles.outlineColor, pageBackground),
    ).toBeGreaterThanOrEqual(3);
  });

  it('draws the focus outline in the warning color on a warning field', async () => {
    const { container } = await render(WarningFocusOutlineComponent);

    const wrapper = requireElement(container, 'ngx-form-field-wrapper');
    wrapper.style.setProperty('--ngx-form-field-color-primary', focusColor);
    wrapper.style.setProperty('--ngx-form-field-warning-color', warningColor);

    const input = page.getByRole('textbox', { name: 'Username' });
    // Touch and blur so the default on-touch warningStrategy reveals the warning.
    await userEvent.click(input.element());
    await userEvent.tab();

    expect(
      wrapper.classList.contains('ngx-signal-form-field-wrapper--warning'),
    ).toBe(true);

    await tabIntoInput(container);
    expect(document.activeElement).toBe(input.element());

    const styles = getComputedStyle(contentOf(container));
    expect(styles.outlineStyle).not.toBe('none');
    expect(styles.outlineWidth).not.toBe('0px');
    expect(styles.outlineColor).toBe(warningColor);
  });

  it('meets 3:1 outline contrast on a warning field with the default warning color', async () => {
    const { container } = await render(WarningFocusOutlineComponent);

    const input = page.getByRole('textbox', { name: 'Username' });
    await userEvent.click(input.element());
    await userEvent.tab();
    await tabIntoInput(container);

    const outline = getComputedStyle(contentOf(container));
    expect(outline.outlineStyle).not.toBe('none');
    // The warning fixture sits on the default white test page.
    expect(
      contrastRatio(outline.outlineColor, 'rgb(255, 255, 255)'),
    ).toBeGreaterThanOrEqual(3);
  });
});

/**
 * Regression coverage for #495: the default border, unfocused.
 *
 * `--ngx-form-field-color-border` defaulted to `rgba(50, 65, 85, 0.25)`,
 * which blends to 1.55:1 against the field's white surface — the only
 * visible edge of an otherwise-borderless text input, below the WCAG 2.2
 * SC 1.4.11 (Non-text contrast) 3:1 floor. This covers the enabled,
 * unfocused, valid field only: SC 1.4.11 exempts disabled controls, and the
 * focused/invalid/warning cases are covered above.
 */
describe('NgxFormFieldWrapper — default border contrast (#495)', () => {
  @Component({
    selector: 'ngx-test-default-border-contrast',
    imports: [NgxFormFieldWrapper, FormField],
    template: `
      <div id="page" style="background-color: #ffffff; padding: 1rem;">
        <ngx-form-field-wrapper appearance="outline" [formField]="field.name">
          <label for="name">Name</label>
          <input id="name" [formField]="field.name" />
        </ngx-form-field-wrapper>
      </div>
    `,
  })
  class DefaultBorderContrastComponent {
    protected readonly field = form(signal({ name: '' }));
  }

  it('meets 3:1 border contrast against the field surface and the page, with default tokens', async () => {
    const { container } = await render(DefaultBorderContrastComponent);

    const content = contentOf(container);
    const contentStyles = getComputedStyle(content);
    // A field with no validators and no interaction is enabled, valid, and
    // unfocused — exactly the state the default border must cover.
    expect(
      requireElement(container, 'ngx-form-field-wrapper').classList.contains(
        'ngx-signal-form-field-wrapper--invalid',
      ),
    ).toBe(false);

    const surface = contentStyles.backgroundColor;
    const pageBackground = getComputedStyle(
      requireElement(container, '#page'),
    ).backgroundColor;
    const renderedBorder = blendOverSurface(contentStyles.borderColor, surface);

    expect(contrastRatio(renderedBorder, surface)).toBeGreaterThanOrEqual(3);
    expect(
      contrastRatio(renderedBorder, pageBackground),
    ).toBeGreaterThanOrEqual(3);
  });
});

/**
 * Dark side of the default border (#494). With `color-scheme: dark` on an
 * ancestor, the `light-dark()` border default resolves to
 * `rgba(249, 250, 251, 0.4)` over the dark field surface `#1f2937`. That
 * blends to 3.51:1 against the surface and 4.25:1 against a `#111827` page.
 * No class and no OS signal is involved: the ancestor's `color-scheme` alone
 * selects the dark pair.
 */
describe('NgxFormFieldWrapper — default border contrast in dark mode (#494)', () => {
  @Component({
    selector: 'ngx-test-default-border-contrast-dark',
    imports: [NgxFormFieldWrapper, FormField],
    template: `
      <div
        id="page"
        style="color-scheme: dark; background-color: #111827; padding: 1rem;"
      >
        <ngx-form-field-wrapper appearance="outline" [formField]="field.name">
          <label for="name">Name</label>
          <input id="name" [formField]="field.name" />
        </ngx-form-field-wrapper>
      </div>
    `,
  })
  class DarkDefaultBorderContrastComponent {
    protected readonly field = form(signal({ name: '' }));
  }

  it('meets 3:1 border contrast against the dark field surface and the page, with default tokens', async () => {
    const { container } = await render(DarkDefaultBorderContrastComponent);

    const contentStyles = getComputedStyle(contentOf(container));
    const surface = contentStyles.backgroundColor;
    // The dark surface proves the dark side of the pair is in use; without
    // it the check below would re-measure the light border.
    expect(surface).toBe('rgb(31, 41, 55)');

    const pageBackground = getComputedStyle(
      requireElement(container, '#page'),
    ).backgroundColor;
    const renderedBorder = blendOverSurface(contentStyles.borderColor, surface);

    expect(contrastRatio(renderedBorder, surface)).toBeGreaterThanOrEqual(3);
    expect(
      contrastRatio(renderedBorder, pageBackground),
    ).toBeGreaterThanOrEqual(3);
  });
});

/**
 * The container outline follows `:focus-visible` on the control inside
 * `__main`, not `:focus-within`. A mouse user who clicks a custom combobox
 * did not ask for a keyboard focus ring. (Chromium treats a clicked native
 * `<select>` as `:focus-visible`, so that case still draws the outline.) A
 * focused suffix button draws its own ring, so the container must not add a second one around the whole field.
 */
describe('NgxFormFieldWrapper — container outline follows :focus-visible', () => {
  @Component({
    selector: 'ngx-test-focus-visible-outline',
    imports: [NgxFormFieldWrapper, FormField],
    template: `
      <button type="button" id="anchor">Before</button>
      <ngx-form-field-wrapper appearance="outline" [formField]="field.country">
        <label for="country">Country</label>
        <select id="country" [formField]="field.country">
          <option value="nl">Netherlands</option>
          <option value="be">Belgium</option>
        </select>
      </ngx-form-field-wrapper>
      <ngx-form-field-wrapper appearance="outline" [formField]="field.password">
        <label for="password">Password</label>
        <input id="password" type="password" [formField]="field.password" />
        <button type="button" suffix id="reveal">Show</button>
      </ngx-form-field-wrapper>
      <ngx-form-field-wrapper
        appearance="outline"
        [formField]="field.framework"
      >
        <label for="framework">Framework</label>
        <button id="framework" type="button" role="combobox">Angular</button>
      </ngx-form-field-wrapper>
    `,
  })
  class FocusVisibleOutlineComponent {
    protected readonly field = form(
      signal({ country: 'nl', password: '', framework: '' }),
    );
  }

  const contentAt = (container: Element, index: number) =>
    requireElementAt(
      container,
      '.ngx-signal-form-field-wrapper__content',
      index,
    );

  it('draws the outline when the keyboard focuses the control', async () => {
    const { container } = await render(FocusVisibleOutlineComponent);

    await userEvent.click(requireElement(container, '#anchor'));
    await userEvent.tab();

    expect(document.activeElement?.id).toBe('country');
    expect(getComputedStyle(contentAt(container, 0)).outlineStyle).toBe(
      'solid',
    );
  });

  it('draws no outline when the mouse focuses a custom combobox', async () => {
    const { container } = await render(FocusVisibleOutlineComponent);

    await userEvent.click(page.getByRole('combobox', { name: 'Framework' }));

    expect(document.activeElement?.id).toBe('framework');
    expect(getComputedStyle(contentAt(container, 2)).outlineStyle).toBe('none');
  });

  it('leaves the ring to a focused suffix button', async () => {
    const { container } = await render(FocusVisibleOutlineComponent);

    await userEvent.click(page.getByLabelText('Password'));
    await userEvent.tab();

    expect(document.activeElement?.id).toBe('reveal');
    expect(getComputedStyle(contentAt(container, 1)).outlineStyle).toBe('none');
  });
});
