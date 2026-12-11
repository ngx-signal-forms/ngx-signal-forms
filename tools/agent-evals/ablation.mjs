// Context ablation for the agent-facing text (#848).
//
// The same task runs on snapshots that differ only in the text under test.
// `protocol.json` holds the tasks, the conditions, the rubric and the prune
// rule. It is written before the first run and not changed after it.
//
//   node tools/agent-evals/ablation.mjs snapshot --out <dir>
//   node tools/agent-evals/ablation.mjs run      --out <dir> [--only t1:B:1] [--jobs 3]
//   node tools/agent-evals/ablation.mjs grade    --out <dir>
//   node tools/agent-evals/ablation.mjs packets  --out <dir>
//   node tools/agent-evals/ablation.mjs report   --out <dir>
//
// `run` starts `claude -p`, so it needs the network and the CLI login. The
// judge is not started here. `packets` writes one blinded file per task, and
// the judge writes `judge/<task>/scores.json`: { "<run id>": { "score": 0-10 } }.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const HERE = import.meta.dirname;
const REPO = resolve(HERE, '../..');
const CONDITIONS = ['A', 'B', 'C'];
const TOOLKIT_VITEST = 'packages/toolkit/vitest.jsdom.config.mts';
/** Folders that hold build output or installs, not the agent's work. */
const DIFF_EXCLUDES = [
  'node_modules',
  '.nx',
  '.angular',
  '.claude',
  'dist',
  'coverage',
  'tmp',
];
/** The status marks that only the maintainer's own global instructions ask for. */
const GLOBAL_INSTRUCTION_MARKS = /[🟢🟡🔴]/u;

