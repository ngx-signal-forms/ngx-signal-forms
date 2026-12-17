import { Directive, ElementRef, inject } from '@angular/core';
import {
  BrnPopover,
  provideBrnPopoverConfig,
  provideBrnPopoverDefaultOptions,
} from '@spartan-ng/brain/popover';
import { BrnSelect } from '@spartan-ng/brain/select';
import { classes } from '@spartan-ng/helm/utils';

@Directive({
  selector: '[hlmSelect],hlm-select',
  providers: [
    provideBrnPopoverConfig({
      align: 'start',
      sideOffset: 6,
    }),
    provideBrnPopoverDefaultOptions({ role: null }),
  ],
  hostDirectives: [
    {
      directive: BrnSelect,
      inputs: ['disabled', 'value', 'isItemEqualToValue', 'itemToString'],
      outputs: ['valueChange'],
    },
    {
      directive: BrnPopover,
      inputs: [
        'align',
        'closeOnOutsidePointerEvents',
        'sideOffset',
        'state',
        'offsetX',
      ],
      outputs: ['stateChanged', 'closed'],
    },
  ],
  host: {
    'data-slot': 'select',
    tabindex: '-1',
    '(focus)': '_focusTrigger()',
  },
})
export class HlmSelect {
  private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    classes(() => 'block');
  }

  /**
   * Signal Forms focuses the element that carries `[formField]`, which is this
   * host. Pass that focus on to the trigger button inside it.
   */
  protected _focusTrigger(): void {
    this._host.nativeElement
      .querySelector<HTMLElement>('[role="combobox"]')
      ?.focus();
  }
}
