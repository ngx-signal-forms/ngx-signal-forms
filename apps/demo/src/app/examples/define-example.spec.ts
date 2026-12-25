import { Component, input, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import type {
  FormFieldAppearance,
  ResolvedErrorDisplayStrategy,
} from '@ngx-signal-forms/toolkit';
import { describe, expect, it } from 'vitest';
import { defineExample, type ExampleContent } from './define-example';

@Component({ selector: 'ngx-two-inputs', template: '' })
class TwoInputsComponent {
  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');
  readonly appearance = input<FormFieldAppearance>('standard');
  /** Accepts one value only, so the full control does not fit. */
  readonly orientation = input<'vertical'>('vertical');
  readonly profileForm = form(signal({ name: '' }));
}

const base = {
  path: '/getting-started/test',
  title: 'Test',
  content: {
    purpose: '',
    why: [''],
    features: [{ feature: 'autoAria', use: '' }],
    tryThis: [{ action: '', watchFor: '' }],
    howItsUsed: [{ feature: 'autoAria', where: '' }],
  } satisfies ExampleContent,
} as const;
const loadForm = () => Promise.resolve(TwoInputsComponent);
const fieldTree = (component: TwoInputsComponent) => component.profileForm;

// The `@ts-expect-error` lines are the test: `demo:typecheck` fails when one
// of them compiles.
describe('defineExample', () => {
  it('accepts the controls that the form has inputs for', () => {
    const { controls } = defineExample({
      ...base,
      loadForm,
      fieldTree,
      controls: {
        errorMode: { default: 'on-submit', modes: ['on-submit', 'immediate'] },
        appearance: { default: 'outline' },
      },
    });

    expect(Object.keys(controls)).toEqual(['errorMode', 'appearance']);
  });

  it('rejects a control whose values the form input does not accept', () => {
    const { controls } = defineExample({
      ...base,
      loadForm,
      fieldTree,
      // @ts-expect-error -- the `orientation` input rejects `horizontal`.
      controls: { orientation: { default: 'vertical' } },
    });

    expect(controls).toBeDefined();
  });

  it('rejects an unknown default value', () => {
    const { controls } = defineExample({
      ...base,
      loadForm,
      fieldTree,
      // @ts-expect-error -- `inherit` is not a resolved strategy.
      controls: { errorMode: { default: 'inherit' } },
    });

    expect(controls).toBeDefined();
  });

  it('checks the controls of a live area in the same way', () => {
    const example = defineExample({
      ...base,
      loadLiveArea: loadForm,
      controls: { appearance: { default: 'plain' } },
    });
    expect(example.fieldTree).toBeNull();

    defineExample({
      ...base,
      loadLiveArea: loadForm,
      // @ts-expect-error -- the `orientation` input rejects `horizontal`.
      controls: { orientation: { default: 'vertical' } },
    });
  });

  it('checks the control inputs, but not a control of the live area', () => {
    const { controls } = defineExample({
      ...base,
      loadForm,
      fieldTree,
      controls: { brandTheme: { default: true } },
    });
    expect(controls).toEqual({ brandTheme: { default: true } });

    defineExample({
      ...base,
      loadForm,
      fieldTree,
      // @ts-expect-error -- the form has no `errorPlacement` input.
      controls: { errorPlacement: { default: 'top' } },
    });
  });

  it('checks the fixed inputs', () => {
    const { inputs } = defineExample({
      ...base,
      loadForm,
      fieldTree,
      controls: {},
      inputs: { appearance: 'outline' },
    });
    expect(inputs).toEqual({ appearance: 'outline' });

    defineExample({
      ...base,
      loadForm,
      fieldTree,
      controls: {},
      // @ts-expect-error -- the `orientation` input rejects `horizontal`.
      inputs: { orientation: 'horizontal' },
    });
    defineExample({
      ...base,
      loadForm,
      fieldTree,
      controls: {},
      // @ts-expect-error -- `profileForm` is not an input.
      inputs: { profileForm: null },
    });
  });
});
