// The detail model of every domain and application page, derived from data/platform.json and the
// build-time layout (scripts/lib/layout.mjs). Pure functions: scripts/derive.mjs writes their
// result into data/views.json (domain_detail, app_detail), the templates only render it, and
// scripts/check-detail.mjs judges the built pages (rule project.detail-pages-are-complete).
//
// Every number here is counted from the mined facts; nothing is typed by hand.

const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
const byDesc = (f) => (a, b) => f(b) - f(a) || String(a.name ?? a.id).localeCompare(String(b.name ?? b.id));
const pct = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
const ratio = (a, b) => (b ? Math.round((a / b) * 100) / 100 : 0);
const MONTH = 30.44 * 86400000;

// Months between two ISO dates, at least one.
export function months(first, last) {
  if (!first || !last) return 0;
  return Math.max(1, Math.round((Date.parse(last) - Date.parse(first)) / MONTH));
}

// Every node reachable from `start` along `next` (start itself excluded), sorted.
export function closure(start, next) {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) for (const n of next(queue.shift()) || []) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  seen.delete(start);
  return [...seen].sort();
}

// Jaccard similarity of two sets of names.
export function jaccard(a, b) {
  const A = new Set(a);
  const shared = b.filter((x) => A.has(x));
  const union = new Set([...a, ...b]).size;
  return { shared, score: union ? shared.length / union : 0 };
}

// Rank (1 = largest) of every item by a measure; ties share the better rank.
export function ranks(items, key, value) {
  const sorted = [...items].sort((a, b) => value(b) - value(a));
  const out = {};
  sorted.forEach((x, i) => { out[key(x)] = i > 0 && value(sorted[i - 1]) === value(x) ? out[key(sorted[i - 1])] : i + 1; });
  return out;
}

// Edges between domains: { [from]: { [to]: [[app, dep], ...] } } for every umbrella dependency
// whose two ends sit in different domains.
export function coupling(data) {
  const domainOf = Object.fromEntries(data.apps.map((a) => [a.name, a.domain]));
  const out = Object.fromEntries(data.domains.map((d) => [d.id, {}]));
  for (const a of data.apps) {
    for (const dep of a.umbrella_deps) {
      const to = domainOf[dep];
      if (!to || to === a.domain) continue;
      (out[a.domain][to] ||= []).push([a.name, dep]);
    }
  }
  return out;
}

const MEASURES = [
  ['lines', 'Lines in lib/', (a) => a.metrics.lib_lines],
  ['modules', 'Modules', (a) => a.metrics.modules],
  ['tests', 'Test files', (a) => a.metrics.test_files],
  ['commits', 'Commits', (a) => a.activity.commits],
];

