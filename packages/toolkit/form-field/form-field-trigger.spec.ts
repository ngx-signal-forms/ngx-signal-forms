import { describe, expect, it } from 'vitest';
import { DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS } from '@ngx-signal-forms/toolkit';
import { readFormFieldWrapperDomSnapshot } from './form-field-dom-snapshot';
import { FormFieldTrigger } from './form-field-trigger';
import { buildWrapperHost, textInput } from './testing/wrapper-testing.fixture';

/**
 * `FormFieldTrigger` marks the focus targets of a textual field and reports
 * whether the owned controls are disabled. The snapshot is read from real
 * DOM, then handed to the trigger the way the wrapper's render hook does.
 */

describe('FormFieldTrigger', () => {
  const snapshot = (host: HTMLElement) =>
    readFormFieldWrapperDomSnapshot(
      host,
      null,
      DEFAULT_NGX_SIGNAL_FORM_CONTROL_PRESETS,
      [],
    );

  it('keeps the identity on the declared host and marks its focusable button', async () => {
    const declared = document.createElement('div');
    declared.id = 'framework';
    declared.setAttribute('data-ngx-signal-form-control', '');
    declared.setAttribute('data-ngx-signal-form-control-kind', 'input-like');
    const button = document.createElement('button');
    declared.append(button);
    const host = buildWrapperHost([declared]);
    const state = snapshot(host);
    let reported = false;
    const marker = new FormFieldTrigger(host, (value) => {
      reported = value;
    });
    const disabled = () => reported;
    marker.update(state, 'standard');
    try {
      expect(state.inputEl).toBe(declared);
      expect(button.getAttribute('data-ngx-field-trigger')).toBe('standard');
      marker.update(state, 'plain');
      expect(button.getAttribute('data-ngx-field-trigger')).toBe('plain');
      declared.setAttribute('aria-disabled', 'true');
      await Promise.resolve();
      expect(disabled()).toBe(true);
      declared.removeAttribute('aria-disabled');
      button.disabled = true;
      await Promise.resolve();
      expect(disabled()).toBe(true);
      button.disabled = false;
      await Promise.resolve();
      expect(disabled()).toBe(false);
    } finally {
      marker.destroy();
    }
    expect(button.hasAttribute('data-ngx-field-trigger')).toBe(false);
  });

  it('disables a checkbox group only when all of its options are disabled', async () => {
    const first = textInput('one');
    const second = textInput('two');
    first.type = second.type = 'checkbox';
    first.disabled = true;
    const host = buildWrapperHost([first, second]);
    let reported = false;
    const marker = new FormFieldTrigger(host, (value) => {
      reported = value;
    });
    marker.update(snapshot(host), 'standard');
    try {
      expect(reported).toBe(false);
      second.disabled = true;
      await Promise.resolve();
      expect(reported).toBe(true);
    } finally {
      marker.destroy();
    }
  });
});
