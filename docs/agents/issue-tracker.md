# Issue tracker: GitHub

Issues and PRDs live in GitHub issues (use `gh`).

## Repository conventions

- Triage labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`.
- Read issues with `gh issue view <number> --json title,body,labels,comments`. The `--comments` flag can print nothing in an agent shell.
- Rejected enhancements are closed issues with the `wontfix` label and reasoning in the closing comment (`gh issue list --state closed --label wontfix --search "<concept>"`).
- Before starting an issue: check `gh pr list --state all --search "<number>"` and `git branch -a --list '*<number>*'` for active work, verify every file and symbol name with `git grep`, and create a worktree per [sandbox](./sandbox.md).

## Security findings

Never post a security finding in a public issue, pull request, commit message, or code comment (`SECURITY.md`).

- File a private draft advisory: `gh api -X POST repos/{owner}/{repo}/security-advisories` with `summary`, `description`, and `severity`.
- Keep public fix text neutral: state what changed, without describing the attack, weak file/line, remaining gaps, or secret names.

## Pull requests and bots

- Two rulesets protect `main`. `main` requires a pull request, the `ci-success` and `PR title` checks and resolved review threads, and nobody can bypass it. `main: review` requires an approval and a code-owner review; the maintainer and the Dependabot auto-merge app can bypass it through a pull request.
- `dependabot-merge.yml` merges patch and minor Dependabot PRs as that app when their checks pass. A commit by anyone else on the branch stops this, and the PR then needs the maintainer.
- The maintainer cannot approve their own pull request, so it merges through that bypass, and only on the maintainer's word: `gh pr merge <number> --squash --admin`. The repository allows only squash merges. `gh stack merge` has no bypass.
- `--admin` bypasses only `main: review`. Before you merge, check that `ci-success` and `PR title` passed on the head commit, that the branch is up to date with `main`, and that no review requests changes. Resolved threads do not clear a change request from CodeRabbit. Wait until it reviews the last commit and approves.
- The maintainer often enables auto-merge. Fetch remote head before pushing. Disable auto-merge (`gh pr merge <number> --disable-auto`) before waiting on bot reviews.
- CodeRabbit reviews each PR, except Dependabot's. Pullfrog checks and labels new issues, and works on a PR only when a collaborator mentions `@pullfrog`. Copilot reviews only when the maintainer asks.
- CodeRabbit rate-limits reviews per hour; avoid rapid back-to-back pushes.
