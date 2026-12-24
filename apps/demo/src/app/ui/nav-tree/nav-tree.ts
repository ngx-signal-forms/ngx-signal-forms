import { Component, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { type CategoryId, NAV_CATEGORIES } from '../../examples';

@Component({
  selector: 'ngx-nav-tree',

  imports: [RouterLink, RouterLinkActive],
  host: {
    class: 'nav-tree-host',
  },
  styleUrl: './nav-tree.scss',
  templateUrl: './nav-tree.html',
})
export class NavTreeComponent {
  readonly #router = inject(Router);

  protected readonly categories = NAV_CATEGORIES;

  readonly #currentPath = toSignal(
    this.#router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.#router.url.split('?')[0] ?? ''),
    ),
    { initialValue: this.#router.url.split('?')[0] ?? '' },
  );

  protected readonly expandedId = linkedSignal(
    () =>
      NAV_CATEGORIES.find(({ id }) => this.#currentPath().startsWith(`/${id}/`))
        ?.id,
  );

  protected isOpen(id: CategoryId): boolean {
    return this.expandedId() === id;
  }

  protected toggle(id: CategoryId): void {
    this.expandedId.update((current) => (current === id ? undefined : id));
  }
}
