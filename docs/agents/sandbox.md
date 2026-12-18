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

| Task                        | Command                                                                   |
| --------------------------- | ------------------------------------------------------------------------- |
| New worktree with install   | `tools/scripts/new-worktree.sh <branch> [base]`                           |
| Remove a worktree           | `git worktree remove <path>`, then `git branch -D <branch>`               |
| Install or add a dependency | `pnpm install --frozen-lockfile`, `pnpm add -w <pkg>` (`-w` for the root) |
| Start or stop the Nx Daemon | `pnpm nx daemon --start`, `pnpm nx daemon --stop`                         |
| Browser specs, e2e and a11y | `pnpm browser-tests <project>:<target> [nx args...]`                      |

`new-worktree.sh` creates `ngx-signal-forms.worktrees/<branch>` (override with `WORKTREE_ROOT` and `WORKTREE_TOOL`). Commits fail without `node_modules` (`lint-staged` not found). Because `pnpm-workspace.yaml` sets `virtualStoreType: global`, worktree installs symlink the shared store in seconds; after pulling a change to that setting, delete `node_modules` and reinstall.

Chromium cannot start inside the sandbox. `pnpm browser-tests <project>:<target>` runs one target outside it, and `.claude/settings.json` excludes that command from the sandbox. Examples: `pnpm browser-tests toolkit:test-browser` and `pnpm browser-tests demo-e2e:a11y`. The script is `tools/scripts/browser-tests.sh`; it runs `pnpm nx run <project>:<target> --skip-nx-cache` from the workspace root.

## Push and `gh`

Run each `git push` and `gh` command as one plain command (not chained). `main` changes only through pull requests. Sign every commit; stop and ask if the signing or push key is unavailable. Pass a full SHA to `gh pr merge --match-head-commit`.
