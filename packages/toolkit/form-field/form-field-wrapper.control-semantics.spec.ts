import {
  NgxSignalFormControl,
  provideNgxSignalFormControlPresets,
  provideNgxSignalFormControlPresetsForComponent,
} from '@ngx-signal-forms/toolkit';
import { Component } from '@angular/core';
import { render } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { NgxFormFieldWrapper } from './form-field-wrapper';
import {
  createInvalidField,
  createWrapperField,
  getWrapper,
  renderWrapper,
} from './testing/wrapper-testing.fixture';

/**
 * How the wrapper reads the bound control's kind, layout and ARIA mode, and
 * what each kind does to the host: the capability flags in
 * `form-field.utils.ts` observed through classes and data attributes.
 */

const HOST = 'ngx-signal-form-field-wrapper';

const RADIOS = `
  <span ngxFormFieldLabel>Delivery</span>
  <div>
    <label><input id="r1" type="radio" value="a" /> A</label>
    <label><input id="r2" type="radio" value="b" /> B</label>
  </div>`;

interface KindRow {
  readonly kind: string;
  readonly markup: string;
  readonly layout: string;
  readonly textual: boolean;
  readonly supportsOutline: boolean;
  readonly paddedContent: boolean;
  readonly selectionGroup: boolean;
  readonly forcesVertical: boolean;
  readonly checkbox?: boolean;
  readonly switch?: boolean;
}

const KINDS: readonly KindRow[] = [
  {
    kind: 'input-like',
    markup: `<label for="c">C</label><input id="c" type="text" ngxSignalFormControl="input-like" />`,
    layout: 'stacked',
    textual: true,
    supportsOutline: true,
    paddedContent: false,
    selectionGroup: false,
    forcesVertical: false,
  },
  {
    kind: 'standalone-field-like',
    markup: `<label for="c">C</label><textarea id="c" ngxSignalFormControl="standalone-field-like"></textarea>`,
    layout: 'stacked',
    textual: true,
    supportsOutline: true,
    paddedContent: false,
    selectionGroup: false,
    forcesVertical: false,
  },
  {
    kind: 'switch',
    markup: `<label for="c">C</label><input id="c" type="checkbox" role="switch" ngxSignalFormControl="switch" />`,
    layout: 'inline-control',
    textual: false,
    supportsOutline: false,
    paddedContent: false,
    selectionGroup: false,
    forcesVertical: true,
    switch: true,
  },
  {
    kind: 'checkbox',
    markup: `<label for="c">C</label><input id="c" type="checkbox" ngxSignalFormControl="checkbox" />`,
    layout: 'group',
    textual: false,
    supportsOutline: false,
    paddedContent: false,
    selectionGroup: true,
    forcesVertical: true,
    checkbox: true,
  },
  {
    kind: 'radio-group',
    markup: RADIOS,
    layout: 'group',
    textual: false,
    supportsOutline: false,
    paddedContent: false,
    selectionGroup: true,
    forcesVertical: true,
  },
  {
    kind: 'slider',
    markup: `<label for="c">C</label><div id="c" role="slider" tabindex="0" ngxSignalFormControl="slider"></div>`,
    layout: 'stacked',
    textual: false,
    supportsOutline: true,
    paddedContent: true,
    selectionGroup: false,
    forcesVertical: false,
  },
  {
    kind: 'composite',
    markup: `<label for="c">C</label><div id="c" role="group" tabindex="0" ngxSignalFormControl="composite"></div>`,
    layout: 'custom',
    textual: false,
    supportsOutline: true,
    paddedContent: true,
    selectionGroup: false,
    forcesVertical: false,
  },
];

const renderKind = (row: KindRow, wrapperAttributes: string) =>
  renderWrapper(
    `<ngx-form-field-wrapper [formField]="field" fieldName="c" ${wrapperAttributes}>${row.markup}</ngx-form-field-wrapper>`,
    { imports: [NgxSignalFormControl] },
  );