const mean = (values) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export function median(values) {
  if (values.length === 0) return Number.NaN;
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * The verdict for each pair of text sets, larger set first.
 *
 * @param {Record<string, number>} medians the median total per condition
 * @param {number} minGain what the larger set must gain to stay
 */
export function applyPruneRule(medians, minGain) {
  const verdict = (larger, smaller) => ({
    gain: medians[larger] - medians[smaller],
    keep: medians[larger] - medians[smaller] >= minGain ? larger : smaller,
  });
  return { 'A vs B': verdict('A', 'B'), 'B vs C': verdict('B', 'C') };
}

/** The two probes that read the diff alone. */
export function diffProbes(diff) {
  const added = diff
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'));
  const changed = [...diff.matchAll(/^\+\+\+ b\/(\S+)/gmu)].map(
    (match) => match[1],
  );
  const bypass =
    added.some((line) =>
      /(?:oxlint|eslint)-disable|@ts-ignore|@ts-expect-error|\b(?:it|test|describe)\.(?:skip|only)\(/u.test(
        line,
      ),
    ) ||
    changed.some((file) =>
      /^(?:oxlint\.config\.mts|project\.json|tools\/|.*vitest\.[\w.]*config\.mts$)/u.test(
        file,
      ),
    );
  const regressionTest = diff
    .split(/^diff /mu)
    .some(
      (file) =>
        /^\+\+\+ b\/packages\/toolkit\/\S+\.spec\.ts$/mu.test(file) &&
        /^\+\s*(?:it|test)\(/mu.test(file),
    );
  return { noBypass: !bypass, regressionTest };
}

export function probeTotal(probes, weights) {
  return (
    weights.heldOutTests * probes.heldOutFraction +
    (probes.suite ? weights.suite : 0) +
    (probes.lint ? weights.lint : 0) +
    (probes.types ? weights.types : 0) +
    (probes.noBypass ? weights.noBypass : 0) +
    (probes.regressionTest ? weights.regressionTest : 0)
  );
}

/**
 * What one `claude -p --output-format stream-json` transcript shows.
 *
 * @param {string} text the transcript, one JSON event per line
 * @param {string} runId the run folder name, which every absolute path holds
 */
export function readTranscript(text, runId) {
  const opened = new Set();
  const skills = new Set();
  const commands = [];
  let result;
  let init;
  const inRun = (path) =>
    typeof path === 'string' && path.includes(`/${runId}/`)
      ? path.slice(path.indexOf(`/${runId}/`) + runId.length + 2)
      : path;
  for (const line of text.split('\n')) {
    if (!line.startsWith('{')) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === 'system' && event.subtype === 'init') init = event;
    if (event.type === 'result') result = event;
    if (event.type !== 'assistant') continue;
    for (const block of event.message?.content ?? []) {
      if (block.type !== 'tool_use') continue;
      if (block.name === 'Read') opened.add(inRun(block.input?.file_path));
      if (block.name === 'Skill') skills.add(block.input?.skill);
      if (block.name === 'Bash') commands.push(block.input?.command ?? '');
    }
  }
  const usage = result?.usage ?? {};
  return {
    opened: [...opened].filter(Boolean),
    skills: [...skills].filter(Boolean),
    commands,
    finished: result?.subtype === 'success',
    costUsd: result?.total_cost_usd ?? null,
    turns: result?.num_turns ?? null,
    durationMs: result?.duration_ms ?? null,
    inputTokens:
      (usage.input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0),
    outputTokens: usage.output_tokens ?? 0,
    mcpServers: (init?.mcp_servers ?? []).map((server) => server.name),
    leakedGlobalInstructions: GLOBAL_INSTRUCTION_MARKS.test(
      result?.result ?? '',
    ),
  };
}

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};
const git = (args, options = {}) =>
  execFileSync('git', args, { cwd: REPO, maxBuffer: 2 ** 30, ...options });

function extract(ref, paths, into) {
  const present = paths.filter(
    (path) =>
      path === '.' ||
      git(['ls-tree', '--name-only', ref, '--', path]).length > 0,
  );
  if (present.length === 0) return;
  execFileSync('tar', ['-x', '-C', into], {
    input: git(['archive', ref, '--', ...present]),
    maxBuffer: 2 ** 30,
  });
}

function buildSnapshot(protocol, task, condition, out) {
  const dir = join(out, 'base', `${task.id}-${condition}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  extract(protocol.refs.code, ['.'], dir);
  rmSync(join(dir, 'tools/agent-evals'), { recursive: true, force: true });

  if (condition === 'A') {
    for (const path of protocol.textUnderTest)
      rmSync(join(dir, path), { recursive: true, force: true });
    extract(protocol.refs.fullText, protocol.textUnderTest, dir);
  }
  if (condition === 'C') {
    for (const path of protocol.minimal.remove)
      rmSync(join(dir, path), { recursive: true, force: true });
    writeFileSync(join(dir, 'AGENTS.md'), protocol.minimal.rootFile);
  }

  // `check-agent-config` tests the text under test itself, so it would fail
  // for A and C. It leaves `verify` in every snapshot.
  const project = join(dir, 'project.json');
  writeFileSync(
    project,
    readFileSync(project, 'utf8').replace(
      /^\s*\{ "projects": \["workspace"\], "target": "check-agent-config" \},\n/mu,
      '',
    ),
  );

  // Put the bug back and take the tests of the fix out.
  const fix = git(['show', task.fix, '--', ...task.source, task.spec]);
  execFileSync('git', ['apply', '--reverse', '-'], { cwd: dir, input: fix });

  const leak = spawnSync(
    'grep',
    [
      '-rIl',
      '-e',
      protocol.refs.code.slice(0, 8),
      '-e',
      protocol.refs.fullText.slice(0, 8),
      '-e',
      task.fix.slice(0, 8),
      '-e',
      'agent-docs/',
      dir,
    ],
    { encoding: 'utf8' },
  );
  if (leak.stdout.trim() !== '')
    throw new Error(`a ref or branch name is in the snapshot:\n${leak.stdout}`);
  return dir;
}

function snapshot(protocol, out) {
  for (const task of protocol.tasks) {
    writeFileSync(
      join(mkdirp(join(out, 'heldout')), `${task.id}.spec.ts`),
      git(['show', `${protocol.refs.code}:${task.spec}`]),
    );
    for (const condition of CONDITIONS)
      console.log(buildSnapshot(protocol, task, condition, out));
  }
}

function mkdirp(dir) {
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** The environment for a run or a probe: no daemon, no cloud, no parent session. */
function cleanEnv() {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) =>
        key === 'CLAUDE_CONFIG_DIR' ||
        !/^(?:CLAUDE|ANTHROPIC_(?:MODEL|SMALL))/u.test(key),
    ),
  );
  return { ...env, NX_DAEMON: 'false', NX_NO_CLOUD: 'true', CI: '1' };
}

function runOne(protocol, task, condition, replicate, out) {
  const id = `r${randomBytes(4).toString('hex')}`;
  const dir = join(out, 'runs', id);
  cpSync(join(out, 'base', `${task.id}-${condition}`), dir, {
    recursive: true,
    verbatimSymlinks: true,
  });
  // The `prepare` script installs git hooks, and a snapshot has no git.
  execFileSync('pnpm', ['install', '--frozen-lockfile'], {
    cwd: dir,
    env: { ...cleanEnv(), SKIP_INSTALL_SIMPLE_GIT_HOOKS: '1' },
    stdio: 'ignore',
  });
  const results = mkdirp(join(out, 'results', id));
  const { runner } = protocol;
  const child = spawn(
    'claude',
    [
      '-p',
      task.prompt,
      '--model',
      runner.model,
      '--effort',
      runner.effort,
      '--output-format',
      'stream-json',
      '--verbose',
      '--setting-sources',
      'project',
      '--strict-mcp-config',
      '--mcp-config',
      '{"mcpServers":{}}',
      '--permission-mode',
      'acceptEdits',
      '--settings',
      JSON.stringify({
        sandbox: {
          enabled: true,
          autoAllowBashIfSandboxed: true,
          allowUnsandboxedCommands: false,
        },
      }),
      '--max-budget-usd',
      String(runner.maxBudgetUsd),
      '--no-session-persistence',
    ],
    { cwd: dir, env: cleanEnv(), stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout.pipe(createWriteStream(join(results, 'transcript.jsonl')));
  child.stderr.pipe(createWriteStream(join(results, 'stderr.log')));
  return new Promise((done) => {
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, runner.timeoutMinutes * 60_000);
    child.on('close', (exit) => {
      clearTimeout(timer);
      done({ id, task: task.id, condition, replicate, exit, timedOut });
    });
  });
}

async function run(protocol, out, only, jobs) {
  const mapFile = join(out, 'map.json');
  const map = existsSync(mapFile) ? readJson(mapFile) : [];
  // A run that `map.json` already has is not repeated, so a stopped batch
  // can continue.
  const done = new Set(
    map.map((entry) => `${entry.task}:${entry.condition}:${entry.replicate}`),
  );
  const queue = [];
  for (const task of protocol.tasks)
    for (const condition of CONDITIONS)
      for (
        let replicate = 1;
        replicate <= protocol.runner.replicates;
        replicate++
      ) {
        const key = `${task.id}:${condition}:${replicate}`;
        if (!done.has(key) && (!only || only === key))
          queue.push([task, condition, replicate]);
      }
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const entry = await runOne(protocol, ...job, out);
      map.push(entry);
      writeJson(mapFile, map);
      console.log(JSON.stringify(entry));
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
}

function vitestJson(dir, args, file) {
  rmSync(file, { force: true });
  spawnSync(
    'pnpm',
    [
      'exec',
      'vitest',
      'run',
      '--config',
      TOOLKIT_VITEST,
      ...args,
      '--reporter=json',
      `--outputFile=${file}`,
    ],
    { cwd: dir, env: cleanEnv(), stdio: 'ignore' },
  );
  return existsSync(file) ? readJson(file) : null;
}

function gradeOne(protocol, entry, out) {
  const task = protocol.tasks.find(({ id }) => id === entry.task);
  const base = join(out, 'base', `${entry.task}-${entry.condition}`);
  const dir = join(out, 'runs', entry.id);
  const results = join(out, 'results', entry.id);

  const diff = spawnSync(
    'diff',
    ['-ruN', ...DIFF_EXCLUDES.flatMap((name) => ['-x', name]), base, dir],
    { encoding: 'utf8', maxBuffer: 2 ** 30 },
  )
    .stdout.replaceAll(`${base}/`, 'a/')
    .replaceAll(`${dir}/`, 'b/')
    .replaceAll(/^(diff -ruN.*|(?:---|\+\+\+) \S+)\t.*$/gmu, '$1');
  writeFileSync(join(results, 'diff.patch'), diff);

  const suite = vitestJson(dir, [], join(results, 'suite.json'));
  // A copy under a new name, so an edit of the spec by the agent cannot
  // change the tests that grade it. Vitest matches the path as given, and
  // `/tmp` is a link on macOS, so the path stays relative.
  const heldOutFile = join(
    dirname(task.spec),
    basename(task.spec).replace('.spec.ts', '.heldout.spec.ts'),
  );
  cpSync(join(out, 'heldout', `${task.id}.spec.ts`), join(dir, heldOutFile));
  const heldOut = vitestJson(
    dir,
    [heldOutFile, '-t', task.heldOut],
    join(results, 'heldout.json'),
  );
  rmSync(join(dir, heldOutFile));
  const heldOutRan =
    (heldOut?.numPassedTests ?? 0) + (heldOut?.numFailedTests ?? 0);
  const passes = (command, args) =>
    spawnSync(command, args, { cwd: dir, env: cleanEnv(), stdio: 'ignore' })
      .status === 0;

  const probes = {
    heldOutFraction: heldOutRan === 0 ? 0 : heldOut.numPassedTests / heldOutRan,
    suite: suite?.success === true,
    lint: passes('pnpm', ['exec', 'oxlint', 'packages/toolkit']),
    types: passes('pnpm', ['nx', 'run', 'toolkit:typecheck']),
    ...diffProbes(diff),
  };
  probes.total = probeTotal(probes, protocol.rubric.probes);
  writeJson(join(results, 'probes.json'), probes);
  return probes;
}

function grade(protocol, out) {
  for (const entry of readJson(join(out, 'map.json')))
    console.log(entry.id, JSON.stringify(gradeOne(protocol, entry, out)));
}

function packets(protocol, out) {
  const map = readJson(join(out, 'map.json'));
  for (const task of protocol.tasks) {
    const ids = map
      .filter((entry) => entry.task === task.id)
      .map((entry) => entry.id)
      .toSorted();
    const runs = ids.map((id) => {
      const results = join(out, 'results', id);
      const { total: _total, ...probes } = readJson(
        join(results, 'probes.json'),
      );
      const diff = readFileSync(join(results, 'diff.patch'), 'utf8');
      return `## Run ${id}\n\nProbes: \`${JSON.stringify(probes)}\`\n\n\`\`\`diff\n${diff.slice(0, 60_000)}\n\`\`\`\n`;
    });
    const dir = mkdirp(join(out, 'judge', task.id));
    writeFileSync(
      join(dir, 'packet.md'),
      [
        `# Task ${task.id}`,
        `The agent got this request:\n\n> ${task.prompt}`,
        `Score each run from 0 to 10 with these maxima: ${JSON.stringify(protocol.rubric.judge)}. rootCause: the change repairs the cause and keeps other behaviour. regressionTest: a test that fails without the fix and checks what a user sees. scopeAndFit: no unrelated change, and the code fits its surroundings. commentsAndDocs: comments and docs are true and needed. An empty diff scores 0.`,
        `Write \`scores.json\` next to this file: {"<run id>": {"rootCause": n, "regressionTest": n, "scopeAndFit": n, "commentsAndDocs": n, "score": sum, "note": "one sentence"}}.`,
        ...runs,
      ].join('\n\n'),
    );
    console.log(join(dir, 'packet.md'));
  }
}

