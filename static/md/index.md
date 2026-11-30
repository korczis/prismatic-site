# Home

> Prismatic is one Elixir umbrella of 97 applications in 11 domains: 7,597 modules in 2,967,664 lines, 7,449 test files and 5,995 commits, governed by 23 doctrine pillars, 104 decision records and 66 rules and 7 workflows.

Source: https://korczis.github.io/prismatic-site/ (facts mined at commit 3d827cc863).

## Why it matters

This site lets anyone check that from the platform's own public repository: every number is measured at one commit, and every name leads to its page.

## Concepts

- **Umbrella application** (https://korczis.github.io/prismatic-site/architecture/): An Elixir umbrella project holds many OTP applications in one repository, each under apps/ with its own mix.exs, code and tests, released together. Prismatic is one umbrella.
- **Domain** (https://korczis.github.io/prismatic-site/domains/): A group of applications that serve one purpose, such as OSINT sources or storage. The grouping is written by hand as name patterns; which application lands where is derived.
- **Umbrella dependency** (https://korczis.github.io/prismatic-site/architecture/): An application that another declares in its mix.exs with in_umbrella: true. Arrows in the graphs point from an application to what it depends on.
- **Module** (https://korczis.github.io/prismatic-site/apps/): An Elixir module, defined with defmodule, counted under an application's lib/. Modules are the units the platform's code is organised in.
- **Architecture decision record** (https://korczis.github.io/prismatic-site/adrs/): A short document that states one decision about how the platform is built: its context, the decision and what follows from it. Records cite each other by number.
- **Doctrine pillar** (https://korczis.github.io/prismatic-site/doctrine/): One principle of the platform's written engineering doctrine. The site quotes each pillar from its sources; it does not claim a gate enforces it.
- **Majordomus** (https://korczis.github.io/prismatic-site/governance/): The supervisory layer that keeps every worker, human or AI, inside the repository's rules: tasks with a scope, checks before progress is claimed, and records of decisions and handovers in .ai/.
- **Governance rule** (https://korczis.github.io/prismatic-site/governance/): One rule of the Majordomus layer, with an identity, a version, a class and a statement. Some come from the vendored baseline, some are the project's own.
- **Mined at one commit** (https://korczis.github.io/prismatic-site/about/): Every fact on the site is read from the platform's public mirror at one named commit, through a guard that drops any sentence that could name a client. The commit is named on every page.
- **Gate** (https://korczis.github.io/prismatic-site/about/): A check that runs before the site may change: it refuses a leaked name, a stale derived file, a broken link, an incomplete page or an untested line.
- **Live facts** (https://korczis.github.io/prismatic-site/about/): Facts the browser reads from the public mirror on GitHub while the page is open, such as its newest commit. They are labelled live and never mixed into the mined numbers.

## Visuals on the page

- treemap: Domains and their applications as a treemap. Parameters: measure, domain (a domain page opens on its own), and root (the domain the view is zoomed into). The drill-down is the layer's, never ECharts' own: a click on a domain re-roots the data, the status line steps back, a click on an application opens its page.
- coupling: The domains as one map: a node per domain sized by the measure you choose, an edge where applications of one domain depend on applications of another, as thick as those dependencies. Parameters: measure, the domain at the centre (its neighbours highlighted) and the force layout's spacing. A click on a domain opens its page (the layer follows `url`).
- activity: Commits and merges per ISO week. Parameters: which series, a moving average, and the visible range (from, to), which the slider and Ctrl-wheel change and the address keeps.
- types: The conventional-commit type of each month's commits, stacked. Parameters: counts or shares, and how many months back.
- governance: The governance layer as a sunburst: rules grouped by where they come from and by class, or by class and by tag, each leaf a rule. Parameters: grouping, and the origin opened (a rule's page opens on its own origin). A click on a rule opens its page (the layer follows `url`); the drill is the parameter, never ECharts' own.

## Links from this page

- [Architecture](https://korczis.github.io/prismatic-site/architecture/)
- [Applications](https://korczis.github.io/prismatic-site/apps/)
- [Domains](https://korczis.github.io/prismatic-site/domains/)
- [Decisions](https://korczis.github.io/prismatic-site/adrs/)
- [Doctrine](https://korczis.github.io/prismatic-site/doctrine/)
- [Governance](https://korczis.github.io/prismatic-site/governance/)
- [Activity](https://korczis.github.io/prismatic-site/activity/)

## Pages that link here

- [Architecture](https://korczis.github.io/prismatic-site/architecture/)
- [Applications](https://korczis.github.io/prismatic-site/apps/)
- [Domains](https://korczis.github.io/prismatic-site/domains/)
- [Decisions](https://korczis.github.io/prismatic-site/adrs/)
- [Doctrine](https://korczis.github.io/prismatic-site/doctrine/)
- [Governance](https://korczis.github.io/prismatic-site/governance/)
- [Activity](https://korczis.github.io/prismatic-site/activity/)
