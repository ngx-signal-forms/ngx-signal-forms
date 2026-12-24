import { signal } from '@angular/core';
import { DeferBlockState, TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import { NgxSignalFormDebugger } from '@ngx-signal-forms/debugger';
import { render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { errorDisplayModes } from './error-display-modes.example';
import { ErrorDisplayModesFormComponent } from './error-display-modes.form';
import { ErrorDisplayModesLiveComponent } from './error-display-modes.live';
import {
  type ProductFeedbackModel,
  productFeedbackSchema,
} from './error-display-modes.validations';

function messagesFor(changes: Partial<ProductFeedbackModel>) {
  const model: ProductFeedbackModel = {
    name: 'Ada',
    email: 'ada@example.com',
    company: '',
    productUsed: 'Web App',
    overallRating: 2,
    improvementSuggestions: 'A longer suggestion',
    detailedFeedback: '',
    allowFollowUp: false,
    newsletter: false,
    ...changes,
  };
  const feedbackForm = TestBed.runInInjectionContext(() =>
    form(signal(model), productFeedbackSchema),
  );
  return feedbackForm()
    .errorSummary()
    .map((error) => error.message ?? '');
}

describe('Error Display Modes example', () => {
  it('quotes the messages the schema produces', () => {
    const copy = errorDisplayModes.content.tryThis
      .map(({ watchFor }) => watchFor)
      .join('\n');

    const shortName = messagesFor({ name: 'A' });
    const shortSuggestion = messagesFor({ improvementSuggestions: 'meh' });

    expect(shortName).toHaveLength(1);
    expect(shortSuggestion).toHaveLength(1);
    for (const message of [...shortName, ...shortSuggestion]) {
      expect(copy).toContain(message);
    }
  });

  it('starts a new form when the error mode changes', async () => {
    const user = userEvent.setup();
    const { rerender } = await render(ErrorDisplayModesLiveComponent, {
      inputs: { errorDisplayMode: 'on-touch' },
    });
    const name = screen.getByLabelText(/full name/iu);
    await user.type(name, 'A');
    expect(name).toHaveValue('A');

    await rerender({ inputs: { errorDisplayMode: 'immediate' } });

    expect(name).not.toBeInTheDocument();
    expect(screen.getByLabelText(/full name/iu)).toHaveValue('');
  });

  it('gives the debugger the field tree and the error mode of the form', async () => {
    const { fixture } = await render(ErrorDisplayModesLiveComponent, {
      inputs: { errorDisplayMode: 'on-submit' },
    });
    const [debuggerBlock] = await fixture.getDeferBlocks();
    await debuggerBlock?.render(DeferBlockState.Complete);

    const formElement = fixture.debugElement.query(
      By.directive(ErrorDisplayModesFormComponent),
    );
    const debuggerElement = fixture.debugElement.query(
      By.directive(NgxSignalFormDebugger),
    );
    const { productForm } =
      formElement.componentInstance as ErrorDisplayModesFormComponent;
    const { formTree, errorStrategy } =
      debuggerElement.componentInstance as NgxSignalFormDebugger;

    expect(formTree()).toBe(productForm);
    expect(errorStrategy()).toBe('on-submit');
  });
});
