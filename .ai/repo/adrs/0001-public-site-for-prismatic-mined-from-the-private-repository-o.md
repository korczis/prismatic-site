---
schema: adr/v1
id: adr-0001
kind: adr
title: A public site for Prismatic, mined from the private repository, on Zola and Flowbite Pro, deployed to GitHub Pages from its own public repository
status: accepted
date: 2026-11-29
tags:
  - delivery
  - stack
  - privacy
provenance:
  origin: authored
---

# 1. A public site for Prismatic, mined from the private repository, deployed from its own public repository

## Context

The owner asked, in Claude Code session `5fa3deda-925f-4a4a-86dc-3042aa75a0de` on 2026-11-29
(about 09:15 UTC), verbatim:

> udelej mu public github pages, podivej se na ostatni moje projekty v ~/dev/ ktere maji github
> pages, podivej se jake pouzivaji knihovny, jakou maji kvalitu, layout, atp, udelej union toho
> nejlepsiho a udelej ty nej, nej, nej github pages pro prismatic platform, navigovatelne, seo,
> og, social friendly, .ai/ enforced, dokonale, pouzij gh cli pro vse co je nezbytne, mas
> maximalni clearance, dotahni autonom,e

(In English: make public GitHub Pages for the Prismatic platform; survey the owner's other
projects with Pages, their libraries, quality and layout; take the union of the best; navigable,
SEO, Open Graph, social friendly, enforced through `.ai/`; use `gh` for everything needed; full
clearance; finish autonomously.)

Facts measured that day:

- The platform's repository is private on GitLab (`origin`) and its GitHub copy
  `korczis/prismatic-platform` is private; the account is on GitHub's free plan, where Pages
  serves only public repositories. The platform's tree holds client case files (`cases/`).
- The surveyed sites: korczis.github.io (Zola, Flowbite Pro on Tailwind 4, Alpine, ECharts,
  derived Open Graph cards, gates for SEO, NDA, links and visuals, llms.txt, JSON-LD, a command
  palette, 22 blocking project rules), majordomus.dev (Zola, Flowbite, ECharts, Mermaid, search,
  graph), oscilla (visual regression, social card), algoglyph (Vite, typecheck), catharsis,
  kompendium, sonic-playground, data-atlas. korczis.github.io was the most complete.
- The platform's own older promo site (`sites/promo/`, published as
  `prismatic-reality-com/prismatic-promo`, last pushed 2026-05-06) still served case files naming
  real people; the owner was told the same day.

## Decision

1. The site lives in its own public repository, `korczis/prismatic-site`, served at
   `https://korczis.github.io/prismatic-site/`. The platform's source stays private; only facts
   mined from it are published.
2. Every fact comes from `scripts/mine.mjs` reading one commit of the platform through git
   plumbing, never a working tree and never `cases/`, `garden/` or `data/`; every sentence passes
   a guard (denylist kept outside the repository, e-mail, IP, company id, path, host) or is
   dropped and counted. Rules `project.data-mined` and `project.nda-never-named`.
3. The stack is the union of the surveyed best: Zola 0.23.4 (Tera 2), Flowbite Pro on Tailwind 4,
   Alpine for the palette and tables, ECharts through one layer of maximizable simulators,
   self-hosted bundles and Inter; derived pages, Open Graph cards, sitemap, robots, Atom feed of
   decisions, llms.txt, site.json and JSON-LD.
4. The gates in `data/gates.toml` run in the hooks and in CI before every deployment; the
   deployment is GitHub Actions to Pages on every push to `master`.
5. English only: the platform's working language is English, and every mined text is.

## Consequences

- Refreshing the site needs the private checkout (`npm run mine`, local); CI only proves that
  what was committed is internally consistent and builds.
- CI needs the secret `NDA_DENYLIST`; without it the NDA gate fails closed.
- The promo site remains the owner's decision; this repository does not touch it.
