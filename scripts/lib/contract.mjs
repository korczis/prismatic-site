// The page contract (rule project.every-page-teaches): every page of the site, whatever its kind,
// carries five derived blocks, generated here from the mined facts, the detail model
// (scripts/lib/detail.mjs), the glossary (data/terms.toml) and the visuals its template draws:
//   what       what the page is about, in a sentence or two of measured facts
//   why        why it matters: what depends on it, what it decides, what it changes
//   learn      the concepts the page uses, each linked to where it is shown, and how to read the
//              page's charts (from each renderer's own header comment)
//   explore    the interactive ways into it: views of the site's visuals already set to it
//   connected  the pages it links to and the pages that link to it (checked against the built site)
// scripts/derive.mjs writes the result into data/views.json (contract, by page address), the
// Markdown for language models (static/md/) and the preview cards (static/data/previews.json).
// Pure functions: no file is read here.

const n = (x) => Number(x).toLocaleString('en-GB');
const plural = (k, one, many = `${one}s`) => `${n(k)} ${k === 1 ? one : many}`;
const pct = (x) => `${x} %`;

// The page kind of a search entry (scripts/derive.mjs entries), which names its template.
export function pageKind(entry) {
  const fixed = { '/': 'landing', '/architecture/': 'architecture', '/activity/': 'activity', '/about/': 'about', '/apps/': 'apps', '/domains/': 'domains', '/adrs/': 'adrs', '/doctrine/': 'doctrine', '/governance/': 'governance' };
  if (fixed[entry.url]) return fixed[entry.url];
  return { Application: 'app', Domain: 'domain', Decision: 'adr', Pillar: 'pillar', Rule: 'rule', Workflow: 'workflow' }[entry.kind] || null;
}
export const template = (kind) => (kind === 'landing' ? 'index' : kind);

