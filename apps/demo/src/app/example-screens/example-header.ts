import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Example, getLivePath } from '../examples';
import { CodeTextComponent } from './code-text';

/** The title, the links between the two screens, and the purpose. */
@Component({
  selector: 'ngx-example-header',
  imports: [CodeTextComponent, RouterLink],
  styles: `
    :host {
      display: block;
      margin-block-end: var(--spacing-section);
    }

    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem 1.5rem;
    }

    h1 {
      margin: 0;
    }

    nav {
      display: flex;
      gap: 0.25rem;
      padding: 0.25rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-2xl);
      corner-shape: squircle;
      background: var(--color-bg-elevated);
    }

    a {
      display: grid;
      place-items: center;
      min-height: 2.75rem;
      padding: 0.25rem 1rem;
      border-radius: var(--radius-xl);
      corner-shape: squircle;
      font-size: var(--text-sm);
      font-weight: 500;
      color: var(--color-text-muted);
      white-space: nowrap;

      &:hover {
        background: var(--color-surface-hover);
        color: var(--color-text);
      }

      &[aria-current] {
        background: var(--color-selected);
        color: var(--color-on-selected);
        font-weight: 600;
      }
    }

    p {
      max-width: 68ch;
      margin-block-start: 0.75rem;
    }

    @container (width < 30rem) {
      nav {
        width: 100%;
      }

      a {
        flex: 1;
      }
    }

    @media (forced-colors: active) {
      a[aria-current] {
        outline: 2px solid;
        outline-offset: -2px;
      }
    }
  `,
  template: `
    <header>
      <div class="top">
        <!-- The shell moves focus here after a route change (#571). -->
        <h1 class="page-title" tabindex="-1">{{ example().title }}</h1>
        <nav [attr.aria-label]="example().title">
          <a
            [routerLink]="example().path"
            [attr.aria-current]="view() === 'overview' ? 'page' : null"
            >Overview</a
          >
          <a
            [routerLink]="livePath()"
            [attr.aria-current]="view() === 'live' ? 'page' : null"
            >Live example</a
          >
        </nav>
      </div>
      <p class="page-subtitle">
        <ngx-code-text [text]="example().content.purpose" />
      </p>
    </header>
  `,
})
export class ExampleHeaderComponent {
  readonly example = input.required<Example>();
  readonly view = input.required<'overview' | 'live'>();

  protected readonly livePath = computed(() => getLivePath(this.example()));
}
