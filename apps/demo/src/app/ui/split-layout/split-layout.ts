import { Component, input } from '@angular/core';

@Component({
  selector: 'ngx-split-layout',

  styles: `
    :host {
      display: block;
    }
  `,
  template: `
    <!-- Pages put their section headings (h3) inside the example; this
         keeps the outline h1 → h2 → h3 for screen-reader navigation. -->
    <h2 class="sr-only">{{ heading() }}</h2>
    <div class="gap-section grid grid-cols-1 items-start @3xl:grid-cols-2">
      <div class="@container w-full min-w-0">
        <ng-content select="[left]" />
      </div>
      <div class="@container w-full min-w-0">
        <ng-content select="[right]" />
      </div>
    </div>
  `,
})
export class SplitLayoutComponent {
  /** Visually hidden heading for the example region. */
  readonly heading = input('Live example');
}
