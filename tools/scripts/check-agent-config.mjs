// Fails when the agent config drifts from the rules AGENTS.md states.
//
// Rules:
//
// 1. The MCP server lists of Claude Code (`.mcp.json`), Codex
//    (`.codex/config.toml`) and Gemini CLI (`.gemini/settings.json`) declare
//    the same servers with the same `command` and `args`. VS Code
//    (`.vscode/mcp.json`) does the same, except that it gets `nx-mcp` from
//    Nx Console, so it may omit that one. `nx-mcp` must run via
//    `pnpm exec nx mcp`, never `npx`.
// 2. No Claude delegate file exists. Claude Code reads `AGENTS.md` natively,
//    and such a file makes it skip `AGENTS.md`.
// 3. No duplicate `.github/skills/` directory exists (`nx configure-ai-agents`
//    can recreate it).
// 4. Every vendored skill recorded in `skills-lock.json` matches its recorded
//    SHA-256 content hash byte-for-byte.
// 5. No tracked plan, archive, research, or TODO/PROGRESS markdown files live
//    in git. GitHub issues hold active plans and specs; git history is the
//    archive.
// 6. `AGENTS.md` stays within its byte budget, every file under `docs/agents/`
//    is linked from `AGENTS.md`, and every ADR under `docs/decisions/` has at
//    least one incoming reference.
// 7. The `playwright-cli` skill is the copy that ships inside the installed
//    Playwright. An upgrade of Playwright changes the CLI, so the skill must
//    follow it.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';

/** Servers that VS Code may omit. Nx Console provides `nx-mcp` there. */
export const VSCODE_EXEMPT = new Set(['nx-mcp']);

export const DELEGATE_FILES = [
  'CLAUDE.md',
  '.claude/CLAUDE.md',
  'CLAUDE.local.md',
];

const STRING = String.raw`"(?:[^"\\]|\\.)*"`;
const STRING_VALUE = new RegExp(String.raw`^(${STRING})\s*(?:#.*)?$`, 'u');
const ARRAY_VALUE = new RegExp(
  String.raw`^\[\s*((?:${STRING}\s*(?:,\s*|(?=\])))*)\]\s*(?:#.*)?$`,
  'u',
);
const KEY_VALUE = /^([A-Za-z0-9_-]+)\s*=\s*(.*)$/u;
const MCP_HEADER =
  /^\[mcp_servers\.(?:([A-Za-z0-9_-]+)|"([^"\\]+)")(\.[^\]]+)?\]\s*(?:#.*)?$/u;

/**
 * Reads the MCP servers from a JSON file such as `.mcp.json`.
 *
 * @param {string} text
 * @param {string} key the object that holds the servers
 * @returns {Map<string, {command: string | undefined, args: string[]}>}
 */
export function parseJsonServers(text, key) {
  const servers = JSON.parse(text)?.[key];
  if (servers === null || typeof servers !== 'object' || Array.isArray(servers))
    throw new Error(`no "${key}" object`);
  return new Map(
    Object.entries(servers).map(([name, server]) => {
      const args = server?.args ?? [];
      if (
        typeof server?.command !== 'string' ||
        !Array.isArray(args) ||
        !args.every((arg) => typeof arg === 'string')
      )
        throw new Error(
          `server ${name} needs a string "command" and an "args" array of strings`,
        );
      return [name, { command: server.command, args }];
    }),
  );
}

/**
 * Reads the `[mcp_servers.<name>]` tables of a Codex `config.toml`. This
 * parser knows only what that file uses: table headers, string values and
 * one-line arrays of strings. Other tables and other keys are skipped. A line
 * inside an `mcp_servers` table that does not fit is an error.
 *
 * @param {string} text
 * @returns {Map<string, {command: string | undefined, args: string[]}>}
 */
