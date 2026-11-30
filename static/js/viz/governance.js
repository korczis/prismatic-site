// The governance layer as a sunburst: rules grouped by where they come from and by class, or by
// class and by tag, each leaf a rule. Parameters: grouping, and the origin opened (a rule's page
// opens on its own origin). A click on a rule opens its page (the layer follows `url`); the drill
// is the parameter, never ECharts' own.
PrismaticSite.viz('governance', {
  controls(data) {
    const origins = [...new Set(data.rules.map((r) => r.origin))].sort();
    return [
      { key: 'group', label: 'Group by', type: 'select', value: 'origin', options: [{ value: 'origin', label: 'Origin, then class' }, { value: 'class', label: 'Class, then first tag' }] },
      { key: 'origin', label: 'Origin', type: 'select', value: '', options: [{ value: '', label: 'Every origin' }, ...origins.map((o) => ({ value: o, label: o }))] },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const rules = data.rules.filter((r) => !p.origin || r.origin === p.origin);
    const [outer, inner] = p.group === 'origin' ? [(r) => r.origin, (r) => r.class] : [(r) => r.class, (r) => r.tags[0] || 'untagged'];
    const tree = [...new Set(rules.map(outer))].sort().map((o, i) => ({
      name: o,
      itemStyle: { color: t.palette[i % 8] },
      children: [...new Set(rules.filter((r) => outer(r) === o).map(inner))].sort().map((c) => ({
        name: c,
        children: rules.filter((r) => outer(r) === o && inner(r) === c).map((r) => ({ name: r.id, value: 1, url: r.url, title: r.title })),
      })),
    }));
    ctx.status(`${rules.length} rules${p.origin ? ` from ${p.origin}` : ''}, ${rules.filter((r) => r.class === 'blocking').length} blocking. Click a rule to open it.`);
    return {
      tooltip: { formatter: (i) => (i.data.title ? `<b>${i.data.name}</b><br>${i.data.title}` : `<b>${i.name}</b><br>${i.value} rules`) },
      series: [{
        type: 'sunburst', nodeClick: false, radius: ['12%', '95%'], sort: null,
        emphasis: { focus: 'ancestor' },
        itemStyle: { borderColor: t.surface, borderWidth: 1 },
        levels: [{}, { label: { rotate: 'tangential', color: '#fff', fontSize: 11 } }, { label: { color: '#fff', fontSize: 10 } }, { label: { show: false } }],
        data: tree,
      }],
    };
  },
});
