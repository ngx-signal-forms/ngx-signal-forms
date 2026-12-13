import { userEvent } from '@testing-library/user-event';

/**
 * Enters text through a real `userEvent` focus + paste cycle instead of
 * keystroke-by-keystroke typing, which otherwise triggers one full-form
 * render pass per character.
 */
export async function enterText(
  user: ReturnType<typeof userEvent.setup>,
  input: HTMLElement,
  value: string,
): Promise<void> {
  await user.click(input);
  await user.paste(value);
}
