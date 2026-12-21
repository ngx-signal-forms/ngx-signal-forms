import {
  ApplicationRef,
  Component,
  computed,
  contentChildren,
  Directive,
  inject,
  input as signalInput,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FORM_FIELD } from '@angular/forms/signals';
import { NgxSignalFormControl } from '../index';
import { NGX_SIGNAL_FORM_HINT_REGISTRY } from '../tokens';
import { NgxFormFieldHint } from '@ngx-signal-forms/toolkit/assistive';
import { render } from '@testing-library/angular';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { allowConsole } from '../utilities/testing/console-guard';
import { NgxSignalFormAutoAria } from './auto-aria';

/**
 * Minimal test stand-in for the real form-field wrapper. Provides the
 * `NGX_SIGNAL_FORM_HINT_REGISTRY` by projecting hint children via
 * `contentChildren`, matching how the real wrapper wires auto-ARIA without
 * pulling the form-field package into core tests.
 */
@Component({
  selector: 'ngx-form-field-wrapper',
  template: '<ng-content />',

  providers: [
    {
      provide: NGX_SIGNAL_FORM_HINT_REGISTRY,
      useFactory: () => {
        const wrapper = inject(TestHintRegistryHostComponent);
        return { hints: wrapper.hintDescriptors };
      },
    },
  ],
})
class TestHintRegistryHostComponent {
  protected readonly hintChildren = contentChildren(NgxFormFieldHint, {
    descendants: true,
  });
  readonly hintDescriptors = computed(() =>
    this.hintChildren().map((hint) => ({
      id: hint.resolvedId(),
      fieldName: hint.resolvedFieldName(),
    })),
  );
}

/**
 * Mock FormField directive for tests.
 * Provides FORM_FIELD token so NgxSignalFormAutoAria can inject it,
 * without using Angular's real FormField (which requires real Signal Forms fields).
 */
@Directive({
  selector: '[formField]',
  providers: [{ provide: FORM_FIELD, useExisting: MockFormFieldDirective }],
})
class MockFormFieldDirective {
  readonly field = signalInput<unknown>(undefined, { alias: 'formField' });
  readonly state = computed(() => {
    const f = this.field();
    return typeof f === 'function' ? f() : undefined;
  });
}

/**
 * Test suite for NgxSignalFormAutoAria.
 *
 * Tests cover:
 * - Initialization with different element types (input, textarea, select)
 * - Field name resolution from element attributes (id, name, formControlName, ariaLabel)
 * - ARIA attribute computation based on field state (valid/invalid, touched/untouched)
 * - Opt-out behavior with ngxSignalFormAutoAriaDisabled attribute
 * - Radio and checkbox exclusion from automatic ARIA
 */