describe('NgxFormFieldWrapper control semantics', () => {
  describe.each(KINDS)('$kind', (row) => {
    it('exposes the kind and layout and sets the capability classes', async () => {
      const { container } = await renderKind(row, 'appearance="plain"');

      const wrapper = getWrapper(container);
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-kind',
        row.kind,
      );
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-layout',
        row.layout,
      );
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-aria-mode',
        'auto',
      );
      const flags = {
        [`${HOST}--textual`]: row.textual,
        [`${HOST}--padded-control`]: row.paddedContent,
        [`${HOST}--selection-group`]: row.selectionGroup,
        [`${HOST}--checkbox`]: row.checkbox ?? false,
        [`${HOST}--switch`]: row.switch ?? false,
        'ngx-signal-forms-plain': true,
      };
      const actual = Object.fromEntries(
        Object.keys(flags).map((className) => [
          className,
          wrapper.classList.contains(className),
        ]),
      );
      expect(actual).toEqual(flags);
    });

    it('draws the outline only for kinds that support it', async () => {
      const { container } = await renderKind(row, 'appearance="outline"');

      const wrapper = getWrapper(container);
      expect(wrapper.classList.contains('ngx-signal-forms-outline')).toBe(
        row.supportsOutline,
      );
      expect(wrapper.hasAttribute('outline')).toBe(row.supportsOutline);
    });

    it('forces vertical orientation only for kinds that need it', async () => {
      const { container } = await renderKind(row, 'orientation="horizontal"');

      const wrapper = getWrapper(container);
      const orientation = row.forcesVertical ? 'vertical' : 'horizontal';
      expect(wrapper).toHaveAttribute('data-orientation', orientation);
      expect(wrapper.classList.contains(`${HOST}--horizontal`)).toBe(
        !row.forcesVertical,
      );
    });
  });

  it.each([
    {
      control: 'a div with role="combobox"',
      markup: `<div id="c" role="combobox" tabindex="0"></div>`,
    },
    {
      control: 'a button declared input-like, without a combobox role',
      markup: `<button id="c" type="button" ngxSignalFormControl="input-like">Pick</button>`,
    },
  ])(
    'treats $control as a textual field in outline appearance',
    async ({ markup }) => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field" appearance="outline">
        <label for="c">C</label>${markup}
      </ngx-form-field-wrapper>`,
        { imports: [NgxSignalFormControl] },
      );

      const wrapper = getWrapper(container);
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-kind',
        'input-like',
      );
      expect(wrapper).toHaveClass(
        `${HOST}--textual`,
        'ngx-signal-forms-outline',
      );
      expect(wrapper).not.toHaveClass(`${HOST}--padded-control`);
    },
  );

  describe('a control the wrapper cannot classify', () => {
    // `<input type="file">` is found as the bound control but matches no
    // kind, so the wrapper falls back to default textual chrome.
    const marker = 'could not infer a control kind';
    let warnSpy: MockInstance<typeof console.warn>;

    const classificationWarnings = () =>
      warnSpy.mock.calls
        .map(([first]): unknown => first)
        .filter(
          (first): first is string =>
            typeof first === 'string' && first.includes(marker),
        );

    beforeEach(() => {
      warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    afterEach(() => {
      warnSpy.mockRestore();
    });

    it('renders the default textual chrome and warns once, naming the directive to use', async () => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field">
          <label for="upload">Upload</label><input id="upload" type="file" />
        </ngx-form-field-wrapper>`,
      );

      const wrapper = getWrapper(container);
      expect(wrapper).not.toHaveAttribute('data-ngx-signal-form-control-kind');
      expect(wrapper).toHaveClass(`${HOST}--textual`);
      expect(classificationWarnings()).toHaveLength(1);
      expect(classificationWarnings()[0]).toContain(
        'ngxSignalFormControl="..."',
      );
    });

    it('does not warn for a control with a known kind', async () => {
      await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field">
          <label for="name">Name</label><input id="name" type="text" />
        </ngx-form-field-wrapper>`,
      );

      expect(classificationWarnings()).toHaveLength(0);
    });

    it('keeps the warning one-shot across re-renders', async () => {
      const field = createWrapperField();
      const { fixture } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field">
          <label for="upload">Upload</label><input id="upload" type="file" />
        </ngx-form-field-wrapper>`,
        { field },
      );

      field.update({
        errors: [{ kind: 'required', message: 'File is required' }],
        touched: true,
      });
      fixture.detectChanges();
      await fixture.whenStable();

      expect(classificationWarnings()).toHaveLength(1);
    });
  });

  describe('control presets', () => {
    // Consumers override preset defaults through DI. The wrapper must show
    // the override in its host attributes.
    const SLIDER = `
      <ngx-form-field-wrapper [formField]="field">
        <label for="rating">Rating</label>
        <div id="rating" role="slider" tabindex="0" data-ngx-signal-form-control></div>
      </ngx-form-field-wrapper>`;

    it('reflects environment-scoped overrides', async () => {
      const { container } = await renderWrapper(SLIDER, {
        providers: [
          provideNgxSignalFormControlPresets({
            slider: { layout: 'inline-control', ariaMode: 'manual' },
          }),
        ],
      });

      // The kind still comes from role="slider"; layout and ariaMode from the override.
      const wrapper = getWrapper(container);
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-kind',
        'slider',
      );
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-layout',
        'inline-control',
      );
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-aria-mode',
        'manual',
      );
    });

    it('applies a component-scoped override in that component (the slider row above is the unscoped default)', async () => {
      @Component({
        selector: 'ngx-preset-override-host',
        imports: [NgxFormFieldWrapper],
        providers: [
          provideNgxSignalFormControlPresetsForComponent({
            slider: { layout: 'inline-control', ariaMode: 'manual' },
          }),
        ],
        template: SLIDER,
      })
      class ScopedHost {
        readonly field = createWrapperField().tree;
      }

      const { container } = await render(ScopedHost);

      expect(getWrapper(container)).toHaveAttribute(
        'data-ngx-signal-form-control-layout',
        'inline-control',
      );
    });

    it('lets an explicit directive input win over the provider, per member', async () => {
      const { container } = await renderWrapper(
        `<ngx-form-field-wrapper [formField]="field">
          <label for="rating">Rating</label>
          <div id="rating" role="slider" tabindex="0" ngxSignalFormControlLayout="stacked"></div>
        </ngx-form-field-wrapper>`,
        {
          imports: [NgxSignalFormControl],
          providers: [
            provideNgxSignalFormControlPresets({
              slider: { layout: 'inline-control', ariaMode: 'manual' },
            }),
          ],
        },
      );

      // Layout is set explicitly; ariaMode still comes from the provider.
      const wrapper = getWrapper(container);
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-layout',
        'stacked',
      );
      expect(wrapper).toHaveAttribute(
        'data-ngx-signal-form-control-aria-mode',
        'manual',
      );
    });
  });

  it('keeps a switch error in the assistive row without aria-invalid on the host', async () => {
    const { container } = await renderWrapper(
      `<ngx-form-field-wrapper [formField]="field">
        <label for="emailUpdates">Email updates</label>
        <input id="emailUpdates" type="checkbox" role="switch" />
      </ngx-form-field-wrapper>`,
      { field: createInvalidField('Email updates required') },
    );

    const wrapper = getWrapper(container);
    expect(
      wrapper.querySelector(
        '.ngx-signal-form-field-wrapper__assistive [id="emailUpdates-error"]',
      ),
    ).toHaveTextContent('Email updates required');
    // `aria-invalid` belongs on the control, which auto-aria writes (WCAG 4.1.2).
    expect(wrapper).not.toHaveAttribute('aria-invalid');
    expect(wrapper).toHaveClass(`${HOST}--invalid`);
  });
});
