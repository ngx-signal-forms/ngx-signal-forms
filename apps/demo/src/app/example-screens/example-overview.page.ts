import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Example, getLivePath, TOOLKIT_FEATURES } from '../examples';
import { CodeTextComponent } from './code-text';
import { ExampleHeaderComponent } from './example-header';

const DOCS_URL =
  'https://github.com/ngx-signal-forms/ngx-signal-forms/blob/main/docs/';

/** Shows why an example exists and which toolkit features it uses. */
@Component({
  selector: 'ngx-example-overview-page',
  imports: [CodeTextComponent, ExampleHeaderComponent, RouterLink],
  styles: `
    .columns {
      display: grid;
      gap: calc(var(--spacing-section) * 1.25);
    }

    h2 {
      margin-block-end: 0.5rem;
      font-size: var(--text-xl);
      font-weight: 600;
      line-height: 1.3;
    }

    .why {
      display: grid;
      align-content: start;
      justify-items: start;
      gap: 0.75rem;

      p {
        max-width: 62ch;
      }
    }

    .open {
      margin-block-start: 0.75rem;
    }

    dl > div {
      display: grid;
      gap: 0.25rem;
      padding-block: 1rem;
      border-block-start: 1px solid var(--color-border);

      &:last-child {
        border-block-end: 1px solid var(--color-border);
      }
    }

    dt {
      font-weight: 600;
    }

    dd {
      font-size: var(--text-sm);
      color: var(--color-text-muted);
    }

    dd a {
      display: inline-flex;
      align-items: center;
      min-height: 1.75rem;
      color: var(--color-link);
      text-decoration: underline;
      text-underline-offset: 0.2em;

      &:hover {
        color: var(--color-link-hover);
      }
    }

    @container (width >= 42rem) {
      .columns {
        grid-template-columns: 5fr 7fr;
        gap: 3rem;
      }
    }

    @container (width < 30rem) {
      .open {
        width: 100%;
      }
    }
  `,
  template: `
    <ngx-example-header [example]="example()" view="overview" />

    <div class="columns">
      <section class="why" aria-labelledby="example-why">
        <h2 id="example-why">Why this example</h2>
        @for (paragraph of example().content.why; track $index) {
          <p><ngx-code-text [text]="paragraph" /></p>
        }
        <a class="btn-primary open" [routerLink]="livePath()"
          >Open live example</a
        >
      </section>

      <section aria-labelledby="example-features">
        <h2 id="example-features">Toolkit features used</h2>
        <dl>
          @for (item of features(); track item.name) {
            <div>
              <dt><ngx-code-text [text]="item.name" /></dt>
              <dd><ngx-code-text [text]="item.use" /></dd>
              <dd>
                <a [href]="item.docsUrl">{{ item.docsLabel }}</a>
              </dd>
            </div>
          }
        </dl>
      </section>
    </div>
  `,
})
export class ExampleOverviewPage {
  /** From the route data. */
  readonly example = input.required<Example>();

  protected readonly livePath = computed(() => getLivePath(this.example()));
  protected readonly features = computed(() =>
    this.example().content.features.map(({ feature, use }) => {
      const { name, docs } = TOOLKIT_FEATURES[feature];
      return {
        name,
        use,
        docsUrl: new URL(docs.file, DOCS_URL).href,
        docsLabel: docs.label,
      };
    }),
  );
}
