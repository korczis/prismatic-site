#!/usr/bin/env node
// Derives every page and machine file of the site from data/platform.json (scripts/mine.mjs) and
// the hand-written words in data/*.toml. Nothing it writes is edited by hand:
//   content/**/*.md          one page per application, domain, decision, pillar, rule, workflow,
//                            plus the section indexes (front matter only; templates render data)
//   static/data/*.json       the views the visuals read (graph with its build-time layout,
//                            activity, decisions)
//   static/search.json       the command palette's index: every page, its kind and its words
//   static/site.json         the site as data: the platform facts and every page's address
//   static/llms.txt          the site for language models, and llms-full.txt with every page's text
// Pages without a hand-written body are wiped and rewritten, so a removed application or decision
// leaves no orphan page behind.
//
// usage: node scripts/derive.mjs [--check]
//   --check  exit 1 when any derived file differs from what data/ gives (nothing written)
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliArgs } from './lib/cli.mjs';
import { parse as parseToml } from 'smol-toml';
import { contract, markdown, visuals, vizHelp } from './lib/contract.mjs';
import { appDetail, domainDetail, landingDetail, linkify } from './lib/detail.mjs';
import { snippets } from './lib/snippets.mjs';
import { layers } from './lib/layout.mjs';
import { clip, slug } from './lib/text.mjs';

const opts = cliArgs({ '--check': true }, { derived: true });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'data/platform.json'), 'utf8'));
const BASE = 'https://korczis.github.io/prismatic-site';

