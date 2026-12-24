import { Injectable, signal } from '@angular/core';

export const GUIDE_CLOSED_KEY = 'ngx-demo:guide-closed';

function readOpen(): boolean {
  try {
    return localStorage.getItem(GUIDE_CLOSED_KEY) !== '1';
  } catch {
    return true;
  }
}

/** Remembers one choice for all examples: whether the guide is open. */
@Injectable({ providedIn: 'root' })
export class GuideStateService {
  readonly #open = signal(readOpen());
  readonly open = this.#open.asReadonly();

  setOpen(open: boolean): void {
    if (open === this.#open()) return;
    this.#open.set(open);
    try {
      localStorage.setItem(GUIDE_CLOSED_KEY, open ? '0' : '1');
    } catch {
      /* Storage is not available. The choice lasts until a reload. */
    }
  }
}
