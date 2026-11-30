// The domains as one map: a node per domain sized by the measure you choose, an edge where
// applications of one domain depend on applications of another, as thick as those dependencies.
// Parameters: measure, the domain at the centre (its neighbours highlighted) and the force layout's
// spacing. A click on a domain opens its page (the layer follows `url`).
PrismaticSite.viz('coupling', {
  controls(data, { defaults }) {
    return [
      { key: 'measure', label: 'Size by', type: 'select', value: 'lines', options: [{ value: 'lines', label: 'Lines of code' }, { value: 'apps', label: 'Applications' }, { value: 'tests', label: 'Test files' }, { value: 'commits', label: 'Commits' }] },
      { key: 'focus', label: 'Centre', type: 'select', value: defaults.focus || '', options: [{ value: '', label: 'No domain' }, ...data.domains.map((d) => ({ value: d.id, label: d.name }))] },
      { key: 'spacing', label: 'Spacing', type: 'range', value: 220, min: 80, max: 400, step: 20 },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const of = Object.fromEntries(data.nodes.map((n) => [n.id, n.domain]));
    const size = Object.fromEntries(data.domains.map((d) => [d.id, 0]));
    for (const n of data.nodes) size[n.domain] += p.measure === 'apps' ? 1 : n[p.measure];
    const pairs = {};
    for (const [s, d] of data.edges) if (of[s] !== of[d]) { const k = `${of[s]}>${of[d]}`; pairs[k] = (pairs[k] || 0) + 1; }
    const links = Object.entries(pairs).map(([k, v]) => { const [source, target] = k.split('>'); return { source, target, value: v }; });
    const near = new Set(p.focus ? [p.focus, ...links.filter((l) => l.source === p.focus || l.target === p.focus).flatMap((l) => [l.source, l.target])] : []);
    const max = Math.max(1, ...Object.values(size));
    const strongest = Math.max(1, ...links.map((l) => l.value));
    ctx.status(`${data.domains.length} domains, ${links.length} directions of dependency between them${p.focus ? `; ${near.size - 1} touch ${data.domains.find((d) => d.id === p.focus).name}` : ''}. Arrows point to what a domain depends on.`);
    return {
      tooltip: { trigger: 'item', formatter: (i) => (i.dataType === 'edge' ? `${i.data.value} dependencies` : `<b>${i.name}</b><br>${ctx.number.format(i.value)}`) },
      series: [{
        type: 'graph', layout: 'force', roam: 'move', draggable: false,
        force: { repulsion: p.spacing * 4, edgeLength: p.spacing, gravity: 0.08 },
        edgeSymbol: ['none', 'arrow'], edgeSymbolSize: [0, 8],
        label: { show: true, color: t.strong, fontSize: 11 },
        lineStyle: { color: t.muted, curveness: 0.2 },
        emphasis: { focus: 'adjacency' },
        data: data.domains.map((d, i) => ({ id: d.id, name: d.name, value: size[d.id], url: d.url, symbolSize: 16 + 44 * Math.sqrt(size[d.id] / max), itemStyle: { color: t.palette[i % 8], opacity: !p.focus || near.has(d.id) ? 1 : 0.25 } })),
        links: links.map((l) => ({ ...l, lineStyle: { width: 1 + 6 * (l.value / strongest), opacity: !p.focus || l.source === p.focus || l.target === p.focus ? 0.7 : 0.08 } })),
      }],
    };
  },
});
