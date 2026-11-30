// One application against another, measure by measure, and against its domain's median. Parameters:
// the application to compare with, and the scale (counts, or each measure as a share of the larger
// of the two). A click on the other application's bars opens its page (the layer follows `url`).
PrismaticSite.viz('compare', {
  controls(data, { defaults }) {
    const self = data.nodes.find((n) => n.id === defaults.focus) || data.nodes[0];
    const peers = data.nodes.filter((n) => n.domain === self.domain && n.id !== self.id).sort((a, b) => b.lines - a.lines);
    return [
      { key: 'with', label: 'Compare with', type: 'select', value: (peers[0] || data.nodes.find((n) => n.id !== self.id)).id, options: data.nodes.filter((n) => n.id !== self.id).map((n) => ({ value: n.id, label: n.id })).sort((a, b) => a.label.localeCompare(b.label)) },
      { key: 'scale', label: 'Scale', type: 'select', value: 'share', options: [{ value: 'share', label: 'Share of the larger' }, { value: 'count', label: 'Counts' }] },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const self = data.nodes.find((n) => n.id === ctx.defaults.focus) || data.nodes[0];
    const other = data.nodes.find((n) => n.id === p.with);
    const keys = [['lines', 'Lines'], ['modules', 'Modules'], ['tests', 'Test files'], ['commits', 'Commits'], ['live_views', 'LiveViews'], ['gen_servers', 'GenServers'], ['mix_tasks', 'Mix tasks'], ['deps', 'Depends on'], ['dependents', 'Used by']];
    const peers = data.nodes.filter((n) => n.domain === self.domain);
    const median = (k) => { const v = peers.map((n) => n[k]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    const value = (n, k) => (p.scale === 'count' ? n[k] : Math.round((n[k] / Math.max(1, self[k], other[k])) * 100));
    const med = (k) => (p.scale === 'count' ? median(k) : Math.round((median(k) / Math.max(1, self[k], other[k])) * 100));
    ctx.status(`${self.id} against ${other.id}${p.scale === 'share' ? ', each measure as a share of the larger of the two' : ''}; the line is the median of ${self.id}'s domain.`);
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0, textStyle: { color: t.text } },
      grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
      xAxis: { type: 'category', data: keys.map((k) => k[1]), axisLabel: { color: t.text, interval: 0, rotate: ctx.width < 560 ? 40 : 0 }, axisLine: { lineStyle: { color: t.grid } } },
      yAxis: { type: 'value', max: p.scale === 'share' ? 100 : null, axisLabel: { color: t.text }, splitLine: { lineStyle: { color: t.grid } } },
      series: [
        { name: self.id, type: 'bar', data: keys.map(([k]) => value(self, k)), itemStyle: { color: t.palette[0] } },
        { name: other.id, type: 'bar', data: keys.map(([k]) => ({ value: value(other, k), url: other.url })), itemStyle: { color: t.palette[1] } },
        { name: 'Domain median', type: 'line', symbol: 'circle', data: keys.map(([k]) => med(k)), lineStyle: { color: t.muted, type: 'dashed' }, itemStyle: { color: t.muted } },
      ],
    };
  },
});