export function domainDetail(data, layout) {
  const t = data.totals;
  const cpl = coupling(data);
  const totals = data.domains.map((d) => {
    const apps = data.apps.filter((a) => a.domain === d.id);
    return { id: d.id, lines: sum(apps, (a) => a.metrics.lib_lines), modules: sum(apps, (a) => a.metrics.modules), tests: sum(apps, (a) => a.metrics.test_files), commits: sum(apps, (a) => a.activity.commits), apps: apps.length };
  });
  const rankBy = Object.fromEntries(MEASURES.map(([k]) => [k, ranks(totals, (x) => x.id, (x) => x[k])]));
  const name = Object.fromEntries(data.domains.map((d) => [d.id, d.name]));
  const out = {};
  data.domains.forEach((d, i) => {
    const apps = data.apps.filter((a) => a.domain === d.id);
    const own = totals[i];
    const m = (k) => sum(apps, (a) => a.metrics[k]);
    const dated = apps.filter((a) => a.activity.first);
    const first = dated.map((a) => a.activity.first).sort()[0] || null;
    const last = dated.map((a) => a.activity.last).sort().at(-1) || null;
    const edgesOut = Object.entries(cpl[d.id]).map(([to, pairs]) => ({ id: to, name: name[to], edges: pairs.length, apps: [...new Set(pairs.map((p) => p[1]))].sort() })).sort(byDesc((x) => x.edges));
    const edgesIn = data.domains.filter((o) => o.id !== d.id && cpl[o.id][d.id]).map((o) => ({ id: o.id, name: o.name, edges: cpl[o.id][d.id].length, apps: [...new Set(cpl[o.id][d.id].map((p) => p[0]))].sort() })).sort(byDesc((x) => x.edges));
    const inside = sum(apps, (a) => a.umbrella_deps.filter((x) => apps.some((b) => b.name === x)).length);
    const names = new Set(apps.map((a) => a.name));
    const adrs = data.adrs.filter((r) => r.apps.some((x) => names.has(x))).map((r) => ({ id: r.id, number: r.number, title: r.title, status: r.status, apps: r.apps.filter((x) => names.has(x)).sort() })).sort((a, b) => b.number - a.number);
    const coupled = [...new Set([...edgesOut, ...edgesIn].map((x) => x.id))].map((id) => ({ id, name: name[id], edges: (edgesOut.find((x) => x.id === id)?.edges || 0) + (edgesIn.find((x) => x.id === id)?.edges || 0) })).sort(byDesc((x) => x.edges));
    const top = (f, n = 5) => [...apps].sort(byDesc(f)).slice(0, n).filter((a) => f(a) > 0).map((a) => ({ name: a.name, value: f(a) }));
    const layers = apps.map((a) => layout.positions[a.name].layer);
    out[d.id] = {
      id: d.id,
      share: { lines: pct(own.lines, t.lib_lines), modules: pct(own.modules, t.modules), tests: pct(own.tests, t.test_files), commits: pct(own.commits, t.commits), apps: pct(apps.length, t.apps) },
      rank: Object.fromEntries(MEASURES.map(([k]) => [k, rankBy[k][d.id]])),
      of: data.domains.length,
      numbers: [
        { label: 'Commits', value: own.commits },
        { label: 'LiveViews', value: m('live_views') },
        { label: 'GenServers', value: m('gen_servers') },
        { label: 'Mix tasks', value: m('mix_tasks') },
        { label: 'Library files', value: m('lib_files') },
        { label: 'Other dependencies', value: sum(apps, (a) => a.external_deps) },
      ],
      test_density: ratio(own.tests, own.modules),
      platform_test_density: ratio(t.test_files, t.modules),
      lines_per_module: own.modules ? Math.round(own.lines / own.modules) : 0,
      first,
      last,
      months: months(first, last),
      layers: apps.length ? { low: Math.min(...layers) + 1, high: Math.max(...layers) + 1, of: layout.layers } : null,
      edges: { inside, out: sum(edgesOut, (x) => x.edges), in: sum(edgesIn, (x) => x.edges) },
      depends_on: edgesOut,
      used_by: edgesIn,
      coupled,
      foundations: apps.filter((a) => a.umbrella_deps.length === 0).map((a) => a.name).sort(),
      unused: apps.filter((a) => a.dependents.length === 0).map((a) => a.name).sort(),
      hubs: top((a) => a.dependents.length),
      largest: top((a) => a.metrics.lib_lines),
      active: top((a) => a.activity.commits),
      newest: [...dated].sort((a, b) => b.activity.first.localeCompare(a.activity.first)).slice(0, 3).map((a) => ({ name: a.name, value: a.activity.first })),
      adrs,
      prev: data.domains[i - 1]?.id ?? null,
      next: data.domains[i + 1]?.id ?? null,
    };
  });
  return out;
}

export function appDetail(data, layout) {
  const byName = Object.fromEntries(data.apps.map((a) => [a.name, a]));
  const name = Object.fromEntries(data.domains.map((d) => [d.id, d.name]));
  const platformRank = Object.fromEntries(MEASURES.map(([k, , f]) => [k, ranks(data.apps, (a) => a.name, f)]));
  const out = {};
  for (const d of data.domains) {
    const peers = data.apps.filter((a) => a.domain === d.id);
    const domainRank = Object.fromEntries(MEASURES.map(([k, , f]) => [k, ranks(peers, (a) => a.name, f)]));
    const domainLines = sum(peers, (a) => a.metrics.lib_lines);
    peers.forEach((a, i) => {
      const group = (list) => {
        const g = {};
        for (const x of list) (g[byName[x].domain] ||= []).push(x);
        return Object.entries(g).map(([id, apps]) => ({ id, name: name[id], apps: apps.sort() })).sort((p, q) => (p.id === a.domain ? -1 : q.id === a.domain ? 1 : q.apps.length - p.apps.length || p.name.localeCompare(q.name)));
      };
      const down = closure(a.name, (x) => byName[x]?.umbrella_deps);
      const up = closure(a.name, (x) => byName[x]?.dependents);
      const similar = data.apps.filter((b) => b.name !== a.name)
        .map((b) => ({ name: b.name, domain: b.domain, ...jaccard(a.umbrella_deps, b.umbrella_deps) }))
        .filter((x) => x.shared.length >= 2)
        .sort((p, q) => q.score - p.score || q.shared.length - p.shared.length || p.name.localeCompare(q.name))
        .slice(0, 6)
        .map((x) => ({ name: x.name, domain: x.domain, shared: x.shared.sort(), score: Math.round(x.score * 100) }));
      const mo = months(a.activity.first, a.activity.last);
      const pos = layout.positions[a.name];
      out[a.name] = {
        name: a.name,
        rank: Object.fromEntries(MEASURES.map(([k]) => [k, { platform: platformRank[k][a.name], domain: domainRank[k][a.name] }])),
        of: { platform: data.apps.length, domain: peers.length },
        share_of_domain: pct(a.metrics.lib_lines, domainLines),
        test_density: ratio(a.metrics.test_files, a.metrics.modules),
        domain_test_density: ratio(sum(peers, (p) => p.metrics.test_files), sum(peers, (p) => p.metrics.modules)),
        lines_per_module: a.metrics.modules ? Math.round(a.metrics.lib_lines / a.metrics.modules) : 0,
        layer: pos.layer + 1,
        layers: layout.layers,
        months: mo,
        commits_per_month: mo ? Math.round((a.activity.commits / mo) * 10) / 10 : 0,
        depends_on: group(a.umbrella_deps),
        used_by: group(a.dependents),
        reach: { down: down.length, up: up.length },
        similar,
        peers: peers.filter((p) => p.name !== a.name).sort(byDesc((p) => p.metrics.lib_lines)).map((p) => p.name),
        prev: peers[i - 1]?.name ?? null,
        next: peers[i + 1]?.name ?? null,
      };
    });
  }
  return out;
}

