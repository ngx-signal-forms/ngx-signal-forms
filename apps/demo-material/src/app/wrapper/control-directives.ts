import {
  afterEveryRender,
  Directive,
  ElementRef,
  forwardRef,
  inject,
  Injector,
  signal,
  type Provider,
  type Signal,
} from '@angular/core';
import { ErrorStateMatcher } from '@angular/material/core';
import {
  isElementCssVisible,
  NGX_SIGNAL_FORM_ARIA_MODE,
  type NgxSignalFormControlAriaMode,
} from '@ngx-signal-forms/toolkit';
import { NgxMatWarningAwareErrorStateMatcher } from './warning-aware-error-state-matcher';

/**
 * Frozen signal that yields `'manual'` for every read. Re-used by every
 * per-control directive in this file — Material's `MatFormFieldControl`
 * always owns `aria-describedby` on the projected control, so auto-aria
 * must always stand aside on a Material setup.
 */
const MANUAL_ARIA_MODE: Signal<NgxSignalFormControlAriaMode | null> =
  signal('manual');

/**
 * Provider tuple shared by every concrete `NgxMatBoundControl` subclass:
 * forces `manual` ARIA mode and registers the directive instance under
 * the abstract `NgxMatBoundControl` token so `MatFormFieldWrapper`'s
 * `contentChildren` query finds it.
 *
 * Angular does not inherit `@Directive({ providers })` metadata across
 * subclasses, so each per-control directive must spread these providers
 * directly. Centralising them here keeps the four directives in lockstep.
 */
function ngxMatBoundControlProviders(
  self: () => new (...args: never[]) => NgxMatBoundControl,
): Provider[] {
  return [
    { provide: NGX_SIGNAL_FORM_ARIA_MODE, useValue: MANUAL_ARIA_MODE },
    { provide: NgxMatBoundControl, useExisting: forwardRef(self) },
    // One matcher per control, so it can read the control's own field and the
    // strategy of the surrounding form.
    {
      provide: ErrorStateMatcher,
      useClass: NgxMatWarningAwareErrorStateMatcher,
    },
  ];
}

/**
 * Abstract base for Material per-control directives.
 *
 * Used as the query token by `MatFormFieldWrapper`:
 * `contentChildren(NgxMatBoundControl)` finds every concrete per-control
 * directive in one shot regardless of which Material control kind it wraps.
 *
 * Concrete directives register themselves under this token via
 * `ngxMatBoundControlProviders(() => Self)` — the canonical Angular
 * pattern for queryable abstract bases (mirrors `MatFormFieldControl` /
 * `MatInput` / `MatSelect`).
 *
 * ## Why not host-directive composition over the toolkit's
 *    `NgxSignalFormControl`?
 *
 * Angular's host-directive metadata supports forwarding consumer-bound
 * inputs but does **not** support setting default input values. There is
 * therefore no way to compose the toolkit directive AND force its
 * `ariaMode` to `'manual'` at construction time. Two paths remain:
 *
 * - Have consumers write `ngxSignalFormControlAria="manual"` on every
 *   Material control (the previous iteration of this demo). The boilerplate
 *   that produced is exactly what this refactor removes.
 * - A Material-specific base class that hardcodes `manual` via a direct
 *   `NGX_SIGNAL_FORM_ARIA_MODE` provider. One small abstract class, no
 *   per-control consumer ceremony, single compile-time guarantee that
 *   auto-aria always stands aside on Material.
 *
 * The published `@ngx-signal-forms/material` package re-exports this base
 * class so consumers can extend it for custom Material controls (e.g. their
 * own `MatFormFieldControl` implementor).
 *
 * **Layout gate on the real `aria-invalid`:** Material writes the real
 * `aria-invalid` on this directive's own host element — `errorState`,
 * evaluated through `NgxMatWarningAwareErrorStateMatcher`
 * (`warning-aware-error-state-matcher.ts`) — entirely outside this
 * directive's control, and Material's writer has no concept of layout. Left
 * alone, the attribute survives a control that loses its layout box (a
 * collapsed `<details>`, an inactive tab panel).
 *
 * A remove-only correction (drop the attribute while hidden, trust Material
 * to rewrite it once the element is visible again) does not hold up:
 * Angular's `[attr.aria-invalid]="errorState"` host binding only touches the
 * DOM when `errorState` itself changes value between renders. Reopening a
 * collapsed container does not change `errorState` — the field's validity
 * did not change, only its layout did — so the binding sees no diff and
 * never rewrites the attribute this directive just removed. The constructor
 * below therefore caches the last value it observed on the host and
 * actively restores it once the element regains a layout box and Material
 * has not independently written a fresh one; it never overwrites a value
 * Material *did* just write (a real `errorState` change lands before this
 * hook runs, in the regular change-detection pass), so this stays a
 * corrective layer, not a second writer racing `ariaMode="manual"`.
 */
