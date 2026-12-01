# Intelligence and reasoning

> Intelligence and reasoning: Fusion of evidence into conclusions: deduction, logic programming, proof, simulation, pattern and manipulation detection, and the scoring that says how sure a finding is. It holds 18 applications, 8.4 % of the platform's library lines, and ranks 3 of 11 domains by size.

Source: https://korczis.github.io/prismatic-site/domains/reasoning/ (facts mined at commit 3d827cc863).

## Why it matters

14 dependencies from other domains rely on its applications and it relies on 29 dependencies elsewhere; 4 decision records name its applications.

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

- [prismatic_algorithms](https://korczis.github.io/prismatic-site/apps/prismatic_algorithms/)
- [prismatic_bifurcation](https://korczis.github.io/prismatic-site/apps/prismatic_bifurcation/)
- [prismatic_deduction](https://korczis.github.io/prismatic-site/apps/prismatic_deduction/)
- [prismatic_detection_engine](https://korczis.github.io/prismatic-site/apps/prismatic_detection_engine/)
- [prismatic_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_intelligence/)
- [prismatic_intelligence_fusion](https://korczis.github.io/prismatic-site/apps/prismatic_intelligence_fusion/)
- [prismatic_issue_intel](https://korczis.github.io/prismatic-site/apps/prismatic_issue_intel/)
- [prismatic_lean](https://korczis.github.io/prismatic-site/apps/prismatic_lean/)
- [prismatic_logic_prolog](https://korczis.github.io/prismatic-site/apps/prismatic_logic_prolog/)
- [prismatic_manipulation](https://korczis.github.io/prismatic-site/apps/prismatic_manipulation/)
- [prismatic_monte_carlo](https://korczis.github.io/prismatic-site/apps/prismatic_monte_carlo/)
- [prismatic_mycelial_nx](https://korczis.github.io/prismatic-site/apps/prismatic_mycelial_nx/)
- [prismatic_nabla](https://korczis.github.io/prismatic-site/apps/prismatic_nabla/)
- [prismatic_nexus](https://korczis.github.io/prismatic-site/apps/prismatic_nexus/)
- [prismatic_patterns](https://korczis.github.io/prismatic-site/apps/prismatic_patterns/)
- [prismatic_prisc](https://korczis.github.io/prismatic-site/apps/prismatic_prisc/)
- [prismatic_quality_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_quality_intelligence/)
- [prismatic_simulation](https://korczis.github.io/prismatic-site/apps/prismatic_simulation/)
- [Platform core](https://korczis.github.io/prismatic-site/domains/platform/)
- [OSINT and sources](https://korczis.github.io/prismatic-site/domains/osint/)
- [Agents and models](https://korczis.github.io/prismatic-site/domains/agents/)
- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [Web and learning](https://korczis.github.io/prismatic-site/domains/experience/)
- [AI safety and alignment](https://korczis.github.io/prismatic-site/domains/ai-safety/)

## Pages that link here

- [Domains](https://korczis.github.io/prismatic-site/domains/)
- [prismatic_algorithms](https://korczis.github.io/prismatic-site/apps/prismatic_algorithms/)
- [prismatic_bifurcation](https://korczis.github.io/prismatic-site/apps/prismatic_bifurcation/)
- [prismatic_deduction](https://korczis.github.io/prismatic-site/apps/prismatic_deduction/)
- [prismatic_detection_engine](https://korczis.github.io/prismatic-site/apps/prismatic_detection_engine/)
- [prismatic_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_intelligence/)
- [prismatic_intelligence_fusion](https://korczis.github.io/prismatic-site/apps/prismatic_intelligence_fusion/)
- [prismatic_issue_intel](https://korczis.github.io/prismatic-site/apps/prismatic_issue_intel/)
- [prismatic_lean](https://korczis.github.io/prismatic-site/apps/prismatic_lean/)
- [prismatic_logic_prolog](https://korczis.github.io/prismatic-site/apps/prismatic_logic_prolog/)
- [prismatic_manipulation](https://korczis.github.io/prismatic-site/apps/prismatic_manipulation/)
- [prismatic_monte_carlo](https://korczis.github.io/prismatic-site/apps/prismatic_monte_carlo/)
- [prismatic_mycelial_nx](https://korczis.github.io/prismatic-site/apps/prismatic_mycelial_nx/)
- [prismatic_nabla](https://korczis.github.io/prismatic-site/apps/prismatic_nabla/)
- [prismatic_nexus](https://korczis.github.io/prismatic-site/apps/prismatic_nexus/)
- [prismatic_patterns](https://korczis.github.io/prismatic-site/apps/prismatic_patterns/)
- [prismatic_prisc](https://korczis.github.io/prismatic-site/apps/prismatic_prisc/)
- [prismatic_quality_intelligence](https://korczis.github.io/prismatic-site/apps/prismatic_quality_intelligence/)
- [prismatic_simulation](https://korczis.github.io/prismatic-site/apps/prismatic_simulation/)
- [Platform core](https://korczis.github.io/prismatic-site/domains/platform/)
- [OSINT and sources](https://korczis.github.io/prismatic-site/domains/osint/)
- [Agents and models](https://korczis.github.io/prismatic-site/domains/agents/)
- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [Web and learning](https://korczis.github.io/prismatic-site/domains/experience/)
