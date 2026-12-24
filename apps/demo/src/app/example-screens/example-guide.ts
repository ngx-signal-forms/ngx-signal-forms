import { Component, computed, inject, input } from '@angular/core';
import { type ExampleContent, TOOLKIT_FEATURES } from '../examples';
import { CodeTextComponent } from './code-text';
import { GuideStateService } from './guide-state.service';

/** The collapsible "Try this" steps and "How it's used" notes. */
@Component({
  selector: 'ngx-example-guide',
  imports: [CodeTextComponent],
  styles: `
    :host {
      display: block;
      margin-block-end: var(--spacing-section);
    }

    details {
      border: 1px solid var(--color-accent-border);
      border-radius: var(--radius-xl);
      background: var(--color-bg-elevated);
    }

    summary {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      min-height: 3rem;
      padding: 0.5rem var(--spacing-card);
      border-radius: inherit;
      cursor: pointer;
      list-style: none;

      &::-webkit-details-marker {
        display: none;
      }

      &:hover {
        background: var(--color-surface-hover);
      }
    }

    svg {
      flex: none;
      width: 1rem;
      height: 1rem;
      color: var(--color-text-muted);
      transition: transform 150ms ease;
    }

    details[open] svg {
      transform: rotate(90deg);
    }

    h2 {
      font-size: var(--text-lg);
      font-weight: 600;
      line-height: 1.3;
    }

    .content {
      display: grid;
      gap: 1.5rem 2rem;
      padding: 0.5rem var(--spacing-card) var(--spacing-card);
      font-size: var(--text-sm);
      line-height: 1.5;
    }

    h3 {
      margin-block-end: 0.5rem;
      font-size: var(--text-base);
      font-weight: 600;
    }

    ol {
      padding-inline-start: 1.4rem;
      list-style: decimal;
    }

    li + li {
      margin-block-start: 0.75rem;
    }

    li p + p {
      color: var(--color-text-muted);
    }

    @container (width >= 42rem) {
      .content {
        grid-template-columns: 1fr 1fr;
      }
    }
  `,
  template: `
    <details [open]="state.open()" (toggle)="onToggle($event)">
      <summary>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
        <h2>Guide to this example</h2>
      </summary>
      <div class="content">
        <section>
          <h3>Try this</h3>
          <ol>
            @for (step of content().tryThis; track $index) {
              <li>
                <p><ngx-code-text [text]="step.action" /></p>
                <p><ngx-code-text [text]="step.watchFor" /></p>
              </li>
            }
          </ol>
        </section>
        <section>
          <h3>How it's used</h3>
          <!-- Safari drops the list role from an unstyled list. -->
          <ul role="list">
            @for (note of notes(); track note.name) {
              <li>
                <p><ngx-code-text [text]="note.name" /></p>
                <p><ngx-code-text [text]="note.where" /></p>
              </li>
            }
          </ul>
        </section>
      </div>
    </details>
  `,
})
export class ExampleGuideComponent {
  readonly content = input.required<ExampleContent>();

  protected readonly state = inject(GuideStateService);
  protected readonly notes = computed(() =>
    this.content().howItsUsed.map(({ feature, where }) => ({
      name: TOOLKIT_FEATURES[feature].name,
      where,
    })),
  );

  protected onToggle(event: Event): void {
    const { target } = event;
    if (target instanceof HTMLDetailsElement) this.state.setOpen(target.open);
  }
}
