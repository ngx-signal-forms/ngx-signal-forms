import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  AGENTS_MAX_BYTES,
  checkAgentConfig,
  checkAgentDocsLinked,
  checkAgentsRouterBudget,
  checkBannedPlanFiles,
  checkDelegateFiles,
  checkDuplicateSkillsDir,
  checkPlaywrightCliSkill,
  checkVendoredSkills,
  computeSkillFolderHash,
  parseCodexServers,
  parseJsonServers,
} from './check-agent-config.mjs';

const NX = { command: 'pnpm', args: ['exec', 'nx', 'mcp'] };
const NG = { command: 'pnpm', args: ['exec', 'ng', 'mcp'] };

const toJson = (key, servers) => JSON.stringify({ [key]: servers });
const toToml = (servers) =>
  Object.entries(servers)
    .map(
      ([name, { command, args }]) =>
        `[mcp_servers.${name}]\ncommand = ${JSON.stringify(command)}\nargs = ${JSON.stringify(args)}\n`,
    )
    .join('\n');

/**
 * Writes the four MCP files into a fresh temp directory. `overrides` replaces
 * the servers of one file, keyed by its path.
 */
function makeRepo(overrides = {}) {
  const all = { 'nx-mcp': NX, 'angular-cli': NG };
  const vscode = { 'angular-cli': NG };
  const files = {
    '.mcp.json': toJson('mcpServers', overrides['.mcp.json'] ?? all),
    '.codex/config.toml': toToml(overrides['.codex/config.toml'] ?? all),
    '.gemini/settings.json': toJson(
      'mcpServers',
      overrides['.gemini/settings.json'] ?? all,
    ),
    '.vscode/mcp.json': toJson(
      'servers',
      overrides['.vscode/mcp.json'] ?? vscode,
    ),
    'skills-lock.json':
      overrides['skills-lock.json'] ??
      JSON.stringify({ skills: {}, version: 2 }),
    'AGENTS.md': overrides['AGENTS.md'] ?? '# Agent instructions\n',
  };
  const root = mkdtempSync(join(tmpdir(), 'check-agent-config-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

function withRepo(overrides, run) {
  const root = makeRepo(overrides);
  try {
    return run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

void test('passes when every file declares the same servers, and VS Code omits nx-mcp', () => {
  withRepo({}, (root) => {
    assert.deepEqual(checkAgentConfig(root), []);
  });
});

void test('lets VS Code declare nx-mcp too, when it matches', () => {
  withRepo(
    { '.vscode/mcp.json': { 'nx-mcp': NX, 'angular-cli': NG } },
    (root) => {
      assert.deepEqual(checkAgentConfig(root), []);
    },
  );
});

void test('flags a server that one file lacks, and names the file', () => {
  withRepo({ '.gemini/settings.json': { 'nx-mcp': NX } }, (root) => {
    assert.deepEqual(checkAgentConfig(root), [
      '.gemini/settings.json: missing MCP server angular-cli',
    ]);
  });
});

void test('flags a server that VS Code lacks, unless it is nx-mcp', () => {
  withRepo({ '.vscode/mcp.json': {} }, (root) => {
    assert.deepEqual(checkAgentConfig(root), [
      '.vscode/mcp.json: missing MCP server angular-cli',
    ]);
  });
});

void test('flags a server that only VS Code declares', () => {
  withRepo(
    {
      '.vscode/mcp.json': {
        'angular-cli': NG,
        extra: { command: 'npx', args: ['extra'] },
      },
    },
    (root) => {
      assert.deepEqual(checkAgentConfig(root), [
        '.mcp.json: missing MCP server extra',
        '.codex/config.toml: missing MCP server extra',
        '.gemini/settings.json: missing MCP server extra',
      ]);
    },
  );
});

void test('flags differing args and differing command, and reports both in one run', () => {
  withRepo(
    {
      '.codex/config.toml': {
        'nx-mcp': { command: 'pnpm', args: ['exec', 'nx', 'mcp', '--x'] },
        'angular-cli': { command: 'npx', args: NG.args },
      },
    },
    (root) => {
      assert.deepEqual(checkAgentConfig(root), [
        'MCP server angular-cli: command differs: .mcp.json has "pnpm", .codex/config.toml has "npx", .gemini/settings.json has "pnpm", .vscode/mcp.json has "pnpm"',
        'MCP server nx-mcp: args differs: .mcp.json has ["exec","nx","mcp"], .codex/config.toml has ["exec","nx","mcp","--x"], .gemini/settings.json has ["exec","nx","mcp"]',
        '.codex/config.toml: MCP server nx-mcp must use "pnpm" with ["exec","nx","mcp"], not "pnpm" ["exec","nx","mcp","--x"]',
      ]);
    },
  );
});

void test('flags a VS Code server whose args differ', () => {
  withRepo(
    {
      '.vscode/mcp.json': {
        'angular-cli': { command: 'pnpm', args: ['exec', 'ng'] },
      },
    },
    (root) => {
      assert.deepEqual(checkAgentConfig(root), [
        'MCP server angular-cli: args differs: .mcp.json has ["exec","ng","mcp"], .codex/config.toml has ["exec","ng","mcp"], .gemini/settings.json has ["exec","ng","mcp"], .vscode/mcp.json has ["exec","ng"]',
      ]);
    },
  );
});

void test('reports a missing file instead of a flood of missing servers', () => {
  const root = makeRepo();
  try {
    rmSync(join(root, '.codex/config.toml'));
    const errors = checkAgentConfig(root);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /^\.codex\/config\.toml: ENOENT/u);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

void test('fails when a Claude delegate file exists, and points to AGENTS.md', () => {
  for (const path of ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md']) {
    withRepo({}, (root) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), '@AGENTS.md');
      const errors = checkDelegateFiles(root);
      assert.equal(errors.length, 1);
      assert.match(
        errors[0],
        new RegExp(`^${path.replace('.', '\\.')} exists`, 'u'),
      );
      assert.match(errors[0], /Claude Code reads AGENTS\.md natively/u);
      assert.deepEqual(checkAgentConfig(root), errors);
    });
  }
});

void test('passes the delegate rule when none of the files exist', () => {
  withRepo({}, (root) => {
    assert.deepEqual(checkDelegateFiles(root), []);
  });
});

void test('parses codex tables, ignores other tables and unknown keys, and accepts comments', () => {
  const servers = parseCodexServers(
    [
      '# top comment',
      '[features]',
      'command = 1',
      '',
      '[mcp_servers.a-b]',
      'command = "pnpm" # trailing',
      'args = ["exec", "x\\"y"]',
      'startup_timeout_sec = 20',
      '',
      '[mcp_servers.a-b.env]',
      'KEY = "value"',
      '',
      '[mcp_servers."quoted"]',
      'command = "npx"',
      'args = []',
      '',
      '[agents.helper]',
      'config_file = "x.toml"',
    ].join('\n'),
  );
  assert.deepEqual(
    [...servers],
    [
      ['a-b', { command: 'pnpm', args: ['exec', 'x"y'] }],
      ['quoted', { command: 'npx', args: [] }],
    ],
  );
});

void test('fails on a malformed line in an mcp_servers table, with its line number', () => {
  assert.throws(
    () => parseCodexServers('[mcp_servers.a]\ncommand = "pnpm"\nargs = [exec]'),
    /^Error: line 3: args must be a one-line array of strings: args = \[exec\]$/u,
  );
  assert.throws(
    () => parseCodexServers('[mcp_servers.a]\n\nnot a pair'),
    /^Error: line 3: expected `key = value`: not a pair$/u,
  );
  assert.throws(
    () => parseCodexServers('[mcp_servers.a]\ncommand = pnpm'),
    /^Error: line 2: command must be a string/u,
  );
  assert.throws(
    () => parseCodexServers('\n[mcp_servers.a b]'),
    /^Error: line 2: malformed mcp_servers table header/u,
  );
});

void test('fails on a server that has no command or has bad args', () => {
  for (const server of [
    null,
    {},
    { command: 1 },
    { command: 'pnpm', args: 'x' },
  ])
    assert.throws(
      () => parseJsonServers(toJson('mcpServers', { a: server }), 'mcpServers'),
      /^Error: server a needs a string "command"/u,
    );
  assert.throws(
    () => parseCodexServers('[mcp_servers.a]\nargs = ["x"]'),
    /^Error: server a has no `command`$/u,
  );
});

void test('does not fail on a malformed line outside mcp_servers tables', () => {
  assert.deepEqual([...parseCodexServers('[features]\nmulti = [1,\n2]\n')], []);
});

void test('fails when .github/skills exists', () => {
  withRepo({}, (root) => {
    mkdirSync(join(root, '.github/skills/sample'), { recursive: true });
    writeFileSync(join(root, '.github/skills/sample/SKILL.md'), '# copy\n');
    const errors = checkDuplicateSkillsDir(root);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /^\.github\/skills exists/u);
    assert.deepEqual(checkAgentConfig(root), errors);
  });
});

void test('fails when nx-mcp uses npx instead of pnpm exec', () => {
  const npxNx = { command: 'npx', args: ['nx', 'mcp'] };
  withRepo(
    {
      '.mcp.json': { 'nx-mcp': npxNx, 'angular-cli': NG },
      '.codex/config.toml': { 'nx-mcp': npxNx, 'angular-cli': NG },
      '.gemini/settings.json': { 'nx-mcp': npxNx, 'angular-cli': NG },
    },
    (root) => {
      const errors = checkAgentConfig(root);
      assert.equal(errors.length, 3);
      for (const error of errors) {
        assert.match(error, /MCP server nx-mcp must use "pnpm"/u);
      }
    },
  );
});

void test('fails when every file gives nx-mcp the same extra argument', () => {
  const extra = { command: 'pnpm', args: ['exec', 'nx', 'mcp', '--x'] };
  withRepo(
    {
      '.mcp.json': { 'nx-mcp': extra, 'angular-cli': NG },
      '.codex/config.toml': { 'nx-mcp': extra, 'angular-cli': NG },
      '.gemini/settings.json': { 'nx-mcp': extra, 'angular-cli': NG },
    },
    (root) => {
      const errors = checkAgentConfig(root);
      assert.equal(errors.length, 3);
      for (const error of errors)
        assert.match(error, /MCP server nx-mcp must use "pnpm"/u);
    },
  );
});

void test('the skill hash reads CRLF in a text file as LF, and leaves a binary file as it is', () => {
  withRepo({}, (root) => {
    const hashOf = (name, content) => {
      const dir = join(root, name);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'SKILL.md'), content);
      return computeSkillFolderHash(dir);
    };

    assert.equal(hashOf('crlf', 'a\r\nb\r\n'), hashOf('lf', 'a\nb\n'));
    assert.notEqual(
      hashOf('binary-crlf', Buffer.from([0, 13, 10])),
      hashOf('binary-lf', Buffer.from([0, 10])),
    );
  });
});

void test('the playwright-cli skill must match the copy in the installed Playwright', () => {
  withRepo({}, (root) => {
    const bundled = join(root, 'bundled');
    const skillDir = join(root, '.agents/skills/playwright-cli');
    for (const dir of [bundled, skillDir]) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'SKILL.md'), '# playwright-cli 1.0\n');
    }

    assert.deepEqual(checkPlaywrightCliSkill(root, bundled), []);

    writeFileSync(join(bundled, 'SKILL.md'), '# playwright-cli 2.0\n');
    const [drift] = checkPlaywrightCliSkill(root, bundled);
    assert.match(drift, /differs from the skill in the installed Playwright/u);

    const [missing] = checkPlaywrightCliSkill(root, null);
    assert.match(missing, /no installed Playwright/u);

    rmSync(skillDir, { recursive: true, force: true });
    assert.deepEqual(checkPlaywrightCliSkill(root, bundled), []);
  });
});

