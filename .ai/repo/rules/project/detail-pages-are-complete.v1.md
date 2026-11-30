---
id: project.detail-pages-are-complete
version: 1
kind: rule
title: Every domain and application page is a complete, derived detail page
description: Every domain and application page carries every section its kind owes (data/gates.toml, gate detail), each filled from the mined data, linked from the page's own navigation, with its visuals drawn and every application it names linked.
statement: Build domain and application pages only from data/views.json (domain_detail and app_detail, scripts/lib/detail.mjs); give each section its data-detail id and an entry under the detail gate in data/gates.toml; link every application a page names; keep scripts/check-detail.mjs passing.
status: active
class: blocking
depends_on: [project.derived-not-edited@1, project.everything-interlinked@1, project.viz-layer@1]
tags: [pages, navigation, derived]

x-majordomus:
  reviewed_because: the decision is the repository's own gate `detail` in data/gates.toml, run by scripts/gates.mjs locally and in CI, proven to refuse thin pages by test/unit/detail.test.mjs
---
