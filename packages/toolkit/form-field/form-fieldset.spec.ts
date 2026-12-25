import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import {
  allowConsole,
  expectConsole,
} from '../core/utilities/testing/console-guard';
import { NgxFormFieldset } from './form-fieldset';

type MockState = {
  invalid: () => boolean;
  valid: () => boolean;
  touched: () => boolean;
  dirty: () => boolean;
  pending: () => boolean;
  errors: () => Array<{ kind: string; message?: string }>;
  errorSummary: () => Array<{ kind: string; message?: string }>;
};

// Both the host lookup and `querySelector` are nullable, so ordering
// assertions written as `content?.compareDocumentPosition(message)` would
// silently pass when the template rendered nothing at all. Resolving the node
// up front keeps `compareDocumentPosition` operating on a real `Node`.
const requireElement = (
  root: ParentNode | null | undefined,
  selector: string,
): Element => {
  const element = root?.querySelector(selector);
  if (!element) {
    throw new Error(`Expected the fixture to render "${selector}".`);
  }
  return element;
};

const createFieldsetState = (overrides: Partial<MockState> = {}) =>
  signal({
    invalid: () => true,
    valid: () => false,
    touched: () => true,
    dirty: () => false,
    pending: () => false,
    errors: () => [],
    errorSummary: () => [],
    ...overrides,
  });

