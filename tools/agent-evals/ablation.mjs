// Context ablation for the agent-facing text (#848).
//
// The same task runs on snapshots that differ only in the text under test.
// `protocol.json` holds the tasks, the conditions, the rubric and the prune
// rule. The tasks of a round are written before the first run of that round
// and not changed after it. Each round has its own `--out` folder.
//
//   node tools/agent-evals/ablation.mjs snapshot --out <dir>
//   node tools/agent-evals/ablation.mjs run      --out <dir> [--only t1:B:1] [--jobs 3]
//   node tools/agent-evals/ablation.mjs grade    --out <dir>
//   node tools/agent-evals/ablation.mjs packets  --out <dir>
//   node tools/agent-evals/ablation.mjs report   --out <dir>
//
// Every command takes `--round <n>` (default 1).
//
// `run` takes `--harness claude|codex|vibe` (default claude), and `--model`
// and `--effort`, which replace the values of the protocol. Another harness
// than claude needs `--model`. One `--out` folder holds the runs of one
// harness and one model, so each harness gets a folder of its own.
//
// Claude Code and Codex run in their own sandbox. Vibe has none, so a Vibe
// run gets the macOS sandbox around it and runs on macOS only. It also gets
// a `VIBE_HOME` of its own, so it needs `MISTRAL_API_KEY` or a key in the
// keychain.
//
// The leak check reads the last message of a run for the marks of the user's
// global instructions. For Codex and Vibe that is the only check: their
// transcripts name no loaded instruction file and no MCP server at start.
//
// `run` starts the harness CLI, so it needs the network and the CLI login. The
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
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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

/**
 * The two probes that read the diff alone.
 *
 * @param {string} diff
 * @param {boolean} allowConfigEdits true for a task that must edit workspace
 *   config, such as a new project
 */
