# Agent sandbox

Host and sandbox boundaries for running workspace commands. Claude Code's project sandbox settings live in `.claude/settings.json`.

## Nx daemon and sockets

Keep the Nx Daemon enabled and allow read, write, and Unix sockets under `/tmp/.nx` and `~/.nx` (see the [Nx sandbox guide](https://nx.dev/docs/kb/nx-sandbox-unix-sockets)). Leave `NX_SOCKET_DIR` unset unless an isolated private directory is required.

User-level setup for tools that ignore project sandbox files:

- **Codex** (`~/.codex/config.toml`, absolute paths only; `network_access = true` opens general network access):

  ```toml
  [sandbox_workspace_write]
  network_access = true
  writable_roots = ["/tmp/.nx", "/Users/<you>/.nx"]
  ```

- **Copilot CLI** (`~/.copilot/settings.json`; start with `--experimental` and run `/sandbox enable`):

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

Start the Nx Daemon outside the sandbox. A sandbox-started daemon misses file events, serves stale hashes, and ignores `pnpm nx daemon --stop` from inside. Symptom: project graph fails on `playwright.config.ts` with `Failed to load native binding`. Fix outside the sandbox:

```sh
pnpm nx daemon --stop
pnpm nx daemon --start
```

For one command without a daemon, prefix `NX_DAEMON=false`. Leave `SWC_NATIVE_BINDING_CACHE` and `SWC_NODE_CACHE_DIR` unset.

When offline or without Nx Cloud access, prefix `NX_NO_CLOUD=true`. If npm cannot write `~/.npm`, set `npm_config_cache=$TMPDIR/npmcache`. Run `pnpm nx reset` once if a cache entry looks stale.

## Commands that fail inside the sandbox

Request escalation per command:

| Task                               | Command                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------- |
| New worktree with install          | `tools/scripts/new-worktree.sh <branch> [base]`                           |
| Set up a worktree that a tool made | `tools/scripts/setup-worktree.sh`                                         |
| Remove a worktree                  | `git worktree remove <path>`, then `git branch -D <branch>`               |
| Install or add a dependency        | `pnpm install --frozen-lockfile`, `pnpm add -w <pkg>` (`-w` for the root) |
| Start or stop the Nx Daemon        | `pnpm nx daemon --start`, `pnpm nx daemon --stop`                         |

`setup-worktree.sh` installs the dependencies and builds the Nx project graph. Set it as the command that your agent tool runs when it creates a worktree, for example the T3 Code project script with "run on worktree create". Without the graph, `oxlint` reports `Unused oxlint-disable directive` and the pre-push hook fails.

`new-worktree.sh` runs the same setup. It creates `ngx-signal-forms.worktrees/<branch>` (override with `WORKTREE_ROOT` and `WORKTREE_TOOL`). Commits fail without `node_modules` (`lint-staged` not found). Because `pnpm-workspace.yaml` sets `virtualStoreType: global`, worktree installs symlink the shared store in seconds; after pulling a change to that setting, delete `node_modules` and reinstall.

## Browser specs, e2e and a11y

Run these checks yourself before you report a change as untested or leave them to CI or a VM. Chromium cannot start inside the sandbox, but the commands below run outside it. Inside, it aborts with `Failed to create a ProcessSingleton`, because the sandbox blocks the Unix socket it creates in `$TMPDIR`. `.claude/settings.json` lists these commands in `sandbox.excludedCommands`, so Claude Code runs them outside the sandbox:

```sh
pnpm nx run toolkit:test-browser --skip-nx-cache
pnpm nx run demo-e2e:e2e-toolkit
pnpm nx run demo-material-e2e:a11y
```

The patterns are `pnpm nx run *:test-browser*`, `pnpm nx run *:e2e*` and `pnpm nx run *:a11y*`. Run each command as written, in its own Bash call. A `cd`, an environment prefix such as `NX_NO_CLOUD=true`, a pipe or a redirect keeps the command in the sandbox. If you see the `ProcessSingleton` error, run the command again in that plain form. Other agents need the same commands run outside their sandbox.

## Push and `gh`

Run each `git push` and `gh` command as one plain command (not chained). `main` changes only through pull requests. Sign every commit; stop and ask if the signing or push key is unavailable. Pass a full SHA to `gh pr merge --match-head-commit`.
