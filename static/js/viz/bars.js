// Applications ranked by a measure, as horizontal bars. Parameters: measure, domain (a domain page
// opens on its own applications), and how many to show. On an application's page the application
// itself is marked and always shown, so its place among its peers reads at a glance. A click on a
// bar opens that application's page (the layer follows `url`).
PrismaticSite.viz('bars', {
  controls(data, { defaults }) {
    return [
      { key: 'measure', label: 'Rank by', type: 'select', value: 'lines', options: [{ value: 'lines', label: 'Lines of code' }, { value: 'modules', label: 'Modules' }, { value: 'tests', label: 'Test files' }, { value: 'commits', label: 'Commits' }, { value: 'dependents', label: 'Used by' }, { value: 'deps', label: 'Depends on' }] },
      { key: 'domain', label: 'Among', type: 'select', value: defaults.domain || '', options: [{ value: '', label: 'Every application' }, ...data.domains.map((d) => ({ value: d.id, label: d.name }))] },
      { key: 'top', label: 'Show at most', type: 'range', value: 15, min: 5, max: 40 },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const focus = ctx.defaults.focus || '';
    const names = { lines: 'lines', modules: 'modules', tests: 'test files', commits: 'commits', dependents: 'dependents', deps: 'dependencies' };
    const pool = data.nodes.filter((n) => !p.domain || n.domain === p.domain).sort((a, b) => b[p.measure] - a[p.measure] || a.id.localeCompare(b.id));
    const rank = pool.findIndex((n) => n.id === focus);
    let shown = pool.slice(0, p.top);
    if (rank >= p.top) shown = [...pool.slice(0, p.top - 1), pool[rank]];
    const domainIndex = Object.fromEntries(data.domains.map((d, i) => [d.id, i]));
    const where = p.domain ? data.domains[domainIndex[p.domain]].name : 'the platform';
    ctx.status(`${shown.length} of ${pool.length} applications in ${where} by ${names[p.measure]}${rank >= 0 ? `; ${focus} ranks ${rank + 1} of ${pool.length}` : ''}.`);
    const rows = [...shown].reverse();
    return {
      tooltip: { trigger: 'item', formatter: (i) => `<b>${i.name}</b><br>${ctx.number.format(i.value)} ${names[p.measure]}<br>rank ${pool.findIndex((n) => n.id === i.name) + 1} of ${pool.length}` },
      grid: { left: 8, right: 56, top: 8, bottom: 8, containLabel: true },
      xAxis: { type: 'value', axisLabel: { color: t.text }, splitLine: { lineStyle: { color: t.grid } } },
      yAxis: { type: 'category', data: rows.map((n) => n.id), axisLabel: { color: t.strong, fontSize: 11, formatter: (v) => v.replace(/^prismatic_/, '') }, axisTick: { show: false }, axisLine: { lineStyle: { color: t.grid } } },
      series: [{
        type: 'bar',
        barMaxWidth: 18,
        label: { show: true, position: 'right', color: t.text, fontSize: 11, formatter: (i) => ctx.number.format(i.value) },
        data: rows.map((n) => ({
          value: n[p.measure],
          url: n.url,
          itemStyle: { color: t.palette[domainIndex[n.domain] % 8], opacity: !focus || n.id === focus ? 1 : 0.45, borderColor: n.id === focus ? t.strong : undefined, borderWidth: n.id === focus ? 2 : 0 },
        })),
      }],
    };
  },
});
