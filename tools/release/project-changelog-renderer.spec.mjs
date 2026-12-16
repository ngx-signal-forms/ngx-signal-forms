import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import ProjectChangelogRenderer, {
  escapeBareMentions,
} from './project-changelog-renderer.ts';

// Every `@word` in a commit subject must be backticked,
// because GitHub renders a bare one as a mention of a stranger's account.
// Dependabot subjects such as `build(deps): bump @ng-icons/core …` reach
// this renderer with a bare `@word` regardless (see commitlint.config.cjs
// for the first guard, which does not run against dependabot).

void test('escapes a bare @scope/pkg as one unit', () => {
  assert.equal(
    escapeBareMentions('bump @ng-icons/core to v2'),
    'bump `@ng-icons/core` to v2',
  );
});

void test('leaves an already-backticked @word untouched', () => {
  assert.equal(
    escapeBareMentions('add `@group` support'),
    'add `@group` support',
  );
});

void test('escapes a @word at the start of the text', () => {
  assert.equal(
    escapeBareMentions('@group support added'),
    '`@group` support added',
  );
});

void test('escapes more than one bare @word in the same text', () => {
  assert.equal(
    escapeBareMentions('sync @group and @errors'),
    'sync `@group` and `@errors`',
  );
});

void test('does not touch text with no @word', () => {
  assert.equal(
    escapeBareMentions('improve error messages'),
    'improve error messages',
  );
});

void test('leaves a @word inside an inline code span untouched', () => {
  assert.equal(
    escapeBareMentions('support `foo @bar` in code'),
    'support `foo @bar` in code',
  );
});

void test('leaves an email address untouched', () => {
  assert.equal(
    escapeBareMentions('credit me@example.com in the notes'),
    'credit me@example.com in the notes',
  );
});

void test('leaves a @word inside a fenced code block untouched', () => {
  const text = 'see the example:\n```\n@foo bar\n```\ndone';
  assert.equal(escapeBareMentions(text), text);
});

void test('leaves a @word inside a double-backtick code span untouched', () => {
  assert.equal(
    escapeBareMentions('fix: handle ``@a`` ok'),
    'fix: handle ``@a`` ok',
  );
});

void test('keeps a sentence-final period outside a scoped mention', () => {
  assert.equal(escapeBareMentions('see @a/b.'), 'see `@a/b`.');
});

void test('keeps a sentence-final period outside @scope/pkg', () => {
  assert.equal(
    escapeBareMentions('bump @ng-icons/core.'),
    'bump `@ng-icons/core`.',
  );
});

void test('does not swallow a dash right after a mention', () => {
  assert.equal(
    escapeBareMentions('cc @foo - reviewer'),
    'cc `@foo` - reviewer',
  );
});

void test('tolerates null and undefined input', () => {
  assert.equal(escapeBareMentions(null), null);
  assert.equal(escapeBareMentions(undefined), undefined);
});

void test('escapes a mention preceded by an unmatched backtick', () => {
  // No closing backtick, so this is not a real code span. GitHub still
  // renders `@foo` as a mention, so the stray backtick must not shield it.
  // The stray backtick is itself backslash-escaped so it cannot combine
  // with the wrapping backtick we add into a spurious two-backtick run:
  // CommonMark reads `\`` `@foo` `` as a literal backtick followed by a
  // real code span, not as an unterminated double-backtick opener (which
  // would render `@foo` as plain text - still a real GitHub mention).
  // Verified against `marked` (a CommonMark-compliant renderer):
  //   <p>fix: `<code>@foo</code></p>
  assert.equal(escapeBareMentions('fix: `@foo'), 'fix: \\``@foo`');
});

void test('escapes a stray backtick with no adjacent mention', () => {
  assert.equal(
    escapeBareMentions('a stray ` backtick with no mention nearby'),
    'a stray \\` backtick with no mention nearby',
  );
});

void test('does not double-wrap a mention already inside a matched code span', () => {
  const text = 'see `@foo` here';
  assert.equal(escapeBareMentions(text), text);
});

void test('leaves a scoped package inside a bare URL untouched', () => {
  const text = 'see https://www.npmjs.com/package/@ng-icons/core for details';
  assert.equal(escapeBareMentions(text), text);
});

