import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  applyPruneRule,
  diffProbes,
  median,
  probeTotal,
  HARNESSES,
  otherRuns,
  readCodexTranscript,
  readTranscript,
  readVibeTranscript,
  writeFence,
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
  assert.equal(transcript.uncachedInputTokens, 10);
  assert.equal(transcript.cacheWriteTokens, 0);
  assert.equal(transcript.cacheReadTokens, 90);
  assert.equal(transcript.endSubtype, 'success');
  assert.deepEqual(transcript.mcpServers, ['nx-mcp']);
  assert.equal(transcript.leakedGlobalInstructions, true);
});

const lines = (events) =>
  events.map((event) => JSON.stringify(event)).join('\n');

void test('a codex transcript gives the commands, the tokens and the last message', () => {
  const transcript = readCodexTranscript(
    lines([
      { type: 'thread.started', thread_id: 't1' },
      {
        type: 'item.completed',
        item: {
          type: 'command_execution',
          command: 'cat GLOSSARY.md',
          exit_code: 0,
        },
      },
      {
        type: 'item.completed',
        item: { type: 'agent_message', text: 'Looking.' },
      },
      {
        type: 'item.completed',
        item: { type: 'agent_message', text: 'Fixed.\n\n🟢 done' },
      },
      {
        type: 'turn.completed',
        usage: { input_tokens: 100, cached_input_tokens: 90, output_tokens: 7 },
      },
    ]),
  );

  assert.deepEqual(transcript.commands, ['cat GLOSSARY.md']);
  assert.equal(transcript.finished, true);
  assert.equal(transcript.inputTokens, 100);
  assert.equal(transcript.uncachedInputTokens, 10);
  assert.equal(transcript.cacheReadTokens, 90);
  assert.equal(transcript.outputTokens, 7);
  assert.equal(transcript.costUsd, null);
  assert.equal(transcript.leakedGlobalInstructions, true);
});

void test('a codex run that failed or was killed is not finished', () => {
  const failed = readCodexTranscript(
    lines([{ type: 'turn.failed', error: { message: 'x' } }]),
  );
  const killed = readCodexTranscript(lines([{ type: 'turn.started' }]));

  assert.equal(failed.finished, false);
  assert.equal(failed.endSubtype, 'turn.failed');
  assert.equal(killed.finished, false);
  assert.equal(killed.endSubtype, null);
});

void test('a codex error before a completed turn does not end the run', () => {
  const recovered = readCodexTranscript(
    lines([
      { type: 'error', message: 'reconnecting' },
      { type: 'turn.completed', usage: { input_tokens: 1, output_tokens: 1 } },
    ]),
  );
  const died = readCodexTranscript(lines([{ type: 'error', message: 'x' }]));

  assert.equal(recovered.finished, true);
  assert.equal(died.finished, false);
  assert.equal(died.endSubtype, 'error');
});

// The entries of a real `vibe -p --output streaming` run of Vibe 3.2.3, cut
// to the fields that the reader takes.
const vibeStream = lines([
  {
    type: 'message',
    role: 'user',
    content: [{ type: 'text', text: 'Fix it.' }],
  },
  { type: 'reasoning', text: 'Let me do that.' },
  {
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text: 'I will read it.' }],
  },
  {
    type: 'effect',
    title: 'file_system.bash',
    detail: {
      toolName: 'file_system.bash',
      kind: 'shell',
      input: { command: 'cat GLOSSARY.md' },
    },
    state: { status: 'completed' },
  },
  {
    type: 'effect',
    title: 'file_system.read_file',
    detail: {
      toolName: 'file_system.read_file',
      kind: 'file_read',
      input: {
        filePath: '/tmp/out/runs/rabc/docs/agents/sandbox.md',
        offset: null,
        limit: 2000,
      },
    },
    state: { status: 'completed' },
  },
  {
    type: 'message',
    role: 'assistant',
    content: [{ type: 'text', text: 'done' }],
  },
]);

