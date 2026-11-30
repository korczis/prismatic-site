---
id: project.every-page-teaches
version: 1
kind: rule
title: Every page explains, shows why it matters, teaches, invites exploring and connects, derived
description: Every page of the site carries the page contract's five blocks (what it is, why it matters, learn, explore, connected), generated from the mined facts, the detail model and data/terms.toml at the mined commit; every page its "Linked from" list names links to it, and the page has its Markdown for language models and its line in llms.txt.
statement: Render the page contract on every page through templates/partials/contract.html from data/contract.json (scripts/lib/contract.mjs); write a concept's words only in data/terms.toml; never type a block's text into a template; keep scripts/check-detail.mjs passing, which refuses a missing, empty or stale block, a false "Linked from" and a page without its Markdown or llms.txt line.
status: active
class: blocking
depends_on: [project.derived-not-edited@1, project.everything-interlinked@1, project.detail-pages-are-complete@1]
tags: [pages, education, derived, llm]

x-majordomus:
  reviewed_because: the decision is the repository's own gate `detail` in data/gates.toml (blocks under gate.block), run by scripts/gates.mjs locally and in CI, proven to refuse each failure by test/unit/detail.test.mjs
---
