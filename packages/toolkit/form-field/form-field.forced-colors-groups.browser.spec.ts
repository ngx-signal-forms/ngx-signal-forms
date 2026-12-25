import { ApplicationRef, Component, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, required, validate } from '@angular/forms/signals';
import { NgxSignalFormToolkit } from '@ngx-signal-forms/toolkit';
import { render } from '@testing-library/angular';
import { commands } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { finishRunningAnimations } from '../testing/a11y-internal';
import { NgxFormField } from './index';
import { NgxFormFieldset } from './form-fieldset';
import { requireElement } from '../core/utilities/testing/require-element';

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateForcedColors: (
      forcedColors: 'active' | 'none' | null,
    ) => Promise<void>;
  }
}

/**
 * Forced colors flatten background tints, so a group carries its validation
 * state on its border: a solid `Mark` border for errors and a dashed
 * `CanvasText` border for warnings. This covers the two group surfaces, the
 * selection cluster (radio and checkbox groups) and the fieldset. The textual
 * field borders are covered in `form-field-wrapper.a11y.browser.spec.ts`.
 */

/** Resolves a CSS system color keyword to the emulated palette's value. */
const resolveSystemColor = (
  property: 'color' | 'background',
  keyword: string,
) => {
  const probe = document.createElement('div');
  probe.style.cssText = `forced-color-adjust: none; ${property}: ${keyword}`;
  document.body.append(probe);
  const resolved =
    property === 'color'
      ? getComputedStyle(probe).color
      : getComputedStyle(probe).backgroundColor;
  probe.remove();
  return resolved;
};

type GroupState = 'neutral' | 'invalid' | 'warning';

const RADIO_TEMPLATE = `
  <form [formRoot]="testForm" ngxSignalForm errorStrategy="immediate" warningStrategy="immediate">
    <ngx-form-field-wrapper [formField]="testForm.plan" fieldName="plan">
      <span ngxFormFieldLabel>Plan</span>
      <div>
        <label><input type="radio" [formField]="testForm.plan" value="basic" /> Basic</label>
        <label><input type="radio" [formField]="testForm.plan" value="pro" /> Pro</label>
      </div>
    </ngx-form-field-wrapper>
  </form>
`;

function clusterFixture(state: GroupState): Type<unknown> {
  @Component({
    selector: `ngx-test-forced-colors-cluster-${state}`,
    imports: [FormField, NgxSignalFormToolkit, NgxFormField],
    template: RADIO_TEMPLATE,
  })
  class Cluster {
    readonly testForm = form(
      signal({ plan: state === 'neutral' ? 'basic' : '' }),
      (path) => {
        if (state === 'invalid') {
          required(path.plan, { message: 'Plan is required' });
        }
        if (state === 'warning') {
          validate(path.plan, () => ({
            kind: 'warn:plan',
            message: 'Plan is limited',
          }));
        }
      },
    );
  }
  return Cluster;
}

function fieldsetField(state: GroupState) {
  const messages =
    state === 'invalid'
      ? [{ kind: 'required', message: 'Street required' }]
      : state === 'warning'
        ? [{ kind: 'warn:street', message: 'Check the street' }]
        : [];
  return signal({
    invalid: () => state === 'invalid',
    valid: () => state !== 'invalid',
    touched: () => true,
    dirty: () => false,
    pending: () => false,
    errors: () => messages,
    errorSummary: () => messages,
  });
}

describe('forced-colors: active on group surfaces', () => {
  afterEach(async () => {
    await commands.emulateForcedColors(null);
  });

  describe('selection cluster', () => {
    const renderCluster = async (state: GroupState) => {
      const { container } = await render(clusterFixture(state));
      await commands.emulateForcedColors('active');
      expect(window.matchMedia('(forced-colors: active)').matches).toBe(true);
      await TestBed.inject(ApplicationRef).whenStable();
      await finishRunningAnimations();
      return requireElement(
        container,
        '.ngx-signal-form-field-wrapper__content',
      );
    };

    it('draws no border around a valid group', async () => {
      const content = await renderCluster('neutral');
      expect(getComputedStyle(content).borderTopStyle).toBe('none');
    });

    it('draws a solid 2px Mark border around an invalid group', async () => {
      const content = await renderCluster('invalid');
      await expect
        .poll(() => getComputedStyle(content).borderTopStyle)
        .toBe('solid');
      const styles = getComputedStyle(content);
      expect(styles.borderTopWidth).toBe('2px');
      expect(styles.borderTopColor).toBe(resolveSystemColor('color', 'Mark'));
    });

    it('draws a dashed 2px CanvasText border around a group with a warning', async () => {
      const content = await renderCluster('warning');
      await expect
        .poll(() => getComputedStyle(content).borderTopStyle)
        .toBe('dashed');
      const styles = getComputedStyle(content);
      expect(styles.borderTopWidth).toBe('2px');
      expect(styles.borderTopColor).toBe(
        resolveSystemColor('color', 'CanvasText'),
      );
    });
  });

  describe('fieldset', () => {
    const renderFieldset = async (state: GroupState) => {
      const { container } = await render(
        `<ngx-form-fieldset [field]="fieldset" fieldsetId="forced"><div>Content</div></ngx-form-fieldset>`,
        {
          imports: [NgxFormFieldset],
          componentProperties: { fieldset: fieldsetField(state) },
        },
      );
      await commands.emulateForcedColors('active');
      await TestBed.inject(ApplicationRef).whenStable();
      await finishRunningAnimations();
      return requireElement(container, 'ngx-form-fieldset');
    };

    it('draws a solid 2px CanvasText border on the Canvas background', async () => {
      const fieldset = await renderFieldset('neutral');
      await expect
        .poll(() => getComputedStyle(fieldset).borderTopColor)
        .toBe(resolveSystemColor('color', 'CanvasText'));
      const styles = getComputedStyle(fieldset);
      expect(styles.borderTopStyle).toBe('solid');
      expect(styles.borderTopWidth).toBe('2px');
      expect(styles.backgroundColor).toBe(
        resolveSystemColor('background', 'Canvas'),
      );
    });

    it('keeps a solid Mark border while the fieldset is invalid', async () => {
      const fieldset = await renderFieldset('invalid');
      expect(fieldset).toHaveClass('ngx-signal-form-fieldset--invalid');
      await expect
        .poll(() => getComputedStyle(fieldset).borderTopColor)
        .toBe(resolveSystemColor('color', 'Mark'));
      expect(getComputedStyle(fieldset).borderTopStyle).toBe('solid');
    });

    it('draws a dashed CanvasText border while the fieldset has a warning', async () => {
      const fieldset = await renderFieldset('warning');
      expect(fieldset).toHaveClass('ngx-signal-form-fieldset--warning');
      await expect
        .poll(() => getComputedStyle(fieldset).borderTopStyle)
        .toBe('dashed');
      expect(getComputedStyle(fieldset).borderTopColor).toBe(
        resolveSystemColor('color', 'CanvasText'),
      );
    });
  });
});
