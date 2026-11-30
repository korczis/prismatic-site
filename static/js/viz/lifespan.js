// When applications were worked on: a bar per application from its first to its last change, its
// commits as the bar's label. Parameters: among its domain or the whole platform, and the order.
// On an application's page that application is marked. A click on a bar opens its page.
PrismaticSite.viz('lifespan', {
  controls(data, { defaults }) {
    return [
      { key: 'scope', label: 'Among', type: 'select', value: 'domain', options: [{ value: 'domain', label: 'Its domain' }, { value: 'all', label: 'Every application' }] },
      { key: 'order', label: 'Order by', type: 'select', value: 'first', options: [{ value: 'first', label: 'First change' }, { value: 'last', label: 'Last change' }, { value: 'commits', label: 'Commits' }] },
      { key: 'top', label: 'Show at most', type: 'range', value: defaults.top || 20, min: 5, max: 60 },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const focus = ctx.defaults.focus || '';
    const self = data.nodes.find((n) => n.id === focus);
    const pool = data.nodes.filter((n) => n.first && (p.scope === 'all' || !self || n.domain === self.domain));
    const sorted = [...pool].sort((a, b) => (p.order === 'commits' ? b.commits - a.commits : a[p.order].localeCompare(b[p.order])) || a.id.localeCompare(b.id));
    let shown = sorted.slice(0, p.top);
    if (self && self.first && !shown.includes(self)) shown = [...shown.slice(0, p.top - 1), self];
    const day = (s) => Date.parse(s);
    ctx.status(`${shown.length} of ${pool.length} applications with recorded changes, by ${p.order === 'commits' ? 'commits' : `${p.order} change`}.`);
    const rows = [...shown].reverse();
    return {
      tooltip: { trigger: 'item', formatter: (i) => `<b>${i.name}</b><br>${i.data.first} to ${i.data.last}<br>${i.data.commits} commits` },
      grid: { left: 8, right: 24, top: 8, bottom: 32, containLabel: true },
      xAxis: { type: 'time', min: Math.min(...rows.map((n) => day(n.first))), axisLabel: { color: t.text }, splitLine: { lineStyle: { color: t.grid } } },
      yAxis: { type: 'category', data: rows.map((n) => n.id), axisLabel: { color: t.strong, fontSize: 11, formatter: (v) => v.replace(/^prismatic_/, '') }, axisTick: { show: false } },
      series: [
        { type: 'bar', stack: 'span', silent: true, itemStyle: { color: 'transparent' }, data: rows.map((n) => day(n.first)) },
        {
          type: 'bar', stack: 'span', barMaxWidth: 14,
          label: { show: true, position: 'right', color: t.text, fontSize: 10, formatter: (i) => `${i.data.commits}` },
          data: rows.map((n) => ({ name: n.id, value: Math.max(86400000, day(n.last) - day(n.first)), first: n.first, last: n.last, commits: n.commits, url: n.url, itemStyle: { color: n.id === focus ? t.palette[1] : t.palette[0], opacity: !focus || n.id === focus ? 1 : 0.6 } })),
        },
      ],
    };
  },
});
