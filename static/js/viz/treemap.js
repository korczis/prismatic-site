// Domains and their applications as a treemap. Parameters: measure, domain (a domain page opens
// on its own), and root (the domain the view is zoomed into). The drill-down is the layer's, never
// ECharts' own: a click on a domain re-roots the data, the status line steps back, a click on an
// application opens its page.
PrismaticSite.viz('treemap', {
  controls(data) {
    return [
      { key: 'measure', label: 'Size by', type: 'select', value: 'lines', options: [{ value: 'lines', label: 'Lines of code' }, { value: 'modules', label: 'Modules' }, { value: 'tests', label: 'Test files' }, { value: 'commits', label: 'Commits' }] },
      { key: 'root', label: 'Zoomed into', type: 'select', value: '', options: [{ value: '', label: 'Every domain' }, ...data.domains.map((d) => ({ value: d.id, label: d.name }))] },
    ];
  },
  click(e, ctx) {
    if (e.data && e.data.domain && !e.data.url) { ctx.set('root', e.data.domain); return false; }
    return true;
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const scope = ctx.defaults.domain || p.root;
    const label = { measure: { lines: 'lines', modules: 'modules', tests: 'test files', commits: 'commits' }[p.measure] };
    const leaves = (domain) => data.nodes.filter((n) => n.domain === domain && n[p.measure] > 0)
      .map((n) => ({ name: n.id, value: n[p.measure], url: n.url }));
    const tree = scope
      ? leaves(scope).map((l) => ({ ...l, itemStyle: { color: t.palette[data.domains.findIndex((d) => d.id === scope) % 8] } }))
      : data.domains.map((d, i) => ({ name: d.name, domain: d.id, itemStyle: { color: t.palette[i % 8] }, children: leaves(d.id) }));
    const total = data.nodes.filter((n) => !scope || n.domain === scope).reduce((s, n) => s + n[p.measure], 0);
    const domainName = scope ? data.domains.find((d) => d.id === scope).name : null;
    ctx.status(scope && !ctx.defaults.domain ? `${domainName}: ${ctx.number.format(total)} ${label.measure}. Choose "Every domain" to step back.` : `${ctx.number.format(total)} ${label.measure} in total.`);
    return {
      tooltip: { formatter: (i) => `<b>${i.name}</b><br>${ctx.number.format(i.value)} ${label.measure}${i.data.url ? '<br>click to open' : '<br>click to zoom in'}` },
      series: [{
        type: 'treemap',
        nodeClick: false,
        roam: false,
        breadcrumb: { show: false },
        width: '100%', height: '100%', top: 0, left: 0,
        leafDepth: scope ? 1 : 2,
        label: { show: true, overflow: 'truncate', ellipsis: '…', color: '#fff', fontSize: 11, formatter: (i) => i.name.replace(/^prismatic_/, '') },
        upperLabel: { show: true, height: 22, color: '#fff', fontWeight: 600, overflow: 'truncate', ellipsis: '…' },
        itemStyle: { borderColor: t.surface, borderWidth: 1, gapWidth: 1 },
        levels: [{ itemStyle: { borderWidth: 0, gapWidth: 3 } }, { itemStyle: { borderColor: t.surface, borderWidth: 2, gapWidth: 1 }, colorSaturation: [0.35, 0.6] }, { colorSaturation: [0.35, 0.6] }],
        data: tree,
      }],
    };
  },
});