// Where an application's name stands alone: not inside a longer identifier, a path, a host or a
// file name (prismatic in prismatic-platform or /prismatic-site/ is not the application).
export const NAME_BEFORE = '(?<![A-Za-z0-9_./:-])';
export const NAME_AFTER = '(?![A-Za-z0-9_/-]|\\.[A-Za-z0-9])';

// A text cut into parts so that every application it names becomes a link: [{ text }, { app },
// …]. A name counts only as a whole identifier (not inside a longer one); the longest name wins.
export function linkify(text, names) {
  if (!text) return [];
  const sorted = [...names].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!sorted.length) return [{ text }];
  const re = new RegExp(`${NAME_BEFORE}(${sorted.join('|')})${NAME_AFTER}`, 'g');
  const parts = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) parts.push({ text: text.slice(at, m.index) });
    parts.push({ app: m[1] });
    at = m.index + m[1].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}

// The landing page's prose, measured: the largest and most active domains, the pair of domains
// most tied together, the most used application, the foundations, the busiest week and how the
// decision records stand.
export function landingDetail(data, domains, layout) {
  const name = Object.fromEntries(data.domains.map((d) => [d.id, d.name]));
  const top = (f) => [...data.domains].sort((a, b) => f(b) - f(a) || a.id.localeCompare(b.id))[0];
  const largest = top((d) => domains[d.id].share.lines);
  const active = top((d) => domains[d.id].share.commits);
  const pairs = coupling(data);
  let tie = null;
  for (const [from, to] of Object.entries(pairs)) for (const [target, list] of Object.entries(to)) if (!tie || list.length > tie.edges) tie = { from, to: target, edges: list.length };
  const used = [...data.apps].sort((a, b) => b.dependents.length - a.dependents.length || a.name.localeCompare(b.name))[0];
  const weeks = data.activity.weeks;
  const peak = [...weeks].sort((a, b) => b[1] - a[1])[0];
  const status = data.adrs.reduce((acc, a) => ({ ...acc, [a.status]: (acc[a.status] || 0) + 1 }), {});
  return {
    largest: { id: largest.id, name: name[largest.id], share: domains[largest.id].share.lines },
    active: { id: active.id, name: name[active.id], share: domains[active.id].share.commits },
    tie: tie && { from: tie.from, from_name: name[tie.from], to: tie.to, to_name: name[tie.to], edges: tie.edges },
    used: { name: used.name, dependents: used.dependents.length },
    foundations: data.apps.filter((a) => a.umbrella_deps.length === 0).length,
    layers: layout.layers,
    test_density: data.totals.modules ? Math.round((data.totals.test_files / data.totals.modules) * 100) / 100 : 0,
    first_week: weeks[0] ? weeks[0][0] : null,
    weeks: weeks.length,
    peak: peak ? { week: peak[0], commits: peak[1] } : null,
    status: Object.entries(status).sort((a, b) => b[1] - a[1]).map(([s, c]) => ({ status: s, count: c })),
  };
}
