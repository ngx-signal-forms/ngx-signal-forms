import { ApplicationRef, Component, resource, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  form,
  FormField,
  type SchemaPath,
  type SchemaPathTree,
  validateAsync,
  validateStandardSchema,
} from '@angular/forms/signals';
import { render } from '@testing-library/angular';
import { create, enforce, test } from 'vest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validateVest } from './validate-vest';

interface Model {
  email: string;
  bio: string;
}

type RootPath = SchemaPath<Model> & SchemaPathTree<Model>;

/**
 * These specs guard the Angular floor in `package.json`. Before 22.0.7, Angular
 * throws NG0992 on the first render of these forms: the `params` of the root
 * resource create the child field, and the child field creates its own resource.
 */
describe('a root validator next to a child validateAsync', () => {
  async function renderErrors(
    validateRoot: (path: RootPath) => void,
  ): Promise<ReadonlySet<string | undefined>> {
    @Component({
      selector: 'ngx-test-root-and-child-async',
      imports: [FormField],
      template: `<input [formField]="f.email" />`,
    })
    class TestComponent {
      readonly model = signal<Model>({ email: 'ada@example.com', bio: 'x' });
      readonly f = form(this.model, (path) => {
        validateRoot(path);
        validateAsync(path.email, {
          params: ({ value }) => value(),
          factory: (email) =>
            resource({
              params: email,
              loader: () => Promise.resolve('taken'),
            }),
          onSuccess: () => ({ kind: 'taken', message: 'Email is taken' }),
          onError: () => undefined,
        });
      });
    }

    const { fixture } = await render(TestComponent);
    await TestBed.inject(ApplicationRef).whenStable();
    return new Set(
      fixture.componentInstance
        .f()
        .errorSummary()
        .map((error) => error.message),
    );
  }

  it('shows both errors with validateVest and a sync suite', async () => {
    const suite = create((data: Model) => {
      test('bio', 'Bio is too short', () => {
        enforce(data.bio.length).greaterThan(5);
      });
    });

    const errors = await renderErrors((path) => {
      validateVest(path, suite);
    });

    expect(errors).toEqual(new Set(['Bio is too short', 'Email is taken']));
  });

  it('shows both errors with validateVest and an async suite', async () => {
    const suite = create((data: Model) => {
      test('bio', 'Bio is too short', async () => {
        await Promise.resolve();
        enforce(data.bio.length).greaterThan(5);
      });
    });

    const errors = await renderErrors((path) => {
      validateVest(path, suite);
    });

    expect(errors).toEqual(new Set(['Bio is too short', 'Email is taken']));
  });

  it('shows both errors with validateStandardSchema', async () => {
    const schema = z.object({
      email: z.string(),
      bio: z.string().min(5, 'Bio is too short'),
    });

    const errors = await renderErrors((path) => {
      validateStandardSchema(path, schema);
    });

    expect(errors).toEqual(new Set(['Bio is too short', 'Email is taken']));
  });
});
