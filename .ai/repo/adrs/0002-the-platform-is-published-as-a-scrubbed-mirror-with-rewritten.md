---
schema: adr/v1
id: adr-0002
kind: adr
title: The platform is published as a scrubbed public mirror with rewritten history
status: accepted
date: 2026-11-29
tags:
  - delivery
  - privacy
  - security
provenance:
  origin: authored
supersedes: []
---

# 2. The platform is published as a scrubbed public mirror with rewritten history

## Context

After ADR 0001 the owner asked, in Claude Code session `5fa3deda-925f-4a4a-86dc-3042aa75a0de` on
2026-11-29 (about 11:15 UTC), verbatim:

> udelej prismatic majordomus public, jen exclude privatni data, klidne force push prepis historii,
> at nejsou zadne secrets, vycisti via .gitignore .git exclude, force push prepis private repo, pak
> udelej public, pak pages
> cases musi byt excluded pres git/info/exclude
> force push historie, pred zverejnenim
> Musi zustat lokalne
> Nesmi byt v historii
> force push to the rescue

("prismatic majordomus" was read as the Majordomus-supervised platform, since the Majordomus
repository itself is already public.) Measured before any change: the GitHub copy
`korczis/prismatic-platform` was private with 48 pull requests, whose `refs/pull/*` cannot be
deleted and keep every old commit reachable; gitleaks found 2,247 findings in the 6,753 commits of
`origin/main` (among them GitLab and GitHub tokens, model-provider keys, payment keys and private
keys); the denylist scan found client and subject names in about 990 paths of history and in 23
commit messages.

## Decision

1. The public repository is a rewrite of the private `origin/main` by `ops/publish-platform.sh`:
   private paths removed from every commit (`cases/`, `garden/`, `data/`, `obsidian/`, the promo
   copies of cases, session notes, backups, build output, environment files, key files), every
   secret value gitleaks found replaced by `***REMOVED***`, every denylisted name replaced by
   `REDACTED` in blobs and messages, blobs over 2 MB stripped, identities mapped (the owner to the
   GitHub no-reply address, other contributors without their e-mail). It refuses to push unless the
   rewritten history scans clean.
2. Force push alone cannot clean a repository with pull requests, so the old private repository is
   renamed to `prismatic-platform-archive` (it keeps its pull requests and issues, private) and a new
   `korczis/prismatic-platform` receives the rewritten history, private until a scan of a fresh clone
   from GitHub is clean, then public. A full mirror and the pull requests and issues as JSON are kept
   in `~/dev/backups/prismatic-platform-github-20261129/`.
3. The private repository (GitLab `origin`), its checkouts and worktrees are not rewritten.
   `cases/` stays on disk and is listed in the checkout's `.git/info/exclude`.
4. The site mines the public mirror on a daily schedule (`.github/workflows/refresh.yml`); the local
   gate `mirror` refuses a push of the site while the mirror lags `origin/main`.

## Consequences

- Every leaked credential that ever entered history must still be rotated: removal from the public
  history does not revoke a token that was already pushed to the private remotes.
- The public history is a different history: its commit ids do not match the private ones.
