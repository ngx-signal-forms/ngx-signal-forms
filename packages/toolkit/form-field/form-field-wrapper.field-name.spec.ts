import { Component, inputBinding, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { NgxSignalFormToolkit } from '@ngx-signal-forms/toolkit';
import { NgxFormFieldHint } from '@ngx-signal-forms/toolkit/assistive';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import {
  allowConsole,
  expectConsole,
} from '../core/utilities/testing/console-guard';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import {
  createInvalidField,
  createWrapperField,
  getWrapper,
  renderWrapper,
  type WrapperField,
} from './testing/wrapper-testing.fixture';

/**
 * Field name cascade: explicit `fieldName`, then the id of the bound control.
 * The error container id (`<name>-error`) is the observable: it exists only
 * while a message shows, so asserting it also proves the field name reached
 * the error renderer.
 */

/**
 * Renders a bare wrapper and lets its `afterEveryRender` write phase settle.
 * The unresolved-name diagnostic fires from that phase, not from the
 * `resolvedFieldName` computed.
 */
async function createBareWrapper(
  field: WrapperField,
  fieldName?: string,
): Promise<NgxFormFieldWrapper> {
  const bindings = [inputBinding('formField', () => field.tree)];
  if (fieldName !== undefined) {
    bindings.push(inputBinding('fieldName', () => fieldName));
  }
  const fixture = TestBed.createComponent(NgxFormFieldWrapper, { bindings });
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture.componentInstance;
}

describe('NgxFormFieldWrapper field name', () => {
  describe('derived from the bound control id', () => {
    it.each([
      {
        control: 'a native input',
        markup: `<label for="email">Email</label><input id="email" type="email" />`,
        id: 'email',
      },
      {
        control: 'a textarea',
        markup: `<label for="bio">Bio</label><textarea id="bio"></textarea>`,
        id: 'bio',
      },
      {
        control: 'a select',
        markup: `<label for="country">Country</label><select id="country"><option value="us">USA</option></select>`,
        id: 'country',
      },
      {
        control: 'a button[type=button]',
        markup: `<label for="picker">Picker</label><button id="picker" type="button">Pick</button>`,
        id: 'picker',
      },
      {
        control: 'an input inside an implicit label',
        markup: `<label>Email <input id="nested" type="email" /></label>`,
        id: 'nested',
      },
      {
        control: 'a custom control host with data-ngx-signal-form-control',
        markup: `<label for="rating">Rating</label><div id="rating" data-ngx-signal-form-control role="slider" tabindex="0" aria-label="Rating"></div>`,
        id: 'rating',
      },
      {
        control: 'a custom control next to an id-less native input',
        markup: `<label>Selection</label><input type="hidden" /><div id="custom-picker" data-ngx-signal-form-control role="listbox"></div>`,
        id: 'custom-picker',
      },
    ])('names the error after $control', async ({ markup, id }) => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field">${markup}</ngx-form-field-wrapper>`,
        { field: createInvalidField('Field is required') },
      );

      expect(container.querySelector(`[id="${id}-error"]`)).toHaveTextContent(
        'Field is required',
      );
    });
  });

  describe('explicit fieldName', () => {
    it.each([
      {
        control: 'a native input',
        markup: `<input id="email" type="email" />`,
        controlId: 'email',
      },
      {
        control: 'a custom control',
        markup: `<div id="custom" data-ngx-signal-form-control role="slider"></div>`,
        controlId: 'custom',
      },
    ])('wins over the id of $control', async ({ markup, controlId }) => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" fieldName="explicit-name">${markup}</ngx-form-field-wrapper>`,
        { field: createInvalidField() },
      );

      expect(
        container.querySelector('[id="explicit-name-error"]'),
      ).toHaveTextContent('Required');
      expect(container.querySelector(`[id="${controlId}-error"]`)).toBeNull();
    });
  });

  describe('no usable name', () => {
    beforeEach(() => {
      expectConsole('error', 'Could not resolve a deterministic field name');
      allowConsole('warn', 'no field name was published');
    });

    it.each([
      { case: 'neither a fieldName nor a bound control', fieldName: undefined },
      { case: 'an empty fieldName', fieldName: '' },
    ])(
      'resolves to null and logs an error for $case',
      async ({ fieldName }) => {
        const wrapper = await createBareWrapper(
          createInvalidField(),
          fieldName,
        );

        expect(wrapper.resolvedFieldName()).toBeNull();
      },
    );

    it('still renders the field but leaves the control without aria-describedby', async () => {
      @Component({
        selector: 'ngx-test-unnamed-field',
        imports: [FormField, NgxSignalFormToolkit, NgxFormFieldWrapper],
        template: `
          <ngx-form-field-wrapper
            [formField]="testForm.email"
            strategy="immediate"
          >
            <label>Email</label>
            <input type="email" [formField]="testForm.email" />
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        readonly testForm = form(
          signal({ email: '' }),
          schema<{ email: string }>((p) => {
            required(p.email, { message: 'Email is required' });
          }),
        );
      }

      const { container } = await render(Host);

      const input = container.querySelector('input');
      expect(input).not.toBeNull();
      expect(input).not.toHaveAttribute('aria-describedby');
      const wrapper = getWrapper(container);
      expect(
        wrapper.querySelector('.ngx-signal-form-field-wrapper__label label'),
      ).toHaveTextContent('Email');
      expect(
        wrapper.querySelector('.ngx-signal-form-field-wrapper__main input'),
      ).toBe(input);
    });
  });

  describe('control swapped by @if', () => {
    it('rebinds to the new control and drops the old one', async () => {
      // Regression guard for the DOM-query cache: the cache must release the
      // old element once it leaves the host and query again.
      @Component({
        template: `
          <ngx-form-field-wrapper [formField]="field.tree">
            <label for="branch-a">Branch</label>
            @if (useBranchA()) {
              <input id="branch-a" type="text" />
            } @else {
              <input id="branch-b" type="text" />
            }
          </ngx-form-field-wrapper>
        `,
        imports: [NgxFormFieldWrapper],
      })
      class TestComponent {
        readonly useBranchA = signal(true);
        readonly field = createInvalidField();
      }

      const { container, fixture } = await render(TestComponent);
      await fixture.whenStable();

      expect(container.querySelector('#branch-a')).toHaveAttribute(
        'data-signal-field',
        'branch-a',
      );
      expect(
        container.querySelector('[id="branch-a-error"]'),
      ).toHaveTextContent('Required');

      fixture.componentInstance.useBranchA.set(false);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(container.querySelector('#branch-b')).toHaveAttribute(
        'data-signal-field',
        'branch-b',
      );
      expect(
        container.querySelector('[id="branch-b-error"]'),
      ).toHaveTextContent('Required');
      expect(container.querySelector('[id="branch-a-error"]')).toBeNull();
    });

    it('clears data-signal-field when a custom control loses its id', async () => {
      @Component({
        template: `
          <ngx-form-field-wrapper [formField]="field.tree" fieldName="rating">
            <label for="rating-control">Rating</label>
            <div
              [attr.id]="controlId()"
              data-ngx-signal-form-control
              role="slider"
            ></div>
          </ngx-form-field-wrapper>
        `,
        imports: [NgxFormFieldWrapper],
      })
      class TestComponent {
        readonly controlId = signal<string | null>('rating-control');
        readonly field = createInvalidField();
      }

      const { container, fixture } = await render(TestComponent);
      await fixture.whenStable();

      const control = container.querySelector('[role="slider"]');
      expect(control).toHaveAttribute('data-signal-field', 'rating');

      fixture.componentInstance.controlId.set(null);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(control).not.toHaveAttribute('data-signal-field');
    });
  });

  describe('inner whitespace in fieldName (#505)', () => {
    it('keeps every aria-describedby token on a hinted control whitespace-free and resolvable', async () => {
      allowConsole('warn', 'field name contains inner whitespace');
      // Regression: `fieldName="x other-id"` used to leak raw into the hint id,
      // producing `x other-id-hint`, two tokens with the second pointing at
      // nothing. The raw name stays raw for lookups; each id builder
      // sanitizes where it builds the id.
      @Component({
        selector: 'ngx-test-whitespace-hint',
        imports: [
          NgxFormFieldWrapper,
          NgxSignalFormToolkit,
          NgxFormFieldHint,
          FormField,
        ],
        template: `
          <ngx-form-field-wrapper
            [formField]="testForm.email"
            fieldName="x other-id"
          >
            <label for="email-control">Email</label>
            <input
              id="email-control"
              type="email"
              [formField]="testForm.email"
            />
            <ngx-form-field-hint>Use your work email</ngx-form-field-hint>
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        readonly testForm = form(
          signal({ email: '' }),
          schema<{ email: string }>((p) => {
            required(p.email, { message: 'Email is required' });
          }),
        );
      }

      const { container, fixture } = await render(Host);
      fixture.componentInstance.testForm.email().markAsTouched();
      fixture.detectChanges();
      await fixture.whenStable();

      const describedBy = container
        .querySelector('#email-control')
        ?.getAttribute('aria-describedby');
      const referenced = (describedBy ?? '')
        .split(' ')
        .map((id) =>
          container.querySelector(`[id="${id}"]`)?.textContent?.trim(),
        );
      // The hint and the visible required error each contribute one token.
      // The error text starts with a visually hidden prefix.
      expect(referenced).toHaveLength(2);
      expect(referenced).toEqual(
        expect.arrayContaining([
          expect.stringContaining('Email is required'),
          'Use your work email',
        ]),
      );
    });
  });

  describe('first-render race (spurious console.error)', () => {
    // `resolvedFieldName()` used to log from inside a `computed()`. Projected
    // children read it during the first change-detection pass, before the
    // write phase filled in the control id, so the error fired even for
    // correctly configured fields. The diagnostic now runs in the write phase.
    let consoleErrorSpy: MockInstance<typeof console.error>;

    beforeEach(() => {
      consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {
        // Assertions inspect the spy directly.
      });
    });

    afterEach(() => {
      consoleErrorSpy.mockRestore();
    });

    it('does not log when a projected hint reads the field name on first render', async () => {
      await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field">
          <label for="username">Username</label>
          <input id="username" type="text" />
          <ngx-form-field-hint>Pick something memorable</ngx-form-field-hint>
        </ngx-form-field-wrapper>`,
        { imports: [NgxFormFieldHint] },
      );

      expect(consoleErrorSpy).not.toHaveBeenCalled();
    });

    it('does not log when the error renderer is visible on first render', async () => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" strategy="immediate">
          <label for="username2">Username</label>
          <input id="username2" type="text" />
        </ngx-form-field-wrapper>`,
        {
          field: createWrapperField({
            errors: [{ kind: 'required', message: 'Username is required' }],
          }),
        },
      );

      // Sanity: the error renderer really mounted on the first pass.
      expect(
        container.querySelector('[id="username2-error"]'),
      ).toHaveTextContent('Username is required');
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    });

    it('still logs exactly once when the field genuinely has no id and no fieldName', async () => {
      expectConsole('warn', 'no field name was published');

      const { fixture } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field">
          <input type="text" />
          <ngx-form-field-hint>No id on this control</ngx-form-field-hint>
        </ngx-form-field-wrapper>`,
        { imports: [NgxFormFieldHint] },
      );
      await fixture.whenStable();

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy.mock.calls[0]?.[0]).toMatch(
        /Could not resolve a deterministic field name/u,
      );
    });
  });
});
