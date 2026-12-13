# Security policy

## Supported versions

Security fixes go into the latest published version of `@ngx-signal-forms/toolkit`. Older versions do not get fixes. Upgrade to the latest version to get them.

## Report a vulnerability

Do not open a public issue, discussion or pull request for a security problem.

Report it privately through GitHub:

1. Go to [Report a vulnerability](https://github.com/ngx-signal-forms/ngx-signal-forms/security/advisories/new).
2. Describe the problem, the affected versions, and the steps to reproduce it.

Only the maintainers can see the report. We confirm that we received it, work on a fix with you in the private advisory, and publish the advisory when the fix is released. We credit you in the advisory unless you ask us not to.

## Automated scans of pull requests

The Claude Security workflow scans the changes of each pull request and posts its findings as a public review on that pull request. We accept this: a finding is about code that the pull request adds or changes, and that code is not released yet. If a finding shows a flaw in released code, the maintainers handle it as a private advisory.

CI does not scan the whole repository, because that report would be public. Maintainers run full scans locally with `/claude-security`.

## Scope

In scope: the published `@ngx-signal-forms/toolkit` package and the workflows in this repository that build and publish it.

Out of scope: the demo apps, unless a problem in them shows a flaw in the toolkit.
