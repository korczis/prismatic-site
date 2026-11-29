// Files or bytes per language, by file extension. Parameters: measure, how many languages, and
// whether documentation and data formats count.
PrismaticSite.viz('languages', {
  controls() {
    return [
      { key: 'measure', label: 'Measure', type: 'select', value: 'files', options: [{ value: 'files', label: 'Files' }, { value: 'bytes', label: 'Bytes' }] },
      { key: 'docs', label: 'Documentation and data', type: 'select', value: 'with', options: [{ value: 'with', label: 'Included' }, { value: 'without', label: 'Code only' }] },
      { key: 'top', label: 'Languages shown', type: 'range', value: 10, min: 3, max: 20 },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const DOCS = ['Markdown', 'JSON', 'YAML', 'TOML', 'HTML'];
    const rows = data.languages.filter((l) => p.docs === 'with' || !DOCS.includes(l.name))
      .sort((a, b) => b[p.measure] - a[p.measure]).slice(0, p.top).reverse();
    const fmt = (v) => (p.measure === 'bytes' ? `${(v / 1048576).toFixed(1)} MB` : ctx.number.format(v));
    ctx.status(`${rows.length} languages by ${p.measure}.`);
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: fmt },
      grid: { left: 110, right: 24, top: 8, bottom: 24 },
      xAxis: { type: 'value', axisLabel: { color: t.text, formatter: (v) => (p.measure === 'bytes' ? `${Math.round(v / 1048576)} MB` : v) }, splitLine: { lineStyle: { color: t.grid } } },
      yAxis: { type: 'category', data: rows.map((r) => r.name), axisLabel: { color: t.text } },
      series: [{ type: 'bar', data: rows.map((r) => r[p.measure]), itemStyle: { color: t.palette[0], borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: t.text, formatter: (i) => fmt(i.value) } }],
    };
  },
});
