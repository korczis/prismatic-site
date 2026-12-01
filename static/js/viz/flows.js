// Where the dependencies of a domain, or of one application, run: a sankey from the domains that
// depend on it (left), through it, to the domains it depends on (right), each band as wide as the
// number of application-to-application dependencies it carries. Parameters: the domain in the
// middle (a domain page opens on its own; an application's page centres on the application) and
// the direction. A click on a domain opens its page (the layer follows `url`). Nodes carry names
// only: ECharts matches a sankey's links by a node's id when it has one, and a domain can sit on
// both sides.
PrismaticSite.viz('flows', {
  controls(data, { defaults }) {
    // On an application's page the middle is the application, so there is no domain to choose.
    const centre = defaults.focus ? [] : [{ key: 'domain', label: 'Centre', type: 'select', value: defaults.domain || data.domains[0].id, options: data.domains.map((d) => ({ value: d.id, label: d.name })) }];
    return [
      ...centre,
      { key: 'direction', label: 'Show', type: 'select', value: 'both', options: [{ value: 'both', label: 'Both directions' }, { value: 'out', label: 'What it depends on' }, { value: 'in', label: 'What depends on it' }] },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const focus = ctx.defaults.focus || '';
    const node = Object.fromEntries(data.nodes.map((n) => [n.id, n]));
    const domain = Object.fromEntries(data.domains.map((d, i) => [d.id, { ...d, i }]));
    // The middle: one application on its page, else every application of the chosen domain.
    const inside = (id) => (focus ? id === focus : node[id].domain === p.domain);
    const middle = focus || domain[p.domain].name;
    const out = {};
    const inn = {};
    for (const [s, d] of data.edges) {
      if (inside(s) && !inside(d) && (focus || node[d].domain !== p.domain)) out[node[d].domain] = (out[node[d].domain] || 0) + 1;
      if (inside(d) && !inside(s) && (focus || node[s].domain !== p.domain)) inn[node[s].domain] = (inn[node[s].domain] || 0) + 1;
    }
    const side = (counts, suffix) => Object.entries(counts).map(([id, value]) => ({ name: `${domain[id].name} ${suffix}`, value, url: domain[id].url, itemStyle: { color: t.palette[domain[id].i % 8] } }));
    const left = p.direction === 'out' ? [] : side(inn, '(uses it)');
    const right = p.direction === 'in' ? [] : side(out, '(it uses)');
    const total = (list) => list.reduce((s, x) => s + x.value, 0);
    const centre = { name: middle, url: focus ? null : domain[p.domain].url, itemStyle: { color: focus ? t.strong : t.palette[domain[p.domain].i % 8] } };
    ctx.status(`${middle}: used by ${total(left)} dependencies from ${left.length} domain(s), depends on ${total(right)} in ${right.length}. A click on a domain opens it.`);
    return {
      tooltip: { trigger: 'item', formatter: (i) => (i.dataType === 'edge' ? `${i.data.source} → ${i.data.target}<br>${i.data.value} dependencies` : `<b>${i.name}</b>`) },
      series: [{
        type: 'sankey',
        left: 8, right: 8, top: 8, bottom: 8,
        nodeAlign: 'justify',
        draggable: false,
        emphasis: { focus: 'adjacency' },
        lineStyle: { color: 'gradient', opacity: 0.35, curveness: 0.5 },
        label: { color: t.strong, fontSize: 11, overflow: 'truncate', width: 180 },
        data: [...left, centre, ...right],
        links: [...left.map((x) => ({ source: x.name, target: middle, value: x.value })), ...right.map((x) => ({ source: middle, target: x.name, value: x.value }))],
      }],
    };
  },
});
