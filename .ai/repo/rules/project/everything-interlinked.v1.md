---
id: project.everything-interlinked
version: 1
kind: rule
title: Every name leads to its page, and every page is reached
description: Every application, domain, decision, pillar, rule and workflow the data knows has a page; every mention of one links to it; every internal link and asset resolves; no page is an orphan.
statement: Link every mention of an application, domain, decision, pillar, rule or workflow to its page; give every name the data knows a page; keep scripts/check-links.mjs passing.
status: active
class: blocking
depends_on: [project.derived-not-edited@1]
tags: [navigation, links]

x-majordomus:
  reviewed_because: the decision is the repository's own gate `links` in data/gates.toml (and Zola's internal link checker in `build`)
---
