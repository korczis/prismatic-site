# ADR 108: Migration Roadmap & Deletion Strategy (Phase 07)

> Architecture decision record 108, proposed, dated 2026-07-21: Migration Roadmap & Deletion Strategy (Phase 07).

Source: https://korczis.github.io/prismatic-site/adrs/adr-0108-migration-roadmap-deletion-strategy/ (facts mined at commit 3d827cc863).

## Why it matters

It names 23 applications, so it bears on how they are built. 1 later record cites it.

## Concepts

- **Architecture decision record** (https://korczis.github.io/prismatic-site/adrs/): A short document that states one decision about how the platform is built: its context, the decision and what follows from it. Records cite each other by number.
- **Decision status** (https://korczis.github.io/prismatic-site/adrs/): Where a decision stands as its record says: proposed, accepted, implemented or superseded by a later one. A record that states none is shown as unknown.
- **Mined at one commit** (https://korczis.github.io/prismatic-site/about/): Every fact on the site is read from the platform's public mirror at one named commit, through a guard that drops any sentence that could name a client. The commit is named on every page.

## Links from this page

- [ADR 27: Chat Channel URL Routing](https://korczis.github.io/prismatic-site/adrs/adr-0027-chat-channel-url-routing/)
- [ADR 28: Mandatory Regression Testing for Bug Fixes](https://korczis.github.io/prismatic-site/adrs/adr-0028-mandatory-regression-testing/)
- [ADR 34: Complete UI Rebuild - TypeScript + Flowbite Architecture](https://korczis.github.io/prismatic-site/adrs/adr-0034-ui-rebuild-typescript-flowbite/)
- [ADR 102: Provenance Spine — Chain of Custody (Phase 07, slice P0)](https://korczis.github.io/prismatic-site/adrs/adr-0102-provenance-spine-chain-of-custody/)
- [ai_compliance_audit](https://korczis.github.io/prismatic-site/apps/ai_compliance_audit/)
- [app_ai_evo_monitor](https://korczis.github.io/prismatic-site/apps/app_ai_evo_monitor/)
- [app_ai_interpretability](https://korczis.github.io/prismatic-site/apps/app_ai_interpretability/)
- [app_ai_metacognitive](https://korczis.github.io/prismatic-site/apps/app_ai_metacognitive/)
- [app_ai_safety](https://korczis.github.io/prismatic-site/apps/app_ai_safety/)
- [app_ai_transparency](https://korczis.github.io/prismatic-site/apps/app_ai_transparency/)
- [app_ai_value_align](https://korczis.github.io/prismatic-site/apps/app_ai_value_align/)
- [prismatic_ai_alignment_core](https://korczis.github.io/prismatic-site/apps/prismatic_ai_alignment_core/)
- [prismatic_core](https://korczis.github.io/prismatic-site/apps/prismatic_core/)
- [prismatic_dd](https://korczis.github.io/prismatic-site/apps/prismatic_dd/)
- [prismatic_hawkeye](https://korczis.github.io/prismatic-site/apps/prismatic_hawkeye/)
- [prismatic_hawkeye_web](https://korczis.github.io/prismatic-site/apps/prismatic_hawkeye_web/)
- [prismatic_health](https://korczis.github.io/prismatic-site/apps/prismatic_health/)
- [prismatic_intelligence_fusion](https://korczis.github.io/prismatic-site/apps/prismatic_intelligence_fusion/)
- [prismatic_meta_registry](https://korczis.github.io/prismatic-site/apps/prismatic_meta_registry/)
- [prismatic_monte_carlo](https://korczis.github.io/prismatic-site/apps/prismatic_monte_carlo/)
- [prismatic_mycelial_nx](https://korczis.github.io/prismatic-site/apps/prismatic_mycelial_nx/)
- [prismatic_nexus](https://korczis.github.io/prismatic-site/apps/prismatic_nexus/)
- [prismatic_osint_core](https://korczis.github.io/prismatic-site/apps/prismatic_osint_core/)
- [prismatic_power_graph](https://korczis.github.io/prismatic-site/apps/prismatic_power_graph/)

## Pages that link here

- [Architecture decisions](https://korczis.github.io/prismatic-site/adrs/)
- [ADR 103: Canonical Cognitive Domain Model (Phase 07A)](https://korczis.github.io/prismatic-site/adrs/adr-0103-canonical-cognitive-domain-model/)
- [ai_compliance_audit](https://korczis.github.io/prismatic-site/apps/ai_compliance_audit/)
- [app_ai_evo_monitor](https://korczis.github.io/prismatic-site/apps/app_ai_evo_monitor/)
- [app_ai_interpretability](https://korczis.github.io/prismatic-site/apps/app_ai_interpretability/)
- [app_ai_metacognitive](https://korczis.github.io/prismatic-site/apps/app_ai_metacognitive/)
- [app_ai_safety](https://korczis.github.io/prismatic-site/apps/app_ai_safety/)
- [app_ai_transparency](https://korczis.github.io/prismatic-site/apps/app_ai_transparency/)
- [app_ai_value_align](https://korczis.github.io/prismatic-site/apps/app_ai_value_align/)
- [prismatic_ai_alignment_core](https://korczis.github.io/prismatic-site/apps/prismatic_ai_alignment_core/)
- [prismatic_core](https://korczis.github.io/prismatic-site/apps/prismatic_core/)
- [prismatic_dd](https://korczis.github.io/prismatic-site/apps/prismatic_dd/)
- [prismatic_hawkeye](https://korczis.github.io/prismatic-site/apps/prismatic_hawkeye/)
- [prismatic_hawkeye_web](https://korczis.github.io/prismatic-site/apps/prismatic_hawkeye_web/)
- [prismatic_health](https://korczis.github.io/prismatic-site/apps/prismatic_health/)
- [prismatic_intelligence_fusion](https://korczis.github.io/prismatic-site/apps/prismatic_intelligence_fusion/)
- [prismatic_meta_registry](https://korczis.github.io/prismatic-site/apps/prismatic_meta_registry/)
- [prismatic_monte_carlo](https://korczis.github.io/prismatic-site/apps/prismatic_monte_carlo/)
- [prismatic_mycelial_nx](https://korczis.github.io/prismatic-site/apps/prismatic_mycelial_nx/)
- [prismatic_nexus](https://korczis.github.io/prismatic-site/apps/prismatic_nexus/)
- [prismatic_osint_core](https://korczis.github.io/prismatic-site/apps/prismatic_osint_core/)
- [prismatic_power_graph](https://korczis.github.io/prismatic-site/apps/prismatic_power_graph/)
- [prismatic_storage_core](https://korczis.github.io/prismatic-site/apps/prismatic_storage_core/)
- [prismatic_transcendence](https://korczis.github.io/prismatic-site/apps/prismatic_transcendence/)
