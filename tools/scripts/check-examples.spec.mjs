import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkPages,
  completeExamples,
  pointToPages,
} from './check-examples.mjs';

const component = (imports, template = "  template: '',") =>
  `${imports}\n\n@Component({\n  selector: 'app-a',\n${template}\n})\nexport class A {}`;
const page = (code) => `# Guide\n\n\`\`\`typescript\n${code}\n\`\`\`\n`;
const CORE = "import { Component } from '@angular/core';";

void test('a component with known imports and a template is complete', () => {
  const code = component(
    `${CORE}\nimport {\n  form,\n} from '@angular/forms/signals';\nimport { NgxSignalFormToolkit } from '@ngx-signal-forms/toolkit';`,
  );

  assert.deepEqual(completeExamples('a.md', page(code)), [
    { path: 'a.md', line: 3, code },
  ]);
});

void test('a block that a reader cannot copy as a whole is a fragment', () => {
  const fragments = [
    component("import { input } from '@ngx-signal-forms/toolkit';"),
    component(`${CORE}\nimport { schema } from './schema';`),
    component(`${CORE}\nimport { vestForms } from 'ngx-vest-forms';`),
    component(CORE, '  /* ... */'),
    `${CORE}\nexport class A {}`,
  ];

  for (const code of fragments)
    assert.deepEqual(completeExamples('a.md', page(code)), [], code);
});

void test('an error points to the line in the page', () => {
  const output =
    '\u001B[96m1.ts\u001B[0m:\u001B[93m7\u001B[0m:3 - error NG1053: No.';

  assert.equal(
    pointToPages(output, [
      { path: 'a.md', line: 3 },
      { path: 'docs/b.md', line: 40 },
    ]),
    'docs/b.md:47:3 - error NG1053: No.',
  );
});

void test('ts fences and named template files compile together', () => {
  const block = page(component(CORE, "  templateUrl: './email.html',")).replace(
    'typescript',
    'ts',
  );
  const html = '<!-- email.html -->\n<input type="email" />';
  const source = block + '\n```html\n' + html + '\n```\n';
  const [example] = completeExamples('example.md', source);
  assert.ok(example.code.includes('template: ' + JSON.stringify(html)));
  assert.equal(example.line, 3);
  assert.throws(
    () =>
      completeExamples(
        'example.md',
        source.replace('<!-- email.html', '<!-- other.html'),
      ),
    /missing HTML block for email/u,
  );
});

void test('links resolve across pages and ignore code fences', () => {
  const pages = new Map([
    [
      'docs/a.md',
      '# Guide\n[home](#guide) [other](../b.md#subject) [file](../LICENSE)\n```ts\n[ignore](bad.md)\n```',
    ],
    ['b.md', '# Subject\n[bad](docs/a.md#gone) [missing](missing.md)'],
  ]);
  assert.deepEqual(
    checkPages(pages, (path) => path === 'LICENSE'),
    [
      'b.md: link to a missing file: missing.md',
      'b.md: missing anchor: docs/a.md#gone',
    ],
  );
});

void test('HTML fragments report Angular parser errors on the source line', () => {
  const pages = new Map([['demo.md', '# Example\n\n```html\n</span>\n```']]);
  assert.match(checkPages(pages, () => false)[0], /^demo\.md:4:/u);
});

void test('inline code is literal while adjacent links and reference definitions are checked', () => {
  const markdown = [
    'Use `[label](missing.md)` or ``[a](bad.md) with `ticks` ``',
    '[`real`](real.md) [guide][target] [heading][section]',
    '[target]: ./missing-reference.md "Title"',
    '[section]: <guide.md#gone>',
    '[valid]: guide.md#guide',
  ].join('\n');
  const pages = new Map([
    ['demo.md', markdown],
    ['guide.md', '# Guide'],
  ]);
  assert.deepEqual(
    checkPages(pages, () => false),
    [
      'demo.md: link to a missing file: real.md',
      'demo.md: link to a missing file: ./missing-reference.md',
      'demo.md: missing anchor: guide.md#gone',
    ],
  );
});
