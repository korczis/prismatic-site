---
schema: adr/v1
id: adr-0003
kind: adr
title: Detail pages, a derived landing and live facts from the public mirror, deployed only when every gate passes
status: accepted
date: 2026-11-30
tags:
  - pages
  - landing
  - realtime
  - delivery
provenance:
  origin: authored
supersedes: []
---

# 3. Detail pages, a derived landing and live facts from the public mirror, deployed only when every gate passes

## Context

In Claude Code session `f8fda8be-8f19-4146-a641-e74c42877d18` on 2026-11-30 (about 21:00 to 23:00
CET) the owner asked, in Czech, that every page under `/domains/**` and `/apps/` be detailed,
interactive, interlinked, derived, always up to date, documented and enforced through `.ai/`. Then
that the landing page be polished and expanded: more prose, more interactivity, more
interconnectivity, charts and graphs, realtime, a real backend, deployed as soon as possible. Then,
relayed by the session's coordinator (gist, verbatim): "každá app musí mít detailní page, seo
preview, interactive panel, propojení s platformou, s ostatními pages, být interaktivní, funkční,
grafická, názorná, dokumentovaná, enforcovaná", and then (gist, verbatim): "ukázky použití, hezky
embedded náhledy, snippety, llm lib, copy&paste friendly, interaktivní".

Two questions were the owner's to decide. Verbatim, with the answers:

1. Q: "Kterou landing page mám vymazlit a rozšířit (víc prózy, interaktivity, grafů, realtime,
   reálný backend)? Ve hře jsou dvě: veřejný prismatic-site (korczis.github.io/prismatic-site,
   statický Zola web na GitHub Pages) a landing introspect (soukromý produktový web a denní report
   jako artifact, s reálným backendem `introspect serve`: axum + WebSocket, realtime)."
   A: "Obě (Recommended)", whose option read: "prismatic-site landing: víc prózy, grafy a graf
   vztahů z mined dat, realtime přes živá data z GitHub API v prohlížeči (Pages backend mít
   nemůže)."
2. Q: "Deploy prismatic-site = push na master. ... gaty e2e + coverage nejdou spustit, dokud je disk
   pod tvým limitem 35 GiB ... Jak mám deploynout?"
   A: "Až projdou všechny gaty (Recommended)": deploy only after every gate, the browser audit and
   coverage included, passes, and after the mirror session's work on master has landed.

## Decision

- **Detail pages.** Every domain and application page is built from a derived detail model
  (`scripts/lib/detail.mjs`) and owes the sections the `detail` gate lists in `data/gates.toml`.
  An application page also carries an explorer panel (tabs whose state lives in the address), its
  share preview (its own Open Graph card and metadata) and its connections: every page that links
  to it, each one verified against the built site.
- **Landing.** Its prose and every number are derived from the mined facts and the site's own
  gates and rules; its sections lead into domains, applications, doctrine, decisions and governance
  through visuals of the one ECharts layer. The `detail` gate judges it as page kind `landing`.
- **Realtime.** GitHub Pages serves files, so there is no backend. The browser reads the public
  mirror's GitHub API, unauthenticated, once per visit with a cached answer: the newest commit's
  identifier and time, how many commits the mirror is ahead of the mined commit, and the state of
  its latest CI run. It shows no commit message, branch name or other free text, because live text
  bypasses the miner's guard (rules `project.nda-never-named`, `project.publish-by-allowlist`).
  Live facts are labelled live, never mixed into the mined numbers (`project.data-mined`), and the
  page falls back to the mined snapshot when the API cannot be reached.
- **Usage, previews and the LLM library.** The site mines no source code (`scripts/mine.mjs` reads
  counts, READMEs, mix.exs dependencies, decisions, doctrine and the .ai layer), and a snippet copied
  from the code would bypass the miner's guard. So every application's usage examples are derived
  from what is mined and labelled illustrative: its umbrella dependency line, starting it, running
  its tests, and reading its data as an agent. Each is highlighted at build time and copyable with
  one click. Every link to an application, domain or rule opens a preview card on hover, focus or a
  long press. Every detail page and the landing carry a "Copy as Markdown for LLMs" button over a
  derived Markdown file; `llms.txt` lists every page and `llms-full.txt` holds them; every
  application has a JSON file for agents. All of it comes from `scripts/derive.mjs` and is checked
  by `derive --check` and the `detail` gate.
- **Delivery.** Nothing is pushed to `master` (which deploys) until every gate passes, `e2e` and
  `coverage` included, and the mirror session's commits on `master` have landed.

## Consequences

- The `detail` gate grows the kinds `landing` and the sections `explore`, `share` and
  `connections`; it refuses a page whose share card is not its own or whose listed connection does
  not link back.
- The browser audit stubs the GitHub API, so CI never depends on it, and covers the offline
  fallback.
