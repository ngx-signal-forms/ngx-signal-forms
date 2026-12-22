import { signal, type Signal } from '@angular/core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { unwrapValue } from './unwrap-signal-or-value';

describe('unwrapValue', () => {
  const object = { id: 1, name: 'test' };

  // Falsy values must come through unchanged in every form.
  const values: readonly (readonly [string, unknown])[] = [
    ['a string', 'on-touch'],
    ['zero', 0],
    ['an empty string', ''],
    ['false', false],
    ['null', null],
    ['an object', object],
  ];

  it.each(values)('returns %s unchanged for a static value', (_, value) => {
    expect(unwrapValue(value)).toBe(value);
  });

  it.each(values)('reads %s from a signal', (_, value) => {
    expect(unwrapValue(signal(value))).toBe(value);
  });

  it.each(values)('calls a getter that returns %s', (_, value) => {
    expect(unwrapValue(() => value)).toBe(value);
  });

  it('reads the current value of a signal each time', () => {
    const sig = signal('initial');
    expect(unwrapValue(sig)).toBe('initial');

    sig.set('updated');
    expect(unwrapValue(sig)).toBe('updated');
  });

  it('calls a getter on every unwrap', () => {
    let counter = 0;
    const getter = () => ++counter;

    expect(unwrapValue(getter)).toBe(1);
    expect(unwrapValue(getter)).toBe(2);
  });

  it('invokes a callable such as a FieldTree and returns its result', () => {
    // FieldTree<U> is a callable type: `(): FieldState<U>`. The function
    // overload is its documented call site. The shape is faked here to keep
    // the spec free of @angular/forms/signals.
    interface FakeFieldState {
      readonly value: () => string;
    }
    type FakeFieldTree = () => FakeFieldState;

    const fakeTree: FakeFieldTree = () => ({ value: () => 'snapshot' });
    const result = unwrapValue(fakeTree);

    expect(result.value()).toBe('snapshot');
    expectTypeOf(result).toEqualTypeOf<FakeFieldState>();
  });

  describe('typed overloads', () => {
    it('keeps the signal value type', () => {
      const sig: Signal<string> = signal('signal-value');
      expectTypeOf(unwrapValue(sig)).toEqualTypeOf<string>();
    });

    it('keeps the getter return type', () => {
      const fn = (): number => 7;
      expectTypeOf(unwrapValue(fn)).toEqualTypeOf<number>();
    });

    it('keeps the type of a static value', () => {
      const obj = { id: 1, label: 'static' } as const;
      expectTypeOf(unwrapValue(obj)).toEqualTypeOf<typeof obj>();
    });
  });
});
