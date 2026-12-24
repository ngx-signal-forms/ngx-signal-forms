import { render, screen } from '@testing-library/angular';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { yourFirstForm } from '../01-getting-started/your-first-form/your-first-form.example';
import { ExampleGuideComponent } from './example-guide';
import { GUIDE_CLOSED_KEY, GuideStateService } from './guide-state.service';

async function setup() {
  const { fixture } = await render(ExampleGuideComponent, {
    inputs: { content: yourFirstForm.content },
  });
  const guide = screen.getByRole<HTMLDetailsElement>('group');
  const state = fixture.debugElement.injector.get(GuideStateService);
  return { guide, state };
}

function close(guide: HTMLDetailsElement): void {
  guide.open = false;
  guide.dispatchEvent(new Event('toggle'));
}

describe('ExampleGuideComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('starts open', async () => {
    const { guide } = await setup();
    expect(guide.open).toBe(true);
  });

  it('stores the choice and starts closed the next time', async () => {
    const { guide } = await setup();
    close(guide);

    expect(localStorage.getItem(GUIDE_CLOSED_KEY)).toBe('1');
    expect(new GuideStateService().open()).toBe(false);
  });

  it('renders closed when the stored choice is closed', async () => {
    localStorage.setItem(GUIDE_CLOSED_KEY, '1');
    const { guide } = await setup();
    expect(guide.open).toBe(false);
  });

  it('works without storage', async () => {
    const fail = () => {
      throw new Error('Storage is not available');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);

    const { guide, state } = await setup();
    expect(guide.open).toBe(true);

    close(guide);
    expect(state.open()).toBe(false);
  });
});
