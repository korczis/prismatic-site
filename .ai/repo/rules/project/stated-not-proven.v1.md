---
id: project.stated-not-proven
version: 1
kind: rule
title: The site reports what the platform states, never that a gate proves it
description: Doctrine pillars, README claims and rule descriptions are quoted as the repository states them, labelled as quoted, and never presented as enforced or verified; the platform's own history shows stated enforcement that did not run.
statement: Label every quoted claim with its source and commit; never write that a pillar, rule or claim is enforced unless the site itself measured it.
status: active
class: blocking
depends_on: [project.data-mined@1]
tags: [honesty, content]
---

# Rationale

The platform's own records found gates that passed without reading their input and doctrine
pillars whose enforcement was stated but not wired. A public page that repeated those claims as
facts would publish them under a new authority.
