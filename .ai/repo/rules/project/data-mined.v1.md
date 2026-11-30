---
id: project.data-mined
version: 1
kind: rule
title: Every fact on the site is mined from the platform repository at one named commit
description: Numbers, names and quoted sentences come from scripts/mine.mjs reading the platform's origin/main through git plumbing; nothing is typed by hand except the domain groupings and their summaries in data/domains.toml, and every page says which commit its facts come from.
statement: Change a fact on the site only by changing the platform and re-running npm run mine; never edit data/platform.json; keep hand-written words to data/domains.toml, data/nav.toml, data/gates.toml and data/terms.toml; show the source commit on every page; quote README and doctrine claims as quoted, never as verified; keep node scripts/mine.mjs --check passing locally.
status: active
class: blocking
depends_on: []
tags: [data, provenance, derived]

x-majordomus:
  reviewed_because: the decision is the repository's own gate (data/gates.toml `mine`, local: CI cannot reach the private platform), backed by `derive`, which proves every page is what data/platform.json gives
---

# Rationale

A site about a platform that sells evidence must itself be evidence. A hand-typed count goes
stale in days (the platform's own READMEs claim 142 applications; the tree holds 97).

# Required behaviour

- `data/platform.json` carries `source.commit`; the footer and sidebar print it.
- An application none of `data/domains.toml`'s patterns match stops the miner.
- A pillar or record with nothing quotable says so on its page instead of inventing text.
