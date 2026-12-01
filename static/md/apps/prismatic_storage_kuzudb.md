# prismatic_storage_kuzudb

> prismatic_storage_kuzudb is one of 8 applications in Storage, with 15 modules in 6,642 lines and 11 test files. By lines it ranks 45 of 97 on the platform.

Source: https://korczis.github.io/prismatic-site/apps/prismatic_storage_kuzudb/ (facts mined at commit 3d827cc863).

## Why it matters

A change here reaches 35 applications that depend on it, 3 of them directly; it relies on 1 other in turn.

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

- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [prismatic_storage_core](https://korczis.github.io/prismatic-site/apps/prismatic_storage_core/)
- [ADR 105: Artifact, Provenance & Graph Architecture](https://korczis.github.io/prismatic-site/adrs/adr-0105-artifact-provenance-graph-architecture/)
- [ADR 109: Rekurzivní bidirekcionální referenční topologie — jádrová vrstva (schema + resolver + NLLB rozšíření)](https://korczis.github.io/prismatic-site/adrs/adr-0109-reference-topology-core/)

## Pages that link here

- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [Applications](https://korczis.github.io/prismatic-site/apps/)
- [prismatic](https://korczis.github.io/prismatic-site/apps/prismatic/)
- [prismatic_osint_sources](https://korczis.github.io/prismatic-site/apps/prismatic_osint_sources/)
- [prismatic_power_graph](https://korczis.github.io/prismatic-site/apps/prismatic_power_graph/)
- [prismatic_storage](https://korczis.github.io/prismatic-site/apps/prismatic_storage/)
- [prismatic_storage_core](https://korczis.github.io/prismatic-site/apps/prismatic_storage_core/)
- [prismatic_storage_duckdb](https://korczis.github.io/prismatic-site/apps/prismatic_storage_duckdb/)
- [prismatic_storage_ets](https://korczis.github.io/prismatic-site/apps/prismatic_storage_ets/)
- [prismatic_storage_redis](https://korczis.github.io/prismatic-site/apps/prismatic_storage_redis/)
- [prismatic_storage_meilisearch](https://korczis.github.io/prismatic-site/apps/prismatic_storage_meilisearch/)
- [prismatic_storage_ecto](https://korczis.github.io/prismatic-site/apps/prismatic_storage_ecto/)
- [ADR 105: Artifact, Provenance & Graph Architecture](https://korczis.github.io/prismatic-site/adrs/adr-0105-artifact-provenance-graph-architecture/)
- [ADR 109: Rekurzivní bidirekcionální referenční topologie — jádrová vrstva (schema + resolver + NLLB rozšíření)](https://korczis.github.io/prismatic-site/adrs/adr-0109-reference-topology-core/)
