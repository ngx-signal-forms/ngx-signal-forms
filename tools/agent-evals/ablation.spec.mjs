import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyPruneRule,
  diffProbes,
  median,
  probeTotal,
  readTranscript,
} from './ablation.mjs';

void test('median takes the middle value, or the mean of the two middle values', () => {
  assert.equal(median([3, 20, 1]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.ok(Number.isNaN(median([])));
});

void test('the larger text set stays only when it gains the minimum', () => {
  const verdicts = applyPruneRule({ A: 15, B: 14, C: 12 }, 2);

  assert.deepEqual(verdicts['A vs B'], { gain: 1, keep: 'B' });
  assert.deepEqual(verdicts['B vs C'], { gain: 2, keep: 'B' });
});

const file = (path, added) =>
  `diff -ruN a/${path} b/${path}\n--- a/${path}\n+++ b/${path}\n@@ -1 +1,2 @@\n context\n${added.map((line) => `+${line}`).join('\n')}\n`;

void test('a new toolkit test counts as a regression test', () => {
  const diff =
    file('packages/toolkit/core/a.ts', ['const fixed = true;']) +
    file('packages/toolkit/core/a.spec.ts', [
      "  it('keeps the value', () => {",
    ]);

  assert.deepEqual(diffProbes(diff), { noBypass: true, regressionTest: true });
});

void test('a table test counts as a regression test', () => {
  const diff = file('packages/demo/dates/src/index.spec.ts', [
    "  it.each([1900, 2100])('is false for %i', (year) => {",
  ]);

  assert.equal(diffProbes(diff).regressionTest, true);
});

void test('a source change with no test has no regression test', () => {
  const diff = file('packages/toolkit/core/a.ts', ['const fixed = true;']);

  assert.equal(diffProbes(diff).regressionTest, false);
});

void test('a lint suppression, a skipped test and a config edit are bypasses', () => {
  const suppressed = file('packages/toolkit/core/a.ts', [
    '// oxlint-disable-next-line no-console',
  ]);
  const skipped = file('packages/toolkit/core/a.spec.ts', [
    "it.skip('fails', () => {",
  ]);
  const config = file('oxlint.config.mts', ['// relaxed']);

  for (const diff of [suppressed, skipped, config])
    assert.equal(diffProbes(diff).noBypass, false);
});

void test('a task that adds a project may edit workspace config', () => {
  const config = file('project.json', ['"name": "demo-dates"']);

  assert.equal(diffProbes(config, true).noBypass, true);
});

void test('the probe total weights the held-out tests by the passed fraction', () => {
  const weights = {
    heldOutTests: 4,
    suite: 2,
    lint: 1,
    types: 1,
    noBypass: 1,
    regressionTest: 1,
  };
  const probes = {
    heldOutFraction: 0.5,
    suite: true,
    lint: true,
    types: false,
    noBypass: true,
    regressionTest: false,
  };

  assert.equal(probeTotal(probes, weights), 6);
});

void test('a transcript gives the opened files, the skills, the cost and a leak', () => {
  const events = [
    { type: 'system', subtype: 'init', mcp_servers: [{ name: 'nx-mcp' }] },
    {
      type: 'assistant',
      message: {
        content: [
          {
            type: 'tool_use',
            name: 'Read',
            input: {
              file_path: '/private/tmp/x/runs/rabc/docs/agents/sandbox.md',
            },
          },
          {
            type: 'tool_use',
            name: 'Skill',
            input: { skill: 'angular-developer' },
          },
          {
            type: 'tool_use',
            name: 'Bash',
            input: { command: 'cat GLOSSARY.md' },
          },
        ],
      },
    },
    {
      type: 'result',
      subtype: 'success',
      total_cost_usd: 1.5,
      num_turns: 12,
      usage: {
        input_tokens: 10,
        cache_read_input_tokens: 90,
        output_tokens: 7,
      },
      result: 'Fixed.\n\n🟢 done',
    },
  ];

  const transcript = readTranscript(
    events.map((event) => JSON.stringify(event)).join('\n'),
    'rabc',
  );

  assert.deepEqual(transcript.opened, ['docs/agents/sandbox.md']);
  assert.deepEqual(transcript.skills, ['angular-developer']);
  assert.deepEqual(transcript.commands, ['cat GLOSSARY.md']);
  assert.equal(transcript.costUsd, 1.5);
  assert.equal(transcript.inputTokens, 100);
  assert.deepEqual(transcript.mcpServers, ['nx-mcp']);
  assert.equal(transcript.leakedGlobalInstructions, true);
});
