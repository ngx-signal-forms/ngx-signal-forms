import type { ComponentFixture } from '@angular/core/testing';

/**
 * The first element that matches `selector`, as `type`. Throws when nothing
 * matches or the match has another type, so a spec cannot pass on a missing
 * element.
 */
export function requireElement<T extends Element>(
  root: ParentNode,
  selector: string,
  type: abstract new () => T,
): T {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) {
    throw new TypeError(`No ${type.name} matches '${selector}'`);
  }
  return element;
}

/** The host element of a fixture. Angular types `nativeElement` as `any`. */
export function hostElement(fixture: ComponentFixture<unknown>): HTMLElement {
  const element: unknown = fixture.nativeElement;
  if (!(element instanceof HTMLElement)) {
    throw new TypeError('The fixture has no HTML host element');
  }
  return element;
}
