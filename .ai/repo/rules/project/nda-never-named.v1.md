---
id: project.nda-never-named
version: 1
kind: rule
title: No client, subject or private source is ever named in this public repository or site
description: The platform this site describes does due diligence on real companies and people; none of them, and no private path, host or copied case text, may reach a tracked file, a built page, a commit message or a branch name, and the list the gate checks against lives outside the repository.
statement: Never write a client's or a subject's name, a private repository path or host, or text from the platform's cases/ into any file, page, commit message or branch of this repository; mine only through scripts/mine.mjs, whose guard drops any sentence matching the denylist or a sensitive pattern; keep the denylist outside the repository (~/.config/korczis-hub/ and ~/.config/prismatic-site/, the CI secret NDA_DENYLIST); keep scripts/check-nda.mjs passing.
status: active
class: blocking
depends_on: [project.data-mined@1]
tags: [legal, privacy, content, enforcement]

x-majordomus:
  reviewed_because: the decision is the repository's own gate scripts/check-nda.mjs (tracked files, the built site, the branch's commit messages and name), which data/gates.toml runs in npm run check, the pre-commit and pre-push hooks and CI before every deployment; no validator of the Majordomus doctrine dispatches it
---

# Rationale

The site is public and a disclosure cannot be taken back: a name in one commit stays in every
clone. The platform's own public promo site was found on 2026-11-29 publishing case files that
name real people; this repository must not be able to repeat that.

# Required behaviour

- The miner never opens `cases/`, `garden/` or `data/` and reads one commit, never a working tree.
- Every mined sentence passes `scripts/lib/guard.mjs` (denylist, e-mail, IPv4, eight-digit
  company id, local path, private host) or is dropped whole and counted, never edited.
- A finding names the file and line, never the matched name.

# Failure behaviour

`node scripts/check-nda.mjs --site public` exits 1 on any match; in CI it exits 1 when the
secret is missing. `node scripts/mine.mjs` refuses to run without a denylist.