export function parseCodexServers(text) {
  const servers = new Map();
  let current;
  text.split('\n').forEach((raw, index) => {
    const line = raw.trim();
    const fail = (reason) => new Error(`line ${index + 1}: ${reason}: ${line}`);
    if (line === '' || line.startsWith('#')) return;
    if (line.startsWith('[')) {
      if (!/^\[+\s*mcp_servers\b/u.test(line)) {
        current = undefined;
        return;
      }
      const header = MCP_HEADER.exec(line);
      if (!header) throw fail('malformed mcp_servers table header');
      const [, bare, quoted, subtable] = header;
      // The group that did not match is `undefined`, which the types omit.
      const name = bare || quoted;
      if (subtable) {
        current = undefined;
        return;
      }
      if (servers.has(name)) throw fail(`duplicate table for ${name}`);
      current = { command: undefined, args: [] };
      servers.set(name, current);
      return;
    }
    if (!current) return;
    const pair = KEY_VALUE.exec(line);
    if (!pair) throw fail('expected `key = value`');
    const [, key, value] = pair;
    if (key === 'command') {
      const match = STRING_VALUE.exec(value);
      if (!match) throw fail('command must be a string');
      current.command = JSON.parse(match[1]);
    } else if (key === 'args') {
      const match = ARRAY_VALUE.exec(value);
      if (!match) throw fail('args must be a one-line array of strings');
      current.args = [...match[1].matchAll(new RegExp(STRING, 'gu'))].map(
        ([item]) => JSON.parse(item),
      );
    }
  });
  for (const [name, { command }] of servers)
    if (command === undefined)
      throw new Error(`server ${name} has no \`command\``);
  return servers;
}

/**
 * Compares the server lists. Every server that any file declares must exist
 * in every file, except the ones a file lists in `optional`. Every file that
 * declares a server must agree on its command and args.
 *
 * @param {{
 *   file: string,
 *   servers: Map<string, {command: string | undefined, args: string[]}>,
 *   optional?: Set<string>,
 * }[]} sources `optional` names servers that this file may omit.
 * @returns {string[]} one message per problem
 */
export function compareServers(sources) {
  const errors = [];
  const names = new Set(sources.flatMap(({ servers }) => [...servers.keys()]));
  for (const name of [...names].toSorted()) {
    const declaring = sources.filter(({ servers }) => servers.has(name));
    for (const { file, optional } of sources)
      if (
        !declaring.some((source) => source.file === file) &&
        !optional?.has(name)
      )
        errors.push(`${file}: missing MCP server ${name}`);
    for (const field of ['command', 'args']) {
      const values = declaring.map(({ file, servers }) => ({
        file,
        value: JSON.stringify(servers.get(name)[field]),
      }));
      if (new Set(values.map(({ value }) => value)).size > 1)
        errors.push(
          `MCP server ${name}: ${field} differs: ${values
            .map(({ file, value }) => `${file} has ${value}`)
            .join(', ')}`,
        );
    }
  }
  return errors;
}

/**
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkDelegateFiles(root) {
  return DELEGATE_FILES.filter((path) => existsSync(join(root, path))).map(
    (path) =>
      `${path} exists. Claude Code reads AGENTS.md natively, and a CLAUDE.md file makes it skip AGENTS.md. Move the content into AGENTS.md and delete ${path}.`,
  );
}

/**
 * Flags a duplicate `.github/skills/` folder (`nx configure-ai-agents` can
 * recreate it alongside `.agents/skills/`).
 *
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkDuplicateSkillsDir(root) {
  if (!existsSync(join(root, '.github/skills'))) return [];
  return [
    '.github/skills exists. Keep shared skills in .agents/skills/ and delete .github/skills/.',
  ];
}

/**
 * Ensures `nx-mcp` runs through `pnpm exec`, not `npx`.
 *
 * @param {{ file: string, servers: Map<string, {command: string | undefined, args: string[]}> }[]} sources
 * @returns {string[]} one message per problem
 */
export function checkNxMcpCommand(sources) {
  const errors = [];
  for (const { file, servers } of sources) {
    const nx = servers.get('nx-mcp');
    if (nx && (nx.command !== 'pnpm' || nx.args.join(' ') !== 'exec nx mcp')) {
      errors.push(
        `${file}: MCP server nx-mcp must use "pnpm" with ["exec","nx","mcp"], not ${JSON.stringify(nx.command)} ${JSON.stringify(nx.args)}`,
      );
    }
  }
  return errors;
}

const HASH_EXCLUDED_DIRS = new Set(['.git', '__pycache__', '__pypackages__']);

function walkSkillFiles(dir, base = dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (HASH_EXCLUDED_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkSkillFiles(full, base));
    } else if (entry.isFile() && entry.name !== 'metadata.json') {
      files.push(relative(base, full).replaceAll('\\', '/'));
    }
  }
  // Upstream sorts by the UTF-8 bytes of the path, not by UTF-16 code units.
  return files.toSorted((a, b) =>
    Buffer.compare(Buffer.from(a), Buffer.from(b)),
  );
}

