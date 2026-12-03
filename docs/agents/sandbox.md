# Agent sandbox

Facts an agent needs to run tasks in this repo from a sandboxed shell.

## Environment

Keep the Nx Daemon enabled. Sandboxes block Unix sockets by default, but Nx
uses them for the daemon, plugin workers, and forked tasks. Allow the sandbox
to read and write under `/tmp/.nx` and `~/.nx`, and allow Unix sockets under
both roots. Nx uses `/tmp/.nx/<uid>/sockets` first and falls back to
`~/.nx/sockets`.

For Claude Code, add those roots to the sandbox settings in
`.claude/settings.json`:

```json
{
  "sandbox": {
    "filesystem": {
      "allowRead": ["/tmp/.nx", "~/.nx"],
      "allowWrite": ["/tmp/.nx", "~/.nx"]
    },
    "network": {
      "allowUnixSockets": ["/tmp/.nx", "~/.nx"]
    }
  }
}
```

Codex and the Copilot CLI read sandbox policy only from user-level files, so
each developer sets it once:

- Codex, in `~/.codex/config.toml`. Use absolute paths, because Codex does not
  expand `~`. Codex cannot scope sockets by path, so `network_access = true`
  also opens general network access.

  ```toml
  [sandbox_workspace_write]
  network_access = true
  writable_roots = ["/tmp/.nx", "/Users/<you>/.nx"]
  ```

- Copilot CLI, in `~/.copilot/settings.json`. Its sandbox is experimental:
  start with `--experimental` and run `/sandbox enable`. It gates sockets on
  the filesystem policy, so network settings do not help.

  ```json
  {
    "sandbox": {
      "enabled": true,
      "userPolicy": {
        "filesystem": { "readwritePaths": ["/tmp/.nx", "~/.nx"] }
      }
    }
  }
  ```

For any other sandbox, allow the same two roots. See the
[Nx sandbox guide](https://nx.dev/docs/kb/nx-sandbox-unix-sockets).

Avoid setting `NX_SOCKET_DIR`: it replaces Nx's default socket roots. If an
environment requires an override, use a private directory only your user can
reach, and allowlist that directory.

Start the Nx Daemon outside the sandbox. A daemon that starts inside the
sandbox gets no file-change events, so Nx keeps old file hashes and can
restore a stale cached result after you edit a file. The sandbox also blocks
the signal that stops it, so `pnpm nx daemon --stop` has no effect from inside.

The sign of a sandbox-started daemon is a project graph that fails for each
`playwright.config.ts` with `Failed to load native binding`. Run these two
commands outside the sandbox, then continue inside it:

```sh
pnpm nx daemon --stop
pnpm nx daemon --start
```

The daemon stops when it is idle for some hours. For one command without a
daemon, prefix it with `NX_DAEMON=false`. Keep `SWC_NATIVE_BINDING_CACHE` and
`SWC_NODE_CACHE_DIR` unset: they hide the error and leave the stale hashes.

For a sandbox where Nx Cloud access is unavailable, prefix the task with
`NX_NO_CLOUD=true`:

```sh
NX_NO_CLOUD=true pnpm nx <target>
```

Omit `NX_NO_CLOUD` where Cloud access is configured. If npm cannot write to
`~/.npm`, set
`npm_config_cache=$TMPDIR/npmcache` for that command. The
`check-published-package` check sets its own cache path.

Keep the Nx cache. If a result looks stale, run `pnpm nx reset` once.

`.claude/settings.json` turns off Angular CLI analytics
(`NG_CLI_ANALYTICS=false`), so the sandbox needs no analytics host.

## Run outside the sandbox

Ask for escalation per command. These always fail inside:

| Task                        | Command                                                                   |
| --------------------------- | ------------------------------------------------------------------------- |
| New worktree with install   | `tools/scripts/new-worktree.sh <branch> [base]`                           |
| Remove a worktree           | `git worktree remove <path>`, then `git branch -D <branch>`               |
| Install or add a dependency | `pnpm install --frozen-lockfile`, `pnpm add -w <pkg>` (`-w` for the root) |
| Start or stop the Nx Daemon | `pnpm nx daemon --start`, `pnpm nx daemon --stop`                         |
| Browser specs, e2e and a11y | `browser-tests <project> <test-browser\|e2e\|e2e-ci\|a11y> [-- <spec>]`   |

`new-worktree.sh` puts the worktree in the sibling
`ngx-signal-forms.worktrees/<branch>` folder, which the sandbox can write.
Set `WORKTREE_ROOT` (and `WORKTREE_TOOL`, such as `claude` or `codex`) to use
`$WORKTREE_ROOT/ngx-signal-forms/<tool>-<branch>` instead.
A commit in a worktree with no `node_modules` fails with
`Command "lint-staged" not found`.

The workspace sets `virtualStoreType: global`, so every worktree's
`node_modules` is a set of symlinks into the shared pnpm store
(`pnpm store path`, under `links/`). A second worktree installs in seconds and
adds little disk. CI turns the setting off. After pulling a change to it, delete
`node_modules` and reinstall in each checkout.

Chromium cannot start in the sandbox. `browser-tests` is a local wrapper that
runs these targets outside it; without the wrapper, run the Nx target outside
the sandbox. Never write a brief that forbids it.

## Push and `gh`

Push a feature branch with `git push -u origin <branch>`, and run each `git`
and `gh` command as a single command, not in a chain. `main` changes only
through a pull request: GitHub rulesets refuse a direct push, a force push and
a delete. Sign every commit. If the signing key or the push key is not
available, stop and ask the maintainer.

Issue and pull request commands are in [issue tracker](./issue-tracker.md).
Pass a full commit SHA to `gh pr merge --match-head-commit`.

Which commands a developer's agent may run outside the sandbox, and where the
keys live, belong in that developer's own agent settings, not in this file.

## Tests

How to run one spec per project, and the known flakes:
[`docs/TESTING.md#run-one-spec`](../TESTING.md#run-one-spec).

Nx MCP tools provide Nx documentation, graph visualization, CI information,
and output from Nx tasks already running in the CLI. Use the local `pnpm nx`
CLI to inspect this workspace's projects and targets and to start tasks. The
MCP server does not change the local daemon socket or sandbox permissions.

See Nx's [sandbox Unix socket guide](https://nx.dev/docs/kb/nx-sandbox-unix-sockets)
for platform-specific setup and socket-path details.