describe('NgxSignalFormAutoAria', () => {
  // These specs render bare controls, so nothing on the page has the error
  // ids. The text matches the end of the logged id, so a missing hint still
  // fails the spec. The warning has its own specs in
  // auto-aria.missing-description.spec.ts.
  beforeEach(() => {
    allowConsole('warn', '-error ');
  });

  /**
   * Mock control state signal for testing.
   * Mimics the structure of a Signal Forms control.
   */
  // Patch: createMockControl returns a signal that returns a function (signal) returning the field state object
  const createMockControl = (
    invalid = false,
    touched = false,
    errors: unknown[] = [],
    required = false,
  ) => {
    const fieldState = {
      invalid: signal(invalid),
      touched: signal(touched),
      errors: signal(errors),
      valid: signal(!invalid),
      dirty: signal(touched),
      value: signal(''),
      required: signal(required),
      focusBoundControl: vi.fn(),
    };
    // Control signal returns a function (signal) that returns the field state object
    return signal(() => fieldState);
  };

  describe('Initialization and Field Name Resolution', () => {
    it('should initialize with id attribute as field name', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl();
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('false');
    });

    it('should initialize with name attribute as field name', async () => {
      @Component({
        template: '<input name="username" [formField]="usernameControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        usernameControl = createMockControl();
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('false');
    });

    it('should work with textarea elements', async () => {
      @Component({
        template: '<textarea id="bio" [formField]="bioControl()"></textarea>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        bioControl = createMockControl();
      }

      const { container } = await render(TestComponent);

      const textarea = container.querySelector('textarea');
      expect(textarea?.getAttribute('aria-invalid')).toBe('false');
    });

    it('should work with select elements', async () => {
      @Component({
        template: `
          <select id="country" [formField]="countryControl()">
            <option value="us">USA</option>
          </select>
        `,
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        countryControl = createMockControl();
      }

      const { container } = await render(TestComponent);

      const select = container.querySelector('select');
      expect(select?.getAttribute('aria-invalid')).toBe('false');
    });

    it('should NOT apply to radio inputs (excluded by selector)', async () => {
      @Component({
        template:
          '<input type="radio" id="option1" [formField]="optionControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        optionControl = createMockControl();
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      // Directive should not apply, so no aria-invalid attribute
      expect(input?.hasAttribute('aria-invalid')).toBe(false);
    });

    it('should NOT apply to checkbox inputs (excluded by selector)', async () => {
      @Component({
        template:
          '<input type="checkbox" id="agree" [formField]="agreeControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        agreeControl = createMockControl();
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.hasAttribute('aria-invalid')).toBe(false);
    });

    it('should apply to checkbox switches with role="switch"', async () => {
      @Component({
        template:
          '<input type="checkbox" role="switch" id="emailUpdates" [formField]="switchControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        switchControl = createMockControl(true, true, [
          { kind: 'required', message: 'Switch is required' },
        ]);
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('true');
      expect(input?.getAttribute('aria-describedby')).toBe(
        'emailUpdates-error',
      );
    });

    it('should resolve aria-describedby after a dynamically bound switch id is rendered', async () => {
      @Component({
        template:
          '<input type="checkbox" role="switch" [id]="fieldId" [formField]="switchControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        readonly fieldId = 'emailUpdates';

        switchControl = createMockControl(true, true, [
          { kind: 'required', message: 'Switch is required' },
        ]);
      }

      const { container } = await render(TestComponent);

      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('true');
      expect(input?.getAttribute('aria-describedby')).toBe(
        'emailUpdates-error',
      );
    });

    it('should apply explicit switch semantics to checkbox inputs without role="switch"', async () => {
      @Component({
        template:
          '<input type="checkbox" id="emailUpdates" ngxSignalFormControl="switch" [formField]="switchControl()" />',
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxSignalFormControl,
        ],
      })
      class TestComponent {
        switchControl = createMockControl(true, true, [
          { kind: 'required', message: 'Switch is required' },
        ]);
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('true');
      expect(input?.getAttribute('aria-describedby')).toBe(
        'emailUpdates-error',
      );
    });

    it('should preserve consumer-owned aria attributes in manual semantics mode', async () => {
      @Component({
        template:
          '<input type="checkbox" id="emailUpdates" aria-describedby="emailUpdates-hint" aria-invalid="mixed" aria-required="true" ngxSignalFormControl="switch" ngxSignalFormControlAria="manual" [formField]="switchControl()" />',
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxSignalFormControl,
        ],
      })
      class TestComponent {
        switchControl = createMockControl(true, true, [
          { kind: 'required', message: 'Switch is required' },
        ]);
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-describedby')).toBe('emailUpdates-hint');
      expect(input?.getAttribute('aria-invalid')).toBe('mixed');
      expect(input?.getAttribute('aria-required')).toBe('true');
    });

    it('should preserve dynamically updated aria attributes in manual semantics mode', async () => {
      @Component({
        template:
          '<input type="checkbox" id="emailUpdates" [attr.aria-describedby]="describedBy()" [attr.aria-invalid]="ariaInvalid()" [attr.aria-required]="ariaRequired()" ngxSignalFormControl="switch" ngxSignalFormControlAria="manual" [formField]="switchControl()" />',
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxSignalFormControl,
        ],
      })
      class TestComponent {
        readonly describedBy = signal('emailUpdates-hint');
        readonly ariaInvalid = signal('mixed');
        readonly ariaRequired = signal('true');

        switchControl = createMockControl(true, true, [
          { kind: 'required', message: 'Switch is required' },
        ]);
      }

      const { container, fixture } = await render(TestComponent);

      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-describedby')).toBe('emailUpdates-hint');
      expect(input?.getAttribute('aria-invalid')).toBe('mixed');
      expect(input?.getAttribute('aria-required')).toBe('true');

      fixture.componentInstance.describedBy.set('emailUpdates-details');
      fixture.componentInstance.ariaInvalid.set('false');
      fixture.componentInstance.ariaRequired.set('false');
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(input?.getAttribute('aria-describedby')).toBe(
        'emailUpdates-details',
      );
      expect(input?.getAttribute('aria-invalid')).toBe('false');
      expect(input?.getAttribute('aria-required')).toBe('false');
    });

    it('should clear toolkit-written aria-invalid/aria-required when switching from auto to manual mode', async () => {
      @Component({
        template:
          '<input type="checkbox" role="switch" id="emailUpdates" ngxSignalFormControl="switch" [ngxSignalFormControlAria]="ariaMode()" [formField]="switchControl()" />',
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxSignalFormControl,
        ],
      })
      class TestComponent {
        readonly ariaMode = signal<'auto' | 'manual' | null>(null);
        switchControl = signal(() => ({
          invalid: signal(true),
          touched: signal(true),
          errors: signal([{ kind: 'required', message: 'Switch is required' }]),
          valid: signal(false),
          dirty: signal(true),
          value: signal(''),
          required: signal(true),
          focusBoundControl: vi.fn(),
        }));
      }

      const { container, fixture } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');
      // Auto mode: toolkit writes aria-invalid/aria-required unconditionally.
      expect(input?.getAttribute('aria-invalid')).toBe('true');
      expect(input?.getAttribute('aria-required')).toBe('true');

      fixture.componentInstance.ariaMode.set('manual');
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      // Ownership transferred to the consumer, who hasn't written anything
      // yet — the stale toolkit-written values must not linger.
      expect(input?.hasAttribute('aria-invalid')).toBe(false);
      expect(input?.hasAttribute('aria-required')).toBe(false);
    });

    it('should apply switch ARIA when both role="switch" and ngxSignalFormControl="switch" are present', async () => {
      @Component({
        template:
          '<input type="checkbox" role="switch" id="emailUpdates" ngxSignalFormControl="switch" [formField]="switchControl()" />',
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxSignalFormControl,
        ],
      })
      class TestComponent {
        switchControl = createMockControl(true, true, [
          { kind: 'required', message: 'Switch is required' },
        ]);
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('true');
      expect(input?.getAttribute('aria-describedby')).toBe(
        'emailUpdates-error',
      );
    });

    it('should NOT apply when ngxSignalFormAutoAriaDisabled is present', async () => {
      @Component({
        template:
          '<input id="custom" [formField]="customControl()" ngxSignalFormAutoAriaDisabled />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        customControl = createMockControl();
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.hasAttribute('aria-invalid')).toBe(false);
    });
  });

  describe('ARIA Required role gating (issue #300)', () => {
    /**
     * `NgxSignalFormAutoAria`'s generic selector also matches
     * `NgxFormFieldWrapper`'s host when a multi-control cluster binds
     * `[formField]` directly on the wrapper — the real-world path that
     * surfaced issue #300. These fixtures use a bare `<div>` instead of the
     * full wrapper component to keep this a directive-level unit test.
     */
    it('does NOT set aria-required on a host with role="group"', async () => {
      @Component({
        template:
          '<div role="group" id="cluster" [formField]="clusterControl()"></div>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('[role="group"]');
      expect(group?.hasAttribute('aria-required')).toBe(false);
    });

    it('does NOT set aria-required on a host with role="button"', async () => {
      @Component({
        template:
          '<div role="button" id="select" [formField]="selectControl()"></div>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        selectControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Selection is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const button = container.querySelector('[role="button"]');
      expect(button?.hasAttribute('aria-required')).toBe(false);
    });

    it('does NOT set aria-required on a native button', async () => {
      @Component({
        template:
          '<button type="button" id="select" [formField]="selectControl()"></button>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        selectControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Selection is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const button = container.querySelector('button');
      expect(button?.hasAttribute('aria-required')).toBe(false);
    });

    it('sets aria-required="true" on a button with role="combobox"', async () => {
      @Component({
        template:
          '<button type="button" role="combobox" id="select" [formField]="selectControl()"></button>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        selectControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Selection is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const combobox = container.querySelector('[role="combobox"]');
      expect(combobox?.getAttribute('aria-required')).toBe('true');
    });

    it('still sets aria-required="true" on a host with role="radiogroup"', async () => {
      @Component({
        template:
          '<div role="radiogroup" id="cluster" [formField]="clusterControl()"></div>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('[role="radiogroup"]');
      expect(group?.getAttribute('aria-required')).toBe('true');
    });

    it('writes managed ARIA onto an inner combobox instead of the FormValueControl host, naming the field from the host id', async () => {
      // Autocomplete hosts bind [formField] on a custom element while Angular
      // Aria Combobox puts role="combobox" on the inner input. AT follows the
      // combobox, so aria-required / aria-invalid / aria-describedby must
      // land there — not on a host with no widget role. The field *name*
      // still comes from the host id: a sibling
      // `<ngx-form-field-error fieldName="framework-host">` and auto-ARIA
      // must agree on the same generated id, and the inner combobox's `id`
      // is never rendered by anything else that would need to match it.
      @Component({
        template: `
          <div id="framework-host" [formField]="frameworkControl()">
            <input id="framework" role="combobox" />
          </div>
        `,
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        frameworkControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Select a framework' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const host = container.querySelector('#framework-host');
      const combobox = container.querySelector('#framework');

      expect(combobox).toHaveAttribute('aria-required', 'true');
      expect(combobox).toHaveAttribute('aria-invalid', 'true');
      expect(combobox).toHaveAttribute(
        'aria-describedby',
        'framework-host-error',
      );
      expect(host).not.toHaveAttribute('aria-required');
      expect(host).not.toHaveAttribute('aria-invalid');
      expect(host).not.toHaveAttribute('aria-describedby');
    });

    it('writes nothing to the DOM on a render that changes no ARIA value', async () => {
      const control = createMockControl(
        true,
        true,
        [{ kind: 'required', message: 'Required' }],
        true,
      );

      const unrelated = signal(0);

      @Component({
        template:
          '<input id="email" [formField]="control()" /><p>{{ unrelated() }}</p>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        readonly control = control;
        readonly unrelated = unrelated;
      }

      const { container, fixture } = await render(TestComponent);
      await fixture.whenStable();
      const input = container.querySelector('input');
      if (!input) throw new Error('Expected the input to render');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('aria-required', 'true');
      expect(input).toHaveAttribute('aria-describedby', 'email-error');

      const observer = new MutationObserver(() => undefined);
      observer.observe(input, { attributes: true });
      unrelated.set(1);
      TestBed.inject(ApplicationRef).tick();
      expect(container.querySelector('p')).toHaveTextContent('1');
      expect(observer.takeRecords()).toEqual([]);

      // A changed value is still written, and only that attribute changes.
      control()().required.set(false);
      unrelated.set(2);
      TestBed.inject(ApplicationRef).tick();
      expect(
        observer.takeRecords().map(({ attributeName }) => attributeName),
      ).toEqual(['aria-required']);
      expect(input).not.toHaveAttribute('aria-required');
      observer.disconnect();
    });

    it('restores a managed attribute that other code removed', async () => {
      const control = createMockControl(true, true, [
        { kind: 'required', message: 'Required' },
      ]);

      const unrelated = signal(0);

      @Component({
        template:
          '<input id="email" [formField]="control()" /><p>{{ unrelated() }}</p>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        readonly control = control;
        readonly unrelated = unrelated;
      }

      const { container, fixture } = await render(TestComponent);
      await fixture.whenStable();
      const input = container.querySelector('input');
      input?.removeAttribute('aria-invalid');
      unrelated.set(1);
      TestBed.inject(ApplicationRef).tick();

      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('preserves a host-authored aria-describedby on the relocated inner combobox and warns once in dev mode', async () => {
      // The host may carry its own author-written aria-describedby (a
      // description that has nothing to do with the toolkit's managed
      // error/warning/hint ids). Relocating managed attributes to the inner
      // combobox must not silently drop that id — it has to survive on the
      // target, and the relocation should be flagged once via a dev-mode
      // console.warn so authors notice the id moved.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      @Component({
        template: `
          <div
            id="framework-host"
            aria-describedby="framework-host-help"
            [formField]="frameworkControl()"
          >
            <input id="framework" role="combobox" />
          </div>
          <p id="framework-host-error">Select a framework</p>
        `,
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        frameworkControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Select a framework' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const host = container.querySelector('#framework-host');
      const combobox = container.querySelector('#framework');

      expect(combobox?.getAttribute('aria-describedby')).toContain(
        'framework-host-help',
      );
      expect(combobox?.getAttribute('aria-describedby')).toContain(
        'framework-host-error',
      );
      expect(host).not.toHaveAttribute('aria-describedby');
      expect(warnSpy).toHaveBeenCalledTimes(1);

      warnSpy.mockRestore();
    });

    it('falls back to the inner combobox id when the FormValueControl host has no id of its own', async () => {
      // Regression test for PR #446: some field-shaped custom controls (e.g.
      // the demo-primeng PrimeSelectControlComponent shim) never put an `id`
      // on their own `[formField]` host — the shim derives its field name
      // independently through injected wrapper context instead, and only the
      // *relocated* combobox descendant carries an id. Preferring the host
      // id (issue #436) must not regress to `null` when the host simply has
      // no id at all; it has to fall back to the target's, matching the
      // pre-#436 behavior for this shape.
      @Component({
        template: `
          <div [formField]="roleControl()">
            <span id="role" role="combobox"></span>
          </div>
        `,
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        roleControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Role is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const combobox = container.querySelector('#role');

      expect(combobox).toHaveAttribute('aria-required', 'true');
      expect(combobox).toHaveAttribute('aria-invalid', 'true');
      expect(combobox).toHaveAttribute('aria-describedby', 'role-error');
    });

    it('does not set aria-required on a required host with no role, and warns once in dev mode', async () => {
      // Regression test for #496: the generic role (a role-less custom host)
      // does not support `aria-required` per WAI-ARIA 1.2, so AT would ignore
      // it. Suppress the attribute and tell the author once, instead of
      // silently writing ARIA screen readers cannot use.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      @Component({
        template:
          '<div id="cluster" [formField]="clusterControl()"></div><p id="cluster-error">Field is required</p>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('#cluster');
      expect(group).not.toHaveAttribute('aria-required');
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0]?.[0]).toContain('no role');

      warnSpy.mockRestore();
    });

    it('still warns when the only descendant role is decorative (role="img")', async () => {
      // A decorative descendant (an icon, a status region) is not the
      // host's own control. The missing-role warning must still fire —
      // only a descendant whose role supports `aria-required` (or a native
      // form control) counts as "this host is a container, not a control".
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      @Component({
        template:
          '<div id="cluster" [formField]="clusterControl()"><span role="img" aria-label="Warning"></span></div><p id="cluster-error">Field is required</p>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('#cluster');
      expect(group).not.toHaveAttribute('aria-required');
      expect(warnSpy).toHaveBeenCalledTimes(1);

      warnSpy.mockRestore();
    });

    it('still sets aria-required="true" on a host with role="combobox"', async () => {
      // Acceptance criterion from #496: a custom host that opts into a role
      // supporting `aria-required` keeps getting the attribute.
      @Component({
        template:
          '<div id="cluster" role="combobox" [formField]="clusterControl()"></div>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('#cluster');
      expect(group?.getAttribute('aria-required')).toBe('true');
    });

    it('treats role="Combobox" as case-insensitive and keeps aria-required', async () => {
      // Browsers match ARIA role tokens case-insensitively, so a role
      // authored with different casing must resolve the same way as its
      // lowercase form.
      @Component({
        template:
          '<div id="cluster" role="Combobox" [formField]="clusterControl()"></div>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('#cluster');
      expect(group?.getAttribute('aria-required')).toBe('true');
    });

    it('resolves a space-separated role fallback list by its first token (supported first)', async () => {
      // WAI-ARIA allows a space-separated list of fallback roles; only the
      // first token is the element's role.
      @Component({
        template:
          '<div id="cluster" role="combobox listbox" [formField]="clusterControl()"></div>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('#cluster');
      expect(group?.getAttribute('aria-required')).toBe('true');
    });

    it('resolves a space-separated role fallback list by its first token (unsupported first)', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      @Component({
        template:
          '<div id="cluster" role="slider textbox" [formField]="clusterControl()"></div><p id="cluster-error">Field is required</p>',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        clusterControl = createMockControl(
          true,
          true,
          [{ kind: 'required', message: 'Field is required' }],
          true,
        );
      }

      const { container } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const group = container.querySelector('#cluster');
      // `slider` wins as the first token and does not support
      // `aria-required` — `textbox` further down the list never applies.
      // The host has an explicit (unsupported) role, so the "add a role"
      // warning does not fire either; that warning is only for a host with
      // no role at all.
      expect(group).not.toHaveAttribute('aria-required');
      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });
  });

  describe('ARIA Invalid Attribute', () => {
    it('should set aria-invalid to "false" when control is valid', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl(false, true); // valid, touched
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('false');
    });

    it('should set aria-invalid to "true" when control is invalid and touched', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl(true, true, [
          { kind: 'required', message: 'Required' },
        ]); // invalid, touched, with error
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('true');
    });

    it('should set aria-invalid to "false" when control is invalid but not touched', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl(true, false); // invalid, not touched
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('false');
    });

    it('should reactively update aria-invalid when control state changes', async () => {
      const mockControl = createMockControl(false, false);

      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = mockControl;
      }

      const { container, fixture } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-invalid')).toBe('false');

      // Update control state: make it invalid and touched with error
      mockControl.update(() => () => ({
        invalid: signal(true),
        touched: signal(true),
        errors: signal([{ kind: 'required', message: 'Required' }]),
        valid: signal(false),
        dirty: signal(true),
        value: signal(''),
        required: signal(false),
        focusBoundControl: vi.fn(),
      }));
      fixture.detectChanges();

      expect(input?.getAttribute('aria-invalid')).toBe('true');
    });
  });

  describe('ARIA DescribedBy Attribute', () => {
    it('should NOT set aria-describedby when control is valid', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl(false, true); // valid, touched
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('should set aria-describedby when control is invalid and touched', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl(true, true, [
          { kind: 'required', message: 'Required' },
        ]); // invalid, touched, with error
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-describedby')).toBe('email-error');
    });

    it('should include hint ID when hint is present', async () => {
      @Component({
        template: `
          <ngx-form-field-wrapper>
            <input id="email" [formField]="emailControl()" />
            <ngx-form-field-hint id="email-hint">
              Help text
            </ngx-form-field-hint>
          </ngx-form-field-wrapper>
        `,
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxFormFieldHint,
          TestHintRegistryHostComponent,
        ],
      })
      class TestComponent {
        emailControl = createMockControl(false, true); // valid, touched
      }

      const { container } = await render(TestComponent);

      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-describedby')).toBe('email-hint');
    });

    it('should include a property-bound hint id, and follow it when it changes', async () => {
      @Component({
        template: `
          <ngx-form-field-wrapper>
            <input id="email" [formField]="emailControl()" />
            <ngx-form-field-hint [id]="hintId()">
              Help text
            </ngx-form-field-hint>
          </ngx-form-field-wrapper>
        `,
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxFormFieldHint,
          TestHintRegistryHostComponent,
        ],
      })
      class TestComponent {
        emailControl = createMockControl(false, true); // valid, touched
        hintId = signal('email-hint-bound');
      }

      const { container, fixture } = await render(TestComponent);

      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-describedby')).toBe('email-hint-bound');

      fixture.componentInstance.hintId.set('email-hint-changed');
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(input?.getAttribute('aria-describedby')).toBe(
        'email-hint-changed',
      );
    });

    it('should combine hint and error IDs when invalid', async () => {
      @Component({
        template: `
          <ngx-form-field-wrapper>
            <input id="email" [formField]="emailControl()" />
            <ngx-form-field-hint id="email-hint">
              Help text
            </ngx-form-field-hint>
          </ngx-form-field-wrapper>
        `,
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxFormFieldHint,
          TestHintRegistryHostComponent,
        ],
      })
      class TestComponent {
        emailControl = createMockControl(true, true, [
          { kind: 'required', message: 'Required' },
        ]);
      }

      const { container } = await render(TestComponent);

      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-describedby')).toBe(
        'email-hint email-error',
      );
    });

    it('should NOT set aria-describedby when control is invalid but not touched', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl(true, false); // invalid, not touched
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('should use correct error ID format for nested field paths', async () => {
      @Component({
        template: '<input id="address.city" [formField]="cityControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        cityControl = createMockControl(true, true, [
          { kind: 'required', message: 'Required' },
        ]); // invalid, touched, with error
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      // generateErrorId currently uses dot notation
      expect(input?.getAttribute('aria-describedby')).toBe(
        'address.city-error',
      );
    });

    it('should reactively update aria-describedby when control state changes', async () => {
      const mockControl = createMockControl(false, false);

      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = mockControl;
      }

      const { container, fixture } = await render(TestComponent);

      const input = container.querySelector('input');
      expect(input?.hasAttribute('aria-describedby')).toBe(false);

      // Update control state: make it invalid and touched with blocking error
      mockControl.update(() => () => ({
        invalid: signal(true),
        touched: signal(true),
        errors: signal([{ kind: 'required', message: 'Email is required' }]),
        valid: signal(false),
        dirty: signal(true),
        value: signal(''),
        required: signal(false),
        focusBoundControl: vi.fn(),
      }));
      fixture.detectChanges();

      expect(input?.getAttribute('aria-describedby')).toBe('email-error');

      // Update control state: make it valid again
      mockControl.update(() => () => ({
        invalid: signal(false),
        touched: signal(true),
        errors: signal([]),
        valid: signal(true),
        dirty: signal(true),
        value: signal(''),
        required: signal(false),
        focusBoundControl: vi.fn(),
      }));
      fixture.detectChanges();

      expect(input?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('should replace stale managed ids when the control id changes', async () => {
      @Component({
        template: '<input [id]="fieldId()" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        readonly fieldId = signal('email');

        emailControl = createMockControl(true, true, [
          { kind: 'required', message: 'Email is required' },
        ]);
      }

      const { container, fixture } = await render(TestComponent);

      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');
      expect(input?.getAttribute('aria-describedby')).toBe('email-error');

      fixture.componentInstance.fieldId.set('contactEmail');
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(input?.getAttribute('aria-describedby')).toBe(
        'contactEmail-error',
      );
    });

    it('omits the warning id when both a blocking error and a warn:* error are present (mutual exclusion)', async () => {
      // Regression test: `#resolveManagedDescribedByIds` used to compute the
      // warning id independently of the blocking-error id, diverging from
      // `createAriaDescribedBySignal`'s DOM-writing mutual exclusion (a
      // blocking error suppresses the warning id because the default
      // `NgxFormFieldError` renderer never mounts the `${fieldName}-warning`
      // live region while a blocking error is also visible).
      @Component({
        template:
          '<input id="email" [formField]="emailControl()" [ngxSignalFormControlAria]="ariaMode()" />',
        imports: [
          MockFormFieldDirective,
          NgxSignalFormAutoAria,
          NgxSignalFormControl,
        ],
      })
      class TestComponent {
        readonly ariaMode = signal<'auto' | 'manual' | null>(null);
        emailControl = createMockControl(true, true, [
          { kind: 'required', message: 'Email is required' },
          { kind: 'warn:weak-format', message: 'Consider a business email' },
        ]);
      }

      const { container, fixture } = await render(TestComponent);
      await TestBed.inject(ApplicationRef).whenStable();

      const input = container.querySelector('input');

      // Auto mode: only the error id is composed, never the warning id.
      expect(input?.getAttribute('aria-describedby')).toBe('email-error');

      // Auto → manual: same "clean slate" transition as aria-invalid /
      // aria-required — the stale toolkit-written managed id is cleared
      // rather than adopted as the new manual-mode value. The key
      // regression-relevant assertion is what it does NOT contain: no
      // `email-warning` id ever leaks in, even transiently.
      fixture.componentInstance.ariaMode.set('manual');
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(input?.hasAttribute('aria-describedby')).toBe(false);

      // Manual → auto: ownership returns to the toolkit, which recomputes
      // from scratch. The result must be identical to the original auto-mode
      // value — no accumulated duplicates, no stray warning id.
      fixture.componentInstance.ariaMode.set('auto');
      fixture.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();

      expect(input?.getAttribute('aria-describedby')).toBe('email-error');
    });
  });

  describe('Edge Cases', () => {
    it('should handle null control gracefully', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = signal(null);
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      // Should not crash, should not set ARIA attributes
      expect(input?.hasAttribute('aria-invalid')).toBe(false);
      expect(input?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('should handle control without field state', async () => {
      @Component({
        template: '<input id="email" [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        // Provide a signal of a function returning a field state object with all required signal properties, set to defaults
        emailControl = signal(() => ({
          invalid: signal(false),
          touched: signal(false),
          errors: signal([]),
          valid: signal(true),
          dirty: signal(false),
          value: signal(''),
          required: signal(false),
          focusBoundControl: vi.fn(),
        }));
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      // Should not crash
      expect(input).toBeTruthy();
    });

    it('should handle element without resolvable field name', async () => {
      @Component({
        template: '<input [formField]="emailControl()" />',
        imports: [MockFormFieldDirective, NgxSignalFormAutoAria],
      })
      class TestComponent {
        emailControl = createMockControl(true, true, [
          { kind: 'required', message: 'Required' },
        ]);
      }

      const { container } = await render(TestComponent);

      const input = container.querySelector('input');
      // Should still apply aria-invalid
      expect(input?.getAttribute('aria-invalid')).toBe('true');
      // But no aria-describedby since field name is null
      expect(input?.hasAttribute('aria-describedby')).toBe(false);
    });
  });
});
