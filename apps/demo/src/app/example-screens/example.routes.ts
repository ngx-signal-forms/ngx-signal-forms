import type { Routes } from '@angular/router';
import {
  type CategoryId,
  examplesIn,
  getLivePath,
  getRouteTitle,
} from '../examples';

/** The overview and live routes of each example in a category. */
export function exampleRoutes(category: CategoryId): Routes {
  const prefix = `/${category}/`;
  return examplesIn(category).flatMap((example) => {
    const livePath = getLivePath(example);
    return [
      {
        path: example.path.slice(prefix.length),
        title: getRouteTitle(example.path),
        data: { example },
        loadComponent: () =>
          import('./example-overview.page').then((m) => m.ExampleOverviewPage),
      },
      {
        path: livePath.slice(prefix.length),
        title: getRouteTitle(livePath),
        data: { example },
        resolve: { component: () => example.loadComponent() },
        loadComponent: () =>
          import('./live-example.page').then((m) => m.LiveExamplePage),
      },
    ];
  });
}
