import { ApplicationRef, Component, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { NgxSignalFormToolkit } from '@ngx-signal-forms/toolkit';
import { NgxFormFieldHint } from '@ngx-signal-forms/toolkit/assistive';
import { render } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../testing/a11y-internal';
import { NgxFormFieldWrapper } from './form-field-wrapper';

/**
 * #922: the accessible description of a control rendered inside `@if` in a
 * wrapper, after the page goes idle. The static case is the comparison.
 */

const IMPORTS = [
  FormField,
  NgxSignalFormToolkit,
  NgxFormFieldWrapper,
  NgxFormFieldHint,
];

function host(control: string): Type<unknown> {
  @Component({
    selector: 'ngx-stale-hint-browser-repro',
    imports: IMPORTS,
    template: `
      <ngx-form-field-wrapper [formField]="profileForm.bio">
        <label for="bio">Bio</label>
        ${control}
        <ngx-form-field-hint>Keep it short</ngx-form-field-hint>
      </ngx-form-field-wrapper>
    `,
  })
  class Repro {
    readonly profileForm = form(signal({ bio: '' }));
  }
  return Repro;
}

/** Waits two animation frames with no interaction, as an idle page would. */
async function idleFrames(): Promise<void> {
  for (let frame = 0; frame < 2; frame++) {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  }
  await TestBed.inject(ApplicationRef).whenStable();
}

describe('wrapper hint id with the control inside @if (browser)', () => {
  it('describes a static control with its hint (comparison)', async () => {
    const { container } = await render(
      host(`<textarea id="bio" [formField]="profileForm.bio"></textarea>`),
    );
    await idleFrames();

    const bio = container.querySelector<HTMLTextAreaElement>('#bio');
    expect(bio).toHaveAccessibleDescription('Keep it short');
    await expectNoA11yViolations(container);
  });

  it('describes a control inside @if with its hint', async () => {
    const { container } = await render(
      host(
        `@if (true) { <textarea id="bio" [formField]="profileForm.bio"></textarea> }`,
      ),
    );
    await idleFrames();

    const bio = container.querySelector<HTMLTextAreaElement>('#bio');
    // Before #922: aria-describedby="hint-1" named no element, so the
    // description was empty.
    expect(bio).toHaveAccessibleDescription('Keep it short');
    await expectNoA11yViolations(container);
  });
});
