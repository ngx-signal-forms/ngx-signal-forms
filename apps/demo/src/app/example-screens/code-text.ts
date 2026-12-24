import { Component, computed, input } from '@angular/core';

/** Renders text, with the parts between backticks as `<code>` elements. */
@Component({
  selector: 'ngx-code-text',
  // One line: a line break would add a space between the parts.
  // oxfmt-ignore
  template: `@for (part of parts(); track $index) {@if ($odd) {<code class="code-inline">{{ part }}</code>} @else {{{ part }}}}`,
})
export class CodeTextComponent {
  readonly text = input.required<string>();

  /** Splitting on the backtick puts code at the odd positions. */
  protected readonly parts = computed(() => this.text().split('`'));
}