void test('leaves a scoped package inside a markdown link target untouched', () => {
  const text =
    'see [the package](https://www.npmjs.com/package/@ng-icons/core) for details';
  assert.equal(escapeBareMentions(text), text);
});

// Render-level coverage: the escaping must reach the actual changelog output,
// not just the pure helper. This is the case the previous version of this
// spec missed - `toSingleLine` (the Highlights summary) escaped a bare
// `@word`, but `formatChange` and `formatBreakingChange` did not.

function createRenderer(
  changes,
  { project = null, version = '1.0.0-rc.16' } = {},
) {
  return new ProjectChangelogRenderer({
    changes,
    changelogEntryVersion: version,
    project,
    entryWhenNoChanges: false,
    isVersionPlans: false,
    changelogRenderOptions: {},
    conventionalCommitsConfig: { types: {} },
    // oxlint-disable-next-line no-unsafe-class-instance-assignment -- test stub with only the two methods the renderer calls; no remote repo is needed.
    remoteReleaseClient: {
      getRemoteRepoData: () => null,
      formatReferences: () => '',
    },
  });
}

void test('formatChange escapes a bare @word in the description and scope', () => {
  const renderer = createRenderer([]);
  const line = renderer.formatChange({
    type: 'fix',
    scope: 'deps',
    description: 'bump @ng-icons/core to v2',
    affectedProjects: '*',
  });
  assert.equal(line, '- **deps:** bump `@ng-icons/core` to v2');
});

void test('formatBreakingChange escapes a bare @word in the description and the explanation', () => {
  const renderer = createRenderer([]);
  const line = renderer.formatBreakingChange({
    type: 'feat',
    scope: 'core',
    description: 'drop @legacy-api support',
    body: 'BREAKING CHANGE: the @legacy-api export is removed.',
    affectedProjects: '*',
  });
  assert.equal(
    line,
    '- **core:** drop `@legacy-api` support\n  the `@legacy-api` export is removed.',
  );
});

// A migration guide is required only when a release breaks consumers. The
// release fails without one, so a breaking change never ships without
// upgrade steps. Other releases link the guide when it exists.

const fix = {
  type: 'fix',
  scope: 'toolkit',
  description: 'keep focus on the first invalid field',
  body: '',
  isBreaking: false,
  affectedProjects: '*',
};

const breakingFeat = {
  type: 'feat',
  scope: 'toolkit',
  description: 'rename the error strategy input',
  body: 'BREAKING CHANGE: `errorStrategy` is now `strategy`.',
  isBreaking: true,
  affectedProjects: '*',
};

const versionWithoutGuide = '9.9.9';
const versionWithGuide = '9.9.8';

void test('a release with a breaking change fails without a migration guide', async () => {
  const renderer = createRenderer([breakingFeat], {
    project: 'toolkit',
    version: versionWithoutGuide,
  });
  await assert.rejects(renderer.render(), /docs\/migrations\/v9\.9\.9\.md/u);
});

void test('a release without breaking changes renders without a migration guide', async () => {
  const renderer = createRenderer([fix], {
    project: 'toolkit',
    version: versionWithoutGuide,
  });
  const notes = await renderer.render();
  assert.match(notes, /^## 9\.9\.9/u);
  assert.doesNotMatch(notes, /Migration notes/u);
});

void test('a release links its migration guide when one exists', async (t) => {
  const originalCwd = process.cwd();
  const tempRoot = await mkdtemp(join(tmpdir(), 'ngx-changelog-renderer-'));
  t.after(async () => {
    process.chdir(originalCwd);
    await rm(tempRoot, { recursive: true, force: true });
  });

  await mkdir(join(tempRoot, 'docs/migrations'), { recursive: true });
  await writeFile(
    join(tempRoot, `docs/migrations/v${versionWithGuide}.md`),
    '# Migration guide\n',
  );
  process.chdir(tempRoot);

  const renderer = createRenderer([fix], {
    project: 'toolkit',
    version: versionWithGuide,
  });
  const notes = await renderer.render();
  assert.match(notes, /docs\/migrations\/v9\.9\.8\.md/u);
});
