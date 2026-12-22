import { Component, signal, viewChild } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import {
  provideNgxSignalFormControlPresets,
  provideNgxSignalFormControlPresetsForComponent,
} from '../providers/control-semantics.provider';
import {
  DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS,
  NGX_SIGNAL_FORM_CONTROL_PRESETS,
} from '../tokens';
import type { NgxSignalFormControlPresetRegistry } from '../types';
import { NgxSignalFormControl } from './control-semantics';

describe('NgxSignalFormControl', () => {
  describe('String kind input', () => {
    it('should write data attributes for a valid kind', async () => {
      @Component({
        template:
          '<div data-testid="host" ngxSignalFormControl="switch"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control')).toBe('');
      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBe(
        'switch',
      );
    });

    it('should resolve layout from preset when not overridden', async () => {
      @Component({
        template:
          '<div data-testid="host" ngxSignalFormControl="switch"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'inline-control',
      );
      expect(host.getAttribute('data-ngx-signal-form-control-aria-mode')).toBe(
        'auto',
      );
    });

    it('should treat invalid kind string as no semantics', async () => {
      @Component({
        template:
          '<div data-testid="host" ngxSignalFormControl="unknown"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control')).toBeNull();
      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBeNull();
    });

    it('should treat empty string as no semantics', async () => {
      @Component({
        template: '<div data-testid="host" ngxSignalFormControl=""></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control')).toBeNull();
    });
  });

  describe('Object input', () => {
    it('should accept a full semantics object', async () => {
      @Component({
        template:
          '<div data-testid="host" [ngxSignalFormControl]="semantics"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {
        semantics = {
          kind: 'composite' as const,
          layout: 'stacked' as const,
          ariaMode: 'manual' as const,
        };
      }

      await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBe(
        'composite',
      );
      expect(host.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'stacked',
      );
      expect(host.getAttribute('data-ngx-signal-form-control-aria-mode')).toBe(
        'manual',
      );
    });

    it('should accept a partial semantics object', async () => {
      @Component({
        template:
          '<div data-testid="host" [ngxSignalFormControl]="semantics"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {
        semantics = { kind: 'slider' as const };
      }

      await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBe(
        'slider',
      );
      // Layout falls back to preset default for slider
      expect(host.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'stacked',
      );
    });
  });

  describe('Override inputs', () => {
    it('should prefer layoutOverride over object and preset', async () => {
      @Component({
        template: `<div
          data-testid="host"
          ngxSignalFormControl="switch"
          ngxSignalFormControlLayout="stacked"
        ></div>`,
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      // Switch preset default is "inline-control", but override wins
      expect(host.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'stacked',
      );
    });

    it('should prefer ariaModeOverride over object and preset', async () => {
      @Component({
        template: `<div
          data-testid="host"
          ngxSignalFormControl="slider"
          ngxSignalFormControlAria="manual"
        ></div>`,
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      // Slider preset default is "auto", but override wins
      expect(host.getAttribute('data-ngx-signal-form-control-aria-mode')).toBe(
        'manual',
      );
    });
  });

  describe('Override inputs next to an object value', () => {
    it('prefers layoutOverride over the object layout', async () => {
      @Component({
        template: `<div
          data-testid="host"
          [ngxSignalFormControl]="{ kind: 'switch', layout: 'group' }"
          ngxSignalFormControlLayout="stacked"
        ></div>`,
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);

      expect(
        screen
          .getByTestId('host')
          .getAttribute('data-ngx-signal-form-control-layout'),
      ).toBe('stacked');
    });

    it('prefers ariaModeOverride over the object ariaMode', async () => {
      @Component({
        template: `<div
          data-testid="host"
          [ngxSignalFormControl]="{ kind: 'slider', ariaMode: 'auto' }"
          ngxSignalFormControlAria="manual"
        ></div>`,
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);

      expect(
        screen
          .getByTestId('host')
          .getAttribute('data-ngx-signal-form-control-aria-mode'),
      ).toBe('manual');
    });

    it('prefers the object layout over the preset when no override is set', async () => {
      @Component({
        template: `<div
          data-testid="host"
          [ngxSignalFormControl]="{ kind: 'switch', layout: 'group' }"
        ></div>`,
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);

      expect(
        screen
          .getByTestId('host')
          .getAttribute('data-ngx-signal-form-control-layout'),
      ).toBe('group');
    });
  });

  describe('Custom presets', () => {
    it('should use custom presets when provided', async () => {
      const customPresets: NgxSignalFormControlPresetRegistry = {
        ...DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS,
        slider: { layout: 'custom', ariaMode: 'manual' },
      };

      @Component({
        template:
          '<div data-testid="host" ngxSignalFormControl="slider"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent, {
        providers: [
          {
            provide: NGX_SIGNAL_FORM_CONTROL_PRESETS,
            useValue: customPresets,
          },
        ],
      });
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'custom',
      );
      expect(host.getAttribute('data-ngx-signal-form-control-aria-mode')).toBe(
        'manual',
      );
    });
  });

  describe('Component-scoped preset overrides', () => {
    it('renders different layout/aria-mode attributes for a child that provides a component-scoped override vs a parent at default', async () => {
      @Component({
        selector: 'app-child-host',
        template:
          '<div data-testid="child" ngxSignalFormControl="slider"></div>',
        imports: [NgxSignalFormControl],
        providers: [
          provideNgxSignalFormControlPresetsForComponent({
            slider: { layout: 'custom', ariaMode: 'manual' },
          }),
        ],
      })
      class ChildHostComponent {}

      @Component({
        template: `
          <div data-testid="parent" ngxSignalFormControl="slider"></div>
          <app-child-host />
        `,
        imports: [NgxSignalFormControl, ChildHostComponent],
      })
      class ParentComponent {}

      await render(ParentComponent);
      const parent = screen.getByTestId('parent');
      const child = screen.getByTestId('child');

      // Parent observes the application default for slider...
      expect(parent.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS.slider.layout,
      );
      expect(
        parent.getAttribute('data-ngx-signal-form-control-aria-mode'),
      ).toBe(DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS.slider.ariaMode);

      // ...while the child observes its component-scoped override end-to-end.
      expect(child.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'custom',
      );
      expect(child.getAttribute('data-ngx-signal-form-control-aria-mode')).toBe(
        'manual',
      );
    });
  });

  describe('Component-scoped override over root presets', () => {
    it('lets a component-scoped preset win over the root presets', async () => {
      @Component({
        selector: 'app-scoped-host',
        template:
          '<div data-testid="scoped" ngxSignalFormControl="slider"></div>',
        imports: [NgxSignalFormControl],
        providers: [
          provideNgxSignalFormControlPresetsForComponent({
            slider: { layout: 'group' },
          }),
        ],
      })
      class ScopedHostComponent {}

      @Component({
        template: `
          <div data-testid="root" ngxSignalFormControl="slider"></div>
          <app-scoped-host />
        `,
        imports: [NgxSignalFormControl, ScopedHostComponent],
      })
      class ParentComponent {}

      await render(ParentComponent, {
        providers: [
          provideNgxSignalFormControlPresets({
            slider: { layout: 'custom', ariaMode: 'manual' },
          }),
        ],
      });

      const root = screen.getByTestId('root');
      const scoped = screen.getByTestId('scoped');

      // The root override reaches a control outside the scoped component.
      expect(root.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'custom',
      );
      // The scoped override wins for layout and inherits the rest from root.
      expect(scoped.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'group',
      );
      expect(
        scoped.getAttribute('data-ngx-signal-form-control-aria-mode'),
      ).toBe('manual');
    });
  });

  describe('Dynamic changes', () => {
    it('should update data attributes when kind input changes', async () => {
      @Component({
        template:
          '<div data-testid="host" [ngxSignalFormControl]="kind()"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {
        readonly kind = signal('switch');
      }

      const { fixture } = await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBe(
        'switch',
      );
      expect(host.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'inline-control',
      );

      fixture.componentInstance.kind.set('slider');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBe(
        'slider',
      );
      expect(host.getAttribute('data-ngx-signal-form-control-layout')).toBe(
        'stacked',
      );
    });

    it('should clear data attributes when kind becomes invalid', async () => {
      @Component({
        template:
          '<div data-testid="host" [ngxSignalFormControl]="kind()"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {
        readonly kind = signal('switch');
      }

      const { fixture } = await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.hasAttribute('data-ngx-signal-form-control')).toBe(true);

      fixture.componentInstance.kind.set('unknown-invalid');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(host.hasAttribute('data-ngx-signal-form-control')).toBe(false);
      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBeNull();
    });
  });

  describe('hasSemantics', () => {
    it('should emit data-ngx-signal-form-control marker when semantics present', async () => {
      @Component({
        template:
          '<div data-testid="host" ngxSignalFormControl="input-like"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      expect(host.hasAttribute('data-ngx-signal-form-control')).toBe(true);
    });

    it('should emit marker when only layout override without kind', async () => {
      @Component({
        template:
          '<div data-testid="host" ngxSignalFormControlLayout="stacked"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {}

      await render(TestComponent);
      const host = screen.getByTestId('host');

      // Layout override alone makes hasSemantics true
      expect(host.hasAttribute('data-ngx-signal-form-control')).toBe(true);
      expect(host.getAttribute('data-ngx-signal-form-control-kind')).toBeNull();
    });
  });

  describe('elementRef exposure', () => {
    it("should expose the directive's host element so parents can locate the bound control via contentChildren", async () => {
      @Component({
        template: '<div data-testid="host" ngxSignalFormControl="text"></div>',
        imports: [NgxSignalFormControl],
      })
      class TestComponent {
        readonly directive = viewChild.required(NgxSignalFormControl);
      }

      const { fixture } = await render(TestComponent);
      const host = screen.getByTestId('host');
      const directive = fixture.componentInstance.directive();

      expect(directive.elementRef.nativeElement).toBe(host);
    });
  });
});
