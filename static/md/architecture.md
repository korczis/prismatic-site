# Architecture

> The dependency graph of all 97 applications: 251 dependencies, laid out in layers from the foundations up.

Source: https://korczis.github.io/prismatic-site/architecture/ (facts mined at commit 3d827cc863).

## Why it matters

It shows what a change to one application can reach, and which applications everything else stands on.

## Concepts

- **Umbrella application** (https://korczis.github.io/prismatic-site/architecture/): An Elixir umbrella project holds many OTP applications in one repository, each under apps/ with its own mix.exs, code and tests, released together. Prismatic is one umbrella.
- **Umbrella dependency** (https://korczis.github.io/prismatic-site/architecture/): An application that another declares in its mix.exs with in_umbrella: true. Arrows in the graphs point from an application to what it depends on.
- **Architecture layer** (https://korczis.github.io/prismatic-site/architecture/): The applications laid out by their dependencies: layer 1 holds the foundations that depend on nothing, and every application sits above everything it depends on.
- **Mined at one commit** (https://korczis.github.io/prismatic-site/about/): Every fact on the site is read from the platform's public mirror at one named commit, through a guard that drops any sentence that could name a client. The commit is named on every page.

## Visuals on the page

- graph: The umbrella's dependency graph: every application above the applications it depends on, in the layered layout scripts/lib/layout.mjs computes at build time (layout 'none'), or on a circle by domain. Parameters: layout, focus (an application's neighbourhood), depth, direction, domain, size, labels, zoom. A click on an application opens its page (the layer follows `url`).
- treemap: Domains and their applications as a treemap. Parameters: measure, domain (a domain page opens on its own), and root (the domain the view is zoomed into). The drill-down is the layer's, never ECharts' own: a click on a domain re-roots the data, the status line steps back, a click on an application opens its page.

## Links from this page

- [Applications](https://korczis.github.io/prismatic-site/apps/)
- [Domains](https://korczis.github.io/prismatic-site/domains/)
- [Decisions](https://korczis.github.io/prismatic-site/adrs/)
- [Doctrine](https://korczis.github.io/prismatic-site/doctrine/)
- [Governance](https://korczis.github.io/prismatic-site/governance/)
- [Activity](https://korczis.github.io/prismatic-site/activity/)

## Pages that link here

- [Home](https://korczis.github.io/prismatic-site/)
