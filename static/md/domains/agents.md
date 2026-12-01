# Agents and models

> Agents and models: The agent runtime: model providers, the Model Context Protocol server, the shared blackboard agents coordinate on, and conversations with them. It holds 10 applications, 6.9 % of the platform's library lines, and ranks 5 of 11 domains by size.

Source: https://korczis.github.io/prismatic-site/domains/agents/ (facts mined at commit 3d827cc863).

## Why it matters

18 dependencies from other domains rely on its applications and it relies on 15 dependencies elsewhere; 4 decision records name its applications.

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

- [prismatic_agents](https://korczis.github.io/prismatic-site/apps/prismatic_agents/)
- [prismatic_audio](https://korczis.github.io/prismatic-site/apps/prismatic_audio/)
- [prismatic_blackboard](https://korczis.github.io/prismatic-site/apps/prismatic_blackboard/)
- [prismatic_claude](https://korczis.github.io/prismatic-site/apps/prismatic_claude/)
- [prismatic_conversations](https://korczis.github.io/prismatic-site/apps/prismatic_conversations/)
- [prismatic_embodiment](https://korczis.github.io/prismatic-site/apps/prismatic_embodiment/)
- [prismatic_hydra](https://korczis.github.io/prismatic-site/apps/prismatic_hydra/)
- [prismatic_mcp](https://korczis.github.io/prismatic-site/apps/prismatic_mcp/)
- [prismatic_ollama](https://korczis.github.io/prismatic-site/apps/prismatic_ollama/)
- [prismatic_transcendence](https://korczis.github.io/prismatic-site/apps/prismatic_transcendence/)
- [Platform core](https://korczis.github.io/prismatic-site/domains/platform/)
- [Intelligence and reasoning](https://korczis.github.io/prismatic-site/domains/reasoning/)
- [Web and learning](https://korczis.github.io/prismatic-site/domains/experience/)
- [AI safety and alignment](https://korczis.github.io/prismatic-site/domains/ai-safety/)
- [Due diligence and compliance](https://korczis.github.io/prismatic-site/domains/due-diligence/)
- [IR and process VM](https://korczis.github.io/prismatic-site/domains/ir-pvm/)
- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [Developer tooling](https://korczis.github.io/prismatic-site/domains/tooling/)
- [OSINT and sources](https://korczis.github.io/prismatic-site/domains/osint/)

## Pages that link here

- [Domains](https://korczis.github.io/prismatic-site/domains/)
- [prismatic_agents](https://korczis.github.io/prismatic-site/apps/prismatic_agents/)
- [prismatic_audio](https://korczis.github.io/prismatic-site/apps/prismatic_audio/)
- [prismatic_blackboard](https://korczis.github.io/prismatic-site/apps/prismatic_blackboard/)
- [prismatic_claude](https://korczis.github.io/prismatic-site/apps/prismatic_claude/)
- [prismatic_conversations](https://korczis.github.io/prismatic-site/apps/prismatic_conversations/)
- [prismatic_embodiment](https://korczis.github.io/prismatic-site/apps/prismatic_embodiment/)
- [prismatic_hydra](https://korczis.github.io/prismatic-site/apps/prismatic_hydra/)
- [prismatic_mcp](https://korczis.github.io/prismatic-site/apps/prismatic_mcp/)
- [prismatic_ollama](https://korczis.github.io/prismatic-site/apps/prismatic_ollama/)
- [prismatic_transcendence](https://korczis.github.io/prismatic-site/apps/prismatic_transcendence/)
- [Platform core](https://korczis.github.io/prismatic-site/domains/platform/)
- [Intelligence and reasoning](https://korczis.github.io/prismatic-site/domains/reasoning/)
- [Web and learning](https://korczis.github.io/prismatic-site/domains/experience/)
- [AI safety and alignment](https://korczis.github.io/prismatic-site/domains/ai-safety/)
- [Due diligence and compliance](https://korczis.github.io/prismatic-site/domains/due-diligence/)
- [IR and process VM](https://korczis.github.io/prismatic-site/domains/ir-pvm/)
- [Storage](https://korczis.github.io/prismatic-site/domains/storage/)
- [Developer tooling](https://korczis.github.io/prismatic-site/domains/tooling/)
- [OSINT and sources](https://korczis.github.io/prismatic-site/domains/osint/)
