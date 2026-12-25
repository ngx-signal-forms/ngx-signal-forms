import { Component, signal } from '@angular/core';
import {
  FormField,
  form,
  required,
  schema,
  validateStandardSchema,
} from '@angular/forms/signals';
import {
  NgxSignalFormToolkit,
  provideNgxSignalFormsConfig,
  requiredFromStandardSchema,
} from '@ngx-signal-forms/toolkit';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectConsole } from '../core/utilities/testing/console-guard';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import {
  createWrapperField,
  getWrapper,
  renderWrapper,
} from './testing/wrapper-testing.fixture';

/**
 * The visual required/optional marker (`resolvedMarker`) and its link to
 * `aria-required`. The native `required` attribute drives the marker on the
 * mock field; real `form()` fields drive it through the field state.
 */

const MARKER = '.ngx-signal-form-field-wrapper__marker';

describe('NgxFormFieldWrapper marker', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    {
      mode: '',
      appearance: 'standard',
      required: true,
      kind: 'required',
      text: ' *',
    },
    {
      mode: '',
      appearance: 'outline',
      required: true,
      kind: 'required',
      text: ' *',
    },
    {
      mode: '',
      appearance: 'standard',
      required: false,
      kind: null,
      text: null,
    },
    {
      mode: 'none',
      appearance: 'standard',
      required: true,
      kind: null,
      text: null,
    },
    {
      mode: 'optional',
      appearance: 'standard',
      required: false,
      kind: 'optional',
      text: ' (optional)',
    },
    {
      mode: 'optional',
      appearance: 'standard',
      required: true,
      kind: null,
      text: null,
    },
  ])(
    'showMarkerWhen="$mode" ($appearance, required=$required) renders $kind',
    async ({ mode, appearance, required: isRequired, kind, text }) => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper
          [formField]="field"
          appearance="${appearance}"
          ${mode ? `showMarkerWhen="${mode}"` : ''}
        >
          <label for="name">Name</label>
          <input id="name" type="text" ${isRequired ? 'required' : ''} />
        </ngx-form-field-wrapper>`,
      );

      const wrapper = getWrapper(container);
      const marker = wrapper.querySelector(MARKER);
      expect(wrapper.getAttribute('data-marker')).toBe(kind);
      expect(marker?.textContent ?? null).toBe(text);
      expect(
        marker?.classList.contains(
          `ngx-signal-form-field-wrapper__${kind}-marker`,
        ) ?? false,
      ).toBe(kind !== null);
      // Required state reaches assistive tech through the control, so a
      // visible marker must stay out of the accessibility tree (WCAG 1.3.1).
      expect(marker?.getAttribute('aria-hidden') ?? null).toBe(
        kind === null ? null : 'true',
      );
    },
  );

  it.each([
    {
      mode: 'required',
      attr: 'requiredMarker="(required)"',
      control: 'required',
      text: '(required)',
    },
    {
      mode: 'optional',
      attr: 'optionalMarker=" (opt.)"',
      control: '',
      text: ' (opt.)',
    },
  ])(
    'uses the custom $mode marker text',
    async ({ mode, attr, control, text }) => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" showMarkerWhen="${mode}" ${attr}>
        <label for="name">Name</label>
        <input id="name" type="text" ${control} />
      </ngx-form-field-wrapper>`,
      );

      expect(getWrapper(container).querySelector(MARKER)).toHaveTextContent(
        text,
        {
          normalizeWhitespace: false,
        },
      );
    },
  );

  it('honours a global showMarkerWhen config when the input is unset', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field">
        <label for="name">Name</label>
        <input id="name" type="text" />
      </ngx-form-field-wrapper>`,
      {
        providers: [
          provideNgxSignalFormsConfig({ showMarkerWhen: 'optional' }),
        ],
      },
    );

    expect(getWrapper(container)).toHaveAttribute('data-marker', 'optional');
  });

  it('marks a required custom combobox from the field state when the trigger has no required attribute', async () => {
    // Autocomplete-style control: [formField] sits on the host while the
    // discovered control is the inner role="combobox".
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" fieldName="framework">
        <label for="framework">Preferred framework</label>
        <div data-ngx-signal-form-control>
          <input id="framework" role="combobox" />
        </div>
      </ngx-form-field-wrapper>`,
      { field: createWrapperField({ required: true }) },
    );

    expect(getWrapper(container)).toHaveAttribute('data-marker', 'required');
  });

  it("renders no marker before a control is projected, even in 'optional' mode (no flash)", async () => {
    expectConsole('error', 'Could not resolve a deterministic field name');
    expectConsole('warn', 'no field name was published');
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field" showMarkerWhen="optional">
        <label for="name">Name</label>
      </ngx-form-field-wrapper>`,
    );

    const wrapper = getWrapper(container);
    expect(wrapper).not.toHaveAttribute('data-marker');
    expect(wrapper.querySelector(MARKER)).toBeNull();
  });

  describe('with a real Signal Forms field', () => {
    it("keeps aria-required on the control in 'none' mode", async () => {
      // 'none' hides only the visual marker; required state always reaches
      // assistive tech through `aria-required`.
      @Component({
        selector: 'ngx-test-none-aria',
        imports: [NgxFormFieldWrapper, NgxSignalFormToolkit, FormField],
        template: `
          <ngx-form-field-wrapper
            [formField]="testForm.email"
            showMarkerWhen="none"
          >
            <label for="email">Email</label>
            <input id="email" type="email" [formField]="testForm.email" />
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        protected readonly testForm = form(
          signal({ email: '' }),
          schema<{ email: string }>((p) => {
            required(p.email);
          }),
        );
      }

      const { container } = await render(Host);

      const wrapper = getWrapper(container);
      expect(wrapper).not.toHaveAttribute('data-marker');
      expect(wrapper.querySelector(MARKER)).toBeNull();
      expect(container.querySelector('#email')).toHaveAttribute(
        'aria-required',
        'true',
      );
    });

    it('puts aria-required on the control and never warns about a missing role on the wrapper (#496)', async () => {
      // The wrapper host matches `NgxSignalFormAutoAria`'s `[formField]`
      // selector and has no role outside a selection cluster. `aria-required`
      // belongs on the projected control only.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      @Component({
        selector: 'ngx-test-wrapper-no-warn',
        imports: [NgxFormFieldWrapper, NgxSignalFormToolkit, FormField],
        template: `
          <ngx-form-field-wrapper [formField]="testForm.email">
            <label for="email">Email</label>
            <input id="email" type="email" [formField]="testForm.email" />
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        protected readonly testForm = form(
          signal({ email: '' }),
          schema<{ email: string }>((p) => {
            required(p.email);
          }),
        );
      }

      const { container } = await render(Host);

      expect(container.querySelector('#email')).toHaveAttribute(
        'aria-required',
        'true',
      );
      expect(getWrapper(container)).not.toHaveAttribute('aria-required');
      expect(warnSpy).not.toHaveBeenCalled();
    });

    describe('required({ when }) flipping at run time', () => {
      // `dom-sync` re-reads the required state every render so the marker
      // follows schema changes, not only the first value.
      @Component({
        selector: 'ngx-test-dynamic-required',
        imports: [NgxFormFieldWrapper, NgxSignalFormToolkit, FormField],
        template: `
          <ngx-form-field-wrapper [formField]="testForm.email">
            <label for="email">Email</label>
            <input id="email" type="email" [formField]="testForm.email" />
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        readonly needsEmail = signal(false);
        readonly testForm = form(
          signal({ email: '' }),
          schema<{ email: string }>((p) => {
            required(p.email, { when: () => this.needsEmail() });
          }),
        );
      }

      async function renderHost() {
        const { container, fixture } = await render(Host);
        const settle = async () => {
          fixture.detectChanges();
          await fixture.whenStable();
        };
        await settle();
        return {
          wrapper: getWrapper(container),
          input: container.querySelector('#email'),
          setNeedsEmail: async (value: boolean) => {
            fixture.componentInstance.needsEmail.set(value);
            await settle();
          },
        };
      }

      it('shows the marker and aria-required once the field becomes required', async () => {
        const { wrapper, input, setNeedsEmail } = await renderHost();
        expect(wrapper).not.toHaveAttribute('data-marker');
        expect(input).not.toHaveAttribute('aria-required', 'true');

        await setNeedsEmail(true);

        expect(wrapper).toHaveAttribute('data-marker', 'required');
        expect(input).toHaveAttribute('aria-required', 'true');
      });

      it('drops the marker again once the field stops being required', async () => {
        const { wrapper, input, setNeedsEmail } = await renderHost();
        await setNeedsEmail(true);

        await setNeedsEmail(false);

        expect(input).not.toHaveAttribute('aria-required', 'true');
        expect(wrapper).not.toHaveAttribute('data-marker');
      });
    });

    it('marks a Standard Schema (Zod-style) required field via requiredFromStandardSchema (regression #118)', async () => {
      // `validateStandardSchema` alone never surfaces required-ness (Standard
      // Schema has no runtime shape introspection), so the wrapper's
      // auto-marker never fired for Zod-validated fields and demos resorted
      // to a hardcoded `*` in the label. `requiredFromStandardSchema` closes
      // that gap by probing the schema; this reproduces the wrapper's
      // acceptance criteria straight from the GitHub issue: aria-required on
      // the control, a single auto-marker, and a clean accessible name.
      const fakeZodLikeSchema = {
        '~standard': {
          // A real Standard Schema always carries `version` and `vendor`;
          // omitting them made this fixture something no library emits.
          version: 1 as const,
          vendor: 'ngx-signal-forms-test',
          validate: (value: unknown) => {
            const record = (value ?? {}) as { firstName?: unknown };
            return record.firstName === undefined
              ? {
                  issues: [
                    { message: 'First name required', path: ['firstName'] },
                  ],
                }
              : { value: record };
          },
        },
      };

      @Component({
        selector: 'ngx-test-standard-schema-marker',
        imports: [NgxFormFieldWrapper, NgxSignalFormToolkit, FormField],
        template: `
          <ngx-form-field-wrapper [formField]="testForm.firstName">
            <label for="firstName">First Name</label>
            <input
              id="firstName"
              type="text"
              [formField]="testForm.firstName"
            />
          </ngx-form-field-wrapper>
        `,
      })
      class Host {
        protected readonly testForm = form(
          signal({ firstName: '' }),
          schema<{ firstName: string }>((p) => {
            validateStandardSchema(p, fakeZodLikeSchema);
            requiredFromStandardSchema(p.firstName, fakeZodLikeSchema);
          }),
        );
      }

      const { container } = await render(Host);

      const input = container.querySelector('#firstName');
      const formField = container.querySelector('ngx-form-field-wrapper');
      const markers = formField?.querySelectorAll(
        '.ngx-signal-form-field-wrapper__marker',
      );

      expect(input).toHaveAttribute('aria-required', 'true');
      expect(formField).toHaveAttribute('data-marker', 'required');
      expect(markers).toHaveLength(1);
      // The marker text lives outside the label's accessible name (it's
      // `aria-hidden`), so the control's accessible name stays "First Name",
      // never "First Name *".
      expect(container.querySelector('label')?.textContent?.trim()).toBe(
        'First Name',
      );
    });
  });
});
