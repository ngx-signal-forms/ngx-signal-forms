import { render } from '@testing-library/angular';
import { describe, expect, it } from 'vitest';
import { CodeTextComponent } from './code-text';

async function setup(text: string) {
  const { container } = await render(CodeTextComponent, { inputs: { text } });
  const code = [...container.querySelectorAll('code')].map(
    (element) => element.textContent,
  );
  return { container, code };
}

describe('CodeTextComponent', () => {
  it('renders the parts between backticks as code, with the spacing kept', async () => {
    const { container, code } = await setup('Sets `a` and `b`, then stops.');

    expect(code).toEqual(['a', 'b']);
    expect(container.textContent).toBe('Sets a and b, then stops.');
  });

  it('shows HTML as text', async () => {
    const { container, code } = await setup('On `<form>`, not <b>bold</b>.');

    expect(code).toEqual(['<form>']);
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toBe('On <form>, not <b>bold</b>.');
  });
});
