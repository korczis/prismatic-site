// The conventional-commit type of each month's commits, stacked. Parameters: counts or shares,
// and how many months back.
PrismaticSite.viz('types', {
  controls(data) {
    return [
      { key: 'mode', label: 'Show', type: 'select', value: 'count', options: [{ value: 'count', label: 'Commits' }, { value: 'share', label: 'Share of the month' }] },
      { key: 'months', label: 'Months back', type: 'range', value: Math.min(data.months.length, 18), min: 3, max: data.months.length },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const months = data.months.slice(-p.months);
    const totals = months.map((m) => data.types.reduce((s, k) => s + m[k], 0));
    const used = data.types.filter((k) => months.some((m) => m[k] > 0));
    ctx.status(`${totals.reduce((a, b) => a + b, 0).toLocaleString('en-GB')} commits in ${months.length} months; the legend hides or shows a type.`);
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => (p.mode === 'share' ? `${v}%` : v) },
      legend: { type: 'scroll', top: 0, textStyle: { color: t.text }, pageTextStyle: { color: t.text } },
      grid: { left: 48, right: 16, top: 40, bottom: 32 },
      xAxis: { type: 'category', data: months.map((m) => m.month), axisLabel: { color: t.text }, axisLine: { lineStyle: { color: t.grid } } },
      yAxis: { type: 'value', max: p.mode === 'share' ? 100 : null, axisLabel: { color: t.text, formatter: p.mode === 'share' ? '{value}%' : '{value}' }, splitLine: { lineStyle: { color: t.grid } } },
      series: used.map((k) => ({
        name: k, type: 'bar', stack: 'all', emphasis: { focus: 'series' },
        data: months.map((m, i) => (p.mode === 'share' ? Math.round((m[k] / Math.max(1, totals[i])) * 1000) / 10 : m[k])),
      })),
    };
  },
});
