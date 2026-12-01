# OSINT and sources

> OSINT and sources: Adapters to public registries, courts, sanctions lists, networks and the open web, with the crawlers and browser automation that reach the sources without an API. It holds 17 applications, 7.2 % of the platform's library lines, and ranks 4 of 11 domains by size.

Source: https://korczis.github.io/prismatic-site/domains/osint/ (facts mined at commit 3d827cc863).

## Why it matters

28 dependencies from other domains rely on its applications and it relies on 22 dependencies elsewhere; 8 decision records name its applications.

## Concepts

- **Domain** (https://korczis.github.io/prismatic-site/domains/): A group of applications that serve one purpose, such as OSINT sources or storage. The grouping is written by hand as name patterns; which application lands where is derived.
- **Umbrella dependency** (https://korczis.github.io/prismatic-site/architecture/): An application that another declares in its mix.exs with in_umbrella: true. Arrows in the graphs point from an application to what it depends on.
- **Architecture layer** (https://korczis.github.io/prismatic-site/architecture/): The applications laid out by their dependencies: layer 1 holds the foundations that depend on nothing, and every application sits above everything it depends on.
- **Test files per module** (https://korczis.github.io/prismatic-site/apps/): Test files divided by modules: a rough measure of how much of an application is exercised by its own tests. It counts files, not coverage.
- **Architecture decision record** (https://korczis.github.io/prismatic-site/adrs/): A short document that states one decision about how the platform is built: its context, the decision and what follows from it. Records cite each other by number.
- **Mined at one commit** (https://korczis.github.io/prismatic-site/about/): Every fact on the site is read from the platform's public mirror at one named commit, through a guard that drops any sentence that could name a client. The commit is named on every page.

## Visuals on the page

- treemap: Domains and their applications as a treemap. Parameters: measure, domain (a domain page opens on its own), and root (the domain the view is zoomed into). The drill-down is the layer's, never ECharts' own: a click on a domain re-roots the data, the status line steps back, a click on an application opens its page.
- bars: Applications ranked by a measure, as horizontal bars. Parameters: measure, domain (a domain page opens on its own applications), and how many to show. On an application's page the application itself is marked and always shown, so its place among its peers reads at a glance. A click on a bar opens that application's page (the layer follows `url`).
- flows: Where the dependencies of a domain, or of one application, run: a sankey from the domains that depend on it (left), through it, to the domains it depends on (right), each band as wide as the number of application-to-application dependencies it carries. Parameters: the domain in the middle (a domain page opens on its own; an application's page centres on the application) and the direction. A click on a domain opens its page (the layer follows `url`). Nodes carry names only: ECharts matches a sankey's links by a node's id when it has one, and a domain can sit on both sides.
- graph: The umbrella's dependency graph: every application above the applications it depends on, in the layered layout scripts/lib/layout.mjs computes at build time (layout 'none'), or on a circle by domain. Parameters: layout, focus (an application's neighbourhood), depth, direction, domain, size, labels, zoom. A click on an application opens its page (the layer follows `url`).

## Links from this page

- [prismatic_browser](https://korczis.github.io/prismatic-site/apps/prismatic_browser/)
- [prismatic_browser_orchestrator](https://korczis.github.io/prismatic-site/apps/prismatic_browser_orchestrator/)
- [prismatic_crawler](https://korczis.github.io/prismatic-site/apps/prismatic_crawler/)
- [prismatic_crawler_core](https://korczis.github.io/prismatic-site/apps/prismatic_crawler_core/)
- [prismatic_czech_autocrawler](https://korczis.github.io/prismatic-site/apps/prismatic_czech_autocrawler/)
- [prismatic_czech_courts](https://korczis.github.io/prismatic-site/apps/prismatic_czech_courts/)
- [prismatic_isds](https://korczis.github.io/prismatic-site/apps/prismatic_isds/)
- [prismatic_osint_business_financial](https://korczis.github.io/prismatic-site/apps/prismatic_osint_business_financial/)
- [prismatic_osint_core](https://korczis.github.io/prismatic-site/apps/prismatic_osint_core/)
- [prismatic_osint_czech_legal](https://korczis.github.io/prismatic-site/apps/prismatic_osint_czech_legal/)
- [prismatic_osint_eu_institutions](https://korczis.github.io/prismatic-site/apps/prismatic_osint_eu_institutions/)
- [prismatic_osint_network](https://korczis.github.io/prismatic-site/apps/prismatic_osint_network/)
- [prismatic_osint_social_media](https://korczis.github.io/prismatic-site/apps/prismatic_osint_social_media/)
- [prismatic_osint_sources](https://korczis.github.io/prismatic-site/apps/prismatic_osint_sources/)
- [prismatic_property_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_property_intelligence/)
- [prismatic_re_sources](https://korczis.github.io/prismatic-site/apps/prismatic_re_sources/)
- [prismatic_visitor_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_visitor_intelligence/)
- [Platform core](https://korczis.github.io/prismatic-site/domains/platform/)
- [Due diligence and compliance](https://korczis.github.io/prismatic-site/domains/due-diligence/)
- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [Intelligence and reasoning](https://korczis.github.io/prismatic-site/domains/reasoning/)
- [Web and learning](https://korczis.github.io/prismatic-site/domains/experience/)
- [Perimeter and security](https://korczis.github.io/prismatic-site/domains/perimeter/)
- [Agents and models](https://korczis.github.io/prismatic-site/domains/agents/)

## Pages that link here

- [Domains](https://korczis.github.io/prismatic-site/domains/)
- [prismatic_browser](https://korczis.github.io/prismatic-site/apps/prismatic_browser/)
- [prismatic_browser_orchestrator](https://korczis.github.io/prismatic-site/apps/prismatic_browser_orchestrator/)
- [prismatic_crawler](https://korczis.github.io/prismatic-site/apps/prismatic_crawler/)
- [prismatic_crawler_core](https://korczis.github.io/prismatic-site/apps/prismatic_crawler_core/)
- [prismatic_czech_autocrawler](https://korczis.github.io/prismatic-site/apps/prismatic_czech_autocrawler/)
- [prismatic_czech_courts](https://korczis.github.io/prismatic-site/apps/prismatic_czech_courts/)
- [prismatic_isds](https://korczis.github.io/prismatic-site/apps/prismatic_isds/)
- [prismatic_osint_business_financial](https://korczis.github.io/prismatic-site/apps/prismatic_osint_business_financial/)
- [prismatic_osint_core](https://korczis.github.io/prismatic-site/apps/prismatic_osint_core/)
- [prismatic_osint_czech_legal](https://korczis.github.io/prismatic-site/apps/prismatic_osint_czech_legal/)
- [prismatic_osint_eu_institutions](https://korczis.github.io/prismatic-site/apps/prismatic_osint_eu_institutions/)
- [prismatic_osint_network](https://korczis.github.io/prismatic-site/apps/prismatic_osint_network/)
- [prismatic_osint_social_media](https://korczis.github.io/prismatic-site/apps/prismatic_osint_social_media/)
- [prismatic_osint_sources](https://korczis.github.io/prismatic-site/apps/prismatic_osint_sources/)
- [prismatic_property_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_property_intelligence/)
- [prismatic_re_sources](https://korczis.github.io/prismatic-site/apps/prismatic_re_sources/)
- [prismatic_visitor_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_visitor_intelligence/)
- [Platform core](https://korczis.github.io/prismatic-site/domains/platform/)
- [Due diligence and compliance](https://korczis.github.io/prismatic-site/domains/due-diligence/)
- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [Intelligence and reasoning](https://korczis.github.io/prismatic-site/domains/reasoning/)
- [Web and learning](https://korczis.github.io/prismatic-site/domains/experience/)
- [Perimeter and security](https://korczis.github.io/prismatic-site/domains/perimeter/)
