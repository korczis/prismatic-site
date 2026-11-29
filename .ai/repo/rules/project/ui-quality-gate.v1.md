---
id: project.ui-quality-gate
version: 1
kind: rule
title: Every page passes a real browser before it ships
description: The browser audit loads every page of the sitemap and holds a representative sample to WCAG 2 AA (axe) in both themes, no horizontal overflow on a phone, no console error, the palette, the theme, the tables' filters and the sidebar working.
statement: Keep scripts/e2e.mjs passing on the production templates; fix a finding, never exempt it silently.
status: active
class: blocking
depends_on: [project.viz-layer@1, project.ui-uses-flowbite-pro@1]
tags: [ui, accessibility, testing]

x-majordomus:
  reviewed_because: the decision is the repository's own gate `e2e` in data/gates.toml, run in CI before every deployment
---
