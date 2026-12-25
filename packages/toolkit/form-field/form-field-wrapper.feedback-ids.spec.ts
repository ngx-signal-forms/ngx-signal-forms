import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, schema, validate } from '@angular/forms/signals';
import {
  NgxSignalFormControl,
  NgxSignalFormToolkit,
  warningError,
} from '@ngx-signal-forms/toolkit';
import {
  NgxFormFieldCharacterCount,
  NgxFormFieldHint,
} from '@ngx-signal-forms/toolkit/assistive';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { NgxFormFieldWrapper } from './form-field-wrapper';

/**
 * #760: the feedback ids a wrapped control describes itself with, checked
 * through the rendered wrapper and real Signal Forms state. Required order:
 * authored ids, hints, the character-count limit, then the visible error or
 * the visible warning.
 */

const BIO_MESSAGE = {
  required: 'Bio is required',
  short: 'Add a little more detail',
} as const;

/** `''` gives an error and a warning, `'short'` a warning, longer text none. */
function createBioForm(initial: string) {
  return form(
    signal({ bio: initial }),
    schema<{ bio: string }>((path) => {
      validate(path.bio, (ctx) =>
        ctx.value() === ''
          ? { kind: 'required', message: BIO_MESSAGE.required }
          : null,
      );
      validate(path.bio, (ctx) =>
        ctx.value().length < 10
          ? warningError('short', BIO_MESSAGE.short)
          : null,
      );
    }),
  );
}

const BIO_FIELD = `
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
`;

const IMPORTS = [
  FormField,
  NgxSignalFormToolkit,
  NgxFormFieldWrapper,
  NgxFormFieldHint,
  NgxFormFieldCharacterCount,
];

@Component({
  selector: 'ngx-test-feedback-ids-immediate',
  imports: IMPORTS,
  template: `
    <form
      [formRoot]="bioForm"
      ngxSignalForm
      errorStrategy="immediate"
      warningStrategy="immediate"
    >
      ${BIO_FIELD}
    </form>
  `,
})
class ImmediateBioHost {
  readonly bioForm = createBioForm('A friendly bio');
}

@Component({
  selector: 'ngx-test-feedback-ids-split-timing',
  imports: IMPORTS,
  template: `
    <form
      [formRoot]="bioForm"
      ngxSignalForm
      errorStrategy="on-touch"
      warningStrategy="immediate"
    >
      ${BIO_FIELD}
    </form>
  `,
})
class SplitTimingBioHost {
  readonly bioForm = createBioForm('');
}

type BioHost = ImmediateBioHost | SplitTimingBioHost;

async function renderBio(host: new () => BioHost) {
  const { container, fixture } = await render(host);
  await fixture.whenStable();

  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  const describedBy = () =>
    container.querySelector('#bio')?.getAttribute('aria-describedby');

  /** Every id in the chain names exactly one element. */
  const danglingOrDuplicateIds = () =>
    (describedBy() ?? '')
      .split(' ')
      .filter((id) => container.querySelectorAll(`[id="${id}"]`).length !== 1);

  return {
    container,
    settle,
    describedBy,
    danglingOrDuplicateIds,
    setBio: async (value: string) => {
      fixture.componentInstance.bioForm.bio().value.set(value);
      await settle();
    },
    touch: async () => {
      fixture.componentInstance.bioForm.bio().markAsTouched();
      await settle();
    },
  };
}

const NO_FEEDBACK = 'notes bio-hint bio-hint-2 bio-char-count-limit';

