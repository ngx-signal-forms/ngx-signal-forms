import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { FieldTree } from '@angular/forms/signals';
import { describe, expect, it } from 'vitest';
import type { Example } from '../examples';
import { brandTheming } from './brand-theming/brand-theming.example';
import { BrandThemingFormComponent } from './brand-theming/brand-theming.form';
import { complexForms } from './complex-forms/complex-forms.example';
import { ComplexFormsComponent } from './complex-forms/complex-forms.form';
import { FieldsetFormComponent } from './complex-forms/fieldset.form';
import { customControls } from './custom-controls/custom-controls.example';
import { CustomControlsFormComponent } from './custom-controls/custom-controls.form';
import { fieldIdentity } from './field-identity/field-identity.example';
import { fieldMarking } from './field-marking/field-marking.example';
import { fieldsetAppearance } from './fieldset-appearance/fieldset-appearance.example';
import { fieldsetComposition } from './fieldset-appearance/fieldset-composition.example';
import { groupedFeedback } from './fieldset-appearance/grouped-feedback.example';
import { labellessFields } from './labelless-fields/labelless-fields.example';
import { LabellessFieldsFormComponent } from './labelless-fields/labelless-fields.form';

/** In `watchFor`, double quotes mark a message of the form. */
function quotedMessages({ content }: Example): string[] {
  return content.tryThis.flatMap(({ watchFor }) =>
    [...watchFor.matchAll(/"([^"]+)"/gu)].map(([, message]) => message ?? ''),
  );
}

function messagesOf(tree: FieldTree<unknown>): string[] {
  return tree()
    .errorSummary()
    .map(({ message }) => message ?? '');
}

/** Creates the form of an example, then does what a step tells the reader. */
async function messagesAfter<C>(
  example: Example,
  type: Type<C>,
  act: (form: C) => void,
): Promise<string[]> {
  expect(await example.loadComponent()).toBe(type);
  const fixture = TestBed.createComponent(type);
  for (const [name, value] of Object.entries(example.inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const tree = example.fieldTree?.(fixture.componentInstance);
  if (!tree) throw new Error(`${example.title} has no field tree`);

  const before = messagesOf(tree);
  act(fixture.componentInstance);
  return [...before, ...messagesOf(tree)];
}

describe('form-field-wrapper teaching text', () => {
  it('quotes the messages of Complex Forms', async () => {
    const messages = await messagesAfter(
      complexForms,
      ComplexFormsComponent,
      ({ complexForm }) => {
        complexForm.credentials.password().value.set('secret12');
        complexForm.credentials.confirmPassword().value.set('secret13');
        complexForm.skills[0]?.level().value.set(11);
        complexForm.preferences.contactMethod().value.set('sms');
      },
    );
    expect(quotedMessages(complexForms)).toHaveLength(3);
    expect(messages).toEqual(
      expect.arrayContaining(quotedMessages(complexForms)),
    );
  });

  it('quotes the messages of Fieldset Composition', async () => {
    const messages = await messagesAfter(
      fieldsetComposition,
      FieldsetFormComponent,
      ({ fieldsetForm }) => {
        fieldsetForm.delivery.method().value.set('express');
      },
    );
    expect(quotedMessages(fieldsetComposition)).toHaveLength(2);
    expect(messages).toEqual(
      expect.arrayContaining(quotedMessages(fieldsetComposition)),
    );
  });

  it.each([
    { example: fieldsetAppearance, count: 2 },
    { example: groupedFeedback, count: 3 },
  ])('quotes the messages of $example.title', async ({ example, count }) => {
    const messages = await messagesAfter(
      example,
      FieldsetFormComponent,
      ({ placementPreviewForm }) => {
        placementPreviewForm.deliveryMethod().value.set('express');
      },
    );
    expect(quotedMessages(example)).toHaveLength(count);
    expect(messages).toEqual(expect.arrayContaining(quotedMessages(example)));
  });

  it('quotes the messages of Custom Controls', async () => {
    const messages = await messagesAfter(
      customControls,
      CustomControlsFormComponent,
      () => {},
    );
    expect(quotedMessages(customControls)).toHaveLength(3);
    expect(messages).toEqual(
      expect.arrayContaining(quotedMessages(customControls)),
    );
  });

  it('quotes the messages of Labelless Fields', async () => {
    const messages = await messagesAfter(
      labellessFields,
      LabellessFieldsFormComponent,
      ({ labellessForm }) => {
        labellessForm.phoneNumber().value.set('555');
        labellessForm.zipCode().value.set('1234');
      },
    );
    expect(quotedMessages(labellessFields)).toHaveLength(3);
    expect(messages).toEqual(
      expect.arrayContaining(quotedMessages(labellessFields)),
    );
  });

  it('quotes the messages of Required / Optional Marking', async () => {
    const messages = await messagesAfter(
      fieldMarking,
      await fieldMarking.loadComponent(),
      () => {},
    );
    expect(quotedMessages(fieldMarking)).toHaveLength(1);
    expect(messages).toEqual(
      expect.arrayContaining(quotedMessages(fieldMarking)),
    );
  });

  it('quotes the messages of Brand Theming', async () => {
    const messages = await messagesAfter(
      brandTheming,
      BrandThemingFormComponent,
      ({ brandThemingForm }) => {
        brandThemingForm.monthlyBudget().value.set(7500);
      },
    );
    expect(quotedMessages(brandTheming)).toHaveLength(2);
    expect(messages).toEqual(
      expect.arrayContaining(quotedMessages(brandTheming)),
    );
  });

  it('quotes no message in Field Identity', () => {
    expect(quotedMessages(fieldIdentity)).toHaveLength(0);
  });
});