/** A file with no NUL byte is text, and upstream hashes text with LF endings. */
function normalizeLineEndings(content) {
  if (content.includes(0) || !content.includes('\r\n')) return content;
  return Buffer.from(
    content.toString('latin1').replaceAll('\r\n', '\n'),
    'latin1',
  );
}

/**
 * Computes the `vercel-labs/skills` v2 folder hash (`skills-lock.json`
 * `computedHash`): SHA-256 of `<relPath>\0<byteLength>\0<bytes>` for each file
 * sorted by the bytes of its POSIX relative path, with CRLF turned into LF in
 * text files, excluding `metadata.json` and VCS/cache dirs.
 *
 * @param {string} skillDir path to one installed skill directory
 * @returns {string} lowercase hex SHA-256 digest
 */
export function computeSkillFolderHash(skillDir) {
  const hash = createHash('sha256');
  for (const relPath of walkSkillFiles(skillDir)) {
    const content = normalizeLineEndings(readFileSync(join(skillDir, relPath)));
    hash.update(relPath);
    hash.update('\0');
    hash.update(String(content.length));
    hash.update('\0');
    hash.update(content);
  }
  return hash.digest('hex');
}

/**
 * Verifies every vendored skill in `skills-lock.json` is byte-identical to its
 * recorded `computedHash`.
 *
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkVendoredSkills(root) {
  const lockPath = join(root, 'skills-lock.json');
  if (!existsSync(lockPath)) return ['skills-lock.json: file is missing'];

  let lock;
  try {
    lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  } catch (error) {
    return [`skills-lock.json: ${error.message}`];
  }

  const skills = lock?.skills;
  if (skills === null || typeof skills !== 'object' || Array.isArray(skills)) {
    return ['skills-lock.json: missing "skills" object'];
  }

  const errors = [];
  for (const [name, entry] of Object.entries(skills)) {
    const expected = entry?.computedHash;
    if (typeof expected !== 'string' || expected.length === 0) {
      errors.push(`skills-lock.json: skill ${name} has no computedHash`);
      continue;
    }
    const skillDir = join(root, '.agents/skills', name);
    if (!existsSync(skillDir)) {
      errors.push(
        `.agents/skills/${name}: missing vendored skill directory listed in skills-lock.json`,
      );
      continue;
    }
    const actual = computeSkillFolderHash(skillDir);
    if (actual !== expected) {
      errors.push(
        `.agents/skills/${name}: hash ${actual} does not match skills-lock.json (${expected}). Keep vendored skills byte-identical to upstream and put workspace rules in .agents/overrides/.`,
      );
    }
  }
  return errors;
}

/**
 * The CLI skill folder inside the Playwright that the workspace installs, or
 * `null` when Playwright is not installed.
 *
 * @param {string} root repository root
 * @returns {string | null}
 */
export function bundledPlaywrightCliSkill(root) {
  try {
    // A chain, not a list of fallbacks: pnpm does not hoist, so each package
    // is found only from the one that depends on it.
    let from = join(root, 'package.json');
    for (const name of ['@playwright/test', 'playwright', 'playwright-core'])
      from = createRequire(from).resolve(`${name}/package.json`);
    return join(dirname(from), 'lib/tools/skills/playwright-cli');
  } catch {
    return null;
  }
}

