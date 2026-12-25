import { ApplicationRef, Component, signal, type Type } from '@angular/core';
import { DeferBlockState, TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { NgxSignalFormToolkit } from '@ngx-signal-forms/toolkit';
import { NgxFormFieldHint } from '@ngx-signal-forms/toolkit/assistive';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import { expectConsole } from '../core/utilities/testing/console-guard';

/**
 * #922: a control rendered inside `@if`, `@switch` or `@for` in a wrapper sits
 * in an embedded view, so its auto-ARIA render hook runs before the
 * wrapper's hook. It must still end up with the hint ids the wrapper
 * publishes in that render. The static cases are the comparison.
 */

const IMPORTS = [
  FormField,
  NgxSignalFormToolkit,
  NgxFormFieldWrapper,
  NgxFormFieldHint,
];

function host(
  template: string,
): Type<{ readonly showHint: { set(v: boolean): void } }> {
  @Component({ selector: 'ngx-stale-hint-repro', imports: IMPORTS, template })
  class Repro {
    readonly profileForm = form(signal({ bio: '' }));
    readonly showHint = signal(true);
  }
  return Repro;
}

const STATIC_CONTROL = `<textarea id="bio" [formField]="profileForm.bio"></textarea>`;
const IF_CONTROL = `@if (true) { ${STATIC_CONTROL} }`;

const wrapped = (
  control: string,
  attrs = '',
  hint = '<ngx-form-field-hint>Keep it short</ngx-form-field-hint>',
) => `
  <ngx-form-field-wrapper [formField]="profileForm.bio" ${attrs}>
    <label for="bio">Bio</label>
    ${control}
    ${hint}
  </ngx-form-field-wrapper>
`;

async function renderSettled(template: string) {
  const result = await render(host(template));
  await result.fixture.whenStable();
  await TestBed.inject(ApplicationRef).whenStable();
  const bio = result.container.querySelector('#bio');
  const describedBy = () => bio?.getAttribute('aria-describedby') ?? null;
  const danglingIds = () =>
    (describedBy() ?? '')
      .split(' ')
      .filter(
        (id) =>
          id !== '' && result.container.querySelector(`[id="${id}"]`) === null,
      );
  return { ...result, describedBy, danglingIds };
}

describe('NgxFormFieldWrapper — hint ids for a control in an embedded view (#922)', () => {
  it('works for a static control (comparison)', async () => {
    const view = await renderSettled(wrapped(STATIC_CONTROL));

    expect(view.describedBy()).toBe('bio-hint');
    expect(view.danglingIds()).toEqual([]);
  });

  it('links the hint at rest when the control is inside @if', async () => {
    const view = await renderSettled(wrapped(IF_CONTROL));

    // Before #922: aria-describedby="hint-1", a fallback id no element has.
    expect(view.container.querySelector('ngx-form-field-hint')).toHaveAttribute(
      'id',
      'bio-hint',
    );
    expect(view.danglingIds()).toEqual([]);
    expect(view.describedBy()).toBe('bio-hint');
  });

  it('links a hint that appears later, with an explicit fieldName (comparison: static control)', async () => {
    const view = await renderSettled(
      wrapped(
        STATIC_CONTROL,
        'fieldName="bio"',
        '@if (showHint()) {<ngx-form-field-hint>Keep it short</ngx-form-field-hint>}',
      ),
    );
    view.fixture.componentInstance.showHint.set(false);
    await TestBed.inject(ApplicationRef).whenStable();
    view.fixture.componentInstance.showHint.set(true);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(view.describedBy()).toBe('bio-hint');
  });

  it('links a hint that appears later when the control is inside @if', async () => {
    const view = await renderSettled(
      wrapped(
        IF_CONTROL,
        'fieldName="bio"',
        '@if (showHint()) {<ngx-form-field-hint>Keep it short</ngx-form-field-hint>}',
      ),
    );
    view.fixture.componentInstance.showHint.set(false);
    await TestBed.inject(ApplicationRef).whenStable();
    view.fixture.componentInstance.showHint.set(true);
    await TestBed.inject(ApplicationRef).whenStable();

    // Before #922: the new hint was missing from aria-describedby (null).
    expect(view.describedBy()).toBe('bio-hint');
  });

  it('links the hint when the control is inside @switch', async () => {
    const view = await renderSettled(
      wrapped(`@switch (true) { @case (true) { ${STATIC_CONTROL} } }`),
    );

    expect(view.danglingIds()).toEqual([]);
    expect(view.describedBy()).toBe('bio-hint');
  });

  it('links the hint when the control is inside @defer', async () => {
    expectConsole('error', 'Could not resolve a deterministic field name');
    expectConsole('warn', 'no field name was published');
    const view = await renderSettled(
      wrapped(`@defer (on immediate) { ${STATIC_CONTROL} }`),
    );
    const [deferBlock] = await view.fixture.getDeferBlocks();
    await deferBlock?.render(DeferBlockState.Complete);
    await TestBed.inject(ApplicationRef).whenStable();

    const bio = view.container.querySelector('#bio');
    expect(bio).not.toBeNull();
    expect(bio).toHaveAttribute('aria-describedby', 'bio-hint');
  });
});
