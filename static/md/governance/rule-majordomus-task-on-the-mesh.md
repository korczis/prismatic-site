# A task on a repository whose mesh is enabled works on the mesh

> majordomus.task-on-the-mesh, version 1: a blocking rule from vendor:majordomus. When the repository declares its mesh enabled, an active task's scope is claimed on the mesh — start brings the checkout's shared server up and claims it, check and finish claim it again when a server answers — and a task completed without that claim is refused. 60 other rules come from the same origin.

Source: https://korczis.github.io/prismatic-site/governance/rule-majordomus-task-on-the-mesh/ (facts mined at commit 3d827cc863).

## Why it matters

It is one of 46 blocking rules: work that breaks it stops until it holds again.

## Concepts

- **Stated, not proven** (https://korczis.github.io/prismatic-site/about/): The site reports what the platform's documents state and labels it as quoted. It writes that something is enforced only where the site measured it.
- **Majordomus** (https://korczis.github.io/prismatic-site/governance/): The supervisory layer that keeps every worker, human or AI, inside the repository's rules: tasks with a scope, checks before progress is claimed, and records of decisions and handovers in .ai/.
- **Governance rule** (https://korczis.github.io/prismatic-site/governance/): One rule of the Majordomus layer, with an identity, a version, a class and a statement. Some come from the vendored baseline, some are the project's own.
- **Rule class** (https://korczis.github.io/prismatic-site/governance/): What breaking a rule means: a blocking rule stops the work until it holds; other classes advise or record.
- **Mined at one commit** (https://korczis.github.io/prismatic-site/about/): Every fact on the site is read from the platform's public mirror at one named commit, through a guard that drops any sentence that could name a client. The commit is named on every page.

## Links from this page

- [Governance](https://korczis.github.io/prismatic-site/governance/)

## Pages that link here

- [Governance](https://korczis.github.io/prismatic-site/governance/)
