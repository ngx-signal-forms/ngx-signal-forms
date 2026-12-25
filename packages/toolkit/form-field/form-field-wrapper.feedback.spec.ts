import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { expectConsole } from '../core/utilities/testing/console-guard';
import {
  createInvalidField,
  createWrapperField,
  getWrapper,
  renderWrapper,
} from './testing/wrapper-testing.fixture';

/**
 * Error and warning feedback of the wrapper: placement, visibility timing,
 * warning priority and `hidden()`. Message rendering itself belongs to
 * `NgxFormFieldError` (assistive/); the observables here are the wrapper's
 * host classes and which message region carries the text.
 */

const PASSWORD = `<label for="password">Password</label><input id="password" type="password" />`;
const WRAPPER = (attrs = '') =>
  `<ngx-form-field-wrapper [formField]="field" fieldName="password" ${attrs}>${PASSWORD}</ngx-form-field-wrapper>`;

const text = (container: ParentNode, selector: string) =>
  container.querySelector(selector)?.textContent?.trim() ?? null;

describe('NgxFormFieldWrapper feedback', () => {
  describe('placement', () => {
    it('renders messages in the assistive row by default', async () => {
      const { container } = await renderWrapper(WRAPPER(), {
        field: createInvalidField('Password is required'),
      });

      const wrapper = getWrapper(container);
      const error = wrapper.querySelector('ngx-form-field-error');
      expect(wrapper).toHaveAttribute('data-error-placement', 'bottom');
      expect(wrapper).toHaveClass(
        'ngx-signal-form-field-wrapper--messages-bottom',
      );
      expect(
        error?.closest('.ngx-signal-form-field-wrapper__assistive'),
      ).not.toBeNull();
      expect(
        wrapper.querySelector('.ngx-signal-form-field-wrapper__messages'),
      ).toBeNull();
      expect(error).toHaveTextContent('Password is required');
    });

    it('renders messages above the control when errorPlacement is top', async () => {
      const { container } = await renderWrapper(
        WRAPPER('errorPlacement="top"'),
        {
          field: createInvalidField('Password is required'),
        },
      );

      const wrapper = getWrapper(container);
      const messages = wrapper.querySelector(
        '.ngx-signal-form-field-wrapper__messages',
      );
      const content = wrapper.querySelector(
        '.ngx-signal-form-field-wrapper__content',
      );
      if (!messages || !content) {
        throw new Error(
          'Expected the messages and content containers to render.',
        );
      }
      expect(wrapper).toHaveAttribute('data-error-placement', 'top');
      expect(wrapper).toHaveClass(
        'ngx-signal-form-field-wrapper--messages-top',
      );
      expect(messages.compareDocumentPosition(content)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(messages).toHaveTextContent('Password is required');
      expect(
        wrapper.querySelector(
          '.ngx-signal-form-field-wrapper__assistive ngx-form-field-error',
        ),
      ).toBeNull();
    });
  });

  describe('blocking errors', () => {
    it('shows the error in role="alert" and marks the wrapper invalid, without aria-invalid on the host', async () => {
      // No [formRoot]: the default 'on-touch' strategy needs only invalid + touched.
      const { container } = await renderWrapper(WRAPPER(), {
        field: createInvalidField('Password is required'),
      });

      const wrapper = getWrapper(container);
      expect(text(container, '[role="alert"]')).toContain(
        'Password is required',
      );
      expect(wrapper).toHaveClass('ngx-signal-form-field-wrapper--invalid');
      // `aria-invalid` belongs on the control (auto-aria writes it there). On
      // the host it would be ignored or double-announced (WCAG 4.1.2).
      expect(wrapper).not.toHaveAttribute('aria-invalid');
    });

    it('shows nothing before the field is touched', async () => {
      const { container } = await renderWrapper(WRAPPER(), {
        field: createWrapperField({
          errors: [{ kind: 'required', message: 'Password is required' }],
        }),
      });

      const wrapper = getWrapper(container);
      expect(wrapper).not.toHaveClass('ngx-signal-form-field-wrapper--invalid');
      expect(text(container, '[role="alert"]')).toBe('');
      expect(container.querySelector('[id="password-error"]')).toBeNull();
    });

    it('still never shows errors for strategy="on-submit" without a form context', async () => {
      // The wrapper passes `undefined` through instead of a made-up
      // 'unsubmitted', so the primitive's miswiring diagnostic can fire.
      expectConsole(
        'warn',
        "'on-submit' strategy requires an explicit submittedStatus",
      );

      const { container } = await renderWrapper(
        WRAPPER('strategy="on-submit"'),
        {
          field: createInvalidField(),
        },
      );

      expect(container.querySelector('ngx-form-field-error')).toHaveClass(
        'ngx-form-field-error-host--empty',
      );
      expect(text(container, '[role="alert"]')).toBe('');
      expect(container.querySelector('[id="password-error"]')).toBeNull();
    });
  });

  describe('warnings', () => {
    it.each([
      {
        case: 'a warning alone',
        errors: [
          {
            kind: 'warn:weak-password',
            message: 'Consider a stronger password',
          },
        ],
        touched: true,
        warningClass: true,
        alert: [],
        status: ['Consider a stronger password'],
      },
      {
        case: 'several warnings',
        errors: [
          { kind: 'warn:short', message: 'Password is short' },
          { kind: 'warn:common', message: 'Password is commonly used' },
        ],
        touched: true,
        warningClass: true,
        alert: [],
        status: ['Password is short', 'Password is commonly used'],
      },
      {
        case: 'an error next to a warning (the error wins, the warning stays out of the DOM text)',
        errors: [
          { kind: 'required', message: 'Password is required' },
          {
            kind: 'warn:weak-password',
            message: 'Consider a stronger password',
          },
        ],
        touched: true,
        warningClass: false,
        alert: ['Password is required'],
        status: [],
      },
      {
        case: 'blocking errors whose kind only resembles the warn: prefix',
        errors: [
          { kind: 'warning-message', message: 'Not a warning' },
          { kind: 'warned', message: 'Also not a warning' },
        ],
        touched: true,
        warningClass: false,
        alert: ['Not a warning', 'Also not a warning'],
        status: [],
      },
      {
        case: 'an untouched field (default warningStrategy is on-touch)',
        errors: [
          {
            kind: 'warn:weak-password',
            message: 'Consider a stronger password',
          },
        ],
        touched: false,
        warningClass: false,
        alert: [],
        status: [],
      },
    ])(
      'with $case',
      async ({ errors, touched, warningClass, alert, status }) => {
        const { container } = await renderWrapper(WRAPPER(), {
          field: createWrapperField({ errors, touched }),
        });

        expect(
          getWrapper(container).classList.contains(
            'ngx-signal-form-field-wrapper--warning',
          ),
        ).toBe(warningClass);
        // Both live regions stay mounted (WCAG 4.1.3); only one holds text.
        for (const [selector, parts] of [
          ['[role="alert"]', alert],
          ['[role="status"]', status],
        ] as const) {
          const actual = text(container, selector);
          for (const part of parts) expect(actual).toContain(part);
          expect(actual === '').toBe(parts.length === 0);
        }
      },
    );

    it('shows a warning on an untouched field with warningStrategy="immediate", independent of the error strategy', async () => {
      // The renderer must mount even though 'on-touch' hides blocking errors
      // here; `immediate` is explicit because the default would hide the
      // warning for the right reason and could not tell a fixed mount from a
      // broken one.
      const { container } = await renderWrapper(
        WRAPPER('warningStrategy="immediate"'),
        {
          field: createWrapperField({
            errors: [
              { kind: 'warn:weak-password', message: 'Consider 8+ characters' },
            ],
          }),
        },
      );

      const status = container.querySelector('[role="status"]');
      expect(status).toHaveAttribute('id', 'password-warning');
      expect(status).toHaveTextContent('Consider 8+ characters');
      expect(container.querySelector('[id="password-error"]')).toBeNull();
    });

    it("times the warning by warningStrategy, not by the wrapper's own strategy", async () => {
      expectConsole(
        'warn',
        "'on-submit' strategy requires an explicit submittedStatus",
      );

      const { container } = await renderWrapper(
        WRAPPER('strategy="on-submit"'),
        {
          field: createWrapperField({
            errors: [
              { kind: 'warn:weak-password', message: 'Consider 8+ characters' },
            ],
            touched: true,
          }),
        },
      );

      const status = container.querySelector('[role="status"]');
      expect(status).toHaveAttribute('id', 'password-warning');
      expect(status).toHaveTextContent('Consider 8+ characters');
    });

    it.each([
      { name: 'the default warningStrategy', attrs: '' },
      {
        name: 'warningStrategy="on-touch"',
        attrs: 'warningStrategy="on-touch"',
      },
    ])('holds a warning back until touch with $name', async ({ attrs }) => {
      const field = createWrapperField({
        errors: [
          { kind: 'warn:weak-password', message: 'Consider 8+ characters' },
        ],
      });
      const { container, fixture } = await renderWrapper(WRAPPER(attrs), {
        field,
      });

      const preMounted = container.querySelector('[role="status"]');
      expect(preMounted).not.toBeNull();
      expect(preMounted?.textContent?.trim()).toBe('');
      expect(preMounted).not.toHaveAttribute('id');

      field.update({ touched: true });
      fixture.detectChanges();
      await fixture.whenStable();

      const status = container.querySelector('[role="status"]');
      // The same live region is reused, so the announcement is not lost.
      expect(status).toBe(preMounted);
      expect(status).toHaveTextContent('Consider 8+ characters');
    });
  });

  describe('hidden() fields', () => {
    it('sets the hidden attribute and renders no error component while hidden()', async () => {
      const { container } = await renderWrapper(WRAPPER(), {
        field: createWrapperField({
          hidden: true,
          touched: true,
          errors: [{ kind: 'required', message: 'Required' }],
        }),
      });

      expect(getWrapper(container)).toHaveAttribute('hidden', '');
      expect(container.querySelector('ngx-form-field-error')).toBeNull();
    });

    it('shows the error text and no hidden attribute once hidden() is false', async () => {
      const { container } = await renderWrapper(WRAPPER(), {
        field: createInvalidField('Required'),
      });

      expect(getWrapper(container)).not.toHaveAttribute('hidden');
      expect(text(container, '[role="alert"]')).toContain('Required');
    });
  });
});
