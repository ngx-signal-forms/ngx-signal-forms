#!/usr/bin/env bash
# Prepares the current checkout for work: installs the dependencies and builds
# the Nx project graph. Set it as the worktree setup command of your agent
# tool. See docs/agents/sandbox.md.
#
# Run it outside the agent sandbox: the install writes to the pnpm store.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

# --offline is fast, but fails when a lockfile entry is not in the store yet.
pnpm install --frozen-lockfile --offline --reporter=silent ||
  pnpm install --frozen-lockfile --reporter=silent

# The lint rule for project boundaries reads the cached graph. Without it,
# oxlint reports unused disable comments and the pre-push hook fails.
NX_DAEMON=false NX_NO_CLOUD=true pnpm nx show projects >/dev/null
