import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { commands } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { finishRunningAnimations } from '../testing/a11y-internal';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import { NgxFormFieldset } from './form-fieldset';
import { requireElement } from '../core/utilities/testing/require-element';

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateContrast: (
      contrast: 'more' | 'no-preference' | null,
    ) => Promise<void>;
  }
}

/**
 * `@media (prefers-contrast: more)` swaps the default border and label tones
 * for the high-contrast pair `#1e293b` / `#f9fafb`, and thickens the fieldset
 * border. Public color tokens still win, so only the defaults are measured.
 */
const HIGH_CONTRAST_LIGHT = 'rgb(30, 41, 59)'; // #1e293b
const HIGH_CONTRAST_DARK = 'rgb(249, 250, 251)'; // #f9fafb

@Component({
  selector: 'ngx-test-prefers-contrast-wrapper',
  imports: [FormField, NgxFormFieldWrapper],
  template: `
    <ngx-form-field-wrapper [formField]="testForm.name" fieldName="name">
      <label for="contrast-name">Full name</label>
      <input id="contrast-name" type="text" [formField]="testForm.name" />
    </ngx-form-field-wrapper>
  `,
})
class WrapperFixture {
  readonly testForm = form(signal({ name: '' }));
}

const validFieldset = () =>
  signal({
    invalid: () => false,
    valid: () => true,
    touched: () => false,
    dirty: () => false,
    pending: () => false,
    errors: () => [],
    errorSummary: () => [],
  });

async function renderWrapper(surfaceStyle: string) {
  const { container } = await render(
    `<div style="${surfaceStyle}; padding: 1rem;"><ngx-test-prefers-contrast-wrapper /></div>`,
    { imports: [WrapperFixture] },
  );
  await TestBed.inject(ApplicationRef).whenStable();
  return {
    box: requireElement(container, '.ngx-signal-form-field-wrapper__content'),
    label: requireElement(container, 'label[for="contrast-name"]'),
  };
}

async function renderFieldset(surfaceStyle: string) {
  const { container } = await render(
    `<div style="${surfaceStyle}; padding: 1rem;"><ngx-form-fieldset [field]="fieldset" fieldsetId="contrast"><div>Content</div></ngx-form-fieldset></div>`,
    {
      imports: [NgxFormFieldset],
      componentProperties: { fieldset: validFieldset() },
    },
  );
  return requireElement(container, 'ngx-form-fieldset');
}

describe('prefers-contrast: more', () => {
  afterEach(async () => {
    await commands.emulateContrast(null);
  });

  it('darkens the wrapper border and label on a light page', async () => {
    const { box, label } = await renderWrapper('background-color: #ffffff');
    expect(getComputedStyle(box).borderTopColor).not.toBe(HIGH_CONTRAST_LIGHT);
    expect(getComputedStyle(label).color).not.toBe(HIGH_CONTRAST_LIGHT);

    await commands.emulateContrast('more');
    expect(window.matchMedia('(prefers-contrast: more)').matches).toBe(true);
    await finishRunningAnimations();

    await expect
      .poll(() => getComputedStyle(box).borderTopColor)
      .toBe(HIGH_CONTRAST_LIGHT);
    expect(getComputedStyle(label).color).toBe(HIGH_CONTRAST_LIGHT);
  });

  it('lightens the wrapper border and label under color-scheme: dark', async () => {
    const { box, label } = await renderWrapper(
      'color-scheme: dark; background-color: #1f2937; color: #f9fafb',
    );

    await commands.emulateContrast('more');
    await finishRunningAnimations();

    await expect
      .poll(() => getComputedStyle(box).borderTopColor)
      .toBe(HIGH_CONTRAST_DARK);
    expect(getComputedStyle(label).color).toBe(HIGH_CONTRAST_DARK);
  });

  it('thickens the fieldset border to 2px in the high-contrast tone', async () => {
    const fieldset = await renderFieldset('background-color: #ffffff');
    expect(getComputedStyle(fieldset).borderTopWidth).toBe('1px');

    await commands.emulateContrast('more');
    await finishRunningAnimations();

    await expect
      .poll(() => getComputedStyle(fieldset).borderTopWidth)
      .toBe('2px');
    await expect
      .poll(() => getComputedStyle(fieldset).borderTopColor)
      .toBe(HIGH_CONTRAST_LIGHT);
  });

  it('uses the high-contrast fieldset border in dark mode', async () => {
    const fieldset = await renderFieldset(
      'color-scheme: dark; background-color: #1f2937; color: #f9fafb',
    );

    await commands.emulateContrast('more');
    await finishRunningAnimations();

    await expect
      .poll(() => getComputedStyle(fieldset).borderTopColor)
      .toBe(HIGH_CONTRAST_DARK);
  });
});