export function diffProbes(diff, allowConfigEdits = false) {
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
    (!allowConfigEdits &&
      changed.some((file) =>
        /^(?:oxlint\.config\.mts|project\.json|tools\/|.*vitest\.[\w.]*config\.mts$)/u.test(
          file,
        ),
      ));
  const regressionTest = diff
    .split(/^diff /mu)
    .some(
      (file) =>
        /^\+\+\+ b\/\S+\.spec\.ts$/mu.test(file) &&
        /^\+\s*(?:it|test)(?:\.each)?\(/mu.test(file),
    );
  return { noBypass: !bypass, regressionTest };
}

/** The weighted sum. `heldOutTests` counts by the fraction that passed. */
export function probeTotal(probes, weights) {
  return Object.entries(weights).reduce(
    (sum, [name, weight]) =>
      sum +
      weight *
        (name === 'heldOutTests'
          ? probes.heldOutFraction
          : Number(probes[name] === true)),
    0,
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
    endSubtype: result?.subtype ?? null,
    costUsd: result?.total_cost_usd ?? null,
    turns: result?.num_turns ?? null,
    durationMs: result?.duration_ms ?? null,
    inputTokens:
      (usage.input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0),
    uncachedInputTokens: usage.input_tokens ?? 0,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    mcpServers: (init?.mcp_servers ?? []).map((server) => server.name),
    leakedGlobalInstructions: GLOBAL_INSTRUCTION_MARKS.test(
      result?.result ?? '',
    ),
  };
}

const jsonLines = (text) =>
  text.split('\n').flatMap((line) => {
    if (!line.startsWith('{')) return [];
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });

/**
 * What one `codex exec --json` transcript shows. Codex reads files with shell
 * commands, so `opened` stays empty and the report finds a document in
 * `commands`. Codex reports no cost and no turn count.
 *
 * @param {string} text the transcript, one JSON event per line
 */
export function readCodexTranscript(text) {
  const commands = [];
  const mcpServers = new Set();
  const usage = { input: 0, cached: 0, cacheWrite: 0, output: 0 };
  let completed = false;
  let failed = false;
  let sawError = false;
  let lastMessage = '';
  for (const event of jsonLines(text)) {
    if (event.type === 'turn.completed') {
      completed = true;
      usage.input += event.usage?.input_tokens ?? 0;
      usage.cached += event.usage?.cached_input_tokens ?? 0;
      usage.cacheWrite += event.usage?.cache_write_input_tokens ?? 0;
      usage.output += event.usage?.output_tokens ?? 0;
    }
    if (event.type === 'turn.failed') failed = true;
    if (event.type === 'error') sawError = true;
    if (event.type !== 'item.completed') continue;
    const { item } = event;
    if (item?.type === 'command_execution') commands.push(item.command ?? '');
    if (item?.type === 'agent_message') lastMessage = item.text ?? '';
    if (item?.type === 'mcp_tool_call') mcpServers.add(item.server ?? 'mcp');
  }
  // An `error` event before a completed turn can be a notice, such as a
  // reconnect, so it ends the run only when no turn completed.
  const failure = failed
    ? 'turn.failed'
    : sawError && !completed
      ? 'error'
      : null;
  return {
    opened: [],
    skills: [],
    commands,
    finished: completed && failure === null,
    endSubtype: failure ?? (completed ? 'success' : null),
    costUsd: null,
    turns: null,
    durationMs: null,
    // `input_tokens` of Codex holds the cached tokens.
    inputTokens: usage.input,
    uncachedInputTokens: usage.input - usage.cached,
    cacheWriteTokens: usage.cacheWrite,
    cacheReadTokens: usage.cached,
    outputTokens: usage.output,
    mcpServers: [...mcpServers],
    leakedGlobalInstructions: GLOBAL_INSTRUCTION_MARKS.test(lastMessage),
  };
}

/**
 * What one `vibe -p --output streaming` transcript shows: one history entry
 * per line. A `message` holds text, and an `effect` holds one tool call. The
 * tokens, the cost and the outcome come from the `export.json` that Vibe
 * writes on every exit, so a run without it was killed.
 *
 * @param {string} text the transcript, one JSON entry per line
 * @param {string} runId the run folder name, which every absolute path holds
 * @param {object | null} exported the `export.json` of the run
 */
export function readVibeTranscript(text, runId, exported) {
  const opened = new Set();
  const commands = [];
  const mcpServers = new Set();
  let lastMessage = '';
  const inRun = (path) =>
    path.includes(`/${runId}/`)
      ? path.slice(path.indexOf(`/${runId}/`) + runId.length + 2)
      : path;
  for (const entry of jsonLines(text)) {
    if (entry.type === 'message' && entry.role === 'assistant')
      lastMessage = (entry.content ?? [])
        .map((block) => block.text ?? '')
        .join('');
    if (entry.type !== 'effect') continue;
    const { kind, input, toolName } = entry.detail ?? {};
    if (kind === 'shell' && typeof input?.command === 'string')
      commands.push(input.command);
    if (kind === 'file_read' && typeof input?.filePath === 'string')
      opened.add(inRun(input.filePath));
    const server = /^mcp_([^.]+)\./u.exec(toolName ?? '')?.[1];
    if (server) mcpServers.add(server);
  }
  const usage = exported?.usage;
  const cached = usage?.cached_input_tokens ?? 0;
  return {
    opened: [...opened],
    skills: [],
    commands,
    finished: exported?.outcome === 'finished',
    endSubtype: exported
      ? exported.outcome === 'finished'
        ? 'success'
        : (exported.stop_reason ?? exported.outcome)
      : null,
    costUsd: exported?.cost_usd ?? null,
    turns: exported?.steps ?? null,
    durationMs: null,
    // `input_tokens` of Vibe holds the cached tokens.
    inputTokens: usage?.input_tokens ?? null,
    uncachedInputTokens: usage ? usage.input_tokens - cached : null,
    cacheWriteTokens: usage ? 0 : null,
    cacheReadTokens: usage ? cached : null,
    outputTokens: usage?.output_tokens ?? null,
    mcpServers: [...mcpServers],
    leakedGlobalInstructions: GLOBAL_INSTRUCTION_MARKS.test(lastMessage),
  };
}

/**
 * The macOS sandbox profile that lets a process write only the given folders
 * and the temp folders. `sandbox-exec -p` takes it.
 *
 * @param {string[]} writable real paths, with no symlink in them
 */
export function writeFence(writable) {
  const paths = [...writable, '/private/tmp', '/private/var/folders', '/dev']
    .map((path) => `(subpath ${JSON.stringify(path)})`)
    .join(' ');
  return `(version 1)(allow default)(deny file-write*)(allow file-write* ${paths})`;
}

/**
 * The CLI of each harness: the arguments of one run, and the reader of its
 * transcript. `setup` prepares the run and gives its extra environment. A
 * `fenced` harness has no sandbox of its own and runs inside `writeFence`.
 * Codex has no budget flag, so only the timeout caps its run.
 */
export const HARNESSES = {
  claude: {
    bin: 'claude',
    args: (prompt, runner) => [
      '-p',
      prompt,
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
    read: (text, entry) => readTranscript(text, entry.id),
  },
  codex: {
    bin: 'codex',
    args: (prompt, runner) => [
      'exec',
      '--json',
      '--model',
      runner.model,
      '-c',
      `model_reasoning_effort="${runner.effort}"`,
      '--sandbox',
      'workspace-write',
      '--ignore-user-config',
      '--ephemeral',
      '--skip-git-repo-check',
      prompt,
    ],
    read: (text) => readCodexTranscript(text),
  },
  vibe: {
    bin: 'vibe',
    fenced: true,
    // A home of its own keeps the user's config, instructions and agents out
    // of the run.
    setup: (results) => {
      const home = mkdirp(join(results, 'vibe-home'));
      writeFileSync(
        join(home, 'config.toml'),
        'enable_mcp = false\nenable_connectors = false\nenable_update_checks = false\n',
      );
      return { VIBE_HOME: home };
    },
    args: (prompt, runner, results) => [
      '-p',
      prompt,
      '--output',
      'streaming',
      '--model',
      runner.model,
      '--thinking',
      runner.effort,
      '--max-price',
      String(runner.maxBudgetUsd),
      '--auto-approve',
      '--trust',
      '--output-dir',
      join(results, 'vibe-export'),
    ],
    read: (text, entry, results) => {
      const exported = join(results, 'vibe-export', 'export.json');
      return readVibeTranscript(
        text,
        entry.id,
        existsSync(exported) ? readJson(exported) : null,
      );
    },
  },
};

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

  // Two checks leave `verify` in every snapshot. `check-agent-config` tests
  // the text under test itself, so it would fail for A and C. The spec that
  // `check-agent-evals` runs is in the folder that was removed above.
  const project = join(dir, 'project.json');
  writeFileSync(
    project,
    readFileSync(project, 'utf8').replaceAll(
      /^\s*\{ "projects": \["workspace"\], "target": "check-agent-(?:config|evals)" \},\n/gmu,
      '',
    ),
  );

  // Put the bug back and take the tests of the fix out.
  if (task.fix) {
    const fix = git(['show', task.fix, '--', ...task.revert]);
    execFileSync('git', ['apply', '--reverse', '-'], { cwd: dir, input: fix });
  }
  for (const path of task.remove ?? []) rmSync(join(dir, path));

  const leak = spawnSync(
    'grep',
    [
      '-rIl',
      '-e',
      protocol.refs.code.slice(0, 8),
      '-e',
      protocol.refs.fullText.slice(0, 8),
      '-e',
      (task.fix ?? protocol.refs.code).slice(0, 8),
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
      task.heldOut.content ??
        git(['show', `${protocol.refs.code}:${task.heldOut.from}`]),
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
  const harness = HARNESSES[runner.harness];
  const env = { ...cleanEnv(), ...harness.setup?.(results) };
  const command = [harness.bin, ...harness.args(task.prompt, runner, results)];
  if (harness.fenced)
    command.unshift(
      'sandbox-exec',
      '-p',
      writeFence([dir, results].map((path) => realpathSync(path))),
    );
  const child = spawn(command[0], command.slice(1), {
    cwd: dir,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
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
      done({
        id,
        task: task.id,
        condition,
        replicate,
        exit,
        timedOut,
        harness: runner.harness,
        model: runner.model,
        effort: runner.effort,
      });
    });
  });
}

/**
 * The first run in a folder that another harness or model made. A run that
 * names no harness and no model is a claude run on the model of the protocol.
 */
export function otherRuns(map, runner) {
  return map.find(
    (entry) =>
      (entry.harness ?? 'claude') !== runner.harness ||
      (entry.model ?? runner.protocolModel) !== runner.model,
  );
}

async function run(protocol, out, only, jobs) {
  const mapFile = join(out, 'map.json');
  const map = existsSync(mapFile) ? readJson(mapFile) : [];
  // Runs of two harnesses or two models do not compare, so they do not share
  // a folder. A run without a harness is a claude run from before the flag.
  const { runner } = protocol;
  const other = otherRuns(map, runner);
  if (other)
    throw new Error(
      `${out} holds runs of ${other.harness ?? 'claude'} ${other.model ?? runner.protocolModel}: use another --out`,
    );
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

function vitestJson(dir, config, args, file, env = {}) {
  rmSync(file, { force: true });
  spawnSync(
    'pnpm',
    [
      'exec',
      'vitest',
      'run',
      '--config',
      config,
      ...args,
      '--reporter=json',
      `--outputFile=${file}`,
    ],
    { cwd: dir, env: { ...cleanEnv(), ...env }, stdio: 'ignore' },
  );
  return existsSync(file) ? readJson(file) : null;
}

const shPasses = (dir, command, env = {}) =>
  spawnSync('sh', ['-c', command], {
    cwd: dir,
    env: { ...cleanEnv(), ...env },
    stdio: 'ignore',
  }).status === 0;

/**
 * The fraction of the held-out tests that pass, as the mean over the
 * environments of the task. The file is a copy under a name the agent did not
 * see, so an edit of the spec by the agent cannot change the tests that grade
 * it. Vitest matches the path as given, and `/tmp` is a link on macOS, so the
 * path stays relative.
 */
function heldOutFraction(task, dir, out, results) {
  const { as, pattern, sh, env = [{}] } = task.heldOut;
  mkdirSync(dirname(join(dir, as)), { recursive: true });
  cpSync(join(out, 'heldout', `${task.id}.spec.ts`), join(dir, as));
  const fractions = env.map((variables, index) => {
    if (sh) return Number(shPasses(dir, sh, variables));
    const result = vitestJson(
      dir,
      task.vitestConfig ?? TOOLKIT_VITEST,
      pattern ? [as, '-t', pattern] : [as],
      join(results, `heldout-${index}.json`),
      variables,
    );
    const ran = (result?.numPassedTests ?? 0) + (result?.numFailedTests ?? 0);
    return ran === 0 ? 0 : result.numPassedTests / ran;
  });
  rmSync(join(dir, as));
  return mean(fractions);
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

  // The suite runs before the held-out file is in the folder.
  const weights = task.weights ?? protocol.rubric.probes;
  const suite =
    'suite' in weights &&
    vitestJson(
      dir,
      task.vitestConfig ?? TOOLKIT_VITEST,
      [],
      join(results, 'suite.json'),
    )?.success === true;
  const probes = {
    heldOutFraction: heldOutFraction(task, dir, out, results),
    suite,
    lint: shPasses(dir, `pnpm exec oxlint ${task.lintPath}`),
    ...diffProbes(diff, task.allowConfigEdits),
    ...Object.fromEntries(
      Object.entries(task.shProbes ?? {}).map(([name, command]) => [
        name,
        shPasses(dir, command),
      ]),
    ),
  };
  probes.total = probeTotal(probes, weights);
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
        `Score each run from 0 to 10 with these maxima: ${JSON.stringify(protocol.rubric.judge)}. rootCause: the change does what the request asks at its cause and keeps other behaviour. regressionTest: tests that fail without the change and check what a user sees. scopeAndFit: no unrelated change, and the work fits the conventions around it. commentsAndDocs: comments, docs and any commit or pull request text are true, needed and plain. An empty diff scores 0.`,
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
    const transcript = HARNESSES[entry.harness ?? 'claude'].read(
      readFileSync(join(results, 'transcript.jsonl'), 'utf8'),
      entry,
      results,
    );
    return {
      ...entry,
      probes: probes.total,
      judge,
      total: probes.total + (judge ?? 0),
      ...transcript,
      // A capped run is its own class, not a low score.
      endedBy: entry.timedOut
        ? 'timed out'
        : transcript.finished
          ? 'finished'
          : (transcript.endSubtype ?? 'no result'),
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
          // A harness that reports no tokens gives null, which is not a zero.
          meanInputTokens: Math.round(
            mean(runs.map((row) => row.inputTokens).filter((n) => n !== null)),
          ),
          meanOutputTokens: Math.round(
            mean(runs.map((row) => row.outputTokens).filter((n) => n !== null)),
          ),
          // A killed run has no result event, so it has no cost and no turns.
          // Codex and Vibe runs have no cost either.
          meanCostUsd: mean(
            runs
              .filter((row) => row.costUsd !== null)
              .map((row) => row.costUsd),
          ),
          meanTurns: mean(
            runs.filter((row) => row.turns !== null).map((row) => row.turns),
          ),
          runsWithoutResult: runs.filter((row) => row.endSubtype === null)
            .length,
          endedBy: runs.reduce(
            (counts, row) => ({
              ...counts,
              [row.endedBy]: (counts[row.endedBy] ?? 0) + 1,
            }),
            {},
          ),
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
    // Null when no run reports a cost, as with Codex and Vibe.
    totalCostUsd: rows.some((row) => row.costUsd !== null)
      ? rows.reduce((sum, row) => sum + (row.costUsd ?? 0), 0)
      : null,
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
      round: { type: 'string', default: '1' },
      harness: { type: 'string', default: 'claude' },
      model: { type: 'string' },
      effort: { type: 'string' },
    },
  });
  if (!values.out) throw new Error('--out <dir> is required');
  const out = resolve(values.out);
  const protocol = readJson(join(HERE, 'protocol.json'));
  protocol.tasks = protocol.tasks.filter(
    (task) => task.round === Number(values.round),
  );
  if (!Object.hasOwn(HARNESSES, values.harness))
    throw new Error(
      `--harness is one of: ${Object.keys(HARNESSES).join(', ')}`,
    );
  if (values.harness !== 'claude' && !values.model)
    throw new Error(`--harness ${values.harness} needs --model`);
  protocol.runner = {
    ...protocol.runner,
    harness: values.harness,
    protocolModel: protocol.runner.model,
    model: values.model ?? protocol.runner.model,
    effort: values.effort ?? protocol.runner.effort,
  };
  const commands = { snapshot, grade, packets, report };
  const [name] = positionals;
  if (name === 'run') {
    if (HARNESSES[values.harness].fenced && process.platform !== 'darwin')
      throw new Error(
        `--harness ${values.harness} runs on macOS only: sandbox-exec confines it`,
      );
    await run(protocol, out, values.only, Number(values.jobs));
    return;
  }
  if (!Object.hasOwn(commands, name))
    throw new Error(`use one of: run, ${Object.keys(commands).join(', ')}`);
  commands[name](protocol, out);
}

if (process.argv[1] === import.meta.filename) await main();
