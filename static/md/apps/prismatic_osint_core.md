# prismatic_osint_core

> prismatic_osint_core is one of 17 applications in OSINT and sources, with 85 modules in 27,197 lines and 65 test files. By lines it ranks 21 of 97 on the platform.

Source: https://korczis.github.io/prismatic-site/apps/prismatic_osint_core/ (facts mined at commit 3d827cc863).

## Why it matters

A change here reaches 36 applications that depend on it, 16 of them directly; it relies on 3 others in turn.

## Concepts

- **Umbrella application** (https://korczis.github.io/prismatic-site/architecture/): An Elixir umbrella project holds many OTP applications in one repository, each under apps/ with its own mix.exs, code and tests, released together. Prismatic is one umbrella.
- **Domain** (https://korczis.github.io/prismatic-site/domains/): A group of applications that serve one purpose, such as OSINT sources or storage. The grouping is written by hand as name patterns; which application lands where is derived.
- **Umbrella dependency** (https://korczis.github.io/prismatic-site/architecture/): An application that another declares in its mix.exs with in_umbrella: true. Arrows in the graphs point from an application to what it depends on.
- **Architecture layer** (https://korczis.github.io/prismatic-site/architecture/): The applications laid out by their dependencies: layer 1 holds the foundations that depend on nothing, and every application sits above everything it depends on.
- **Reach** (https://korczis.github.io/prismatic-site/architecture/): How far a change travels: the applications that depend on this one directly or through others (up), and those it relies on in the same way (down).
- **Test files per module** (https://korczis.github.io/prismatic-site/apps/): Test files divided by modules: a rough measure of how much of an application is exercised by its own tests. It counts files, not coverage.
- **Module** (https://korczis.github.io/prismatic-site/apps/): An Elixir module, defined with defmodule, counted under an application's lib/. Modules are the units the platform's code is organised in.
- **Shared foundations** (https://korczis.github.io/prismatic-site/apps/): Two applications built on the same foundations share dependencies. The share is measured as Jaccard similarity: the dependencies they have in common over all the dependencies either has.
- **Architecture decision record** (https://korczis.github.io/prismatic-site/adrs/): A short document that states one decision about how the platform is built: its context, the decision and what follows from it. Records cite each other by number.
- **Mined at one commit** (https://korczis.github.io/prismatic-site/about/): Every fact on the site is read from the platform's public mirror at one named commit, through a guard that drops any sentence that could name a client. The commit is named on every page.

## Visuals on the page

- graph: The umbrella's dependency graph: every application above the applications it depends on, in the layered layout scripts/lib/layout.mjs computes at build time (layout 'none'), or on a circle by domain. Parameters: layout, focus (an application's neighbourhood), depth, direction, domain, size, labels, zoom. A click on an application opens its page (the layer follows `url`).
- compare: One application against another, measure by measure, and against its domain's median. Parameters: the application to compare with, and the scale (counts, or each measure as a share of the larger of the two). A click on the other application's bars opens its page (the layer follows `url`).
- lifespan: When applications were worked on: a bar per application from its first to its last change, its commits as the bar's label. Parameters: among its domain or the whole platform, and the order. On an application's page that application is marked. A click on a bar opens its page.
- flows: Where the dependencies of a domain, or of one application, run: a sankey from the domains that depend on it (left), through it, to the domains it depends on (right), each band as wide as the number of application-to-application dependencies it carries. Parameters: the domain in the middle (a domain page opens on its own; an application's page centres on the application) and the direction. A click on a domain opens its page (the layer follows `url`). Nodes carry names only: ECharts matches a sankey's links by a node's id when it has one, and a domain can sit on both sides.
- bars: Applications ranked by a measure, as horizontal bars. Parameters: measure, domain (a domain page opens on its own applications), and how many to show. On an application's page the application itself is marked and always shown, so its place among its peers reads at a glance. A click on a bar opens that application's page (the layer follows `url`).

## Links from this page

- [OSINT and sources](https://korczis.github.io/prismatic-site/domains/osint/)
- [prismatic_core](https://korczis.github.io/prismatic-site/apps/prismatic_core/)
- [prismatic_storage_redis](https://korczis.github.io/prismatic-site/apps/prismatic_storage_redis/)
- [ADR 102: Provenance Spine — Chain of Custody (Phase 07, slice P0)](https://korczis.github.io/prismatic-site/adrs/adr-0102-provenance-spine-chain-of-custody/)
- [ADR 103: Canonical Cognitive Domain Model (Phase 07A)](https://korczis.github.io/prismatic-site/adrs/adr-0103-canonical-cognitive-domain-model/)
- [ADR 104: Transformation Architecture — One Engine, Two Kinds, Explicit Escapes (Phase 07, P1)](https://korczis.github.io/prismatic-site/adrs/adr-0104-transformation-architecture/)
- [ADR 105: Artifact, Provenance & Graph Architecture](https://korczis.github.io/prismatic-site/adrs/adr-0105-artifact-provenance-graph-architecture/)
- [ADR 108: Migration Roadmap & Deletion Strategy (Phase 07)](https://korczis.github.io/prismatic-site/adrs/adr-0108-migration-roadmap-deletion-strategy/)

## Pages that link here

- [OSINT and sources](https://korczis.github.io/prismatic-site/domains/osint/)
- [Applications](https://korczis.github.io/prismatic-site/apps/)
- [prismatic](https://korczis.github.io/prismatic-site/apps/prismatic/)
- [prismatic_cer](https://korczis.github.io/prismatic-site/apps/prismatic_cer/)
- [prismatic_crawler_core](https://korczis.github.io/prismatic-site/apps/prismatic_crawler_core/)
- [prismatic_dd](https://korczis.github.io/prismatic-site/apps/prismatic_dd/)
- [prismatic_detection_engine](https://korczis.github.io/prismatic-site/apps/prismatic_detection_engine/)
- [prismatic_intelligence_fusion](https://korczis.github.io/prismatic-site/apps/prismatic_intelligence_fusion/)
- [prismatic_meta_registry](https://korczis.github.io/prismatic-site/apps/prismatic_meta_registry/)
- [prismatic_osint_business_financial](https://korczis.github.io/prismatic-site/apps/prismatic_osint_business_financial/)
- [prismatic_osint_czech_legal](https://korczis.github.io/prismatic-site/apps/prismatic_osint_czech_legal/)
- [prismatic_osint_eu_institutions](https://korczis.github.io/prismatic-site/apps/prismatic_osint_eu_institutions/)
- [prismatic_osint_network](https://korczis.github.io/prismatic-site/apps/prismatic_osint_network/)
- [prismatic_osint_social_media](https://korczis.github.io/prismatic-site/apps/prismatic_osint_social_media/)
- [prismatic_osint_sources](https://korczis.github.io/prismatic-site/apps/prismatic_osint_sources/)
- [prismatic_power_graph](https://korczis.github.io/prismatic-site/apps/prismatic_power_graph/)
- [prismatic_re_sources](https://korczis.github.io/prismatic-site/apps/prismatic_re_sources/)
- [prismatic_web](https://korczis.github.io/prismatic-site/apps/prismatic_web/)
- [prismatic_visitor_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_visitor_intelligence/)
- [prismatic_crawler](https://korczis.github.io/prismatic-site/apps/prismatic_crawler/)
- [prismatic_czech_autocrawler](https://korczis.github.io/prismatic-site/apps/prismatic_czech_autocrawler/)
- [prismatic_browser](https://korczis.github.io/prismatic-site/apps/prismatic_browser/)
- [prismatic_property_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_property_intelligence/)
- [prismatic_czech_courts](https://korczis.github.io/prismatic-site/apps/prismatic_czech_courts/)
