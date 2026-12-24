import { DEMO_CATEGORIES } from '@ngx-signal-forms/demo-shared';
import type { Example } from './define-example';
import { EXAMPLES } from './examples';

export const SITE_NAME = 'ngx-signal-forms';

export type CategoryId = (typeof DEMO_CATEGORIES)[number]['id'];

export interface NavLink {
  readonly path: string;
  readonly label: string;
  readonly hasControls: boolean;
}

export interface NavCategory {
  readonly id: CategoryId;
  readonly label: string;
  readonly links: readonly NavLink[];
}

/** One URL of the demo. */
export interface DemoPage {
  readonly path: string;
  readonly title: string;
  readonly hasControls: boolean;
  readonly isOverview: boolean;
}

export function getLivePath(example: Pick<Example, 'path'>): string {
  return `${example.path}/live`;
}

export function examplesIn(category: CategoryId): readonly Example[] {
  return EXAMPLES.filter(({ path }) => path.startsWith(`/${category}/`));
}

function hasControls({ controls }: Example): boolean {
  return Object.keys(controls).length > 0;
}

/**
 * The examples with a definition, then the hand-kept entries of the examples
 * that do not have one yet (#602, #603, #604).
 */
export const NAV_CATEGORIES: readonly NavCategory[] = DEMO_CATEGORIES.map(
  ({ id, label, links }) => ({
    id,
    label,
    links: [
      ...examplesIn(id).map((example) => ({
        path: example.path,
        label: example.title,
        hasControls: hasControls(example),
      })),
      ...links,
    ],
  }),
);

export const DEMO_PAGES: readonly DemoPage[] = [
  ...EXAMPLES.flatMap((example) => [
    {
      path: example.path,
      title: `${example.title} · ${SITE_NAME}`,
      hasControls: false,
      isOverview: true,
    },
    {
      path: getLivePath(example),
      title: `Live example: ${example.title} · ${SITE_NAME}`,
      hasControls: hasControls(example),
      isOverview: false,
    },
  ]),
  ...DEMO_CATEGORIES.flatMap<NavLink>(({ links }) => links).map((link) => ({
    path: link.path,
    title: `${link.label} · ${SITE_NAME}`,
    hasControls: link.hasControls,
    isOverview: false,
  })),
];

/**
 * The page that owns a URL path: the page itself, or the one with the longest
 * path above it. A child route, such as a routed form step, belongs to its
 * page.
 */
export function findPage(path: string): DemoPage | undefined {
  let owner: DemoPage | undefined;
  for (const page of DEMO_PAGES) {
    const owns = path === page.path || path.startsWith(`${page.path}/`);
    if (owns && page.path.length > (owner?.path.length ?? 0)) owner = page;
  }
  return owner;
}

/** The document title of a page, or the site name for an unknown path. */
export function getRouteTitle(path: string): string {
  return DEMO_PAGES.find((page) => page.path === path)?.title ?? SITE_NAME;
}
