// The umbrella's dependency graph: every application above the applications it depends on, in the
// layered layout scripts/lib/layout.mjs computes at build time (layout 'none'), or on a circle by
// domain. Parameters: layout, focus (an application's neighbourhood), depth, direction, domain,
// size, labels, zoom. A click on an application opens its page (the layer follows `url`).
PrismaticSite.viz('graph', {
  controls(data, { defaults }) {
    return [
      { key: 'layout', label: 'Layout', type: 'select', value: 'layers', options: [{ value: 'layers', label: 'Layers (foundations at the bottom)' }, { value: 'circular', label: 'Circle by domain' }] },
      { key: 'focus', label: 'Neighbourhood of', type: 'select', value: '', options: [{ value: '', label: 'Every application' }, ...data.nodes.map((n) => ({ value: n.id, label: n.id })).sort((a, b) => a.label.localeCompare(b.label))] },
      { key: 'depth', label: 'Steps out', type: 'range', value: defaults.depth || 1, min: 1, max: 4 },
      { key: 'direction', label: 'Direction', type: 'select', value: 'both', options: [{ value: 'both', label: 'Both ways' }, { value: 'out', label: 'What it depends on' }, { value: 'in', label: 'What depends on it' }] },
      { key: 'domain', label: 'Domain', type: 'select', value: '', options: [{ value: '', label: 'Every domain' }, ...data.domains.map((d) => ({ value: d.id, label: d.name }))] },
      { key: 'size', label: 'Size by', type: 'select', value: 'lines', options: [{ value: 'lines', label: 'Lines of code' }, { value: 'modules', label: 'Modules' }, { value: 'tests', label: 'Test files' }, { value: 'commits', label: 'Commits' }, { value: 'dependents', label: 'Used by' }] },
      { key: 'labels', label: 'Labels', type: 'select', value: 'auto', options: [{ value: 'auto', label: 'The busiest' }, { value: 'all', label: 'All' }, { value: 'none', label: 'None' }] },
      { key: 'zoom', label: 'Zoom', type: 'range', value: 1, min: 1, max: 4, step: 0.25 },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const domainIndex = Object.fromEntries(data.domains.map((d, i) => [d.id, i]));
    let keep = new Set(data.nodes.map((n) => n.id));
    if (p.focus) {
      const out = new Map(data.nodes.map((n) => [n.id, []]));
      const inn = new Map(data.nodes.map((n) => [n.id, []]));
      for (const [s, d] of data.edges) { out.get(s).push(d); inn.get(d).push(s); }
      keep = new Set([p.focus]);
      for (const dir of { both: [out, inn], out: [out], in: [inn] }[p.direction]) {
        let frontier = [p.focus];
        for (let step = 0; step < p.depth; step += 1) {
          frontier = frontier.flatMap((id) => dir.get(id) || []).filter((id) => !keep.has(id) || false);
          frontier.forEach((id) => keep.add(id));
        }
      }
    }
    if (p.domain) keep = new Set([...keep].filter((id) => data.nodes.find((n) => n.id === id).domain === p.domain || id === p.focus));
    // A subset is laid out again inside the same layers: each layer's visible applications keep
    // their build-time order but share the full width, so a neighbourhood is not a sparse corner.
    const subset = keep.size < data.nodes.length;
    const nodes = data.nodes.filter((n) => keep.has(n.id)).map((n) => ({ ...n }));
    if (subset) {
      const rows = {};
      for (const n of nodes) (rows[n.layer] ||= []).push(n);
      for (const row of Object.values(rows)) row.sort((a, b) => a.order - b.order).forEach((n, i) => { n.order = i; n.width = row.length; });
    }
    const max = Math.max(1, ...nodes.map((n) => n[p.size]));
    const degree = (n) => n.deps + n.dependents;
    const busiest = new Set([...nodes].sort((a, b) => degree(b) - degree(a)).slice(0, 18).map((n) => n.id));
    const showLabel = (n) => p.labels === 'all' || (p.labels === 'auto' && (busiest.has(n.id) || n.id === p.focus || nodes.length <= 24));
    // Layers: x spreads each layer evenly, y puts the foundations (layer 0) at the bottom.
    const top = Math.max(1, data.layers - 1);
    const series = {
      type: 'graph',
      layout: p.layout === 'circular' ? 'circular' : 'none',
      circular: { rotateLabel: true },
      roam: 'move',
      zoom: p.zoom,
      scaleLimit: { min: 0.5, max: 6 },
      draggable: false,
      edgeSymbol: ['none', 'arrow'],
      edgeSymbolSize: [0, 6],
      categories: data.domains.map((d) => ({ name: d.name })),
      label: { position: 'right', color: t.strong, fontSize: 11, overflow: 'truncate', width: 170, formatter: (i) => i.name.replace(/^prismatic_/, '') },
      labelLayout: { hideOverlap: true },
      lineStyle: { color: t.muted, opacity: 0.35, width: 1, curveness: p.layout === 'circular' ? 0.25 : 0.08 },
      emphasis: { focus: 'adjacency', lineStyle: { width: 2, opacity: 0.9 }, label: { show: true } },
      data: (p.layout === 'circular' ? [...nodes].sort((a, b) => domainIndex[a.domain] - domainIndex[b.domain] || a.id.localeCompare(b.id)) : nodes).map((n) => ({
        id: n.id,
        name: n.id,
        url: n.url,
        category: domainIndex[n.domain],
        value: n[p.size],
        x: ((n.order + 0.5) / n.width) * 1000,
        y: ((top - n.layer) / top) * 640,
        symbolSize: 7 + 30 * Math.sqrt(n[p.size] / max),
        label: { show: showLabel(n) },
        itemStyle: n.id === p.focus ? { borderColor: t.strong, borderWidth: 3 } : undefined,
        tooltip: { formatter: () => `<b>${n.id}</b><br>${data.domains[domainIndex[n.domain]].name}<br>${ctx.number.format(n.lines)} lines · ${ctx.number.format(n.modules)} modules · ${ctx.number.format(n.tests)} test files<br>uses ${n.deps} · used by ${n.dependents} · layer ${n.layer + 1}` },
      })),
      links: data.edges.filter(([s, d]) => keep.has(s) && keep.has(d)).map(([source, target]) => ({ source, target })),
    };
    ctx.status(`${nodes.length} of ${data.nodes.length} applications, ${series.links.length} dependencies${p.focus ? `, around ${p.focus}` : ''}. Arrows point to what an application depends on.`);
    return {
      tooltip: { trigger: 'item' },
      legend: { type: 'scroll', bottom: 0, textStyle: { color: t.text }, pageTextStyle: { color: t.text }, data: data.domains.map((d) => d.name) },
      series: [series],
    };
  },
});
