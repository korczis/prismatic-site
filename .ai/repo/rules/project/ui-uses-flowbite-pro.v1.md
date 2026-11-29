---
id: project.ui-uses-flowbite-pro
version: 1
kind: rule
title: The UI is Flowbite Pro on Tailwind 4
description: Every surface adapts the owner's Flowbite Pro admin shell and components (navbar, sidebar drawer, page header with breadcrumb, cards, stat cards, tables, badges, modal); no other kit; licensed source files never enter this public tree.
statement: Build every surface from the Pro templates' markup and class lists with flowbite 4 on Tailwind 4; never copy a Pro source file whole; keep ~/.claude/skills/flowbite-pro/verify.mjs and licence-check.sh passing.
status: active
class: blocking
depends_on: []
tags: [ui, design-kit, licence]

x-majordomus:
  reviewed_because: the decision is the owner's checker verify.mjs (gate `flowbite`, local) and Majordomus's own ui.kit licence gate declared in policy.yaml
---