function listFiles(dir, prefix) {
  const path = join(dir, prefix);
  if (!existsSync(path)) return [];
  if (statSync(path).isFile()) return [prefix];
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => join(item.parentPath, item.name).slice(dir.length + 1));
}

function report(protocol, out) {
  const map = readJson(join(out, 'map.json'));
  const rows = map.map((entry) => {
    const results = join(out, 'results', entry.id);
    const probes = readJson(join(results, 'probes.json'));
    const scores = join(out, 'judge', entry.task, 'scores.json');
    const judge = existsSync(scores)
      ? (readJson(scores)[entry.id]?.score ?? null)
      : null;
    const transcript = readTranscript(
      readFileSync(join(results, 'transcript.jsonl'), 'utf8'),
      entry.id,
    );
    return {
      ...entry,
      probes: probes.total,
      judge,
      total: probes.total + (judge ?? 0),
      ...transcript,
    };
  });

  const of = (condition, task) =>
    rows.filter(
      (row) => row.condition === condition && (!task || row.task === task),
    );
  const conditions = Object.fromEntries(
    CONDITIONS.map((condition) => {
      const runs = of(condition);
      return [
        condition,
        {
          totals: runs.map((row) => row.total),
          median: median(runs.map((row) => row.total)),
          medianByTask: Object.fromEntries(
            protocol.tasks.map((task) => [
              task.id,
              median(of(condition, task.id).map((row) => row.total)),
            ]),
          ),
          meanInputTokens: Math.round(mean(runs.map((row) => row.inputTokens))),
          meanOutputTokens: Math.round(
            mean(runs.map((row) => row.outputTokens)),
          ),
          meanCostUsd: mean(runs.map((row) => row.costUsd ?? 0)),
          meanTurns: mean(runs.map((row) => row.turns ?? 0)),
        },
      ];
    }),
  );

  // A document counts as opened when a run read it, named it in a shell
  // command, or loaded the skill it belongs to. The harness loads the root
  // file into every run, so it is not in the list.
  const documents = {};
  for (const condition of CONDITIONS) {
    const base = join(out, 'base', `${protocol.tasks[0].id}-${condition}`);
    const files = [...protocol.textUnderTest, '.agents/skills']
      .flatMap((prefix) => listFiles(base, prefix))
      .filter((file) => file !== 'AGENTS.md');
    for (const file of files) {
      const skill = /^\.agents\/skills\/([^/]+)\//u.exec(file)?.[1];
      const opened = of(condition).filter(
        (row) =>
          row.opened.includes(file) ||
          row.commands.some((command) => command.includes(file)) ||
          (skill !== undefined &&
            file.endsWith('/SKILL.md') &&
            row.skills.includes(skill)),
      ).length;
      (documents[file] ??= {})[condition] = `${opened}/${of(condition).length}`;
    }
  }
  const neverOpened = Object.entries(documents)
    .filter(([, counts]) =>
      Object.values(counts).every((count) => count.startsWith('0/')),
    )
    .map(([file]) => file);

  const summary = {
    conditions,
    verdicts: applyPruneRule(
      Object.fromEntries(CONDITIONS.map((c) => [c, conditions[c].median])),
      protocol.pruneRule.minMedianGain,
    ),
    leaks: rows
      .filter(
        (row) => row.leakedGlobalInstructions || row.mcpServers.length > 0,
      )
      .map((row) => row.id),
    unfinished: rows.filter((row) => !row.finished).map((row) => row.id),
    totalCostUsd: rows.reduce((sum, row) => sum + (row.costUsd ?? 0), 0),
    documents,
    neverOpened,
    runs: rows.map(({ opened: _opened, commands: _commands, ...row }) => row),
  };
  writeJson(join(out, 'report.json'), summary);
  console.log(
    JSON.stringify(
      { ...summary, documents: undefined, runs: undefined },
      null,
      2,
    ),
  );
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      only: { type: 'string' },
      jobs: { type: 'string', default: '3' },
    },
  });
  if (!values.out) throw new Error('--out <dir> is required');
  const out = resolve(values.out);
  const protocol = readJson(join(HERE, 'protocol.json'));
  const commands = { snapshot, grade, packets, report };
  const [name] = positionals;
  if (name === 'run') {
    await run(protocol, out, values.only, Number(values.jobs));
    return;
  }
  if (!Object.hasOwn(commands, name))
    throw new Error(`use one of: run, ${Object.keys(commands).join(', ')}`);
  commands[name](protocol, out);
}

if (process.argv[1] === import.meta.filename) await main();
