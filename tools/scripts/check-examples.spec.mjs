import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeExamples, pointToPages } from './check-examples.mjs';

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
    component(CORE, "  templateUrl: './a.html',"),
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
