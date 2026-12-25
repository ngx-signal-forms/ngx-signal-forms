import { Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { finishRunningAnimations } from '../testing/a11y-internal';
import { contrastRatio } from '../testing/contrast-internal';
import { NgxFormField } from './index';
import { requireElement } from '../core/utilities/testing/require-element';

/**
 * The optional marker ("(optional)" after a label) paints at 70% opacity.
 * On the default light surface it used to take the 75% slate label color as
 * its base, which gave 2.80:1 on white. WCAG 1.4.3 asks for 4.5:1. The
 * measurement includes the element's own `opacity`, because that is what
 * fades the text on screen.
 */

@Component({
  selector: 'ngx-test-optional-marker',
  imports: [FormField, NgxFormField],
  template: `
    <ngx-form-field-wrapper
      [formField]="testForm.nickname"
      fieldName="nickname"
      showMarkerWhen="optional"
    >
      <label for="nickname">Nickname</label>
      <input id="nickname" type="text" [formField]="testForm.nickname" />
    </ngx-form-field-wrapper>
  `,
})
class OptionalMarkerFixture {
  readonly testForm = form(signal({ nickname: '' }));
}

async function renderMarker(surfaceStyle: string) {
  const { container } = await render(
    `<div id="surface" style="${surfaceStyle}; padding: 1rem;"><ngx-test-optional-marker /></div>`,
    { imports: [OptionalMarkerFixture] },
  );
  const surface = requireElement(container, '#surface');
  const marker = surface.querySelector<HTMLElement>(
    '.ngx-signal-form-field-wrapper__optional-marker',
  );
  if (!marker) {
    throw new Error('Expected the optional marker to render.');
  }
  await finishRunningAnimations();
  return { surface, marker };
}

const LIGHT_PAGE = 'background-color: #ffffff';
const DARK_PAGE =
  'color-scheme: dark; background-color: #1f2937; color: #f9fafb';

describe('NgxFormFieldWrapper — optional marker contrast', () => {
  for (const [scheme, page] of [
    ['light', LIGHT_PAGE],
    ['dark', DARK_PAGE],
  ] as const) {
    it(`reaches 4.5:1 on the default ${scheme} surface`, async () => {
      const { surface, marker } = await renderMarker(page);
      const background = getComputedStyle(surface).backgroundColor;
      const { color, opacity } = getComputedStyle(marker);

      expect(
        contrastRatio(color, background, Number(opacity)),
        `${color} at opacity ${opacity} on ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('keeps the documented 0.7 opacity default', async () => {
    const { marker } = await renderMarker(LIGHT_PAGE);
    expect(getComputedStyle(marker).opacity).toBe('0.7');
  });

  it('lets the public color and opacity tokens on an ancestor win', async () => {
    const { surface, marker } = await renderMarker(LIGHT_PAGE);
    surface.style.setProperty(
      '--ngx-form-field-optional-marker-color',
      'rgb(120, 0, 80)',
    );
    surface.style.setProperty('--ngx-form-field-optional-marker-opacity', '1');
    await finishRunningAnimations();

    expect(getComputedStyle(marker).color).toBe('rgb(120, 0, 80)');
    expect(getComputedStyle(marker).opacity).toBe('1');
  });
});
