import { Component, input } from '@angular/core';

@Component({
  selector: 'ngx-card',

  host: {
    class: 'block rounded-xl shadow-sm',
    '[class.border]': "variant() === 'primary-outline'",
    '[class.border-accent-border]': "variant() === 'primary-outline'",
  },
  template: `
    <div
      class="ngx-card__inner p-card flex flex-col gap-4 rounded-xl"
      [class.bg-accent-soft]="variant() === 'educational'"
      [class.bg-bg-elevated]="variant() !== 'educational'"
    >
      <ng-content></ng-content>
    </div>
  `,
})
export class CardComponent {
  variant = input<'default' | 'primary-outline' | 'educational'>('default');
  labelledBy = input<string | null>(null);
}