void test('passes vendored skill hash check when files match skills-lock.json and fails on drift or missing folder', () => {
  withRepo({}, (root) => {
    const skillDir = join(root, '.agents/skills/sample');
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), '# sample\n');
    const hash = computeSkillFolderHash(skillDir);
    writeFileSync(
      join(root, 'skills-lock.json'),
      JSON.stringify({
        version: 2,
        skills: { sample: { computedHash: hash } },
      }),
    );

    assert.deepEqual(checkVendoredSkills(root), []);

    writeFileSync(join(skillDir, 'SKILL.md'), '# edited\n');
    const driftErrors = checkVendoredSkills(root);
    assert.equal(driftErrors.length, 1);
    assert.match(driftErrors[0], /does not match skills-lock\.json/u);

    rmSync(skillDir, { recursive: true, force: true });
    const missingErrors = checkVendoredSkills(root);
    assert.equal(missingErrors.length, 1);
    assert.match(missingErrors[0], /missing vendored skill directory/u);
  });
});

void test('fails when tracked plan, research, archive, or TODO/PROGRESS files exist', () => {
  withRepo({}, (root) => {
    mkdirSync(join(root, 'plans'), { recursive: true });
    mkdirSync(join(root, 'docs/research'), { recursive: true });
    writeFileSync(join(root, 'TODO.md'), '# todo\n');
    writeFileSync(join(root, 'TEST_PLAN.md'), '# plan\n');
    writeFileSync(join(root, 'PROGRESS.md'), '# progress\n');
    const errors = checkBannedPlanFiles(root);
    assert.equal(errors.length, 5);
    assert.match(errors.join('\n'), /docs\/research\//u);
    assert.match(errors.join('\n'), /plans\//u);
    assert.match(errors.join('\n'), /TODO\.md:/u);
    assert.match(errors.join('\n'), /TEST_PLAN\.md:/u);
    assert.match(errors.join('\n'), /PROGRESS\.md:/u);
  });
});

void test('ignores plan files in a local worktree checkout under .claude', () => {
  withRepo({}, (root) => {
    const worktree = join(root, '.claude/worktrees/feature');
    mkdirSync(worktree, { recursive: true });
    writeFileSync(join(worktree, 'TEST_PLAN.md'), '# plan\n');

    assert.deepEqual(checkBannedPlanFiles(root), []);
  });
});

void test('fails when AGENTS.md exceeds its byte budget', () => {
  withRepo({ 'AGENTS.md': 'a'.repeat(AGENTS_MAX_BYTES + 1) }, (root) => {
    const errors = checkAgentsRouterBudget(root);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /exceeds the \d+-byte router budget/u);
  });
});

void test('finds an unlinked doc in a subfolder of docs/agents', () => {
  withRepo({ 'AGENTS.md': '# Router\n' }, (root) => {
    mkdirSync(join(root, 'docs/agents/nested'), { recursive: true });
    writeFileSync(join(root, 'docs/agents/nested/rules.md'), '# rules\n');

    assert.deepEqual(checkAgentDocsLinked(root), [
      'docs/agents/nested/rules.md: unlinked from AGENTS.md. Add a trigger pointer in AGENTS.md or delete the orphan.',
    ]);
  });
});

void test('fails on unlinked docs/agents files and orphan ADRs, and passes when linked', () => {
  withRepo({}, (root) => {
    mkdirSync(join(root, 'docs/agents'), { recursive: true });
    mkdirSync(join(root, 'docs/decisions'), { recursive: true });
    writeFileSync(join(root, 'docs/agents/orphan.md'), '# orphan\n');
    writeFileSync(join(root, 'docs/decisions/0099-sample.md'), '# ADR-0099\n');

    const errors = checkAgentDocsLinked(root);
    assert.equal(errors.length, 2);
    assert.match(errors[0], /^docs\/agents\/orphan\.md: unlinked/u);
    assert.match(errors[1], /^docs\/decisions\/0099-sample\.md: orphan ADR/u);

    writeFileSync(
      join(root, 'AGENTS.md'),
      '# Router\n- [orphan](docs/agents/orphan.md)\n',
    );
    writeFileSync(
      join(root, 'docs/agents/orphan.md'),
      '# Linked\nSee [ADR-0099](../decisions/0099-sample.md).\n',
    );
    assert.deepEqual(checkAgentDocsLinked(root), []);
  });
});
