# Every object has a schema, and the rules resolve in one stated order

> majordomus.schema-integrity, version 1: a blocking rule from vendor:majordomus. The order the rules apply in is written down rather than left in the code; every kind the tool reads declares a schema, every schema is named by a kind, and every path under the repository's AI layer is claimed by a source so that nothing is carried through unvalidated. 60 other rules come from the same origin.

Source: https://korczis.github.io/prismatic-site/governance/rule-majordomus-schema-integrity/ (facts mined at commit 3d827cc863).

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
