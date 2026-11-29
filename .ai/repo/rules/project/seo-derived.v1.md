---
id: project.seo-derived
version: 1
kind: rule
title: Every page is findable and shareable, from metadata derived from its own front matter
description: Title, description, canonical, Open Graph and Twitter cards, a 1200x630 card of the page's own and JSON-LD with a breadcrumb come from front matter through templates/partials/seo.html and scripts/build-og.mjs, and are gated on the built site together with the sitemap, robots.txt, the Atom feed and llms.txt.
statement: Put a page's metadata in the front matter its generator writes, never in a template; keep titles and descriptions within length and unique; render cards with npm run og; keep scripts/check-seo.mjs and scripts/build-og.mjs --check passing.
status: active
class: blocking
depends_on: [project.derived-not-edited@1]
tags: [seo, open-graph, structured-data]

x-majordomus:
  reviewed_because: the decision is the repository's own gates `seo` and `og` in data/gates.toml, run in CI before every deployment
---