describe('NgxFormFieldset', () => {
  it('projects legend as a direct child for semantic fieldsets', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<fieldset ngxFormFieldset [field]="fieldset">
        <legend>Shipping Address</legend>
        <div class="content">Projected</div>
      </fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    expect(container.querySelector('fieldset > legend')?.textContent).toBe(
      'Shipping Address',
    );
    expect(
      container.querySelector('fieldset > .ngx-signal-form-fieldset__surface'),
    ).not.toBeNull();
  });

  it('wraps grouped content in a dedicated surface layer', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div class="content">Projected</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: {
          fieldset,
        },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    const surface = host?.querySelector('.ngx-signal-form-fieldset__surface');
    const content = surface?.querySelector(
      '.ngx-signal-form-fieldset__content',
    );

    expect(surface).not.toBeNull();
    expect(content?.querySelector('.content')?.textContent).toBe('Projected');
  });

  it('aggregates errors from field errorSummary', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Street required' }],
      errorSummary: () => [
        { kind: 'required', message: 'Street required' },
        { kind: 'required', message: 'Street required' },
      ],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div>Content without nested form field</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const errors = screen.getAllByRole('alert');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.textContent).toContain('Street required');
    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="panel"]',
      ),
    ).toHaveTextContent('Street required');
    expect(errors[0]?.querySelectorAll('ul > li')).toHaveLength(1);
  });

  it('suppresses warnings when errors are shown', async () => {
    const fieldset = createFieldsetState({
      errors: () => [
        { kind: 'required', message: 'City required' },
        { kind: 'warn:optional', message: 'State is optional' },
      ],
      errorSummary: () => [
        { kind: 'required', message: 'City required' },
        { kind: 'warn:optional', message: 'State is optional' },
      ],
    });

    await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div>Content without nested form field</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    /// Should show error, not warning
    const errors = screen.queryAllByRole('alert');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.textContent).toContain('City required');

    /// Warning should be suppressed when error is shown. The status shell
    /// stays mounted (WCAG 4.1.3, always-mounted live region) but must be
    /// empty.
    const warnings = screen.queryAllByRole('status');
    expect(warnings).not.toHaveLength(0);
    for (const warning of warnings) {
      expect(warning.textContent?.trim() ?? '').toBe('');
    }
  });

  it('shows warnings when no blocking errors exist', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'warn:optional', message: 'State is optional' }],
      errorSummary: () => [
        { kind: 'warn:optional', message: 'State is optional' },
      ],
    });

    await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div>Content without nested form field</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const warnings = screen.queryAllByRole('status');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.textContent).toContain('State is optional');
  });

  describe('warningStrategy', () => {
    it('defaults to "on-touch": a warning waits until the field is touched', async () => {
      const touched = signal(false);
      const fieldset = createFieldsetState({
        touched: () => touched(),
        errors: () => [{ kind: 'warn:optional', message: 'State is optional' }],
        errorSummary: () => [
          { kind: 'warn:optional', message: 'State is optional' },
        ],
      });

      const { fixture } = await render(
        `<ngx-form-fieldset [field]="fieldset">
          <div>Content without nested form field</div>
        </ngx-form-fieldset>`,
        {
          imports: [NgxFormFieldset],
          componentProperties: { fieldset },
        },
      );

      const warnings = () => screen.queryAllByRole('status');
      expect(warnings()).not.toHaveLength(0);
      for (const warning of warnings()) {
        expect(warning.textContent?.trim() ?? '').toBe('');
      }

      touched.set(true);
      fixture.detectChanges();

      expect(warnings()).toHaveLength(1);
      expect(warnings()[0]?.textContent).toContain('State is optional');
    });

    it('times warnings independently of strategy: "on-submit" hides the error while a touched field already shows its warning', async () => {
      const fieldset = createFieldsetState({
        errors: () => [
          { kind: 'required', message: 'City required' },
          { kind: 'warn:optional', message: 'State is optional' },
        ],
        errorSummary: () => [
          { kind: 'required', message: 'City required' },
          { kind: 'warn:optional', message: 'State is optional' },
        ],
      });

      await render(
        `<ngx-form-fieldset [field]="fieldset" strategy="on-submit" submittedStatus="unsubmitted">
          <div>Content without nested form field</div>
        </ngx-form-fieldset>`,
        {
          imports: [NgxFormFieldset],
          componentProperties: { fieldset },
        },
      );

      // Blocking error is gated behind 'on-submit' and the form has not
      // been submitted (no submittedStatus bound) — the alert stays empty.
      const errors = screen.queryAllByRole('alert');
      expect(errors).not.toHaveLength(0);
      for (const error of errors) {
        expect(error.textContent?.trim() ?? '').toBe('');
      }

      // The warning follows `warningStrategy` (default 'on-touch', and the
      // field is touched), not `strategy`, so it shows while the error waits.
      const warnings = screen.queryAllByRole('status');
      expect(warnings).toHaveLength(1);
      expect(warnings[0]?.textContent).toContain('State is optional');
    });

    it('forwards an explicit warningStrategy="on-submit" override, delaying warnings until submit', async () => {
      const fieldset = createFieldsetState({
        errors: () => [{ kind: 'warn:optional', message: 'State is optional' }],
        errorSummary: () => [
          { kind: 'warn:optional', message: 'State is optional' },
        ],
      });
      const submittedStatus = signal<'unsubmitted' | 'submitted'>(
        'unsubmitted',
      );

      const { fixture } = await render(
        `<ngx-form-fieldset
          [field]="fieldset"
          warningStrategy="on-submit"
          [submittedStatus]="submittedStatus()"
        >
          <div>Content without nested form field</div>
        </ngx-form-fieldset>`,
        {
          imports: [NgxFormFieldset],
          componentProperties: { fieldset, submittedStatus },
        },
      );

      let warnings = screen.queryAllByRole('status');
      expect(warnings).not.toHaveLength(0);
      for (const warning of warnings) {
        expect(warning.textContent?.trim() ?? '').toBe('');
      }

      submittedStatus.set('submitted');
      fixture.detectChanges();

      warnings = screen.queryAllByRole('status');
      expect(warnings).toHaveLength(1);
      expect(warnings[0]?.textContent).toContain('State is optional');
    });

    it('gives the blocking error visual priority (host class + rendered content) when both are visible at once', async () => {
      const fieldset = createFieldsetState({
        errors: () => [
          { kind: 'required', message: 'City required' },
          { kind: 'warn:optional', message: 'State is optional' },
        ],
        errorSummary: () => [
          { kind: 'required', message: 'City required' },
          { kind: 'warn:optional', message: 'State is optional' },
        ],
      });

      // Default `strategy` and `warningStrategy` are both 'on-touch', and the
      // field is touched, so the error and the warning are visible at the
      // same time.
      const { container } = await render(
        `<ngx-form-fieldset [field]="fieldset">
          <div>Content without nested form field</div>
        </ngx-form-fieldset>`,
        {
          imports: [NgxFormFieldset],
          componentProperties: { fieldset },
        },
      );

      const host = container.querySelector('ngx-form-fieldset');
      expect(
        host?.classList.contains('ngx-signal-form-fieldset--invalid'),
      ).toBe(true);
      // Even though shouldShowWarnings() is independently true, the host
      // class stays off — errors take visual priority (see the host
      // binding's inline comment in form-fieldset.ts).
      expect(
        host?.classList.contains('ngx-signal-form-fieldset--warning'),
      ).toBe(false);

      const errors = screen.getAllByRole('alert');
      expect(errors[0]?.textContent).toContain('City required');

      const warnings = screen.queryAllByRole('status');
      for (const warning of warnings) {
        expect(warning.textContent?.trim() ?? '').toBe('');
      }
    });
  });

  it('prefers fields override for aggregation', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Group error' }],
      errorSummary: () => [{ kind: 'required', message: 'Group error' }],
    });

    const field = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Override error' }],
      errorSummary: () => [{ kind: 'required', message: 'Override error' }],
    });

    await render(
      `<ngx-form-fieldset [field]="fieldset" [fields]="fields">
        <div>Content without nested form field</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset, fields: [field] },
      },
    );

    const errors = screen.getAllByRole('alert');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.textContent).toContain('Override error');
  });

  it('uses custom fieldsetId when provided', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset" fieldsetId="address">
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const errorElement = container.querySelector('#address-error');
    expect(errorElement).not.toBeNull();

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).toHaveAttribute('aria-describedby', 'address-error');
  });

  it('preserves an author-supplied aria-describedby instead of clobbering it', async () => {
    // Regression guard: the `[attr.aria-describedby]` host binding used to
    // return only the managed error/warning id (or `null`), which nulled
    // out any author-supplied value — a common pattern being
    // `<fieldset ngxFormFieldset aria-describedby="pw-rules">` pointing at a
    // sibling hint element the fieldset doesn't own.
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        fieldsetId="address"
        aria-describedby="pw-rules"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).toHaveAttribute('aria-describedby', 'pw-rules address-error');
  });

  it('falls back to the author-supplied aria-describedby alone when no messages are shown', async () => {
    const fieldset = createFieldsetState({
      invalid: () => false,
      valid: () => true,
      errors: () => [],
      errorSummary: () => [],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset" aria-describedby="pw-rules">
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).toHaveAttribute('aria-describedby', 'pw-rules');
  });

  it('renders aggregated messages below content by default', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div class="content">Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    const message = requireElement(host, '.ngx-signal-form-fieldset__messages');
    const content = requireElement(host, '.ngx-signal-form-fieldset__content');

    expect(
      host?.classList.contains('ngx-signal-form-fieldset--messages-bottom'),
    ).toBe(true);
    expect(message).toBeInstanceOf(Node);
    expect(content?.compareDocumentPosition(message)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('renders fieldset summaries as a bulleted list', async () => {
    const fieldset = createFieldsetState({
      errors: () => [
        { kind: 'required', message: 'Street required' },
        { kind: 'minlength', message: 'Street must be longer' },
      ],
      errorSummary: () => [
        { kind: 'required', message: 'Street required' },
        { kind: 'minlength', message: 'Street must be longer' },
      ],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const errorList = container.querySelector(
      'ngx-form-field-error[data-presentation="panel"] .ngx-form-field-error__list',
    );
    expect(errorList?.tagName).toBe('UL');
    expect(errorList?.querySelectorAll('li')).toHaveLength(2);
  });

  it('defaults regular grouped sections to notification feedback without tinting the surface', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Street required' }],
      errorSummary: () => [{ kind: 'required', message: 'Street required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset" fieldsetId="address">
        <div class="content">Projected</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');

    expect(host).toHaveAttribute('data-feedback-appearance', 'notification');
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--surface-invalid'),
    ).toBe(false);
    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="panel"]',
      ),
    ).toHaveTextContent('Street required');
    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="inline"]',
      ),
    ).toBeNull();
  });

  it('defaults the fieldset shell appearance to outline', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    expect(container.querySelector('ngx-form-fieldset')).toHaveAttribute(
      'data-appearance',
      'outline',
    );
  });

  it('exposes the semantic plain appearance on the host data attribute', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset" appearance="plain">
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    expect(container.querySelector('ngx-form-fieldset')).toHaveAttribute(
      'data-appearance',
      'plain',
    );
  });

  it('marks the host aria-busy while the composed headless directive is pending', async () => {
    const fieldset = createFieldsetState({
      pending: () => true,
      errors: () => [],
      errorSummary: () => [],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    // `[attr.aria-busy]` bound to `fieldset.isPending()` from the composed
    // host directive — this asserts the compose wiring works end-to-end.
    expect(host).toHaveAttribute('aria-busy', 'true');
  });

  it('forwards includeNestedErrors through the composed host directive', async () => {
    const fieldset = createFieldsetState({
      errors: () => [],
      errorSummary: () => [{ kind: 'required', message: 'Nested error' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        [includeNestedErrors]="true"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    // Default is `false` (direct errors only). Because the mock's direct
    // `errors()` is empty but `errorSummary()` has an entry, a working
    // input forward of `includeNestedErrors=true` must surface it.
    const errors = container.querySelectorAll('[role="alert"]');
    expect(errors.length).toBe(1);
    expect(errors[0]?.textContent).toContain('Nested error');
  });

  it('applies role="group" and aria-labelledby on custom-element hosts', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset" fieldsetId="personal-info">
        <legend>Personal Information</legend>
        <div class="content">Projected</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    const legend = container.querySelector('ngx-form-fieldset > legend');

    expect(host).toHaveAttribute('role', 'group');
    expect(legend?.id).toBe('personal-info-legend');
    expect(host).toHaveAttribute('aria-labelledby', 'personal-info-legend');
  });

  it.each([
    {
      shape: 'blocking error',
      errors: [{ kind: 'required', message: 'Required' }],
      expectedSuffix: '-error',
    },
    {
      shape: 'warning only',
      errors: [{ kind: 'warn:optional', message: 'Optional' }],
      expectedSuffix: '-warning',
    },
  ])(
    'keeps every aria-describedby / aria-labelledby token whitespace-free and resolvable when fieldsetId has inner whitespace ($shape) (#505)',
    async ({ errors, expectedSuffix }) => {
      allowConsole('warn', 'field name contains inner whitespace');
      // Regression: `${fieldsetId}-error` / `-warning` and `${fieldsetId}-legend`
      // were built by hand from the raw `resolvedFieldsetId()`, while the
      // fieldset's own `<ngx-form-field-error [fieldName]="…">` renders a
      // sanitized id — a `fieldsetId` with inner whitespace made the
      // hand-rolled ids diverge from what was actually in the DOM, and
      // `aria-labelledby`/`aria-describedby` split each raw-space id into two
      // tokens, the second one dangling. The warning-only shape is required
      // here too: `generateErrorId`/`generateWarningId` are separate call
      // sites, and a blocking error alone (`shouldShowErrors()`) never
      // exercises the warning branch (`shouldShowWarnings()`) — reverting
      // `generateWarningId(fieldsetId)` back to raw concatenation left the
      // blocking-error-only version of this test green.
      const fieldset = createFieldsetState({
        errors: () => errors,
        errorSummary: () => errors,
      });

      const { container } = await render(
        `<ngx-form-fieldset [field]="fieldset" fieldsetId="billing address">
        <legend>Billing address</legend>
        <div>Content</div>
      </ngx-form-fieldset>`,
        {
          imports: [NgxFormFieldset],
          componentProperties: { fieldset },
        },
      );

      const host = container.querySelector('ngx-form-fieldset');
      const describedBy = host?.getAttribute('aria-describedby');
      const labelledBy = host?.getAttribute('aria-labelledby');

      expect(describedBy).toBeTruthy();
      expect(labelledBy).toBeTruthy();

      // Sanity check: the expected id is actually present as a single
      // token, not just "some token happens to resolve" — otherwise a
      // reverted implementation that drops the id entirely would also pass
      // the loop below.
      expect(describedBy?.split(' ')).toContain(
        `billing-address${expectedSuffix}`,
      );

      for (const idList of [describedBy, labelledBy]) {
        for (const token of (idList ?? '').split(' ')) {
          expect(token).not.toMatch(/\s/u);
          expect(container.querySelector(`#${token}`)).toBeInTheDocument();
        }
      }
    },
  );

  it('leaves native <fieldset> hosts to use their intrinsic group semantics', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<fieldset ngxFormFieldset [field]="fieldset" fieldsetId="native">
        <legend>Shipping Address</legend>
        <div class="content">Projected</div>
      </fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('fieldset');

    expect(host).not.toHaveAttribute('role');
    expect(host).not.toHaveAttribute('aria-labelledby');
  });

  it('keeps an author aria-labelledby on a native <fieldset> host without a legend', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<h2 id="shipping-heading">Shipping Address</h2>
      <fieldset
        ngxFormFieldset
        [field]="fieldset"
        fieldsetId="native-labelled"
        aria-labelledby="shipping-heading"
      >
        <div class="content">Projected</div>
      </fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    expect(container.querySelector('fieldset')).toHaveAttribute(
      'aria-labelledby',
      'shipping-heading',
    );
  });

  it('renders aggregated messages above content when errorPlacement is top', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset" errorPlacement="top">
        <div class="content">Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    const message = requireElement(host, '.ngx-signal-form-fieldset__messages');
    const content = requireElement(host, '.ngx-signal-form-fieldset__content');

    expect(host).toHaveAttribute('data-error-placement', 'top');
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--messages-top'),
    ).toBe(true);
    expect(content).toBeInstanceOf(Node);
    expect(message?.compareDocumentPosition(content)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('defaults errorPlacement to bottom on the host data attribute', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<ngx-form-fieldset [field]="fieldset">
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');

    // Regression guard for the 1.0.0-rc.7 default change (`top` -> `bottom`).
    expect(host).toHaveAttribute('data-error-placement', 'bottom');
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--messages-bottom'),
    ).toBe(true);
  });

  it('renders the compact ngx-form-field-error when feedbackAppearance="plain"', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        feedbackAppearance="plain"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).toHaveAttribute('data-feedback-appearance', 'plain');
    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="inline"]',
      ),
    ).toHaveTextContent('Required');
    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="panel"]',
      ),
    ).toBeNull();
  });

  it('forces the notification card when feedbackAppearance="notification"', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        feedbackAppearance="notification"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).toHaveAttribute('data-feedback-appearance', 'notification');
    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="panel"]',
      ),
    ).toHaveTextContent('Required');
    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="inline"]',
      ),
    ).toBeNull();
  });

  it('forwards notificationTitle to the grouped notification card', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        notificationTitle="Please review the following"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const title = container.querySelector('.ngx-form-field-error__title');
    expect(title?.textContent).toContain('Please review the following');
  });

  it('renders grouped messages as stacked paragraphs when listStyle="plain"', async () => {
    const fieldset = createFieldsetState({
      errors: () => [
        { kind: 'required', message: 'First required' },
        { kind: 'minlength', message: 'Too short' },
      ],
      errorSummary: () => [
        { kind: 'required', message: 'First required' },
        { kind: 'minlength', message: 'Too short' },
      ],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        listStyle="plain"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    expect(
      container.querySelector(
        'ngx-form-field-error[data-presentation="panel"] .ngx-form-field-error__list',
      ),
    ).toBeNull();
    expect(
      container.querySelectorAll(
        'ngx-form-field-error[data-presentation="panel"] .ngx-form-field-error__message',
      ),
    ).toHaveLength(2);
  });

  it('exposes surfaceTone as a data attribute for consumer styling', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        surfaceTone="info"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).toHaveAttribute('data-surface-tone', 'info');
  });

  it('tints the surface when validationSurface="always" and errors are showing', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        validationSurface="always"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).toHaveAttribute('data-validation-surface', 'always');
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--surface-invalid'),
    ).toBe(true);
  });

  it('tints the warning surface when validationSurface="always" and only warnings exist', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'warn:soft', message: 'Warning' }],
      errorSummary: () => [{ kind: 'warn:soft', message: 'Warning' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        validationSurface="always"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--surface-warning'),
    ).toBe(true);
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--surface-invalid'),
    ).toBe(false);
  });

  it('leaves the surface neutral when validationSurface="never"', async () => {
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        validationSurface="never"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--surface-invalid'),
    ).toBe(false);
    expect(
      host?.classList.contains('ngx-signal-form-fieldset--surface-warning'),
    ).toBe(false);
  });

  it('omits aria-describedby when showErrors is false even on an invalid fieldset', async () => {
    // Regression guard: without the `showMessages()` gate on describedByIds,
    // the host would advertise `${fieldsetId}-error` while the rendered
    // notification strips its id because the message list is empty.
    const fieldset = createFieldsetState({
      errors: () => [{ kind: 'required', message: 'Required' }],
      errorSummary: () => [{ kind: 'required', message: 'Required' }],
    });

    const { container } = await render(
      `<ngx-form-fieldset
        [field]="fieldset"
        fieldsetId="no-announce"
        [showErrors]="false"
      >
        <div>Content</div>
      </ngx-form-fieldset>`,
      {
        imports: [NgxFormFieldset],
        componentProperties: { fieldset },
      },
    );

    const host = container.querySelector('ngx-form-fieldset');
    expect(host).not.toHaveAttribute('aria-describedby');
    expect(container.querySelector('#no-announce-error')).toBeNull();
  });
  describe('host role', () => {
    // A non-native host exposes `role="group"` only when something names it;
    // an unnamed group would be flagged by axe.
    it.each([
      {
        name: 'a projected legend',
        attributes: '',
        content: '<legend>Billing</legend>',
        role: 'group',
      },
      {
        name: 'an author aria-label',
        attributes: 'aria-label="Billing"',
        content: '',
        role: 'group',
      },
      {
        name: 'an author aria-labelledby',
        attributes: 'aria-labelledby="billing-heading"',
        content: '',
        role: 'group',
      },
      { name: 'no accessible name', attributes: '', content: '', role: null },
    ])(
      'a custom element with $name gets role=$role',
      async ({ attributes, content, role }) => {
        const fieldset = createFieldsetState();

        const { container } = await render(
          `<ngx-form-fieldset [field]="fieldset" ${attributes}>
            ${content}<div>Content</div>
          </ngx-form-fieldset>`,
          { imports: [NgxFormFieldset], componentProperties: { fieldset } },
        );

        const host = requireElement(container, 'ngx-form-fieldset');
        expect(host.getAttribute('role')).toBe(role);
      },
    );
  });

  describe('unknown input values', () => {
    // Dynamic bindings can feed a literal the union type does not allow.
    it.each([
      { prop: 'appearance', attr: 'data-appearance', fallback: 'outline' },
      {
        prop: 'feedbackAppearance',
        attr: 'data-feedback-appearance',
        fallback: 'notification',
      },
      { prop: 'surfaceTone', attr: 'data-surface-tone', fallback: 'default' },
      {
        prop: 'validationSurface',
        attr: 'data-validation-surface',
        fallback: 'never',
      },
    ])(
      'falls back to "$fallback" and logs for an unknown $prop',
      async ({ prop, attr, fallback }) => {
        expectConsole('error', `NgxFormFieldset: unknown ${prop} "weird"`);
        const fieldset = createFieldsetState();

        const { container } = await render(
          `<ngx-form-fieldset [field]="fieldset" [${prop}]="value">
            <div>Content</div>
          </ngx-form-fieldset>`,
          {
            imports: [NgxFormFieldset],
            componentProperties: { fieldset, value: 'weird' },
          },
        );

        expect(requireElement(container, 'ngx-form-fieldset')).toHaveAttribute(
          attr,
          fallback,
        );
      },
    );

    it('warns that notificationTitle is ignored for feedbackAppearance="plain"', async () => {
      expectConsole('warn', 'notificationTitle is ignored');
      const fieldset = createFieldsetState({
        errors: () => [{ kind: 'required', message: 'Required' }],
        errorSummary: () => [{ kind: 'required', message: 'Required' }],
      });

      const { container } = await render(
        `<ngx-form-fieldset
          [field]="fieldset"
          feedbackAppearance="plain"
          notificationTitle="Please review"
        >
          <div>Content</div>
        </ngx-form-fieldset>`,
        { imports: [NgxFormFieldset], componentProperties: { fieldset } },
      );

      expect(
        container.querySelector('.ngx-form-field-error__title'),
      ).toBeNull();
    });
  });

  it('exposes the directive through exportAs="ngxFormFieldset"', async () => {
    const fieldset = createFieldsetState();

    const { container } = await render(
      `<ngx-form-fieldset #group="ngxFormFieldset" [field]="fieldset" errorPlacement="top">
        <div>Content</div>
      </ngx-form-fieldset>
      <output>{{ group.errorPlacement() }}</output>`,
      { imports: [NgxFormFieldset], componentProperties: { fieldset } },
    );

    expect(requireElement(container, 'output')).toHaveTextContent('top');
  });
});