describe('NgxFormFieldWrapper — feedback ids (#760)', () => {
  it('keeps authored ids, then hints, then the count limit when no message shows', async () => {
    const bio = await renderBio(ImmediateBioHost);

    expect(bio.describedBy()).toBe(NO_FEEDBACK);
    expect(bio.danglingOrDuplicateIds()).toEqual([]);
    expect(bio.container.querySelector('#bio-error')).toBeNull();
    expect(bio.container.querySelector('#bio-warning')).toBeNull();
  });

  it('appends the warning, replaces it with the error, then restores it', async () => {
    const bio = await renderBio(ImmediateBioHost);

    await bio.setBio('short');
    expect(bio.describedBy()).toBe(`${NO_FEEDBACK} bio-warning`);
    expect(bio.container.querySelector('#bio-warning')).toHaveTextContent(
      BIO_MESSAGE.short,
    );
    expect(bio.danglingOrDuplicateIds()).toEqual([]);

    // '' has a blocking error and a warning: the error wins.
    await bio.setBio('');
    expect(bio.describedBy()).toBe(`${NO_FEEDBACK} bio-error`);
    expect(bio.container.querySelector('#bio-error')).toHaveTextContent(
      BIO_MESSAGE.required,
    );
    expect(bio.container.querySelector('#bio-warning')).toBeNull();
    expect(bio.danglingOrDuplicateIds()).toEqual([]);

    await bio.setBio('short');
    expect(bio.describedBy()).toBe(`${NO_FEEDBACK} bio-warning`);
    expect(bio.container.querySelector('#bio-error')).toBeNull();
    expect(bio.danglingOrDuplicateIds()).toEqual([]);

    await bio.setBio('A friendly bio');
    expect(bio.describedBy()).toBe(NO_FEEDBACK);
    expect(bio.container.querySelector('#bio-warning')).toBeNull();
  });

  it('lets a warning show while the hidden error waits for its own timing', async () => {
    const bio = await renderBio(SplitTimingBioHost);

    // Untouched: the 'on-touch' error is hidden, the 'immediate' warning is not.
    expect(bio.describedBy()).toBe(`${NO_FEEDBACK} bio-warning`);
    expect(bio.container.querySelector('#bio-error')).toBeNull();
    expect(bio.danglingOrDuplicateIds()).toEqual([]);

    await bio.touch();
    expect(bio.describedBy()).toBe(`${NO_FEEDBACK} bio-error`);
    expect(bio.container.querySelector('#bio-warning')).toBeNull();
    expect(bio.danglingOrDuplicateIds()).toEqual([]);
  });
});

describe('NgxFormFieldWrapper — projected feedback changes (#760)', () => {
  it('follows hints and a count that are added, removed and changed', async () => {
    @Component({
      selector: 'ngx-test-feedback-ids-dynamic',
      imports: IMPORTS,
      template: `
        <ngx-form-field-wrapper [formField]="bioForm.bio">
          <label for="bio">Bio</label>
          <textarea id="bio" [formField]="bioForm.bio"></textarea>
          @if (showFirstHint()) {
            <ngx-form-field-hint>Keep it friendly</ngx-form-field-hint>
          }
          <ngx-form-field-hint id="bio-format"
            >Plain text only</ngx-form-field-hint
          >
          @if (showSecondHint()) {
            <ngx-form-field-hint>No links</ngx-form-field-hint>
          }
          @if (limit(); as max) {
            <ngx-form-field-character-count
              [formField]="bioForm.bio"
              [maxLength]="max"
            />
          }
        </ngx-form-field-wrapper>
      `,
    })
    class DynamicHost {
      readonly bioForm = createBioForm('A friendly bio');
      readonly showFirstHint = signal(true);
      readonly showSecondHint = signal(false);
      readonly limit = signal<number | null>(200);
    }

    const { container, fixture } = await render(DynamicHost);
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const describedBy = () =>
      container.querySelector('#bio')?.getAttribute('aria-describedby');
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };

    // An explicit hint id does not use up a generated number.
    expect(describedBy()).toBe('bio-hint bio-format bio-char-count-limit');

    host.showSecondHint.set(true);
    await settle();
    expect(describedBy()).toBe(
      'bio-hint bio-format bio-hint-2 bio-char-count-limit',
    );

    host.showFirstHint.set(false);
    await settle();
    expect(describedBy()).not.toContain('bio-hint-2');
    expect(describedBy()).toBe('bio-format bio-hint bio-char-count-limit');
    expect(container.querySelector('#bio-hint')).toHaveTextContent('No links');

    host.limit.set(80);
    await settle();
    expect(container.querySelector('#bio-char-count-limit')).toHaveTextContent(
      '80',
    );
    expect(describedBy()).toBe('bio-format bio-hint bio-char-count-limit');

    host.limit.set(null);
    await settle();
    expect(describedBy()).toBe('bio-format bio-hint');
    expect(container.querySelector('#bio-char-count-limit')).toBeNull();
  });

  it('keeps a nested wrapper’s hints on its own field', async () => {
    @Component({
      selector: 'ngx-test-feedback-ids-nested',
      imports: IMPORTS,
      template: `
        <ngx-form-field-wrapper [formField]="profileForm.bio">
          <label for="bio">Bio</label>
          <textarea id="bio" [formField]="profileForm.bio"></textarea>
          <ngx-form-field-hint>Keep it friendly</ngx-form-field-hint>
          <ngx-form-field-wrapper [formField]="profileForm.motto">
            <label for="motto">Motto</label>
            <input id="motto" [formField]="profileForm.motto" />
            <ngx-form-field-hint>One line</ngx-form-field-hint>
          </ngx-form-field-wrapper>
          <ngx-form-field-hint>Plain text only</ngx-form-field-hint>
        </ngx-form-field-wrapper>
      `,
    })
    class NestedHost {
      readonly profileForm = form(signal({ bio: '', motto: '' }));
    }

    const { container, fixture } = await render(NestedHost);
    await fixture.whenStable();

    expect(container.querySelector('#bio')).toHaveAttribute(
      'aria-describedby',
      'bio-hint bio-hint-2',
    );
    expect(container.querySelector('#motto')).toHaveAttribute(
      'aria-describedby',
      'motto-hint',
    );
  });

  it('moves the managed ids to a swapped control and clears the old one', async () => {
    @Component({
      selector: 'ngx-test-feedback-ids-swap',
      imports: IMPORTS,
      template: `
        <ngx-form-field-wrapper [formField]="bioForm.bio">
          <label for="bio">Bio</label>
          @if (multiline()) {
            <textarea id="bio" [formField]="bioForm.bio"></textarea>
          } @else {
            <input id="bio" [formField]="bioForm.bio" />
          }
          <ngx-form-field-hint>Keep it friendly</ngx-form-field-hint>
        </ngx-form-field-wrapper>
      `,
    })
    class SwapHost {
      readonly bioForm = createBioForm('A friendly bio');
      readonly multiline = signal(true);
    }

    const { container, fixture } = await render(SwapHost);
    // A field change settles the first render. Without it, jsdom keeps the
    // hint's pre-name fallback id on a control rendered inside `@if`.
    const editAndSettle = async (value: string) => {
      fixture.componentInstance.bioForm.bio().value.set(value);
      await TestBed.inject(ApplicationRef).whenStable();
      fixture.detectChanges();
    };
    await editAndSettle('A friendly bio!');
    expect(container.querySelector('textarea#bio')).toHaveAttribute(
      'aria-describedby',
      'bio-hint',
    );

    fixture.componentInstance.multiline.set(false);
    await editAndSettle('A friendly bio');

    expect(container.querySelector('textarea#bio')).toBeNull();
    expect(container.querySelector('input#bio')).toHaveAttribute(
      'aria-describedby',
      'bio-hint',
    );
  });
});