void test('a vibe transcript gives the tool calls, and the export gives the rest', () => {
  const transcript = readVibeTranscript(vibeStream, 'rabc', {
    outcome: 'finished',
    stop_reason: null,
    usage: { input_tokens: 100, output_tokens: 7, cached_input_tokens: 90 },
    cost_usd: 0.02,
    steps: 3,
  });

  assert.deepEqual(transcript.opened, ['docs/agents/sandbox.md']);
  assert.deepEqual(transcript.commands, ['cat GLOSSARY.md']);
  assert.equal(transcript.finished, true);
  assert.equal(transcript.turns, 3);
  assert.equal(transcript.costUsd, 0.02);
  assert.equal(transcript.inputTokens, 100);
  assert.equal(transcript.uncachedInputTokens, 10);
  assert.equal(transcript.cacheReadTokens, 90);
  assert.equal(transcript.leakedGlobalInstructions, false);
});

void test('a vibe run with no export was killed, and a capped one is not finished', () => {
  const killed = readVibeTranscript(vibeStream, 'rabc', null);
  const capped = readVibeTranscript(vibeStream, 'rabc', {
    outcome: 'price_limit',
    stop_reason: null,
  });

  assert.equal(killed.finished, false);
  assert.equal(killed.endSubtype, null);
  assert.equal(killed.inputTokens, null);
  assert.equal(capped.finished, false);
  assert.equal(capped.endSubtype, 'price_limit');
});

void test('a folder takes the runs of one harness and one model', () => {
  const runner = { harness: 'claude', model: 'm2', protocolModel: 'm1' };

  assert.equal(
    otherRuns([{ id: 'old' }], { ...runner, model: 'm1' }),
    undefined,
  );
  assert.equal(otherRuns([{ id: 'old' }], runner)?.id, 'old');
  assert.equal(
    otherRuns([{ id: 'x', harness: 'codex', model: 'm2' }], runner)?.id,
    'x',
  );
  assert.equal(
    otherRuns([{ id: 'y', harness: 'claude', model: 'm2' }], runner),
    undefined,
  );
});

void test('each harness passes the prompt, the model and the effort to its CLI', () => {
  const runner = { model: 'm1', effort: 'high', maxBudgetUsd: 5 };
  for (const [name, harness] of Object.entries(HARNESSES)) {
    const args = harness.args('Fix it.', runner, '/tmp/results');
    assert.ok(args.includes('Fix it.'), name);
    assert.ok(args.includes('m1'), name);
    assert.ok(
      args.some((arg) => arg.includes('high')),
      name,
    );
  }
});

// A sandbox cannot start inside another one, so the test needs a plain shell.
const canFence =
  process.platform === 'darwin' &&
  spawnSync('sandbox-exec', [
    '-p',
    '(version 1)(allow default)',
    '/usr/bin/true',
  ]).status === 0;

void test(
  'a fenced process writes its own folder and no other',
  { skip: !canFence },
  () => {
    const root = realpathSync(mkdtempSync(join(process.cwd(), '.fence-')));
    const inside = mkdtempSync(join(root, 'in-'));
    const touch = (target) =>
      spawnSync('sandbox-exec', [
        '-p',
        writeFence([inside]),
        '/usr/bin/touch',
        target,
      ]).status;
    try {
      assert.equal(touch(join(inside, 'a')), 0);
      assert.notEqual(touch(join(root, 'b')), 0);
      assert.equal(existsSync(join(root, 'b')), false);
    } finally {
      spawnSync('rm', ['-rf', root]);
    }
  },
);

void test('the vibe harness is fenced and gets a home of its own', () => {
  const results = mkdtempSync(join(tmpdir(), 'vibe-'));
  try {
    const env = HARNESSES.vibe.setup(results);

    assert.equal(HARNESSES.vibe.fenced, true);
    assert.equal(env.VIBE_HOME, join(results, 'vibe-home'));
    assert.equal(existsSync(join(env.VIBE_HOME, 'config.toml')), true);
  } finally {
    spawnSync('rm', ['-rf', results]);
  }
});
