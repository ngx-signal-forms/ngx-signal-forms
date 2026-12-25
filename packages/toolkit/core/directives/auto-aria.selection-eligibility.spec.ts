import { ApplicationRef, Component, input, model, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type FieldTree,
  FormField,
  type FormValueControl,
  form,
  required,
  schema,
} from '@angular/forms/signals';
import {
  NgxSignalFormToolkit,
  generateErrorId,
} from '@ngx-signal-forms/toolkit';
import { inferNgxSignalFormControlKind } from '@ngx-signal-forms/toolkit/core';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { NgxFormFieldWrapper } from '../../form-field/form-field-wrapper';
import { expectConsole } from '../utilities/testing/console-guard';
import { NgxFormFieldHint } from '../../assistive';

/** Fail fast with a clear message when a fixture element is missing. */
function requireElement<T extends Element>(
  root: ParentNode,
  selector: string,
): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Fixture is missing "${selector}"`);
  }
  return element;
}

/**
 * Regression coverage for issue #472: a native checkbox or radio infers a
 * wrapper kind (`checkbox` / `radio-group`), but auto-ARIA eligibility is a
 * separate decision — see
 * `docs/decisions/0001-control-semantics-architecture.md#auto-aria-eligibility-boundary`.
 *
 * Every case below asserts BOTH halves for the same rendered control:
 * - the resolved wrapper/inference kind
 * - the real `aria-invalid` / `aria-required` / `aria-describedby`
 *   attributes once the field is required, touched, and invalid
 *
 * jsdom is enough here: `isElementCssVisible()` (auto-aria's layout gate for
 * `aria-invalid`) falls back to `true` whenever `Element.checkVisibility` is
 * unavailable, which is exactly the jsdom case — see
 * `packages/toolkit/core/services/field-identity.ts`. `aria-required` and
 * `aria-describedby` never depend on layout at all. Existing jsdom specs
 * (`form-field-wrapper.marker.spec.ts`) already assert real `aria-required` on
 * wrapped inputs on this basis.
 */
