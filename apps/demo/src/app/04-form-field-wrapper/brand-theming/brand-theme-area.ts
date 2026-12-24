import { Component, input } from '@angular/core';

/**
 * Puts the brand palette on its content. The palette is a part of what the
 * brand theming example teaches, so it lives with that example.
 */
@Component({
  selector: 'ngx-brand-theme-area',
  host: { '[attr.data-brand-theme]': 'brandTheme()' },
  styleUrl: './brand-theming.theme.css',
  template: `<ng-content />`,
})
export class BrandThemeAreaComponent {
  /** `null` when the example has no brand theme control. */
  readonly brandTheme = input.required<boolean | null>();
}
