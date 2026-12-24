import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, type Type } from '@angular/core';
import type {
  FormFieldAppearance,
  FormFieldOrientation,
  ResolvedErrorDisplayStrategy,
} from '@ngx-signal-forms/toolkit';
import type { NgxFormFieldsetFeedbackAppearance } from '@ngx-signal-forms/toolkit/form-field';
import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  CONTROLS,
  defineExample,
  type Example,
  type ExampleContent,
} from '../examples';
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

@Component({
  selector: 'ngx-extra-inputs',
  template: `<output>{{ state() }}</output>`,
})
class ExtraInputsComponent {
  readonly note = input('');
  readonly errorPlacement = input<'top' | 'bottom'>('bottom');
  readonly requiredMarkerText = input('');
  readonly phoneRequired = input(false);
  protected readonly state = computed(() =>
    [
      this.note(),
      this.errorPlacement(),
      this.requiredMarkerText(),
      this.phoneRequired(),
    ].join('|'),
  );
}

@Component({
  selector: 'ngx-feedback',
  template: `<output
    >{{ feedbackAppearance() }}{{ notificationTitle() }}</output
  >`,
})
class FeedbackComponent {
  readonly feedbackAppearance =
    input<NgxFormFieldsetFeedbackAppearance>('auto');
  readonly notificationTitle = input<string | null>(null);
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

async function setup(
  example: Example,
  component: Type<unknown> = LiveAreaComponent,
) {
  await render(TestShellComponent, {
    inputs: { example, component },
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

  it('passes the choice, text and toggle controls next to the fixed inputs', async () => {
    const { user, area } = await setup(
      defineExample({
        ...base,
        loadLiveArea: () => Promise.resolve(ExtraInputsComponent),
        inputs: { note: 'fixed' },
        controls: {
          errorPlacement: { default: 'bottom' },
          requiredMarker: { default: ' *' },
          phoneRequired: { default: false },
        },
      }),
      ExtraInputsComponent,
    );
    const chips = screen.getByLabelText('Current control settings');
    expect(area).toHaveTextContent('fixed|bottom| *|false');
    expect(chips).toHaveTextContent('Placement: Bottom');
    expect(chips).toHaveTextContent('Required marker: *');
    expect(chips).toHaveTextContent('Phone: Optional');

    const top = screen.getByRole('button', { name: 'Top' });
    await user.click(top);
    expect(top).toHaveAttribute('aria-pressed', 'true');
    await user.clear(screen.getByRole('textbox', { name: 'Required marker' }));
    await user.click(screen.getByRole('checkbox'));

    expect(area).toHaveTextContent('fixed|top||true');
    expect(chips).toHaveTextContent('Placement: Top');
    expect(chips).toHaveTextContent('Required marker: None');
    expect(chips).toHaveTextContent('Phone: Required');
  });

  it('names a text control with a visible label', async () => {
    const { user } = await setup(
      defineExample({
        ...base,
        loadLiveArea: () => Promise.resolve(ExtraInputsComponent),
        controls: { requiredMarker: { default: ' *' } },
      }),
      ExtraInputsComponent,
    );

    await user.click(
      screen.getByText('Required marker', { selector: 'label' }),
    );
    expect(
      screen.getByRole('textbox', { name: 'Required marker' }),
    ).toHaveFocus();
  });

  it('shows the title as hidden while the feedback is plain', async () => {
    const { user } = await setup(
      defineExample({
        ...base,
        loadLiveArea: () => Promise.resolve(FeedbackComponent),
        controls: {
          feedbackAppearance: { default: 'auto' },
          notificationTitle: { default: 'Review the grouped fields below' },
        },
      }),
      FeedbackComponent,
    );
    const chips = screen.getByLabelText('Current control settings');
    expect(chips).toHaveTextContent('Title: On');

    await user.click(screen.getByRole('button', { name: 'Plain' }));
    expect(chips).toHaveTextContent('Title: Hidden');
  });

  it('puts the brand theme on the live area only', async () => {
    const { user, area } = await setup(
      defineExample({ ...base, controls: { brandTheme: { default: true } } }),
    );
    const themed = document.querySelector('[data-brand-theme]');
    expect(themed).toHaveAttribute('data-brand-theme', 'true');
    expect(themed).toContainElement(area);
    expect(themed).not.toContainElement(
      screen.getByRole('heading', { level: 1 }),
    );

    await user.click(screen.getByRole('button', { name: 'Stock theme' }));
    expect(themed).toHaveAttribute('data-brand-theme', 'false');
    expect(screen.getByLabelText('Current control settings')).toHaveTextContent(
      'Theme: Stock',
    );
  });
});

describe('CONTROLS', () => {
  it('gives each control its own title and chip label', () => {
    const entries = Object.values(CONTROLS);
    for (const key of ['title', 'chip'] as const) {
      expect(new Set(entries.map((entry) => entry[key])).size).toBe(
        entries.length,
      );
    }
  });
});