describe('NgxSignalFormAutoAria — native checkbox/radio inference vs. eligibility (#472)', () => {
  it('(a) a native checkbox infers kind "checkbox" but receives no auto-ARIA attributes', async () => {
    @Component({
      selector: 'ngx-test-native-checkbox',
      imports: [FormField, NgxSignalFormToolkit],
      template: `
        <form [formRoot]="testForm" ngxSignalForm errorStrategy="on-touch">
          <label for="agree">I agree to the terms</label>
          <input id="agree" type="checkbox" [formField]="testForm.agree" />
        </form>
      `,
    })
    class Host {
      readonly testForm = form(
        signal<{ agree: boolean }>({ agree: false }),
        schema((path) => {
          required(path.agree, { message: 'Agreement is required' });
        }),
      );
    }

    const { container, fixture } = await render(Host);
    fixture.componentInstance.testForm.agree().markAsTouched();
    await TestBed.inject(ApplicationRef).whenStable();

    const input = requireElement<HTMLInputElement>(container, '#agree');
    expect(fixture.componentInstance.testForm.agree().invalid()).toBe(true);
    expect(inferNgxSignalFormControlKind(input)).toBe('checkbox');

    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-required');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('(b) a native checkbox-based switch infers kind "switch" and receives auto-ARIA attributes', async () => {
    expectConsole('warn', 'no element has that id');
    @Component({
      selector: 'ngx-test-native-switch',
      imports: [FormField, NgxSignalFormToolkit],
      template: `
        <form [formRoot]="testForm" ngxSignalForm errorStrategy="on-touch">
          <label for="emailUpdates">Email updates</label>
          <input
            id="emailUpdates"
            type="checkbox"
            role="switch"
            [formField]="testForm.emailUpdates"
          />
        </form>
      `,
    })
    class Host {
      readonly testForm = form(
        signal<{ emailUpdates: boolean }>({ emailUpdates: false }),
        schema((path) => {
          required(path.emailUpdates, { message: 'Updates opt-in required' });
        }),
      );
    }

    const { container, fixture } = await render(Host);
    fixture.componentInstance.testForm.emailUpdates().markAsTouched();
    await TestBed.inject(ApplicationRef).whenStable();

    const input = requireElement<HTMLInputElement>(container, '#emailUpdates');
    expect(fixture.componentInstance.testForm.emailUpdates().invalid()).toBe(
      true,
    );
    expect(inferNgxSignalFormControlKind(input)).toBe('switch');

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAttribute(
      'aria-describedby',
      generateErrorId('emailUpdates'),
    );
  });

  it('(c) native radio inputs infer kind "radio-group" but receive no per-input auto-ARIA attributes', async () => {
    @Component({
      selector: 'ngx-test-native-radio',
      imports: [FormField, NgxSignalFormToolkit],
      template: `
        <form [formRoot]="testForm" ngxSignalForm errorStrategy="on-touch">
          <label>
            <input
              id="delivery-standard"
              type="radio"
              name="delivery"
              value="standard"
              [formField]="testForm.delivery"
            />
            Standard
          </label>
          <label>
            <input
              id="delivery-express"
              type="radio"
              name="delivery"
              value="express"
              [formField]="testForm.delivery"
            />
            Express
          </label>
        </form>
      `,
    })
    class Host {
      readonly testForm = form(
        signal<{ delivery: string }>({ delivery: '' }),
        schema((path) => {
          required(path.delivery, { message: 'Delivery method is required' });
        }),
      );
    }

    const { container, fixture } = await render(Host);
    fixture.componentInstance.testForm.delivery().markAsTouched();
    await TestBed.inject(ApplicationRef).whenStable();

    const standard = requireElement<HTMLInputElement>(
      container,
      '#delivery-standard',
    );
    const express = requireElement<HTMLInputElement>(
      container,
      '#delivery-express',
    );
    expect(fixture.componentInstance.testForm.delivery().invalid()).toBe(true);
    expect(inferNgxSignalFormControlKind(standard)).toBe('radio-group');
    expect(inferNgxSignalFormControlKind(express)).toBe('radio-group');

    for (const radio of [standard, express]) {
      expect(radio).not.toHaveAttribute('aria-invalid');
      expect(radio).not.toHaveAttribute('aria-required');
      expect(radio).not.toHaveAttribute('aria-describedby');
    }
  });

  it('(d) an explicit ngxSignalFormControl="checkbox" single control opts in to auto-ARIA', async () => {
    expectConsole('warn', 'no element has that id');
    @Component({
      selector: 'ngx-test-explicit-checkbox',
      imports: [FormField, NgxSignalFormToolkit],
      template: `
        <form [formRoot]="testForm" ngxSignalForm errorStrategy="on-touch">
          <label for="terms">I accept the terms</label>
          <input
            id="terms"
            type="checkbox"
            ngxSignalFormControl="checkbox"
            [formField]="testForm.terms"
          />
        </form>
      `,
    })
    class Host {
      readonly testForm = form(
        signal<{ terms: boolean }>({ terms: false }),
        schema((path) => {
          required(path.terms, { message: 'Terms acceptance is required' });
        }),
      );
    }

    const { container, fixture } = await render(Host);
    fixture.componentInstance.testForm.terms().markAsTouched();
    await TestBed.inject(ApplicationRef).whenStable();

    const input = requireElement<HTMLInputElement>(container, '#terms');
    expect(fixture.componentInstance.testForm.terms().invalid()).toBe(true);
    expect(input).toHaveAttribute(
      'data-ngx-signal-form-control-kind',
      'checkbox',
    );

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAttribute('aria-describedby', generateErrorId('terms'));
  });

  it('(e) a grouped radio wrapper owns group-level ARIA and per-input attributes stay absent', async () => {
    // Also covers the #496 regression: the wrapper matches `[formField]`
    // too and is transiently role-less before its `role="radiogroup"`
    // binding lands, while its radio-input descendants already exist. It
    // must never trigger the "custom host has no role" dev warning — it is
    // a container around real controls, not a bare control itself.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    @Component({
      selector: 'ngx-test-grouped-radio-wrapper',
      imports: [FormField, NgxSignalFormToolkit, NgxFormFieldWrapper],
      template: `
        <form [formRoot]="testForm" ngxSignalForm errorStrategy="on-touch">
          <ngx-form-field-wrapper
            [formField]="testForm.delivery"
            fieldName="delivery-method"
          >
            <span ngxFormFieldLabel>Delivery method</span>
            <div>
              <label>
                <input
                  id="delivery-standard"
                  type="radio"
                  name="delivery"
                  value="standard"
                  [formField]="testForm.delivery"
                />
                Standard
              </label>
              <label>
                <input
                  id="delivery-express"
                  type="radio"
                  name="delivery"
                  value="express"
                  [formField]="testForm.delivery"
                />
                Express
              </label>
            </div>
          </ngx-form-field-wrapper>
        </form>
      `,
    })
    class Host {
      readonly testForm = form(
        signal<{ delivery: string }>({ delivery: '' }),
        schema((path) => {
          required(path.delivery, { message: 'Delivery method is required' });
        }),
      );
    }

    const { container, fixture } = await render(Host);
    fixture.componentInstance.testForm.delivery().markAsTouched();
    await TestBed.inject(ApplicationRef).whenStable();

    const wrapper = requireElement<HTMLElement>(
      container,
      'ngx-form-field-wrapper',
    );
    const standard = requireElement<HTMLInputElement>(
      container,
      '#delivery-standard',
    );
    const express = requireElement<HTMLInputElement>(
      container,
      '#delivery-express',
    );

    expect(fixture.componentInstance.testForm.delivery().invalid()).toBe(true);

    // Kind resolves on the wrapper, not on the individual radios.
    expect(wrapper).toHaveAttribute(
      'data-ngx-signal-form-control-kind',
      'radio-group',
    );

    // Wrapper cluster ARIA: `NgxFormFieldWrapper` sets `role` and
    // `aria-labelledby` itself, in `resolveClusterAriaAttrs()`
    // (form-field-cluster-aria.ts).
    expect(wrapper).toHaveAttribute('role', 'radiogroup');
    expect(wrapper).toHaveAttribute('aria-labelledby', 'delivery-method-label');

    // Auto-ARIA on the wrapper host: the wrapper element is itself a
    // `[formField]` host (not `input`/`textarea`/`select`), so
    // `NgxSignalFormAutoAria`'s generic branch matches it directly and
    // writes `aria-invalid`, `aria-required`, and `aria-describedby` on it
    // the same way it would for any other bound control — overwriting the
    // wrapper's own `aria-describedby` host binding with the same computed
    // value.
    expect(wrapper).toHaveAttribute(
      'aria-describedby',
      generateErrorId('delivery-method'),
    );
    expect(wrapper).toHaveAttribute('aria-required', 'true');

    // Per-input ownership would duplicate the group container's contract,
    // so neither radio carries these attributes.
    for (const radio of [standard, express]) {
      expect(radio).not.toHaveAttribute('aria-invalid');
      expect(radio).not.toHaveAttribute('aria-required');
      expect(radio).not.toHaveAttribute('aria-describedby');
    }

    expect(warnSpy).not.toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  describe('(f) the host of a wrapper without a group role (#948)', () => {
    async function renderWrapper(control: string) {
      @Component({
        selector: 'ngx-test-single-control-wrapper',
        imports: [
          FormField,
          NgxSignalFormToolkit,
          NgxFormFieldWrapper,
          NgxFormFieldHint,
        ],
        template: `
          <p id="intro">About this field</p>
          <ngx-form-field-wrapper
            [formField]="testForm.email"
            fieldName="email"
            aria-describedby="intro"
          >
            <label for="email">Email</label>
            ${control}
            <ngx-form-field-hint>Work email</ngx-form-field-hint>
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        readonly shown = signal(true);
        readonly testForm = form(signal({ email: '' }), (path) => {
          required(path.email, { message: 'Email is required' });
        });
      }

      const { container, fixture } = await render(Host);
      await fixture.whenStable();
      const wrapper = requireElement<HTMLElement>(
        container,
        'ngx-form-field-wrapper',
      );
      const expectOnlyAuthorAria = () => {
        expect(wrapper).not.toHaveAttribute('aria-invalid');
        expect(wrapper).not.toHaveAttribute('aria-required');
        expect(wrapper).toHaveAttribute('aria-describedby', 'intro');
      };
      return { container, fixture, expectOnlyAuthorAria };
    }

    it.each([
      {
        shape: 'a native input',
        control: '<input id="email" [formField]="testForm.email" />',
      },
      {
        shape: 'an input inside @if',
        control:
          '@if (shown()) {<input id="email" [formField]="testForm.email" />}',
      },
    ])(
      'keeps only the ids of the author around $shape',
      async ({ control }) => {
        const { container, fixture, expectOnlyAuthorAria } =
          await renderWrapper(control);
        expectOnlyAuthorAria();

        fixture.componentInstance.testForm.email().markAsTouched();
        await fixture.whenStable();

        expectOnlyAuthorAria();
        const input = requireElement<HTMLInputElement>(container, '#email');
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(input).toHaveAttribute('aria-required', 'true');
        expect(input).toHaveAttribute(
          'aria-describedby',
          'email-hint email-error',
        );

        fixture.componentInstance.shown.set(false);
        await fixture.whenStable();
        expectOnlyAuthorAria();
      },
    );

    it('keeps only the ids of the author around a control without an id', async () => {
      const { container, fixture, expectOnlyAuthorAria } = await renderWrapper(
        '<input [formField]="testForm.email" />',
      );
      fixture.componentInstance.testForm.email().markAsTouched();
      await fixture.whenStable();

      expectOnlyAuthorAria();
      expect(container.querySelector('input')).toHaveAttribute(
        'aria-invalid',
        'true',
      );
    });

    it.each([
      { authored: 'email-error', groupIds: 'email-error email-hint' },
      { authored: 'email-hint', groupIds: 'email-hint email-error' },
      { authored: 'intro', groupIds: 'intro email-hint email-error' },
    ])(
      'keeps the authored id "$authored" when a radio group becomes one input',
      async ({ authored, groupIds }) => {
        @Component({
          selector: 'ngx-test-group-to-single',
          imports: [
            FormField,
            NgxSignalFormToolkit,
            NgxFormFieldWrapper,
            NgxFormFieldHint,
          ],
          template: `
            <p id="intro">About this field</p>
            <ngx-form-field-wrapper
              [formField]="testForm.email"
              fieldName="email"
              aria-describedby="${authored}"
            >
              <span ngxFormFieldLabel>Email</span>
              @if (asGroup()) {
                <input type="radio" value="a" [formField]="testForm.email" />
                <input type="radio" value="b" [formField]="testForm.email" />
              } @else {
                <input id="email" [formField]="testForm.email" />
              }
              <ngx-form-field-hint>Work email</ngx-form-field-hint>
            </ngx-form-field-wrapper>
          `,
        })
        class Host {
          readonly asGroup = signal(true);
          readonly testForm = form(signal({ email: '' }), (path) => {
            required(path.email, { message: 'Email is required' });
          });
        }

        const { container, fixture } = await render(Host);
        fixture.componentInstance.testForm.email().markAsTouched();
        await fixture.whenStable();
        const wrapper = requireElement<HTMLElement>(
          container,
          'ngx-form-field-wrapper',
        );
        const describedBy = () =>
          wrapper.getAttribute('aria-describedby')?.split(' ').toSorted();
        expect(wrapper).toHaveAttribute('role', 'radiogroup');
        expect(describedBy()).toEqual(groupIds.split(' ').toSorted());

        fixture.componentInstance.asGroup.set(false);
        await fixture.whenStable();

        expect(wrapper).not.toHaveAttribute('role');
        expect(wrapper).not.toHaveAttribute('aria-invalid');
        expect(describedBy()).toEqual([authored]);
      },
    );

    it('does not warn about a custom container around a slider', async () => {
      // The console guard fails this spec on a missing-role warning.
      @Component({
        selector: 'ngx-test-slider',
        template: '',
        host: { role: 'slider', tabindex: '0' },
      })
      class SliderControl implements FormValueControl<number> {
        readonly value = model(0);
      }

      @Component({
        selector: 'ngx-test-slider-container',
        imports: [FormField, NgxSignalFormToolkit, SliderControl],
        template: '<ngx-test-slider id="volume" [formField]="formField()" />',
      })
      class SliderContainer {
        readonly formField = input.required<FieldTree<number>>();
      }

      @Component({
        selector: 'ngx-test-slider-host',
        imports: [
          FormField,
          NgxSignalFormToolkit,
          NgxFormFieldWrapper,
          SliderContainer,
        ],
        template: `
          <ngx-form-field-wrapper [formField]="testForm.volume">
            <ngx-test-slider-container [formField]="testForm.volume" />
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        readonly testForm = form(signal({ volume: 0 }), (path) => {
          required(path.volume);
        });
      }

      const { container, fixture } = await render(Host);
      await fixture.whenStable();

      expect(container.querySelector('#volume')).toHaveAttribute(
        'aria-invalid',
        'false',
      );
    });

    it('does not write to a combobox that opts out of auto-ARIA', async () => {
      const { container, fixture, expectOnlyAuthorAria } = await renderWrapper(
        '<input id="email" role="combobox" [formField]="testForm.email" ngxSignalFormAutoAriaDisabled />',
      );
      fixture.componentInstance.testForm.email().markAsTouched();
      await fixture.whenStable();

      expectOnlyAuthorAria();
      const combobox = requireElement<HTMLInputElement>(container, '#email');
      expect(combobox).not.toHaveAttribute('aria-invalid');
      expect(combobox).not.toHaveAttribute('aria-required');
      expect(combobox).not.toHaveAttribute('aria-describedby');
    });
  });
});
