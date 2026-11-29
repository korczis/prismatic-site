// Architecture decisions on the date each states, coloured by status, with lines between records
// that cite each other. Parameters: status, and whether the citations are drawn. A click opens the
// record.
PrismaticSite.viz('timeline', {
  controls(data) {
    const statuses = [...new Set(data.adrs.map((a) => a.status))].sort();
    return [
      { key: 'status', label: 'Status', type: 'select', value: '', options: [{ value: '', label: 'Every status' }, ...statuses.map((s) => ({ value: s, label: s }))] },
      { key: 'links', label: 'Citations', type: 'select', value: 'show', options: [{ value: 'show', label: 'Drawn' }, { value: 'hide', label: 'Hidden' }] },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const statuses = [...new Set(data.adrs.map((a) => a.status))].sort();
    const dated = data.adrs.filter((a) => a.date && (!p.status || a.status === p.status));
    const at = Object.fromEntries(dated.map((a) => [a.n, [a.date, a.n]]));
    const lines = p.links === 'show' ? dated.flatMap((a) => a.related.filter((r) => at[r] && r < a.n).map((r) => [at[a.n], at[r]])) : [];
    const undated = data.adrs.filter((a) => !a.date && (!p.status || a.status === p.status)).length;
    ctx.status(`${dated.length} dated records${undated ? `; ${undated} state no date and are not placed` : ''}${lines.length ? `; ${lines.length} citations` : ''}.`);
    return {
      tooltip: { trigger: 'item', formatter: (i) => (i.data && i.data.title ? `<b>ADR ${i.data.value[1]}</b>: ${i.data.title}<br>${i.data.status}, ${i.data.value[0]}` : '') },
      legend: { top: 0, data: statuses, textStyle: { color: t.text } },
      grid: { left: 48, right: 24, top: 40, bottom: 64 },
      xAxis: { type: 'time', axisLabel: { color: t.text }, splitLine: { show: false }, axisLine: { lineStyle: { color: t.grid } } },
      yAxis: { type: 'value', name: 'Record', nameTextStyle: { color: t.text }, axisLabel: { color: t.text }, splitLine: { lineStyle: { color: t.grid } } },
      dataZoom: [{ type: 'slider', bottom: 12, height: 22, textStyle: { color: t.text }, borderColor: t.grid }, { type: 'inside', zoomOnMouseWheel: 'ctrl', moveOnMouseWheel: false }],
      series: [
        ...statuses.map((s) => ({
          name: s, type: 'scatter', symbolSize: 11,
          data: dated.filter((a) => a.status === s).map((a) => ({ value: [a.date, a.n], title: a.title, status: a.status, url: a.url })),
        })),
        { name: 'citations', type: 'line', data: [], markLine: { silent: true, symbol: 'none', lineStyle: { color: t.muted, opacity: 0.35, type: 'solid', width: 1 }, data: lines.map(([a, b]) => [{ coord: a }, { coord: b }]) }, tooltip: { show: false } },
      ],
    };
  },
});
