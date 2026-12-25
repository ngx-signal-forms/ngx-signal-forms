import { Component, input, signal } from '@angular/core';
import {
  NGX_FORM_FIELD_HINT_RENDERER,
  NGX_SIGNAL_FORM_FIELD_CONTEXT,
} from '@ngx-signal-forms/toolkit';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { NgxFormFieldHint } from './hint';

/**
 * Test suite for NgxFormFieldHint.
 *
 * Tests cover:
 * - Content projection functionality
 * - Position attribute binding (left, right, null)
 * - Host attribute presence/absence
 * - Simple text and HTML content projection
 * - Accessibility considerations
 */

describe('NgxFormFieldHint', () => {
  describe('Content projection', () => {
    it('should project simple text content', async () => {
      await render(
        `<ngx-form-field-hint>Enter your email address</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
        },
      );

      expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    });
  });

  describe('Position attribute', () => {
    it('should not have position attribute when position is null (default)', async () => {
      const { container } = await render(
        `<ngx-form-field-hint>Hint text</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).not.toHaveAttribute('position');
    });

    it('should set position attribute to "left"', async () => {
      const { container } = await render(
        `<ngx-form-field-hint [position]="position">Left hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            position: 'left' as const,
          },
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('position', 'left');
    });

    it('should set position attribute to "right"', async () => {
      const { container } = await render(
        `<ngx-form-field-hint [position]="position">Right hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            position: 'right' as const,
          },
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('position', 'right');
    });
  });

  describe('Dynamic position updates', () => {
    it('should update position attribute when input changes', async () => {
      const { container, rerender } = await render<{
        position: 'left' | 'right' | null;
      }>(
        `<ngx-form-field-hint [position]="position">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            position: 'left' as const,
          },
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('position', 'left');

      // Change to right
      await rerender({
        componentProperties: {
          position: 'right' as const,
        },
      });

      expect(hint).toHaveAttribute('position', 'right');

      // Change to null
      await rerender({
        componentProperties: {
          position: null,
        },
      });

      expect(hint).not.toHaveAttribute('position');
    });
  });

  describe('Component structure', () => {
    it('should preserve explicit id attribute', async () => {
      const { container } = await render(
        `<ngx-form-field-hint id="email-hint">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'email-hint');
      expect(hint).toHaveAttribute('data-ngx-signal-form-hint', 'true');
    });

    it('should reflect a property-bound [id] on the resolved id', async () => {
      const { container } = await render(
        `<ngx-form-field-hint [id]="hintId">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            hintId: 'bound-hint-id',
          },
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'bound-hint-id');
      expect(hint).toHaveAttribute('data-ngx-signal-form-hint', 'true');
    });

    it('should update the resolved id when the bound [id] input changes', async () => {
      const { container, rerender } = await render(
        `<ngx-form-field-hint [id]="hintId">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            hintId: 'first-id',
          },
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'first-id');

      await rerender({ componentProperties: { hintId: 'second-id' } });

      expect(hint).toHaveAttribute('id', 'second-id');
    });

    it('should fall back to the generated id when neither a static nor a bound id is present', async () => {
      const { container } = await render(
        `<ngx-form-field-hint>Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint?.getAttribute('id')).toMatch(/^hint-/u);
    });

    it('should prefer the bound [id] over a field-context-derived id', async () => {
      const { container } = await render(
        `<ngx-form-field-hint [id]="hintId">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            hintId: 'bound-over-field',
          },
          providers: [
            {
              provide: NGX_SIGNAL_FORM_FIELD_CONTEXT,
              useValue: { fieldName: signal('email') },
            },
          ],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'bound-over-field');
    });

    it('should prefer a bound [id] over a static id attribute on the same host', async () => {
      const { container } = await render(
        `<ngx-form-field-hint id="static-id" [id]="hintId">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            hintId: 'bound-id',
          },
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'bound-id');
    });

    it('should fall back to the static id attribute when the [id] binding is null', async () => {
      const { container } = await render(
        `<ngx-form-field-hint id="static-fallback-id" [id]="hintId">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: {
            hintId: null,
          },
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'static-fallback-id');
    });

    it('should derive id from field context when provided', async () => {
      const { container } = await render(
        `<ngx-form-field-hint>Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            {
              provide: NGX_SIGNAL_FORM_FIELD_CONTEXT,
              useValue: { fieldName: signal('email') },
            },
          ],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'email-hint');
      expect(hint).toHaveAttribute('data-signal-field', 'email');
    });

    it('should keep the short {fieldName}-hint id at ordinal 0 (single hint of a field)', async () => {
      const { container } = await render(
        `<ngx-form-field-hint>Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            {
              provide: NGX_SIGNAL_FORM_FIELD_CONTEXT,
              useValue: { fieldName: signal('email'), hintOrdinal: () => 0 },
            },
          ],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'email-hint');
    });

    it('should append a unique suffix for a hint at a later ordinal (issue #435)', async () => {
      const { container } = await render(
        `<ngx-form-field-hint>Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            {
              provide: NGX_SIGNAL_FORM_FIELD_CONTEXT,
              useValue: { fieldName: signal('email'), hintOrdinal: () => 1 },
            },
          ],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'email-hint-2');
    });

    it('should leave an explicit id unaffected by hintOrdinal (issue #435)', async () => {
      const { container } = await render(
        `<ngx-form-field-hint id="custom-email-hint">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            {
              provide: NGX_SIGNAL_FORM_FIELD_CONTEXT,
              useValue: { fieldName: signal('email'), hintOrdinal: () => 1 },
            },
          ],
        },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      expect(hint).toHaveAttribute('id', 'custom-email-hint');
    });
  });

  describe('SSR/hydration parity (approximation)', () => {
    /**
     * This repo has no `renderApplication`/`platform-server` SSR harness for
     * the toolkit yet, so these specs approximate hydration parity: they
     * assert the id resolved at first render is already the final, stable
     * id — i.e. a later change-detection pass (standing in for the client
     * picking up server-rendered markup during hydration) never produces a
     * *different* id for the same inputs. A module-scoped `createUniqueId`
     * counter or a value that only "settles" after the first render would
     * fail this and would also mismatch across the server/client boundary.
     */
    it('keeps a generated fallback id stable across change-detection passes', async () => {
      const { container, detectChanges } = await render(
        `<ngx-form-field-hint>Hint</ngx-form-field-hint>`,
        { imports: [NgxFormFieldHint] },
      );

      const hint = container.querySelector('ngx-form-field-hint');
      const firstId = hint?.getAttribute('id');
      expect(firstId).toMatch(/^hint-/u);

      detectChanges();

      expect(hint?.getAttribute('id')).toBe(firstId);
    });
  });

  describe('Renderer dispatch (NGX_FORM_FIELD_HINT_RENDERER)', () => {
    @Component({
      selector: 'stub-hint-renderer',

      template: `
        <div data-testid="stub-hint-renderer">
          <span data-testid="resolved-field-name">{{
            resolvedFieldName() ?? 'null'
          }}</span>
          <span data-testid="resolved-id">{{ resolvedId() }}</span>
          <span data-testid="position">{{ position() ?? 'null' }}</span>
          <div data-testid="projected">
            <ng-content />
          </div>
        </div>
      `,
    })
    class StubHintRenderer {
      readonly resolvedFieldName = input<string | null>(null);
      readonly resolvedId = input.required<string>();
      readonly position = input<'left' | 'right' | null>(null);
    }

    it('keeps the renderer inputs in step when position and id change later', async () => {
      const props: { position: 'left' | 'right' | null; hintId: string } = {
        position: 'left',
        hintId: 'first-id',
      };
      const { rerender } = await render(
        `<ngx-form-field-hint [position]="position" [id]="hintId">Hint copy</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          componentProperties: props,
          providers: [
            {
              provide: NGX_FORM_FIELD_HINT_RENDERER,
              useValue: { component: StubHintRenderer },
            },
          ],
        },
      );

      expect(screen.getByTestId('position').textContent).toBe('left');
      expect(screen.getByTestId('resolved-id').textContent).toBe('first-id');

      await rerender({
        componentProperties: { position: 'right', hintId: 'second-id' },
      });

      expect(screen.getByTestId('position').textContent).toBe('right');
      expect(screen.getByTestId('resolved-id').textContent).toBe('second-id');
    });

    it('forwards projected content into the renderer’s default ng-content slot', async () => {
      const view = await render(
        `<ngx-form-field-hint>Format: 123-456-7890</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            {
              provide: NGX_FORM_FIELD_HINT_RENDERER,
              useValue: { component: StubHintRenderer },
            },
          ],
        },
      );

      view.detectChanges();
      const projected = screen.getByTestId('projected');
      expect(projected.textContent).toContain('Format: 123-456-7890');
    });

    it('passes resolvedFieldName, resolvedId, and position as inputs', async () => {
      await render(
        `<ngx-form-field-hint position="left">Hint copy</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            {
              provide: NGX_SIGNAL_FORM_FIELD_CONTEXT,
              useValue: { fieldName: signal('email') },
            },
            {
              provide: NGX_FORM_FIELD_HINT_RENDERER,
              useValue: { component: StubHintRenderer },
            },
          ],
        },
      );

      expect(screen.getByTestId('resolved-field-name').textContent).toBe(
        'email',
      );
      expect(screen.getByTestId('resolved-id').textContent).toBe('email-hint');
      expect(screen.getByTestId('position').textContent).toBe('left');
    });

    it('preserves the host element’s id and field-name attributes when dispatched', async () => {
      const { container } = await render(
        `<ngx-form-field-hint id="custom-hint">Hint</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            {
              provide: NGX_FORM_FIELD_HINT_RENDERER,
              useValue: { component: StubHintRenderer },
            },
          ],
        },
      );

      const host = container.querySelector('ngx-form-field-hint');
      expect(host).toHaveAttribute('id', 'custom-hint');
      expect(host).toHaveAttribute('data-ngx-signal-form-hint', 'true');
      expect(screen.getByTestId('resolved-id').textContent).toBe('custom-hint');
    });
  });

  describe('Renderer dispatch fallback', () => {
    it('treats an explicitly null renderer the same as none registered', async () => {
      const { container } = await render(
        `<ngx-form-field-hint>Direct projection</ngx-form-field-hint>`,
        {
          imports: [NgxFormFieldHint],
          providers: [
            { provide: NGX_FORM_FIELD_HINT_RENDERER, useValue: null },
          ],
        },
      );

      expect(screen.getByText('Direct projection')).toBeInTheDocument();
      expect(
        container.querySelector('[data-testid="stub-hint-renderer"]'),
      ).toBeNull();
    });
  });
});
