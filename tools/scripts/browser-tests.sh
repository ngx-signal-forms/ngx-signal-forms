#!/usr/bin/env bash
# Run one browser, e2e or a11y target outside the agent sandbox.
# Chromium cannot start inside the sandbox (docs/agents/sandbox.md), so
# .claude/settings.json excludes `pnpm browser-tests *` from it.
# Usage: pnpm browser-tests <project>:<target> [nx args...]
set -euo pipefail
target=${1:?usage: pnpm browser-tests <project>:<target> [nx args...]}
shift
cd "$(dirname "$0")/../.."
exec pnpm nx run "$target" --skip-nx-cache "$@"