/**
 * Verifies the committed `playwright-cli` skill is byte-identical to the one
 * that `playwright cli install --skills` copies from the installed Playwright.
 *
 * @param {string} root repository root
 * @param {string | null} bundled the skill folder inside the installed Playwright
 * @returns {string[]} one message per problem
 */
export function checkPlaywrightCliSkill(
  root,
  bundled = bundledPlaywrightCliSkill(root),
) {
  const skillDir = join(root, '.agents/skills/playwright-cli');
  if (!existsSync(skillDir)) return [];
  if (bundled === null || !existsSync(bundled)) {
    return [
      '.agents/skills/playwright-cli: no installed Playwright with a CLI skill to compare with. Install the dependencies first.',
    ];
  }
  return computeSkillFolderHash(skillDir) === computeSkillFolderHash(bundled)
    ? []
    : [
        '.agents/skills/playwright-cli: differs from the skill in the installed Playwright. Run `pnpm exec playwright cli install --skills=agents` and commit the result.',
      ];
}

const WALK_SKIP_DIRS = new Set([
  '.git',
  '.nx',
  '.angular',
  '.worktrees',
  'node_modules',
  'dist',
  'tmp',
  'coverage',
]);

/**
 * Folders with files that git does not track here: vendored skills are not
 * ours to judge, and `.claude/worktrees` holds whole checkouts of other
 * branches.
 */
const WALK_SKIP_PATHS = new Set(['.agents/skills', '.claude/worktrees']);

const BANNED_DIR_NAMES = new Set(['plans', '.plans', 'archive', 'archives']);
const BANNED_DIR_PATHS = new Set(['docs/research']);
const BANNED_FILE_RE = /^(?:TODO|PROGRESS|.*PLAN.*)\.md$/iu;

function walkForBannedPlans(dir, root, errors) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = relative(root, full).replaceAll('\\', '/');
    if (entry.isDirectory()) {
      if (WALK_SKIP_DIRS.has(entry.name) || WALK_SKIP_PATHS.has(rel)) continue;
      if (BANNED_DIR_NAMES.has(entry.name) || BANNED_DIR_PATHS.has(rel)) {
        errors.push(
          `${rel}/: tracked plan, research, or archive folder is not allowed. Use GitHub issues for active plans and git history as the archive.`,
        );
        continue;
      }
      walkForBannedPlans(full, root, errors);
    } else if (entry.isFile() && BANNED_FILE_RE.test(entry.name)) {
      errors.push(
        `${rel}: tracked plan or task-list markdown file is not allowed. Move open items to GitHub issues.`,
      );
    }
  }
}