// The visuals a template draws: [{ id, kind }] from its <viz id="…" kind="…"> tags.
export function visuals(source) {
  return [...source.matchAll(/<viz\b[^>]*?\bid=("([^"]+)"|\{[^}]*\})[^>]*?\bkind="([^"]+)"/g)].map((m) => ({ id: m[2] || null, kind: m[3] }));
}

// A renderer's explanation: the leading comment of static/js/viz/<kind>.js, as one paragraph.
export function vizHelp(source) {
  const out = [];
  for (const line of source.split('\n')) {
    const m = line.match(/^\/\/ ?(.*)$/);
    if (!m) break;
    out.push(m[1]);
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

export function contract({ data, domainDetail, appDetail, entries, terms, pageVisuals, help, landingViz = {}, architectureViz = null }) {
  const t = data.totals;
  const domainName = Object.fromEntries(data.domains.map((d) => [d.id, d.name]));
  const app = Object.fromEntries(data.apps.map((a) => [a.name, a]));
  const adrByNumber = Object.fromEntries(data.adrs.map((a) => [a.number, a]));
  const ruleUrl = (r) => entries.find((e) => e.kind === 'Rule' && e.text === r.id)?.url;
  const L = (label, href) => ({ label, href });
  const appL = (name) => L(name, `/apps/${name}/`);
  const domL = (id) => L(domainName[id], `/domains/${id}/`);
  const adrL = (a) => L(`ADR ${a.number}: ${a.title}`, `/adrs/${a.id}/`);
  const statusCount = data.adrs.reduce((acc, a) => ({ ...acc, [a.status]: (acc[a.status] || 0) + 1 }), {});
  const blocking = data.rules.filter((r) => r.class === 'blocking').length;
  const learnFor = (kind) => terms.filter((x) => x.kinds.includes(kind)).map((x) => ({ title: x.title, text: x.text, href: x.href }));
  const indexes = [L('Architecture', '/architecture/'), L('Applications', '/apps/'), L('Domains', '/domains/'), L('Decisions', '/adrs/'), L('Doctrine', '/doctrine/'), L('Governance', '/governance/'), L('Activity', '/activity/')];
  const archGraph = architectureViz ? (q) => L(`The architecture graph, ${q.label}`, `/architecture/?${architectureViz}.${q.key}=${encodeURIComponent(q.value)}`) : () => null;
  const landing = (id, key, value, label) => (landingViz[id] ? L(label, `/?${id}.${key}=${encodeURIComponent(value)}`) : null);

  const out = {};
  for (const e of entries) {
    const kind = pageKind(e);
    if (!kind) continue;
    let what = '';
    let why = '';
    let explore = [];
    let to = [];
    let from = [];
    if (kind === 'app') {
      const a = app[e.title];
      const x = appDetail[a.name];
      what = `${a.name} is one of ${plural(x.of.domain, 'application')} in ${domainName[a.domain]}, with ${plural(a.metrics.modules, 'module')} in ${n(a.metrics.lib_lines)} lines and ${plural(a.metrics.test_files, 'test file')}. By lines it ranks ${x.rank.lines.platform} of ${x.of.platform} on the platform.`;
      why = a.dependents.length
        ? `A change here reaches ${plural(x.reach.up, 'application')} that depend on it, ${a.dependents.length} of them directly; ${x.reach.down ? `it relies on ${plural(x.reach.down, 'other')} in turn.` : 'it relies on no other application: it is a foundation.'}`
        : `Nothing else depends on it, so it can change without breaking another application; it builds on ${plural(x.reach.down, 'other application')}.`;
      explore = [archGraph({ key: 'focus', value: a.name, label: 'centred on it' }), landing('size', 'root', a.domain, `The platform treemap, inside ${domainName[a.domain]}`)];
      to = [domL(a.domain), ...a.umbrella_deps.map(appL), ...data.adrs.filter((d) => d.apps.includes(a.name)).map(adrL)];
      from = [domL(a.domain), L('Applications', '/apps/'), ...a.dependents.map(appL), ...x.peers.map(appL), ...data.adrs.filter((d) => d.apps.includes(a.name)).map(adrL)];
    } else if (kind === 'domain') {
      const d = data.domains.find((y) => `/domains/${y.id}/` === e.url);
      const x = domainDetail[d.id];
      const apps = data.apps.filter((a) => a.domain === d.id);
      what = `${d.name}: ${d.summary} It holds ${plural(apps.length, 'application')}, ${pct(x.share.lines)} of the platform's library lines, and ranks ${x.rank.lines} of ${x.of} domains by size.`;
      why = `${plural(x.edges.in, 'dependency', 'dependencies')} from other domains rely on its applications and it relies on ${plural(x.edges.out, 'dependency', 'dependencies')} elsewhere; ${plural(x.adrs.length, 'decision record')} name its applications.`;
      explore = [archGraph({ key: 'domain', value: d.id, label: 'showing only this domain' }), landing('size', 'root', d.id, 'The platform treemap, zoomed into it'), landing('coupling', 'focus', d.id, 'The domain map, centred on it')];
      to = [...apps.map((a) => appL(a.name)), ...x.coupled.map((c) => domL(c.id))];
      from = [L('Domains', '/domains/'), ...apps.map((a) => appL(a.name)), ...x.coupled.map((c) => domL(c.id))];
    } else if (kind === 'adr') {
      const a = data.adrs.find((y) => `/adrs/${y.id}/` === e.url);
      const citedBy = data.adrs.filter((y) => y.related.includes(a.number));
      what = `Architecture decision record ${a.number}, ${a.status}${a.date ? `, dated ${a.date}` : ''}: ${a.title}.`;
      why = `${a.apps.length ? `It names ${plural(a.apps.length, 'application')}, so it bears on how ${a.apps.length === 1 ? 'that one is' : 'they are'} built. ` : ''}${citedBy.length ? `${plural(citedBy.length, 'later record')} cite${citedBy.length === 1 ? 's' : ''} it.` : 'No other record cites it yet.'}`;
      to = [...a.related.map((k) => adrByNumber[k]).filter(Boolean).map(adrL), ...a.apps.map(appL)];
      from = [L('Architecture decisions', '/adrs/'), ...citedBy.map(adrL), ...a.apps.map(appL)];
    } else if (kind === 'pillar') {
      const p = data.pillars.find((y) => `/doctrine/${y.id}/` === e.url);
      const i = data.pillars.indexOf(p);
      what = `${p.code}${p.expansion ? ` (${p.expansion})` : ''} is pillar ${p.order} of the ${t.pillars} in the platform's engineering doctrine${p.points.length ? `, described in ${plural(p.points.length, 'point')}` : ''}.`;
      why = `Every change to the platform is meant to answer to the doctrine; this pillar is one of the ${t.pillars} principles the repository's contract names.`;
      const near = [data.pillars[i - 1], data.pillars[i + 1]].filter(Boolean).map((y) => L(`${y.code}${y.expansion ? `: ${y.expansion}` : ''}`, `/doctrine/${y.id}/`));
      to = near;
      from = [L('Doctrine', '/doctrine/'), ...near];
    } else if (kind === 'rule') {
      const r = data.rules.find((y) => ruleUrl(y) === e.url);
      const same = data.rules.filter((y) => y !== r && y.origin === r.origin).length;
      const cls = r.class || 'unclassified';
      what = `${r.id}, version ${r.version}: ${/^[aeiou]/.test(cls) ? 'an' : 'a'} ${cls} rule from ${r.origin}. ${r.description || `${r.title}.`}`;
      why = r.class === 'blocking' ? `It is one of ${blocking} blocking rules: work that breaks it stops until it holds again.` : `It is not blocking: it guides the work and is enforced by review, beside ${blocking} blocking rules.`;
      explore = [landing('rules', 'origin', r.origin, `The governance map, opened at ${r.origin}`)];
      to = [L('Governance', '/governance/')];
      from = [L('Governance', '/governance/')];
      if (same) what += ` ${plural(same, 'other rule')} come${same === 1 ? 's' : ''} from the same origin.`;
    } else if (kind === 'workflow') {
      const w = data.workflows.find((y) => `/governance/workflow-${y.id}/` === e.url);
      what = `The ${w.title.toLowerCase()} workflow of the platform's Majordomus layer.${w.summary ? ` ${w.summary}` : ''}`;
      why = `Every worker on the platform, human or AI, follows the ${t.workflows} workflows; this one is among them.`;
      const others = data.workflows.filter((y) => y !== w).map((y) => L(`Workflow: ${y.title}`, `/governance/workflow-${y.id}/`));
      to = [L('Governance', '/governance/'), ...others];
      from = [L('Governance', '/governance/'), ...others];
    } else {
      // The landing, the overview pages and the section indexes.
      const counts = { apps: plural(t.apps, 'application'), domains: plural(data.domains.length, 'domain'), adrs: plural(t.adrs, 'decision record'), doctrine: plural(t.pillars, 'doctrine pillar'), governance: `${plural(t.rules, 'rule')} and ${plural(t.workflows, 'workflow')}` };
      const text = {
        landing: [`Prismatic is one Elixir umbrella of ${counts.apps} in ${counts.domains}: ${n(t.modules)} modules in ${n(t.lib_lines)} lines, ${n(t.test_files)} test files and ${n(t.commits)} commits, governed by ${counts.doctrine}, ${counts.adrs} and ${counts.governance}.`, `This site lets anyone check that from the platform's own public repository: every number is measured at one commit, and every name leads to its page.`],
        architecture: [`The dependency graph of all ${counts.apps}: ${n(t.umbrella_edges)} dependencies, laid out in layers from the foundations up.`, 'It shows what a change to one application can reach, and which applications everything else stands on.'],
        activity: [`${n(t.commits)} commits and ${n(t.merges)} merges, week by week and by kind of change.`, 'It shows how the platform has been built over time: where the work went and what kind of work it was.'],
        about: ['How this site is made: mined, guarded, derived, gated and published.', 'It is the reason the numbers here can be trusted: each step is a script, and each gate refuses a page that breaks a rule.'],
        apps: [`All ${counts.apps} of the umbrella in one searchable, sortable table.`, 'One place to compare every application by size, tests, dependencies and activity.'],
        domains: [`The ${counts.domains} the applications fall into, each with its applications and their measured size.`, 'Domains turn a hundred applications into a handful of purposes you can reason about.'],
        adrs: [`${counts.adrs}: ${Object.entries(statusCount).map(([s, c]) => `${c} ${s}`).join(', ')}.`, 'Decisions explain why the platform is built the way it is, in the words of the people who decided.'],
        doctrine: [`The ${counts.doctrine} of the platform's engineering doctrine, quoted from its sources.`, 'The doctrine is the standard every change is meant to meet.'],
        governance: [`The Majordomus layer: ${counts.governance}, ${blocking} rules blocking.`, 'It keeps every worker, human or AI, inside the same rules, and records what they decided.'],
      }[kind];
      what = text[0];
      why = text[1];
      if (kind === 'landing') to = indexes;
      else to = indexes.filter((x) => x.href !== e.url);
      from = kind === 'landing' ? indexes : [L('Home', '/')];
    }
    const charts = (pageVisuals[template(kind)] || []).map((v) => ({ kind: v.kind, help: help[v.kind] || '' }));
    const dedupe = (list) => [...new Map(list.filter(Boolean).filter((x) => x.href !== e.url).map((x) => [x.href, x])).values()];
    out[e.url] = { kind, title: e.title, what, why, learn: learnFor(kind), charts: [...new Map(charts.map((c) => [c.kind, c])).values()], explore: dedupe(explore), out: dedupe(to).slice(0, 24), in: dedupe(from).slice(0, 24), counts: { out: dedupe(to).length, in: dedupe(from).length } };
  }
  return out;
}

// A page as Markdown for language models: what, why, the concepts, and the links, all absolute.
export function markdown(url, c, base, source) {
  const abs = (href) => `${base}${href}`;
  const lines = [`# ${c.title}`, '', `> ${c.what}`, '', `Source: ${abs(url)} (facts mined at commit ${source}).`, '', '## Why it matters', '', c.why, ''];
  if (c.learn.length) lines.push('## Concepts', '', ...c.learn.map((x) => `- **${x.title}** (${abs(x.href)}): ${x.text}`), '');
  if (c.charts.length) lines.push('## Visuals on the page', '', ...c.charts.map((x) => `- ${x.kind}: ${x.help}`), '');
  if (c.out.length) lines.push('## Links from this page', '', ...c.out.map((x) => `- [${x.label}](${abs(x.href)})`), '');
  if (c.in.length) lines.push('## Pages that link here', '', ...c.in.map((x) => `- [${x.label}](${abs(x.href)})`), '');
  return lines.join('\n');
}