describe('NgxFormFieldWrapper — character-count limit id (#499)', () => {
  it('registers no id when the field has no maxLength', async () => {
    @Component({
      selector: 'ngx-test-char-count-no-limit',
      imports: [
        NgxFormFieldWrapper,
        NgxSignalFormToolkit,
        NgxFormFieldCharacterCount,
        FormField,
      ],
      template: `
        <ngx-form-field-wrapper [formField]="testForm.bio">
          <label for="bio">Bio</label>
          <textarea id="bio" [formField]="testForm.bio"></textarea>
          <ngx-form-field-character-count [formField]="testForm.bio" />
        </ngx-form-field-wrapper>
      `,
    })
    class Host {
      readonly testForm = form(signal({ bio: '' }));
    }

    const { container } = await render(Host);

    const textarea = container.querySelector('#bio');
    expect(textarea).not.toHaveAttribute('aria-describedby');
    expect(
      container.querySelector('.ngx-signal-form-field-char-count__limit'),
    ).toBeNull();
  });

  it('keeps the visible "n/max" text exposed to AT when the control opts out via ngxSignalFormControlAria="manual" (PR #540 review)', async () => {
    // Regression: a `manual`-mode control's `aria-describedby` is entirely
    // author-owned (`NgxSignalFormAutoAria.ariaDescribedBy` never appends
    // registry ids to it), so the wrapper still registers the count's
    // limit id, but nothing ever adds it to the DOM attribute. Hiding the
    // visible "n/max" text in that case — as `limitId() !== null` alone
    // would say to do — silences the count for assistive technology.
    @Component({
      selector: 'ngx-test-char-count-manual-aria',
      imports: [
        NgxFormFieldWrapper,
        NgxSignalFormToolkit,
        NgxSignalFormControl,
        NgxFormFieldCharacterCount,
        FormField,
      ],
      template: `
        <ngx-form-field-wrapper [formField]="testForm.bio">
          <label for="bio">Bio</label>
          <textarea
            id="bio"
            [formField]="testForm.bio"
            ngxSignalFormControlAria="manual"
          ></textarea>
          <ngx-form-field-character-count
            [formField]="testForm.bio"
            [maxLength]="200"
          />
        </ngx-form-field-wrapper>
      `,
    })
    class Host {
      readonly testForm = form(signal({ bio: '' }));
    }

    const { container } = await render(Host);

    const wrapper = container.querySelector('ngx-form-field-wrapper');
    expect(wrapper).toHaveAttribute(
      'data-ngx-signal-form-control-aria-mode',
      'manual',
    );

    // The limit description still registers and renders — only whether it
    // is safe to hide the visible count is gated on aria ownership.
    expect(container.querySelector('#bio-char-count-limit')).toHaveTextContent(
      'Up to 200 characters',
    );

    const visibleText = container.querySelector(
      '.ngx-signal-form-field-char-count__text',
    );
    expect(visibleText).not.toHaveAttribute('aria-hidden');
  });
});