@Directive({})
export abstract class NgxMatBoundControl {
  readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const injector = inject(Injector);
    let lastKnownAriaInvalid: string | null = null;
    let wasHidden = false;

    afterEveryRender(
      {
        // `isElementCssVisible` is a layout read, so it belongs in
        // `earlyRead`: effects flush before render hooks and would report
        // pre-layout geometry.
        earlyRead: () => isElementCssVisible(this.elementRef.nativeElement),
        write: (visible) => {
          const el = this.elementRef.nativeElement;
          const current = el.getAttribute('aria-invalid');

          if (!visible) {
            wasHidden = true;
            if (current !== null) {
              lastKnownAriaInvalid = current;
            }
            el.removeAttribute('aria-invalid');
            return;
          }

          // Restore only on the way back from hidden. While the control stays
          // visible, a missing attribute is Material's own decision: it removes
          // `aria-invalid` from an empty required input.
          if (wasHidden && current === null && lastKnownAriaInvalid !== null) {
            el.setAttribute('aria-invalid', lastKnownAriaInvalid);
          } else {
            lastKnownAriaInvalid = current;
          }
          wasHidden = false;
        },
      },
      { injector },
    );
  }
}

/**
 * Material text input — both `<input matInput>` and `<textarea matInput>`.
 * The toolkit treats every input `type` (text, email, number, …) the same
 * for kind/ARIA/strategy purposes, so a single directive covers them all.
 *
 * @example
 * ```html
 * <mat-form-field [ngxMatFormField]="form.email">
 *   <mat-label>Email</mat-label>
 *   <input matInput [formField]="form.email" ngxMatTextControl />
 * </mat-form-field>
 * ```
 */
@Directive({
  selector:
    'input[matInput][ngxMatTextControl], textarea[matInput][ngxMatTextControl]',
  providers: ngxMatBoundControlProviders(() => NgxMatTextControl),
})
export class NgxMatTextControl extends NgxMatBoundControl {}

/**
 * Material select — `<mat-select>` host element.
 *
 * @example
 * ```html
 * <mat-form-field [ngxMatFormField]="form.topic">
 *   <mat-label>Topic</mat-label>
 *   <mat-select [formField]="form.topic" ngxMatSelectControl>...</mat-select>
 * </mat-form-field>
 * ```
 */
@Directive({
  selector: 'mat-select[ngxMatSelectControl]',
  providers: ngxMatBoundControlProviders(() => NgxMatSelectControl),
})
export class NgxMatSelectControl extends NgxMatBoundControl {}

/**
 * Material checkbox — `<mat-checkbox>` host element.
 *
 * `<mat-checkbox>` does not implement `MatFormFieldControl`, so it lives
 * outside `<mat-form-field>`. Pair it with `*ngxMatFeedback` adjacent to
 * render errors and warnings in Material's idiom.
 */
@Directive({
  selector: 'mat-checkbox[ngxMatCheckboxControl]',
  providers: ngxMatBoundControlProviders(() => NgxMatCheckboxControl),
})
export class NgxMatCheckboxControl extends NgxMatBoundControl {}

/**
 * Material slide toggle — `<mat-slide-toggle>` host element.
 *
 * Behaves identically to `NgxMatCheckboxControl` for kind/ARIA purposes
 * (the toolkit treats `role="switch"` as a checkbox variant). Dedicated
 * directive for symmetry with Material's per-control naming and so the
 * future `@ngx-signal-forms/material` package can diverge if a switch-vs-
 * checkbox semantic distinction surfaces.
 */
@Directive({
  selector: 'mat-slide-toggle[ngxMatSlideToggleControl]',
  providers: ngxMatBoundControlProviders(() => NgxMatSlideToggleControl),
})
export class NgxMatSlideToggleControl extends NgxMatBoundControl {}
