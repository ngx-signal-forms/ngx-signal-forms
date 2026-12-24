import { DEMO_PATHS } from '@ngx-signal-forms/demo-shared';
import { describe, expect, it } from 'vitest';
import {
  DEMO_PAGES,
  EXAMPLES,
  findPage,
  getLivePath,
  getRouteTitle,
  NAV_CATEGORIES,
  SITE_NAME,
} from '.';

describe('demo pages', () => {
  it('lists each path once', () => {
    const paths = DEMO_PAGES.map(({ path }) => path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('gives each page its own title', () => {
    const titles = DEMO_PAGES.map(({ title }) => title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const title of titles)
      expect(title).toMatch(/\S · ngx-signal-forms$/u);
  });

  it('lists the overview and the live page of each example', () => {
    const paths = DEMO_PAGES.map(({ path }) => path);
    for (const example of EXAMPLES) {
      expect(paths).toContain(example.path);
      expect(paths).toContain(getLivePath(example));
    }
  });

  it('links each example once in the navigation', () => {
    const links = NAV_CATEGORIES.flatMap((category) => category.links);
    for (const { path } of EXAMPLES) {
      expect(links.filter((link) => link.path === path)).toHaveLength(1);
    }
  });

  it('returns the site name for an unknown path', () => {
    expect(getRouteTitle('/not-a-page')).toBe(SITE_NAME);
  });
});

describe('findPage', () => {
  it.each([
    [`${DEMO_PATHS.routedSteps}/time-slot`, DEMO_PATHS.routedSteps],
    [
      '/form-field-wrapper/fieldset-appearance',
      '/form-field-wrapper/fieldset-appearance',
    ],
    [
      '/form-field-wrapper/fieldset-appearance/feedback/child',
      '/form-field-wrapper/fieldset-appearance/feedback',
    ],
    [
      '/getting-started/your-first-form/live',
      '/getting-started/your-first-form/live',
    ],
  ])('maps %s to the page %s', (path, page) => {
    expect(findPage(path)?.path).toBe(page);
  });

  it('finds no page for an unknown path', () => {
    expect(findPage('/not-a-page/child')).toBeUndefined();
    // A shared text prefix is not ownership.
    expect(findPage(`${DEMO_PATHS.autosave}-draft`)).toBeUndefined();
  });
});
