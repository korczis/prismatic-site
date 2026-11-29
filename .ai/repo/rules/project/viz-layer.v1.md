---
id: project.viz-layer
version: 1
kind: rule
title: Visuals are maximizable simulators drawn through one ECharts layer
description: static/js/site.js is the only caller of echarts.init; each renderer in static/js/viz/ declares its parameters, which the layer keeps in the address; every frame maximizes to the viewport, goes full screen and copies a link to its view; reduced motion is honoured, wheel zoom needs Ctrl, and no other chart library ships.
statement: Draw every chart through PrismaticSite.viz and the frame component; declare parameters with controls() or a static reason; never call echarts.init elsewhere, never use the built-in treemap drill or breadcrumb, never add Chart.js, Cytoscape or D3; keep scripts/check-viz.mjs and the browser audit passing.
status: active
class: blocking
depends_on: []
tags: [ui, visualisation, ergonomics]

x-majordomus:
  reviewed_because: the decision is the repository's own gates `viz` (static) and `e2e` (each frame drawn, maximized and its parameters round-tripped through a reload) in data/gates.toml
---
