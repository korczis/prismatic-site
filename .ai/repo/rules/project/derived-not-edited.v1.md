---
id: project.derived-not-edited
version: 1
kind: rule
title: Derived pages and files are regenerated, never edited
description: content/apps, domains, adrs, doctrine, governance, static/data, static/search.json, static/site.json, static/llms*.txt, data/views.json and static/og are owned by their generators; a hand edit or an orphan fails the gate.
statement: Change a derived file only by changing its generator or its input and running npm run derive (and npm run og for the cards); keep node scripts/derive.mjs --check and node scripts/build-og.mjs --check passing.
status: active
class: blocking
depends_on: [project.data-mined@1]
tags: [derived, generators]

x-majordomus:
  reviewed_because: the decision is the repository's own gates `derive` and `og` in data/gates.toml, run by the pre-commit hook, the pre-push hook and CI
---

# Required behaviour

The generators own their directories whole: a file in them that the last run did not produce is
removed by the next run and reported by `--check`.
