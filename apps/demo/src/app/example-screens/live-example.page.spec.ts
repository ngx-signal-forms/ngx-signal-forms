import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input, type Type } from '@angular/core';
import type {
  FormFieldAppearance,
  FormFieldOrientation,
  ResolvedErrorDisplayStrategy,
} from '@ngx-signal-forms/toolkit';
import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { defineExample, type Example, type ExampleContent } from '../examples';
import { PageControlsService } from '../ui';
import { LiveExamplePage } from './live-example.page';

@Component({
  selector: 'ngx-live-area',
  template: `<output>{{
    errorDisplayMode() + ' ' + appearance() + ' ' + orientation()
  }}</output>`,
})
class LiveAreaComponent {
  readonly errorDisplayMode = input<ResolvedErrorDisplayStrategy>('on-touch');
  readonly appearance = input<FormFieldAppearance>('standard');
  readonly orientation = input<FormFieldOrientation>('vertical');
}

/** Shows the page beside its controls, as the app shell does. */
@Component({
  selector: 'ngx-test-shell',
  imports: [LiveExamplePage, NgTemplateOutlet],
  template: `
    <ngx-live-example-page [example]="example()" [component]="component()" />
    <ng-container [ngTemplateOutlet]="controls()" />
  `,
})
class TestShellComponent {
  readonly example = input.required<Example>();
  readonly component = input.required<Type<unknown>>();
  protected readonly controls = inject(PageControlsService).template;
}

const base = {
  path: '/getting-started/test',
  title: 'Test',
  content: {
    purpose: 'Purpose',
    why: ['Why'],
    features: [{ feature: 'autoAria', use: 'Use' }],
    tryThis: [{ action: 'Action', watchFor: 'Result' }],
    howItsUsed: [{ feature: 'autoAria', where: 'Where' }],
  } satisfies ExampleContent,
  loadLiveArea: () => Promise.resolve(LiveAreaComponent),
} as const;

async function setup(example: Example) {
  await render(TestShellComponent, {
    inputs: { example, component: LiveAreaComponent },
    providers: [provideRouter([])],
  });
  return { user: userEvent.setup(), area: screen.getByRole('status') };
}

describe('LiveExamplePage', () => {
  it('renders a live area in place of the form and the debugger', async () => {
    const { area } = await setup(defineExample({ ...base, controls: {} }));

    expect(area).toBeInTheDocument();
    expect(document.querySelector('ngx-split-layout')).toBeNull();
    expect(screen.queryByText('Adjust this form')).toBeNull();
  });

  it('passes the default of each control to the component', async () => {
    const { area } = await setup(
      defineExample({
        ...base,
        controls: {
          errorMode: { default: 'immediate' },
          appearance: { default: 'plain' },
          orientation: { default: 'horizontal' },
        },
      }),
    );

    expect(area).toHaveTextContent('immediate plain horizontal');
  });

  it('passes a changed control to the component', async () => {
    const { user, area } = await setup(
      defineExample({
        ...base,
        controls: {
          errorMode: { default: 'on-touch' },
          appearance: { default: 'standard' },
          orientation: { default: 'horizontal' },
        },
      }),
    );

    await user.click(screen.getByRole('radio', { name: 'On Submit' }));
    expect(area).toHaveTextContent('on-submit standard horizontal');

    // The outline appearance supports the vertical orientation only.
    await user.click(screen.getByRole('button', { name: 'Outline' }));
    expect(area).toHaveTextContent('on-submit outline vertical');
  });

  it('shows only the controls and modes that the example turns on', async () => {
    await setup(
      defineExample({
        ...base,
        controls: {
          errorMode: {
            default: 'on-touch',
            modes: ['on-touch', 'on-submit'],
          },
        },
      }),
    );

    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(
      screen.queryByRole('group', { name: 'Field appearance' }),
    ).toBeNull();
    expect(
      screen.queryByRole('group', { name: 'Field orientation' }),
    ).toBeNull();
  });
});
