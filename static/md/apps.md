# Applications

> All 97 applications of the umbrella in one searchable, sortable table.

Source: https://korczis.github.io/prismatic-site/apps/ (facts mined at commit 3d827cc863).

## Why it matters

One place to compare every application by size, tests, dependencies and activity.

## Concepts

- **Umbrella application** (https://korczis.github.io/prismatic-site/architecture/): An Elixir umbrella project holds many OTP applications in one repository, each under apps/ with its own mix.exs, code and tests, released together. Prismatic is one umbrella.
- **Test files per module** (https://korczis.github.io/prismatic-site/apps/): Test files divided by modules: a rough measure of how much of an application is exercised by its own tests. It counts files, not coverage.
- **Module** (https://korczis.github.io/prismatic-site/apps/): An Elixir module, defined with defmodule, counted under an application's lib/. Modules are the units the platform's code is organised in.
- **Mined at one commit** (https://korczis.github.io/prismatic-site/about/): Every fact on the site is read from the platform's public mirror at one named commit, through a guard that drops any sentence that could name a client. The commit is named on every page.

## Links from this page

- [Architecture](https://korczis.github.io/prismatic-site/architecture/)
- [Domains](https://korczis.github.io/prismatic-site/domains/)
- [Decisions](https://korczis.github.io/prismatic-site/adrs/)
- [Doctrine](https://korczis.github.io/prismatic-site/doctrine/)
- [Governance](https://korczis.github.io/prismatic-site/governance/)
- [Activity](https://korczis.github.io/prismatic-site/activity/)

## Pages that link here

- [Home](https://korczis.github.io/prismatic-site/)
