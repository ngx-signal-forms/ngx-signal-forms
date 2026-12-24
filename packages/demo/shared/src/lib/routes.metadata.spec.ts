import { DEMO_CATEGORIES, DEMO_PATHS } from './routes.metadata';

interface DemoLink {
  readonly path: string;
  readonly hasControls: boolean;
}

const links = DEMO_CATEGORIES.flatMap<DemoLink>((category) => category.links);

describe('routes.metadata', () => {
  it('has one category link for each demo path', () => {
    const paths = Object.values(DEMO_PATHS);

    expect(links).toHaveLength(paths.length);
    expect(new Set(links.map(({ path }) => path))).toEqual(new Set(paths));
  });

  it('advertises expected display controls for representative routes', () => {
    const advertised = Object.fromEntries(
      links.map(({ path, hasControls }) => [path, hasControls]),
    );

    expect(advertised[DEMO_PATHS.fieldsetAppearance]).toBe(true);
    expect(advertised[DEMO_PATHS.storeBinding]).toBe(true);
    expect(advertised[DEMO_PATHS.errorMessageSignal]).toBe(false);
    expect(advertised[DEMO_PATHS.singleModelWizard]).toBe(false);
  });
});
