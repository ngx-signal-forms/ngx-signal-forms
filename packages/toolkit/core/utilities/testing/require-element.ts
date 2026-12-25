type ElementClass<TElement extends Element> = abstract new () => TElement;

/**
 * Returns the first element in `root` that matches `selector`. Throws when no
 * element matches, or when the match is not an instance of `type`, so a spec
 * cannot go on with a missing or a different element.
 *
 * `type` defaults to `HTMLElement`. Pass a class, such as `HTMLInputElement`,
 * to read its own members.
 *
 * Not exported from any package barrel. Import it from this file.
 *
 * @internal
 */
export function requireElement(root: ParentNode, selector: string): HTMLElement;
export function requireElement<TElement extends Element>(
  root: ParentNode,
  selector: string,
  type: ElementClass<TElement>,
): TElement;
export function requireElement(
  root: ParentNode,
  selector: string,
  type: ElementClass<Element> = HTMLElement,
): Element {
  const element = root.querySelector(selector);
  if (element === null) {
    throw new Error(`No element matches "${selector}".`);
  }
  const { localName } = element;
  if (!(element instanceof type)) {
    throw new TypeError(
      `"${selector}" matches <${localName}>, not an ${type.name}.`,
    );
  }
  return element;
}

/**
 * Like {@link requireElement}, but returns the match at `index` in document
 * order. Use it when the test depends on that order.
 *
 * @internal
 */
export function requireElementAt(
  root: ParentNode,
  selector: string,
  index: number,
): HTMLElement {
  const elements = root.querySelectorAll(selector);
  const element = elements[index];
  if (!(element instanceof HTMLElement)) {
    throw new TypeError(
      `No HTMLElement at index ${index} matches "${selector}" (${elements.length} found).`,
    );
  }
  return element;
}
