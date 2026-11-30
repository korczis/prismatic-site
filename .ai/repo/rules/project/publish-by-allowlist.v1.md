---
id: project.publish-by-allowlist
version: 1
kind: rule
title: What leaves a private tree is chosen by allowlist where a denylist cannot know the names
description: A denylist of client and subject names misses every name nobody wrote into it; agent notes, reports, investigations and case data are therefore published by allowlist (nothing of them but the definitions), and name matching ignores the separator between a name's words.
statement: Publish a private tree's agent and case material only through an allowlist (ops/publish-platform.sh PRIVATE_PATHS keeps of every .claude/ only skills, agents, rules, commands, modules and settings.json, and drops every case, dd_cases, presales and report data directory); match denylisted names across space, hyphen, underscore and dot (scripts/lib/nda.mjs); add the subjects of every case folder found to the owner-level denylist before a publish.
status: active
class: blocking
depends_on: [project.nda-never-named@1]
tags: [legal, privacy, publish]

x-majordomus:
  reviewed_because: the decision is ops/publish-platform.sh, which refuses to push unless its own NDA and gitleaks scans of the rewritten history are clean, and scripts/check-nda.mjs, run by the hooks and CI
---

# Rationale

On 2026-11-30 the first public mirror passed every scan and still held investigations of people
whose names were in no list: the scans matched only listed names, written only with spaces. Agent
session notes, reports and case data name their subjects by design, so they are excluded whole.

# Required behaviour

- `ops/publish-platform.sh` keeps nothing of any `.claude/` tree but its definitions and removes the
  case, dd_cases and presales data directories and the report, sales, persona and executive docs.
- Before a publish, the subjects of every case folder found in history join
  `~/.config/prismatic-site/nda-denylist.txt`.
- A fresh clone of the published repository is scanned before it is made public.
