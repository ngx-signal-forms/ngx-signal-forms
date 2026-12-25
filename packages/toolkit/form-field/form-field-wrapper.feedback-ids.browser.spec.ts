import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, schema, validate } from '@angular/forms/signals';
import { NgxSignalFormToolkit, warningError } from '@ngx-signal-forms/toolkit';
import {
  NgxFormFieldCharacterCount,
  NgxFormFieldHint,
} from '@ngx-signal-forms/toolkit/assistive';
import { render } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../testing/a11y-internal';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import { requireElement } from '../core/utilities/testing/require-element';

/**
 * #760: the computed accessible description of a wrapped control with an
 * authored description, two hints, a character count and changing feedback.
 * Order: authored text, hints, the count limit, then the visible error or
 * warning. Each state also passes the WCAG 2.2 AA axe gate.
 */
@Component({
  selector: 'ngx-test-feedback-ids-description',
  imports: [
    FormField,
    NgxSignalFormToolkit,
    NgxFormFieldWrapper,
    NgxFormFieldHint,
    NgxFormFieldCharacterCount,
  ],
  template: `
    <form
      [formRoot]="bioForm"
      ngxSignalForm
      errorStrategy="immediate"
      warningStrategy="immediate"
    >
      <p id="notes">Shown on your public profile.</p>
      <ngx-form-field-wrapper [formField]="bioForm.bio">
        <label for="bio">Bio</label>
        <textarea
          id="bio"
          aria-describedby="notes"
          [formField]="bioForm.bio"
        ></textarea>
        <ngx-form-field-hint>Keep it friendly</ngx-form-field-hint>
        <ngx-form-field-hint>Plain text only</ngx-form-field-hint>
        <ngx-form-field-character-count
          [formField]="bioForm.bio"
          [maxLength]="200"
        />
      </ngx-form-field-wrapper>
    </form>
  `,
})
class DescriptionHost {
  readonly bioForm = form(
    signal({ bio: 'A friendly bio' }),
    schema<{ bio: string }>((path) => {
      validate(path.bio, (ctx) =>
        ctx.value() === ''
          ? { kind: 'required', message: 'Bio is required' }
          : null,
      );
      validate(path.bio, (ctx) =>
        ctx.value().length < 10
          ? warningError('short', 'Add a little more detail')
          : null,
      );
    }),
  );
}

const BASE =
  'Shown on your public profile. Keep it friendly Plain text only Up to 200 characters';

describe('NgxFormFieldWrapper — feedback ids in the accessibility tree (#760)', () => {
  it('describes the control in order as feedback changes', async () => {
    const { container, fixture } = await render(DescriptionHost);
    const appRef = TestBed.inject(ApplicationRef);
    await appRef.whenStable();
    const bio = requireElement(container, '#bio', HTMLTextAreaElement);
    const setBio = async (value: string) => {
      fixture.componentInstance.bioForm.bio().value.set(value);
      await appRef.whenStable();
    };

    expect(bio).toHaveAccessibleDescription(BASE);
    await expectNoA11yViolations(container);

    await setBio('short');
    expect(bio).toHaveAccessibleDescription(
      new RegExp(`^${BASE} .*Add a little more detail$`, 'u'),
    );
    await expectNoA11yViolations(container);

    await setBio('');
    expect(bio).toHaveAccessibleDescription(
      new RegExp(`^${BASE} .*Bio is required$`, 'u'),
    );
    expect(bio).not.toHaveAccessibleDescription(/Add a little more detail/u);
    await expectNoA11yViolations(container);

    await setBio('short');
    expect(bio).toHaveAccessibleDescription(
      new RegExp(`^${BASE} .*Add a little more detail$`, 'u'),
    );
    await expectNoA11yViolations(container);
  });
});
