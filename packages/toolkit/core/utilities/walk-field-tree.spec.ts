import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, schema, type FieldTree } from '@angular/forms/signals';
import { describe, expect, it } from 'vitest';
import { createMockFieldTree } from './testing/mock-field-tree';
import {
  InvalidFieldTreeError,
  isFieldTreeLike,
  walkFieldTreeEntries,
} from './walk-field-tree';

describe('walkFieldTreeEntries', () => {
  interface OrderModel {
    name: string;
    address: {
      street: string;
      city: string;
    };
    items: readonly string[];
  }

  const makeOrderForm = (): FieldTree<OrderModel> => {
    const model = signal<OrderModel>({
      name: 'Ada',
      address: { street: 'First', city: 'London' },
      items: ['compiler', 'notes'],
    });

    return TestBed.runInInjectionContext(() =>
      form(
        model,
        schema<OrderModel>(() => undefined),
      ),
    );
  };

  it('visits object and array subtrees in depth-first order', () => {
    const orderForm = makeOrderForm();

    const visited = [...walkFieldTreeEntries(orderForm)].map(
      (entry) => entry.state.fieldTree,
    );

    expect(visited).toEqual([
      orderForm,
      orderForm.name,
      orderForm.address,
      orderForm.address.street,
      orderForm.address.city,
      orderForm.items,
      orderForm.items[0],
      orderForm.items[1],
    ]);
  });

  it('yields stable dotted paths for nested objects and arrays', () => {
    const orderForm = makeOrderForm();

    const paths = [...walkFieldTreeEntries(orderForm)].map(
      (entry) => entry.path,
    );

    expect(paths).toEqual([
      '',
      'name',
      'address',
      'address.street',
      'address.city',
      'items',
      'items.0',
      'items.1',
    ]);
  });

  it('defensively stops revisiting nodes when a cycle is encountered', () => {
    const root = createMockWalkableField<Record<string, unknown>>({});
    const loop = createMockWalkableField<Record<string, unknown>>({});

    attachEntries(root, [['loop', loop]]);
    attachEntries(loop, [['root', root]]);

    const visited = [...walkFieldTreeEntries(root)].map(
      (entry) => entry.state.fieldTree,
    );

    expect(visited).toEqual([root, loop]);
  });

  it('skips undefined children', () => {
    const root = createMockWalkableField<Record<string, unknown>>({});
    const child = createMockWalkableField<Record<string, unknown>>({});
    attachEntries(root, [
      ['missing', undefined],
      ['child', child],
    ]);

    const paths = [...walkFieldTreeEntries(root)].map((entry) => entry.path);

    expect(paths).toEqual(['', 'child']);
  });

  it('throws an InvalidFieldTreeError naming the root when the root is not a FieldTree', () => {
    const notATree = (() => ({})) as unknown as FieldTree<unknown>;

    expect(() => [...walkFieldTreeEntries(notATree)]).toThrow(
      InvalidFieldTreeError,
    );
    expect(() => [...walkFieldTreeEntries(notATree)]).toThrow(
      /the root field/u,
    );
  });

  it('throws when a child entry is not a FieldTree', () => {
    const malformedRoot = createMockWalkableField<Record<string, unknown>>({});
    attachEntries(malformedRoot, [['broken', {}]]);

    expect(() => [...walkFieldTreeEntries(malformedRoot)]).toThrow(
      /field "broken" to be a FieldTree/u,
    );
  });
});

type ChildEntries = Array<readonly [string, unknown]>;

/** A shared mock tree whose children can be attached after creation. */
function createMockWalkableField<TValue>(value: TValue): FieldTree<TValue> {
  let entries: ChildEntries = [];
  const fieldTree = createMockFieldTree({ value });

  Object.defineProperties(fieldTree, {
    [Symbol.iterator]: {
      value: function* () {
        yield* entries;
      },
    },
    setChildrenForTest: {
      value(nextEntries: ChildEntries) {
        entries = nextEntries;
      },
    },
  });

  return fieldTree;
}

function attachEntries(
  fieldTree: FieldTree<unknown>,
  entries: ChildEntries,
): void {
  (
    fieldTree as FieldTree<unknown> & {
      setChildrenForTest(nextEntries: ChildEntries): void;
    }
  ).setChildrenForTest(entries);
}

describe('isFieldTreeLike', () => {
  it('accepts a callable whose state points back at it', () => {
    expect(isFieldTreeLike(createMockFieldTree({ value: '' }))).toBe(true);
  });

  it.each([
    ['null', null],
    ['an object', {}],
    ['a callable that returns no state', () => undefined],
    [
      'a callable that throws',
      () => {
        throw new Error('boom');
      },
    ],
    [
      'a callable whose state points at another tree',
      () => createMockFieldTree({ value: '' })(),
    ],
  ])('rejects %s', (_, value) => {
    expect(isFieldTreeLike(value)).toBe(false);
  });
});
