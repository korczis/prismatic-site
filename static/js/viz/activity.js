// Commits and merges per ISO week. Parameters: which series, a moving average, and the visible
// range (from, to), which the slider and Ctrl-wheel change and the address keeps.
PrismaticSite.viz('activity', {
  controls(data) {
    const weeks = data.weeks.map((w) => ({ value: w[0], label: w[0] }));
    return [
      { key: 'series', label: 'Show', type: 'select', value: 'both', options: [{ value: 'both', label: 'Commits and merges' }, { value: 'commits', label: 'Commits' }, { value: 'merges', label: 'Merges' }] },
      { key: 'smooth', label: 'Average over weeks', type: 'range', value: 1, min: 1, max: 12 },
      { key: 'from', label: 'From week', type: 'select', value: weeks[0].value, options: weeks },
      { key: 'to', label: 'To week', type: 'select', value: weeks.at(-1).value, options: weeks },
    ];
  },
  render(data, p, ctx) {
    const t = ctx.theme;
    const avg = (i, col) => {
      const lo = Math.max(0, i - p.smooth + 1);
      let s = 0;
      for (let k = lo; k <= i; k += 1) s += data.weeks[k][col];
      return Math.round((s / (i - lo + 1)) * 10) / 10;
    };
    const dates = data.weeks.map((w) => w[0]);
    const series = [];
    if (p.series !== 'merges') series.push({ name: 'Commits', type: 'line', smooth: true, showSymbol: false, areaStyle: { opacity: 0.15 }, data: data.weeks.map((w, i) => avg(i, 1)) });
    if (p.series !== 'commits') series.push({ name: 'Merges', type: 'line', smooth: true, showSymbol: false, areaStyle: { opacity: 0.15 }, data: data.weeks.map((w, i) => avg(i, 2)) });
    const start = Math.max(0, dates.indexOf(p.from));
    const end = Math.max(start, dates.indexOf(p.to));
    const shown = data.weeks.slice(start, end + 1);
    ctx.status(`${shown.reduce((s, w) => s + w[1], 0).toLocaleString('en-GB')} commits and ${shown.reduce((s, w) => s + w[2], 0).toLocaleString('en-GB')} merges from ${p.from} to ${p.to}.`);
    // The slider writes the range back into the parameters (and the address) without a redraw.
    setTimeout(() => {
      const frame = PrismaticSite.frames.get(ctx.id);
      if (!frame || !frame.chart || frame.zoomBound) return;
      frame.zoomBound = true;
      frame.chart.on('datazoom', () => {
        const z = frame.chart.getOption().dataZoom[0];
        ctx.set('from', dates[z.startValue] || dates[0], { render: false });
        ctx.set('to', dates[z.endValue] || dates.at(-1), { render: false });
      });
    }, 0);
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { color: t.text } },
      grid: { left: 48, right: 16, top: 36, bottom: 72 },
      xAxis: { type: 'category', data: dates, boundaryGap: false, axisLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.text } },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.text } },
      dataZoom: [
        { type: 'slider', startValue: start, endValue: end, bottom: 16, height: 24, textStyle: { color: t.text }, borderColor: t.grid },
        { type: 'inside', startValue: start, endValue: end, zoomOnMouseWheel: 'ctrl', moveOnMouseWheel: false },
      ],
      series,
    };
  },
});