const outputs = new Map();
const emit = (path, text) => outputs.set(path, text.endsWith('\n') ? text : `${text}\n`);
const toml = (v) => JSON.stringify(v);
// A page: TOML front matter (Zola) and an optional Markdown body.
function page(path, fm, body = '') {
  // The page's Open Graph image key (scripts/build-og.mjs writes static/og/<key>.png).
  const url = path.replace(/^content\//, '').replace(/(^|\/)_index\.md$/, '$1').replace(/\.md$/, '/');
  fm.extra = { og: url.replace(/\/$/, '').replace(/\//g, '--') || 'index', ...(fm.extra || {}) };
  const lines = ['+++'];
  for (const [k, v] of Object.entries(fm)) if (k !== 'extra' && v !== undefined && v !== null) lines.push(`${k} = ${toml(v)}`);
  if (fm.extra) {
    lines.push('', '[extra]');
    for (const [k, v] of Object.entries(fm.extra)) if (v !== undefined && v !== null) lines.push(`${k} = ${toml(v)}`);
  }
  lines.push('+++');
  emit(path, `${lines.join('\n')}\n${body}`);
}
const n = (x) => Number(x).toLocaleString('en-GB');
const plural = (k, one, many = `${one}s`) => `${n(k)} ${k === 1 ? one : many}`;
// A description within the length search engines show (50-160 characters).
const describe = (text, fallback) => clip(text && text.length >= 50 ? text : `${text ? `${text} ` : ''}${fallback}`, 158);
// A <title> within 60 characters before the site's suffix.
const short = (text, max = 56) => clip(text, max).replace(/\.$/, '');

const domainName = Object.fromEntries(data.domains.map((d) => [d.id, d.name]));
const adrUrl = (a) => `/adrs/${a.id}/`;
const ruleSlug = (r) => slug(r.id);
const t = data.totals;
const src = data.source;
const nodes = data.apps.map((a) => ({ id: a.name }));
const edges = data.apps.flatMap((a) => a.umbrella_deps.map((d) => ({ source: a.name, target: d })));
const lay = layers(nodes, edges);

// ---------------------------------------------------------------------------------------------
// Sections and fixed pages.
page('content/_index.md', {
  title: 'Prismatic',
  description: data.domains.length ? undefined : undefined,
  template: 'index.html',
  extra: { schema: 'WebPage', og_kicker: 'Decision-support and OSINT workspace', og_stat: `${n(t.apps)} applications · ${n(t.modules)} modules · ${n(t.adrs)} decisions` },
});
page('content/architecture.md', {
  title: 'Architecture',
  description: describe(`${plural(t.apps, 'umbrella application')} and the ${n(t.umbrella_edges)} dependencies between them, laid out in layers from the foundations up, grouped into ${data.domains.length} domains.`, ''),
  template: 'architecture.html',
  extra: { eyebrow: 'Overview', schema: 'WebPage', og_stat: `${n(t.apps)} applications · ${n(t.umbrella_edges)} dependencies · ${lay.layers} layers` },
});
page('content/activity.md', {
  title: 'Activity',
  description: describe(`${n(t.commits)} commits and ${n(t.merges)} merges over ${data.activity.weeks.length} weeks, week by week, with the kind of change each month carried, measured from the commit log.`, ''),
  template: 'activity.html',
  extra: { eyebrow: 'Overview', schema: 'WebPage', og_stat: `${n(t.commits)} commits · ${n(t.merges)} merges` },
});
page('content/about.md', {
  title: 'About this site',
  description: 'How this site is made: every fact mined from the platform repository at one commit, guarded against disclosure, generated and gated.',
  template: 'about.html',
  extra: { eyebrow: 'Site', schema: 'AboutPage' },
});

// Applications.
page('content/apps/_index.md', {
  title: 'Applications',
  description: describe(`All ${n(t.apps)} applications of the Prismatic umbrella: what each does, its domain, size, tests, dependencies and activity, measured at commit ${src.short}.`, ''),
  template: 'apps.html',
  sort_by: 'title',
  extra: { eyebrow: 'Platform', og_stat: `${n(t.apps)} applications · ${n(t.lib_lines)} lines` },
});
for (const a of data.apps) {
  const m = a.metrics;
  page(`content/apps/${a.name}.md`, {
    title: a.name,
    description: describe(a.description, `${a.name}: a ${domainName[a.domain].toLowerCase()} application of Prismatic, ${plural(m.modules, 'module')} in ${n(m.lib_lines)} lines with ${plural(m.test_files, 'test file')}.`),
    template: 'app.html',
    extra: { key: a.name, eyebrow: domainName[a.domain], schema: 'SoftwareSourceCode', og_kicker: 'Application', og_stat: `${n(m.modules)} modules · ${n(m.lib_lines)} lines · ${n(m.test_files)} test files` },
  });
}

// Domains.
page('content/domains/_index.md', {
  title: 'Domains',
  description: describe(`The ${data.domains.length} domains the ${n(t.apps)} applications fall into, from OSINT sources to the platform core, each with its applications and their measured size.`, ''),
  template: 'domains.html',
  extra: { eyebrow: 'Platform', og_stat: `${data.domains.length} domains · ${n(t.apps)} applications` },
});
for (const [i, d] of data.domains.entries()) {
  const apps = data.apps.filter((a) => a.domain === d.id);
  page(`content/domains/${d.id}.md`, {
    title: d.name,
    description: describe(d.summary, ''),
    template: 'domain.html',
    weight: i + 1,
    extra: { key: d.id, eyebrow: 'Domain', schema: 'CollectionPage', og_kicker: 'Domain', og_stat: `${plural(apps.length, 'application')} · ${n(apps.reduce((s, a) => s + a.metrics.modules, 0))} modules` },
  });
}

// Decisions.
const statusCount = data.adrs.reduce((acc, a) => ({ ...acc, [a.status]: (acc[a.status] || 0) + 1 }), {});
page('content/adrs/_index.md', {
  title: 'Architecture decisions',
  description: describe(`${n(t.adrs)} architecture decision records: ${Object.entries(statusCount).map(([s, c]) => `${c} ${s}`).join(', ')}. Each with its context, its decision and the records it relates to.`, ''),
  template: 'adrs.html',
  sort_by: 'weight',
  generate_feeds: false,
  extra: { eyebrow: 'Engineering', og_stat: `${n(t.adrs)} records` },
});
for (const a of data.adrs) {
  page(`content/adrs/${a.id}.md`, {
    title: `ADR ${a.number}: ${a.title}`,
    description: describe(a.decision || a.context, `Architecture decision record ${a.number} of Prismatic, ${a.status}${a.date ? `, ${a.date}` : ''}.`),
    template: 'adr.html',
    date: a.date || undefined,
    weight: a.number,
    extra: { key: a.id, eyebrow: `Decision · ${a.status}`, schema: 'TechArticle', seo_title: short(`ADR ${a.number}: ${a.title}`), og_kicker: 'Architecture decision', og_stat: `${a.status}${a.date ? ` · ${a.date}` : ''}` },
  });
}

// Doctrine.
page('content/doctrine/_index.md', {
  title: 'Doctrine',
  description: describe(`The ${t.pillars} pillars of the platform's engineering doctrine as its repository states them, from Three-Nested-Loops to the newest additions, each with its rules.`, ''),
  template: 'doctrine.html',
  sort_by: 'weight',
  extra: { eyebrow: 'Engineering', og_stat: `${t.pillars} pillars` },
});
for (const p of data.pillars) {
  page(`content/doctrine/${p.id}.md`, {
    title: p.expansion ? `${p.code}: ${p.expansion}` : p.code,
    description: describe(p.points[0], `${p.code}${p.expansion ? ` (${p.expansion})` : ''}: pillar ${p.order} of the ${t.pillars}-pillar engineering doctrine of Prismatic.`),
    template: 'pillar.html',
    weight: p.order,
    extra: { key: p.id, eyebrow: `Pillar ${p.order} of ${t.pillars}`, schema: 'DefinedTerm', seo_title: short(p.expansion ? `${p.code}: ${p.expansion}` : p.code), og_kicker: `Doctrine pillar ${p.order}/${t.pillars}`, og_stat: p.code },
  });
}

// Governance: the Majordomus layer's rules and workflows.
const classes = data.rules.reduce((acc, r) => ({ ...acc, [r.class || 'unclassified']: (acc[r.class || 'unclassified'] || 0) + 1 }), {});
page('content/governance/_index.md', {
  title: 'Governance',
  description: describe(`The Majordomus layer that supervises the work: ${n(t.rules)} rules (${Object.entries(classes).map(([c, k]) => `${k} ${c}`).join(', ')}) and ${t.workflows} workflows every human and AI worker follows.`, ''),
  template: 'governance.html',
  sort_by: 'title',
  extra: { eyebrow: 'Engineering', og_stat: `${n(t.rules)} rules · ${t.workflows} workflows` },
});
for (const r of data.rules) {
  page(`content/governance/rule-${ruleSlug(r)}.md`, {
    title: r.title,
    description: describe(r.description, `Rule ${r.id} of the Prismatic Majordomus layer, ${r.class || 'unclassified'}.`),
    template: 'rule.html',
    extra: { key: r.id, eyebrow: `Rule · ${r.class || 'unclassified'}`, schema: 'WebPage', seo_title: short(r.title), og_kicker: 'Governance rule', og_stat: `${r.id} · ${r.class || 'unclassified'}` },
  });
}
for (const w of data.workflows) {
  page(`content/governance/workflow-${w.id}.md`, {
    title: `Workflow: ${w.title}`,
    description: describe(w.summary, `The ${w.title.toLowerCase()} workflow of the Prismatic Majordomus layer.`),
    template: 'workflow.html',
    extra: { key: w.id, eyebrow: 'Workflow', schema: 'HowTo', og_kicker: 'Governance workflow', og_stat: w.title },
  });
}

// ---------------------------------------------------------------------------------------------
// Visual data views.
emit('static/data/graph.json', JSON.stringify({
  source: src.short,
  layers: lay.layers,
  cyclic: lay.cyclic,
  domains: data.domains.map((d) => ({ id: d.id, name: d.name, url: `/domains/${d.id}/` })),
  nodes: data.apps.map((a) => ({
    id: a.name,
    domain: a.domain,
    url: `/apps/${a.name}/`,
    lines: a.metrics.lib_lines,
    modules: a.metrics.modules,
    tests: a.metrics.test_files,
    commits: a.activity.commits,
    live_views: a.metrics.live_views,
    gen_servers: a.metrics.gen_servers,
    mix_tasks: a.metrics.mix_tasks,
    first: a.activity.first,
    last: a.activity.last,
    deps: a.umbrella_deps.length,
    dependents: a.dependents.length,
    layer: lay.positions[a.name].layer,
    order: lay.positions[a.name].order,
    width: lay.positions[a.name].width,
  })),
  edges: edges.map((e) => [e.source, e.target]),
}));
emit('static/data/activity.json', JSON.stringify({ source: src.short, ...data.activity }));
emit('static/data/adrs.json', JSON.stringify({ source: src.short, adrs: data.adrs.map((a) => ({ n: a.number, title: a.title, status: a.status, date: a.date, url: adrUrl(a), related: a.related })) }));
emit('static/data/governance.json', JSON.stringify({
  source: src.short,
  rules: data.rules.map((r) => ({ id: r.id, title: r.title, class: r.class || 'unclassified', origin: r.origin, tags: r.tags || [], url: `/governance/rule-${ruleSlug(r)}/` })),
  pillars: data.pillars.map((p) => ({ code: p.code, label: p.expansion ? `${p.code}: ${p.expansion}` : p.code, url: `/doctrine/${p.id}/` })),
  workflows: data.workflows.map((w) => ({ title: w.title, url: `/governance/workflow-${w.id}/` })),
}));
emit('static/data/languages.json', JSON.stringify({ source: src.short, languages: data.languages }));

// ---------------------------------------------------------------------------------------------
// Precomputed lists the templates render (data/views.json): Tera stays a view, never a query.
const DOMAIN_DETAIL = domainDetail(data, lay);
const APP_DETAIL = appDetail(data, lay);
const domainTotals = Object.fromEntries(data.domains.map((d) => {
  const apps = data.apps.filter((a) => a.domain === d.id);
  const sum = (k) => apps.reduce((s, a) => s + a.metrics[k], 0);
  return [d.id, { apps: apps.length, modules: sum('modules'), lines: sum('lib_lines'), tests: sum('test_files'), live_views: sum('live_views') }];
}));
const byDate = data.adrs.filter((a) => a.date).sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);
const SOURCE = data.source.public;
const appNames = data.apps.map((a) => a.name);
// description_parts: the description with every application it names as a link (linkify).
const view = (a) => ({ ...a, description_parts: linkify(a.description, appNames), size: human(a.metrics.bytes), search: `${a.name} ${a.description || ''}`.toLowerCase(), source: `${SOURCE}/tree/main/apps/${a.name}` });
const human = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);
const neighbours = (list, key) => Object.fromEntries(list.map((x, i) => [x[key], { prev: list[i - 1]?.[key] ?? null, next: list[i + 1]?.[key] ?? null }]));
emit('data/views.json', JSON.stringify({
  domain_name: domainName,
  domain_totals: domainTotals,
  top_dependents: [...data.apps].sort((a, b) => b.dependents.length - a.dependents.length || a.name.localeCompare(b.name)).slice(0, 12)
    .map((a) => ({ name: a.name, domain: a.domain, count: a.dependents.length })),
  largest: [...data.apps].sort((a, b) => b.metrics.lib_lines - a.metrics.lib_lines).slice(0, 10).map((a) => ({ name: a.name, lines: a.metrics.lib_lines })),
  recent_adrs: byDate.slice(0, 6).map((a) => a.id),
  adr: Object.fromEntries(data.adrs.map((a) => [a.id, { number: a.number, title: a.title, status: a.status, date: a.date }])),
  adr_by_number: Object.fromEntries(data.adrs.map((a) => [String(a.number), a.id])),
  app_adrs: Object.fromEntries(data.apps.map((a) => [a.name, data.adrs.filter((d) => d.apps.includes(a.name)).map((d) => d.id)])),
  adr_nav: neighbours(data.adrs, 'id'),
  pillar_nav: neighbours(data.pillars, 'id'),
  status_count: statusCount,
  rule_classes: classes,
  rule_origins: data.rules.reduce((acc, r) => ({ ...acc, [r.origin]: (acc[r.origin] || 0) + 1 }), {}),
  rule_slug: Object.fromEntries(data.rules.map((r) => [r.id, ruleSlug(r)])),
  // Lookups by key and pre-filtered lists: Tera 2 has no filter, slice or concat.
  apps: Object.fromEntries(data.apps.map((a) => [a.name, view(a)])),
  apps_list: data.apps.map(view),
  apps_by_domain: Object.fromEntries(data.domains.map((d) => [d.id, data.apps.filter((a) => a.domain === d.id).map(view)])),
  domains: Object.fromEntries(data.domains.map((d) => [d.id, { ...d, summary_parts: linkify(d.summary, appNames) }])),
  adrs: Object.fromEntries(data.adrs.map((a) => [a.id, { ...a, source: `${SOURCE}/blob/main/${a.path}` }])),
  recent: byDate.slice(0, 5),
  pillars: Object.fromEntries(data.pillars.map((p) => [p.id, { ...p, label: p.expansion ? `${p.code}: ${p.expansion}` : p.code }])),
  rules: Object.fromEntries(data.rules.map((r) => [r.id, r])),
  rules_by_origin: Object.fromEntries(Object.keys(data.rules.reduce((acc, r) => ({ ...acc, [r.origin]: 1 }), {})).map((o) => [o, data.rules.filter((r) => r.origin === o)])),
  workflows: Object.fromEntries(data.workflows.map((w) => [w.id, w])),
  blocking: data.rules.filter((r) => r.class === 'blocking').length,
  // The detail model of every domain and application page (scripts/lib/detail.mjs).
  domain_detail: DOMAIN_DETAIL,
  landing: landingDetail(data, DOMAIN_DETAIL, lay),
  app_detail: APP_DETAIL,
  // Usage examples of every application (scripts/lib/snippets.mjs), highlighted at build time.
  snippets: Object.fromEntries(data.apps.map((a) => [a.name, snippets(a, { base: BASE, consumers: a.dependents })])),
  label: Object.fromEntries([...new Set([...data.adrs.map((a) => a.status), ...data.rules.map((r) => r.class || 'unclassified'), 'unclassified'])].map((k) => [k, k.charAt(0).toUpperCase() + k.slice(1)])),
}, null, 1));

// ---------------------------------------------------------------------------------------------
// The palette's index, the site as data, and llms.txt.
const entries = [
  { title: 'Home', url: '/', kind: 'Page', text: 'Overview of the platform' },
  { title: 'Architecture', url: '/architecture/', kind: 'Page', text: 'The dependency graph of every application' },
  { title: 'Activity', url: '/activity/', kind: 'Page', text: 'Commits and merges week by week' },
  { title: 'Applications', url: '/apps/', kind: 'Index', text: `All ${t.apps} applications` },
  { title: 'Domains', url: '/domains/', kind: 'Index', text: `${data.domains.length} domains` },
  { title: 'Architecture decisions', url: '/adrs/', kind: 'Index', text: `${t.adrs} decision records` },
  { title: 'Doctrine', url: '/doctrine/', kind: 'Index', text: `${t.pillars} pillars` },
  { title: 'Governance', url: '/governance/', kind: 'Index', text: `${t.rules} rules, ${t.workflows} workflows` },
  { title: 'About this site', url: '/about/', kind: 'Page', text: 'How every fact here is mined, guarded and gated' },
  ...data.apps.map((a) => ({ title: a.name, url: `/apps/${a.name}/`, kind: 'Application', text: a.description || domainName[a.domain] })),
  ...data.domains.map((d) => ({ title: d.name, url: `/domains/${d.id}/`, kind: 'Domain', text: d.summary })),
  ...data.adrs.map((a) => ({ title: `ADR ${a.number}: ${a.title}`, url: adrUrl(a), kind: 'Decision', text: `${a.status}${a.date ? `, ${a.date}` : ''}` })),
  ...data.pillars.map((p) => ({ title: `${p.code}${p.expansion ? `: ${p.expansion}` : ''}`, url: `/doctrine/${p.id}/`, kind: 'Pillar', text: p.points[0] || `Pillar ${p.order}` })),
  ...data.rules.map((r) => ({ title: r.title, url: `/governance/rule-${ruleSlug(r)}/`, kind: 'Rule', text: r.id })),
  ...data.workflows.map((w) => ({ title: `Workflow: ${w.title}`, url: `/governance/workflow-${w.id}/`, kind: 'Workflow', text: w.summary || '' })),
].map((e) => ({ ...e, text: clip(e.text || '', 140) }));
emit('static/search.json', JSON.stringify(entries));

// ---------------------------------------------------------------------------------------------
// The page contract of every page (scripts/lib/contract.mjs): what it is, why it matters, what it
// teaches, how to explore it, what it connects; with its Markdown for language models, its preview
// card, and the JSON of every application and domain for agents.
const TERMS = parseToml(readFileSync(join(ROOT, 'data/terms.toml'), 'utf8')).term;
const TEMPLATES = join(ROOT, 'templates');
const pageVisuals = Object.fromEntries(readdirSync(TEMPLATES).filter((f) => f.endsWith('.html')).map((f) => [f.replace(/\.html$/, ''), visuals(readFileSync(join(TEMPLATES, f), 'utf8'))]));
const VIZ_DIR = join(ROOT, 'static/js/viz');
const help = Object.fromEntries(readdirSync(VIZ_DIR).filter((f) => f.endsWith('.js')).map((f) => [f.replace(/\.js$/, ''), vizHelp(readFileSync(join(VIZ_DIR, f), 'utf8'))]));
const vizId = (tpl, kind) => (pageVisuals[tpl] || []).find((v) => v.kind === kind)?.id || null;
const CONTRACT = contract({
  data, domainDetail: DOMAIN_DETAIL, appDetail: APP_DETAIL, entries, terms: TERMS, pageVisuals, help,
  architectureViz: vizId('architecture', 'graph'),
  landingViz: Object.fromEntries((pageVisuals.index || []).map((v) => [v.id, v.kind])),
});
const mdPath = (url) => `md${url === '/' ? '/index' : url.replace(/\/$/, '')}.md`;
for (const [url, c] of Object.entries(CONTRACT)) {
  c.md = `/${mdPath(url)}`;
  c.json = c.kind === 'app' ? `/data/apps/${c.title}.json` : c.kind === 'domain' ? `/data/domains/${url.split('/')[2]}.json` : null;
  c.source = src.short;
  emit(`static/${mdPath(url)}`, markdown(url, c, BASE, src.short));
}
emit('data/contract.json', JSON.stringify(CONTRACT, null, 1));
const ogKey = (url) => url.replace(/^\/|\/$/g, '').replace(/\//g, '--') || 'index';
emit('static/data/previews.json', JSON.stringify(Object.fromEntries(Object.entries(CONTRACT).map(([url, c]) => [url, { title: c.title, kind: c.kind, text: clip(c.what, 220), og: `/og/${ogKey(url)}.png` }]))));
for (const a of data.apps) {
  emit(`static/data/apps/${a.name}.json`, JSON.stringify({ $comment: `Application ${a.name} of Prismatic, mined at commit ${src.short}.`, page: `${BASE}/apps/${a.name}/`, markdown: `${BASE}/${mdPath(`/apps/${a.name}/`)}`, ...a, domain_name: domainName[a.domain], detail: APP_DETAIL[a.name], contract: { what: CONTRACT[`/apps/${a.name}/`].what, why: CONTRACT[`/apps/${a.name}/`].why } }, null, 1));
}
for (const d of data.domains) {
  emit(`static/data/domains/${d.id}.json`, JSON.stringify({ $comment: `Domain ${d.id} of Prismatic, mined at commit ${src.short}.`, page: `${BASE}/domains/${d.id}/`, markdown: `${BASE}/${mdPath(`/domains/${d.id}/`)}`, ...d, detail: DOMAIN_DETAIL[d.id] }, null, 1));
}
emit('static/site.json', JSON.stringify({
  $comment: 'The site as data: every fact the pages show, mined from the platform repository at one commit (scripts/mine.mjs), and every page with its address.',
  site: BASE,
  ...data,
  pages: entries.map((e) => ({ ...e, url: `${BASE}${e.url}` })),
}, null, 1));

const llms = [
  '# Prismatic',
  '',
  `> ${clip('Prismatic is a decision-support and OSINT workspace for due diligence, investigation and M&A analysis: an Elixir/Phoenix umbrella of applications, governed by a written engineering doctrine and supervised by Majordomus. This site is generated from the platform\'s private repository; every number is measured at one commit.', 400)}`,
  '',
  `Source commit: ${src.short} (${src.date.slice(0, 10)}). ${n(t.apps)} applications, ${n(t.modules)} modules, ${n(t.lib_lines)} lines of library code, ${n(t.test_files)} test files, ${n(t.adrs)} architecture decisions, ${t.pillars} doctrine pillars, ${n(t.rules)} governance rules.`,
  '',
  '## Pages',
  '',
  ...entries.slice(0, 9).map((e) => `- [${e.title}](${BASE}${e.url}): ${e.text}`),
  '',
  '## Domains',
  '',
  ...data.domains.map((d) => `- [${d.name}](${BASE}/domains/${d.id}/) ([Markdown](${BASE}/${mdPath(`/domains/${d.id}/`)}), [JSON](${BASE}/data/domains/${d.id}.json)): ${d.summary}`),
  '',
  '## Applications',
  '',
  ...data.apps.map((a) => `- [${a.name}](${BASE}/apps/${a.name}/) ([Markdown](${BASE}/${mdPath(`/apps/${a.name}/`)}), [JSON](${BASE}/data/apps/${a.name}.json)): ${clip(CONTRACT[`/apps/${a.name}/`].what, 160)}`),
  '',
  '## Architecture decisions',
  '',
  ...data.adrs.map((a) => `- [ADR ${a.number}: ${a.title}](${BASE}${adrUrl(a)}) ([Markdown](${BASE}/${mdPath(adrUrl(a))})): ${a.status}${a.date ? `, ${a.date}` : ''}`),
  '',
  '## Doctrine',
  '',
  ...data.pillars.map((p) => `- [${p.code}${p.expansion ? `: ${p.expansion}` : ''}](${BASE}/doctrine/${p.id}/) ([Markdown](${BASE}/${mdPath(`/doctrine/${p.id}/`)}))`),
  '',
  '## Governance',
  '',
  ...data.rules.map((r) => `- [${r.title}](${BASE}/governance/rule-${ruleSlug(r)}/) ([Markdown](${BASE}/${mdPath(`/governance/rule-${ruleSlug(r)}/`)})): ${r.id}, ${r.class || 'unclassified'}`),
  ...data.workflows.map((w) => `- [Workflow: ${w.title}](${BASE}/governance/workflow-${w.id}/) ([Markdown](${BASE}/${mdPath(`/governance/workflow-${w.id}/`)}))`),
  '',
  '## Machine-readable',
  '',
  `- Every page as Markdown: ${BASE}/md/<address>.md (the home page is ${BASE}/md/index.md); every page carries a "Copy as Markdown" button`,
  `- Every application and domain as JSON: ${BASE}/data/apps/<name>.json and ${BASE}/data/domains/<id>.json`,
  `- [site.json](${BASE}/site.json): every fact on the site and every page`,
  `- [llms-full.txt](${BASE}/llms-full.txt): every page as text`,
  `- [Decisions feed](${BASE}/atom.xml): architecture decisions, newest first`,
  `- [Sitemap](${BASE}/sitemap.xml)`,
];
emit('static/llms.txt', llms.join('\n'));
const full = [
  ...llms,
  '',
  '## Domains',
  '',
  ...data.domains.flatMap((d) => [`### ${d.name}`, '', CONTRACT[`/domains/${d.id}/`].what, '', CONTRACT[`/domains/${d.id}/`].why, '', `${BASE}/domains/${d.id}/`, '']),
  '## Application pages',
  '',
  ...data.apps.flatMap((a) => [`### ${a.name}`, '', `${a.description || 'No English description in the repository.'}`, '', `Domain: ${domainName[a.domain]}. ${n(a.metrics.modules)} modules, ${n(a.metrics.lib_lines)} lines, ${n(a.metrics.test_files)} test files. Depends on: ${a.umbrella_deps.join(', ') || 'no other application'}. Used by: ${a.dependents.join(', ') || 'no other application'}. ${BASE}/apps/${a.name}/`, '']),
  '## Architecture decisions',
  '',
  ...data.adrs.flatMap((a) => [`### ADR ${a.number}: ${a.title} (${a.status}${a.date ? `, ${a.date}` : ''})`, '', ...(a.context ? [`Context: ${a.context}`, ''] : []), ...(a.decision ? [`Decision: ${a.decision}`, ''] : []), `${BASE}${adrUrl(a)}`, '']),
  '## Doctrine',
  '',
  ...data.pillars.flatMap((p) => [`### ${p.code}${p.expansion ? `: ${p.expansion}` : ''}`, '', ...p.points.map((x) => `- ${x}`), '', `${BASE}/doctrine/${p.id}/`, '']),
  '## Governance rules',
  '',
  ...data.rules.flatMap((r) => [`- ${r.id} (${r.class || 'unclassified'}): ${r.title}. ${r.description || ''} ${BASE}/governance/rule-${ruleSlug(r)}/`]),
];
emit('static/llms-full.txt', full.join('\n'));

// ---------------------------------------------------------------------------------------------
// Write, or compare (--check). Generated directories are owned whole: a file in them that this
// run did not produce is stale and goes.
const OWNED = ['content/apps', 'content/domains', 'content/adrs', 'content/doctrine', 'content/governance', 'static/data', 'static/md'];
const walk = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])) : []);
const stale = OWNED.flatMap((d) => walk(join(ROOT, d))).map((f) => relative(ROOT, f)).filter((f) => !outputs.has(f));
const changed = [...outputs].filter(([path, text]) => !existsSync(join(ROOT, path)) || readFileSync(join(ROOT, path), 'utf8') !== text).map(([p]) => p);
if (opts.check) {
  if (changed.length || stale.length) {
    for (const p of changed.slice(0, 20)) console.error(`✗ derive: ${p} is not what data/ gives`);
    for (const p of stale.slice(0, 20)) console.error(`✗ derive: ${p} is no longer derived`);
    process.exit(1);
  }
  console.log(`derive: ${outputs.size} derived files current`);
  process.exit(0);
}
for (const p of stale) rmSync(join(ROOT, p));
for (const p of changed) {
  mkdirSync(dirname(join(ROOT, p)), { recursive: true });
  writeFileSync(join(ROOT, p), outputs.get(p));
}
console.log(`derive: ${outputs.size} files (${changed.length} written, ${stale.length} removed); layout ${lay.layers} layers${lay.cyclic.length ? `, ${lay.cyclic.length} cyclic edge(s) ignored` : ''}`);