/**
 * Rejects tracked plan, archive, research, and TODO/PROGRESS files so living
 * plans stay in GitHub issues and git history serves as the archive.
 *
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkBannedPlanFiles(root) {
  const errors = [];
  walkForBannedPlans(root, root, errors);
  return errors.toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export const AGENTS_MAX_BYTES = 4096;

/**
 * Keeps `AGENTS.md` thin so always-loaded root context does not bloat.
 *
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkAgentsRouterBudget(root) {
  const agentsPath = join(root, 'AGENTS.md');
  if (!existsSync(agentsPath)) return ['AGENTS.md: file is missing'];
  const bytes = Buffer.byteLength(readFileSync(agentsPath, 'utf8'), 'utf8');
  if (bytes > AGENTS_MAX_BYTES) {
    return [
      `AGENTS.md: ${bytes} bytes exceeds the ${AGENTS_MAX_BYTES}-byte router budget. Move detailed rules to a linked doc or a lint rule.`,
    ];
  }
  return [];
}

function walkTextFiles(dir, root, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = relative(root, full).replaceAll('\\', '/');
    if (entry.isDirectory()) {
      if (WALK_SKIP_DIRS.has(entry.name) || WALK_SKIP_PATHS.has(rel)) continue;
      walkTextFiles(full, root, out);
    } else if (
      entry.isFile() &&
      /\.(md|ts|mts|js|mjs|cjs)$/u.test(entry.name)
    ) {
      out.push({ full, rel });
    }
  }
}

/**
 * Verifies every file under `docs/agents/` is linked from `AGENTS.md` and every
 * ADR under `docs/decisions/` has at least one incoming reference elsewhere in
 * the repository.
 *
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkAgentDocsLinked(root) {
  const errors = [];
  const agentsPath = join(root, 'AGENTS.md');
  const agentsText = existsSync(agentsPath)
    ? readFileSync(agentsPath, 'utf8')
    : '';

  const agentDocsDir = join(root, 'docs/agents');
  if (existsSync(agentDocsDir)) {
    const agentDocs = readdirSync(agentDocsDir, { recursive: true })
      .map((name) => name.replaceAll('\\', '/'))
      .filter((name) => name.endsWith('.md'))
      .toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const name of agentDocs) {
      if (!agentsText.includes(`docs/agents/${name}`)) {
        errors.push(
          `docs/agents/${name}: unlinked from AGENTS.md. Add a trigger pointer in AGENTS.md or delete the orphan.`,
        );
      }
    }
  }

  const decisionsDir = join(root, 'docs/decisions');
  if (existsSync(decisionsDir)) {
    const adrs = readdirSync(decisionsDir)
      .filter((name) => name.endsWith('.md'))
      .toSorted((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (adrs.length > 0) {
      const files = [];
      walkTextFiles(root, root, files);
      const contents = files.map((file) => ({
        rel: file.rel,
        text: readFileSync(file.full, 'utf8'),
      }));
      for (const name of adrs) {
        const selfRel = `docs/decisions/${name}`;
        const linked = contents.some(
          ({ rel, text }) => rel !== selfRel && text.includes(name),
        );
        if (!linked) {
          errors.push(
            `${selfRel}: orphan ADR with no incoming link. Link it from the code or the doc it governs.`,
          );
        }
      }
    }
  }

  return errors;
}

const MCP_FILES = [
  { file: '.mcp.json', parse: (text) => parseJsonServers(text, 'mcpServers') },
  { file: '.codex/config.toml', parse: parseCodexServers },
  {
    file: '.gemini/settings.json',
    parse: (text) => parseJsonServers(text, 'mcpServers'),
  },
  {
    file: '.vscode/mcp.json',
    parse: (text) => parseJsonServers(text, 'servers'),
    optional: VSCODE_EXEMPT,
  },
];

/**
 * @param {string} root repository root
 * @returns {string[]} one message per problem
 */
export function checkAgentConfig(root) {
  const errors = [];
  const sources = [];
  for (const { file, parse, optional } of MCP_FILES) {
    try {
      const servers = parse(readFileSync(join(root, file), 'utf8'));
      sources.push({ file, servers, optional });
    } catch (error) {
      errors.push(`${file}: ${error.message}`);
    }
  }
  // Compare only when every file parsed, so one broken file does not hide
  // behind a flood of "missing server" messages.
  if (sources.length === MCP_FILES.length) {
    errors.push(...compareServers(sources), ...checkNxMcpCommand(sources));
  }
  errors.push(
    ...checkDelegateFiles(root),
    ...checkDuplicateSkillsDir(root),
    ...checkVendoredSkills(root),
    ...checkPlaywrightCliSkill(root),
    ...checkBannedPlanFiles(root),
    ...checkAgentsRouterBudget(root),
    ...checkAgentDocsLinked(root),
  );
  return errors;
}

function main() {
  const errors = checkAgentConfig(resolve(import.meta.dirname, '../..'));
  for (const error of errors) console.error(error);
  if (errors.length > 0) {
    console.error(`\n${errors.length} agent config problem(s). See AGENTS.md.`);
    process.exitCode = 1;
  }
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main();
