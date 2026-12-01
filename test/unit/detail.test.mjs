// The detail model (scripts/lib/detail.mjs) on a small platform, and the detail gate
// (scripts/check-detail.mjs) against pages built to fail it: a gate that cannot fail proves nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appDetail, closure, coupling, domainDetail, jaccard, landingDetail, linkify, months, ranks } from '../../scripts/lib/detail.mjs';
import { contract, markdown, pageKind, template, visuals, vizHelp } from '../../scripts/lib/contract.mjs';
import { highlight, snippets } from '../../scripts/lib/snippets.mjs';
import { layers } from '../../scripts/lib/layout.mjs';
import { ROOT, run, siteCopy, write } from '../helpers/sandbox.mjs';

const app = (name, domain, deps, dependents, metrics = {}, activity = {}) => ({
  name, domain, description: null, umbrella_deps: deps, dependents, external_deps: 1,
  metrics: { lib_files: 2, lib_lines: 100, modules: 4, live_views: 0, gen_servers: 1, test_files: 2, mix_tasks: 0, bytes: 1024, ...metrics },
  activity: { commits: 10, first: '2026-01-01', last: '2026-03-01', ...activity },
});
const PLATFORM = {
  totals: { apps: 4, lib_lines: 1000, modules: 16, test_files: 8, commits: 40 },
  domains: [
    { id: 'core', name: 'Core', summary: 'The base that core_kit and core_db make.' },
    { id: 'web', name: 'Web', summary: 'Pages.' },
    { id: 'empty', name: 'Empty', summary: 'Nothing yet.' },
  ],
  apps: [
    app('core_kit', 'core', [], ['core_db', 'web_ui', 'web_api'], { lib_lines: 400 }, { commits: 15 }),
    app('core_db', 'core', ['core_kit'], ['web_ui'], { lib_lines: 300 }),
    app('web_ui', 'web', ['core_kit', 'core_db'], [], { lib_lines: 200 }, { first: null, last: null, commits: 0 }),
    app('web_api', 'web', ['core_kit'], [], { lib_lines: 100, modules: 0 }),
  ],
  adrs: [
    { id: 'adr-1', number: 1, title: 'Split the kit', status: 'accepted', apps: ['core_kit'] },
    { id: 'adr-2', number: 2, title: 'Pages', status: 'proposed', apps: ['web_ui', 'core_db'] },
  ],
};
const layout = () => layers(PLATFORM.apps.map((a) => ({ id: a.name })), PLATFORM.apps.flatMap((a) => a.umbrella_deps.map((d) => ({ source: a.name, target: d }))));

test('detail helpers: months, closure, jaccard, ranks with ties, linkify', () => {
  assert.equal(months(null, '2026-01-01'), 0);
  assert.equal(months('2026-01-01', '2026-01-02'), 1);
  assert.equal(months('2026-01-01', '2026-07-01'), 6);
  const next = { a: ['b'], b: ['c', 'a'], c: [] };
  assert.deepEqual(closure('a', (x) => next[x]), ['b', 'c']);
  assert.deepEqual(closure('z', () => undefined), []);
  assert.deepEqual(jaccard(['a', 'b', 'c'], ['b', 'c', 'd']), { shared: ['b', 'c'], score: 0.5 });
  assert.equal(jaccard([], []).score, 0);
  assert.deepEqual(ranks([{ k: 'x', v: 5 }, { k: 'y', v: 9 }, { k: 'z', v: 5 }], (o) => o.k, (o) => o.v), { y: 1, x: 2, z: 2 });
  assert.deepEqual(linkify('', ['a']), []);
  assert.deepEqual(linkify('plain', []), [{ text: 'plain' }]);
  assert.deepEqual(linkify('core_kit and core_kit_x use core_kit_x_y.', ['core_kit', 'core_kit_x']), [{ app: 'core_kit' }, { text: ' and ' }, { app: 'core_kit_x' }, { text: ' use core_kit_x_y.' }]);
});

test('domainDetail: shares, ranks, coupling, structure, decisions, neighbours', () => {
  const lay = layout();
  assert.deepEqual(coupling(PLATFORM).web.core.length, 3);
  const d = domainDetail(PLATFORM, lay);
  assert.equal(d.core.share.lines, 70);
  assert.equal(d.core.rank.lines, 1);
  assert.equal(d.web.rank.lines, 2);
  assert.equal(d.empty.rank.lines, 3);
  assert.deepEqual(d.core.used_by, [{ id: 'web', name: 'Web', edges: 3, apps: ['web_api', 'web_ui'] }]);
  assert.deepEqual(d.web.depends_on, [{ id: 'core', name: 'Core', edges: 3, apps: ['core_db', 'core_kit'] }]);
  assert.deepEqual(d.core.edges, { inside: 1, out: 0, in: 3 });
  assert.deepEqual(d.core.coupled, [{ id: 'web', name: 'Web', edges: 3 }]);
  assert.deepEqual(d.core.foundations, ['core_kit']);
  assert.deepEqual(d.web.unused, ['web_api', 'web_ui']);
  assert.equal(d.core.hubs[0].name, 'core_kit');
  assert.deepEqual(d.core.adrs.map((r) => [r.number, r.apps]), [[2, ['core_db']], [1, ['core_kit']]]);
  assert.equal(d.web.first, '2026-01-01');
  assert.equal(d.empty.first, null);
  assert.equal(d.empty.layers, null);
  assert.equal(d.empty.lines_per_module, 0);
  assert.equal(d.core.prev, null);
  assert.equal(d.core.next, 'web');
  assert.equal(d.empty.next, null);
});

test('appDetail: ranks, reach, grouping, similarity, peers, neighbours', () => {
  const a = appDetail(PLATFORM, layout());
  assert.deepEqual(a.core_kit.rank.lines, { platform: 1, domain: 1 });
  assert.deepEqual(a.core_kit.reach, { down: 0, up: 3 });
  assert.deepEqual(a.web_ui.reach, { down: 2, up: 0 });
  assert.equal(a.core_db.share_of_domain, 42.9);
  assert.deepEqual(a.web_ui.depends_on, [{ id: 'core', name: 'Core', apps: ['core_db', 'core_kit'] }]);
  assert.deepEqual(a.core_kit.used_by.map((g) => g.id), ['core', 'web']);
  assert.deepEqual(a.core_db.used_by.map((g) => g.id), ['web']);
  assert.deepEqual(a.web_ui.similar, []);
  assert.equal(a.web_api.lines_per_module, 0);
  assert.equal(a.web_ui.months, 0);
  assert.equal(a.web_ui.commits_per_month, 0);
  assert.deepEqual(a.core_kit.peers, ['core_db']);
  assert.equal(a.web_ui.prev, null);
  assert.equal(a.web_ui.next, 'web_api');
  const wide = { ...PLATFORM, apps: [...PLATFORM.apps, app('web_x', 'web', ['core_kit', 'core_db'], [])] };
  const lay = layers(wide.apps.map((x) => ({ id: x.name })), wide.apps.flatMap((x) => x.umbrella_deps.map((d) => ({ source: x.name, target: d }))));
  assert.deepEqual(appDetail(wide, lay).web_ui.similar, [{ name: 'web_x', domain: 'web', shared: ['core_db', 'core_kit'], score: 100 }]);
});


test('linkify leaves names inside paths, hosts and file names alone', () => {
  assert.deepEqual(linkify('cd prismatic-platform; see /prismatic-site/ and prismatic.md, but prismatic.', ['prismatic']), [{ text: 'cd prismatic-platform; see /prismatic-site/ and prismatic.md, but ' }, { app: 'prismatic' }, { text: '.' }]);
});

PLATFORM.pillars = [{ id: 'p1', code: 'P1', order: 1, expansion: 'First', points: ['a'] }, { id: 'p2', code: 'P2', order: 2, expansion: null, points: [] }];
PLATFORM.rules = [{ id: 'x.one', version: 1, title: 'One', description: 'The first.', class: 'blocking', origin: 'vendor:x' }, { id: 'x.two', version: 2, title: 'Two', description: null, class: null, origin: 'vendor:x' }];
PLATFORM.workflows = [{ id: 'w1', title: 'Task', summary: 'Do it.' }, { id: 'w2', title: 'Ship', summary: null }];
PLATFORM.totals = { ...PLATFORM.totals, pillars: 2, rules: 2, workflows: 2, adrs: 2, umbrella_edges: 5, merges: 1 };
PLATFORM.adrs[1].related = [1];
PLATFORM.adrs[0].related = [];
PLATFORM.adrs[1].date = '2026-02-01';
PLATFORM.activity = { weeks: [['2026-01-05', 3, 0], ['2026-01-12', 9, 1]] };
const ENTRIES = [
  ...['/', '/architecture/', '/activity/', '/about/', '/apps/', '/domains/', '/adrs/', '/doctrine/', '/governance/'].map((url) => ({ title: url, url, kind: url === '/' ? 'Page' : 'Index' })),
  ...PLATFORM.apps.map((a) => ({ title: a.name, url: `/apps/${a.name}/`, kind: 'Application' })),
  ...PLATFORM.domains.map((d) => ({ title: d.name, url: `/domains/${d.id}/`, kind: 'Domain' })),
  ...PLATFORM.adrs.map((a) => ({ title: a.title, url: `/adrs/${a.id}/`, kind: 'Decision' })),
  ...PLATFORM.pillars.map((p) => ({ title: p.code, url: `/doctrine/${p.id}/`, kind: 'Pillar' })),
  ...PLATFORM.rules.map((r) => ({ title: r.title, url: `/governance/rule-${r.id.replace('.', '-')}/`, kind: 'Rule', text: r.id })),
  ...PLATFORM.workflows.map((w) => ({ title: w.title, url: `/governance/workflow-${w.id}/`, kind: 'Workflow' })),
  { title: 'Odd', url: '/odd/', kind: 'Page' },
];
const TERMS = [{ title: 'Domain', text: 'A group.', href: '/domains/', kinds: ['app', 'domain'] }, { title: 'Rule', text: 'A rule.', href: '/governance/', kinds: ['rule'] }];

test('contract: every page kind gets what, why, learn, explore and connected, derived', () => {
  const lay = layout();
  const c = contract({
    data: PLATFORM, domainDetail: domainDetail(PLATFORM, lay), appDetail: appDetail(PLATFORM, lay), entries: ENTRIES, terms: TERMS,
    pageVisuals: { app: [{ id: 'g', kind: 'graph' }, { id: 'g2', kind: 'graph' }], index: [{ id: 'size', kind: 'treemap' }, { id: 'coupling', kind: 'coupling' }, { id: 'rules', kind: 'governance' }] },
    help: { graph: 'Arrows point down.' }, architectureViz: 'deps', landingViz: { size: 'treemap', coupling: 'coupling', rules: 'governance' },
  });
  assert.equal(c['/odd/'], undefined);
  assert.deepEqual(Object.values(c).map((x) => x.kind).filter((k, i, a) => a.indexOf(k) === i).sort(), ['about', 'activity', 'adr', 'adrs', 'app', 'apps', 'architecture', 'doctrine', 'domain', 'domains', 'governance', 'landing', 'pillar', 'rule', 'workflow']);
  const kit = c['/apps/core_kit/'];
  assert.match(kit.what, /core_kit is one of 2 applications in Core/);
  assert.match(kit.why, /reaches 3 applications.*it is a foundation/);
  assert.match(c['/apps/web_ui/'].why, /Nothing else depends on it/);
  assert.match(c['/apps/core_db/'].why, /it relies on 1 other in turn/);
  assert.deepEqual(kit.learn.map((x) => x.title), ['Domain']);
  assert.deepEqual(kit.charts, [{ kind: 'graph', help: 'Arrows point down.' }]);
  assert.deepEqual(kit.explore.map((x) => x.href), ['/architecture/?deps.focus=core_kit', '/?size.root=core']);
  assert.ok(kit.in.some((x) => x.href === '/apps/web_ui/') && kit.in.some((x) => x.href === '/adrs/adr-1/'));
  assert.match(c['/domains/core/'].why, /3 dependencies from other domains/);
  assert.ok(c['/domains/core/'].explore.some((x) => x.href === '/?coupling.focus=core'));
  assert.match(c['/adrs/adr-1/'].why, /names 1 application.*1 later record cites it/);
  assert.match(c['/adrs/adr-2/'].what, /dated 2026-02-01/);
  assert.match(c['/adrs/adr-2/'].why, /No other record cites it yet/);
  assert.match(c['/doctrine/p1/'].what, /P1 \(First\) is pillar 1 of the 2.*1 point/);
  assert.equal(c['/doctrine/p1/'].in.length, 2);
  assert.match(c['/governance/rule-x-one/'].what, /a blocking rule from vendor:x\. The first\. 1 other rule comes from the same origin/);
  assert.match(c['/governance/rule-x-one/'].why, /one of 1 blocking rules/);
  assert.match(c['/governance/rule-x-two/'].what, /an unclassified rule from vendor:x\. Two\. 1 other/);
  assert.match(c['/governance/rule-x-two/'].why, /not blocking/);
  assert.equal(c['/governance/rule-x-one/'].explore[0].href, '/?rules.origin=vendor%3Ax');
  assert.match(c['/governance/workflow-w1/'].what, /task workflow.*Do it\./);
  assert.match(c['/governance/workflow-w2/'].what, /ship workflow of the platform's Majordomus layer\.$/);
  assert.match(c['/'].what, /one Elixir umbrella of 4 applications in 3 domains/);
  assert.equal(c['/'].out.length, 7);
  assert.deepEqual(c['/adrs/'].in, [{ label: 'Home', href: '/' }]);
  assert.ok(!c['/apps/'].out.some((x) => x.href === '/apps/'));
  const bare = contract({ data: PLATFORM, domainDetail: domainDetail(PLATFORM, lay), appDetail: appDetail(PLATFORM, lay), entries: ENTRIES, terms: [], pageVisuals: {}, help: {} });
  assert.deepEqual(bare['/apps/core_kit/'].explore, []);
  const md = markdown('/apps/core_kit/', kit, 'https://x.example', 'abc');
  assert.match(md, /^# core_kit\n\n> core_kit is one/);
  assert.match(md, /## Concepts\n\n- \*\*Domain\*\* \(https:\/\/x\.example\/domains\/\): A group\./);
  assert.match(md, /## Visuals on the page\n\n- graph: Arrows point down\./);
  assert.match(md, /## Pages that link here/);
  const plain = markdown('/x/', { title: 'X', what: 'w', why: 'y', learn: [], charts: [], out: [], in: [] }, 'b', 's');
  assert.ok(!/##.*Concepts|Visuals|Links/.test(plain));
  assert.equal(pageKind({ url: '/z/', kind: 'Other' }), null);
  assert.equal(template('landing'), 'index');
  assert.equal(template('app'), 'app');
  assert.deepEqual(visuals('{{ <viz id="a" kind="graph" label="x" /> }} {{ <viz id={"b" ~ c} kind="bars" /> }}'), [{ id: 'a', kind: 'graph' }, { id: null, kind: 'bars' }]);
  assert.equal(vizHelp('// One line\n// and two.\nPrismaticSite.viz()'), 'One line and two.');
});

test('landingDetail: largest, most active, most tied, most used, peak, statuses', () => {
  const lay = layout();
  const l = landingDetail(PLATFORM, domainDetail(PLATFORM, lay), lay);
  assert.equal(l.largest.id, 'core');
  assert.equal(l.active.id, 'core');
  assert.deepEqual(l.tie, { from: 'web', from_name: 'Web', to: 'core', to_name: 'Core', edges: 3 });
  assert.deepEqual(l.used, { name: 'core_kit', dependents: 3 });
  assert.equal(l.foundations, 1);
  assert.deepEqual(l.peak, { week: '2026-01-12', commits: 9 });
  assert.deepEqual(l.status.map((x) => x.status), ['accepted', 'proposed']);
  const empty = landingDetail({ ...PLATFORM, apps: PLATFORM.apps.map((a) => ({ ...a, umbrella_deps: [] })), activity: { weeks: [] }, totals: { ...PLATFORM.totals, modules: 0 } }, domainDetail(PLATFORM, lay), lay);
  assert.equal(empty.tie, null);
  assert.equal(empty.peak, null);
  assert.equal(empty.first_week, null);
  assert.equal(empty.test_density, 0);
});

test('snippets: derived usage, highlighted at build time', () => {
  const s = snippets(PLATFORM.apps[0], { base: 'https://x.example', consumers: ['core_db', 'web_ui'] });
  assert.deepEqual(s.map((x) => x.id), ['mix', 'shell', 'agent', 'llm']);
  assert.match(s[0].note, /as 2 already do/);
  assert.match(s[0].code, /\{:core_kit, in_umbrella: true\}/);
  assert.match(snippets(PLATFORM.apps[0], { base: 'b', consumers: ['x'] })[0].note, /one already does/);
  assert.match(snippets(PLATFORM.apps[2], { base: 'b', consumers: [] })[0].note, /none does yet/);
  assert.match(snippets({ ...PLATFORM.apps[0], metrics: { ...PLATFORM.apps[0].metrics, test_files: 1 } }, { base: 'b', consumers: [] })[1].note, /its 1 test file,/);
  assert.equal(s[0].tokens.map((t) => t.s).join(''), s[0].code);
  assert.deepEqual(highlight('defp x do # c\nend', 'elixir').filter((t) => t.c).map((t) => [t.c, t.s]), [['kw', 'defp'], ['kw', 'do'], ['com', '# c'], ['kw', 'end']]);
  assert.deepEqual(highlight("mix test --trace 'a' 2", 'shell').filter((t) => t.c).map((t) => t.c), ['kw', 'flag', 'str']);
  assert.deepEqual(highlight('{"a": 1, "b": "x", "c": null}', 'json').filter((t) => t.c).map((t) => t.c), ['key', 'num', 'key', 'str', 'key', 'kw']);
  assert.deepEqual(highlight('plain', 'none'), [{ c: '', s: 'plain' }]);
});

// ---------------------------------------------------------------------------------------------
// The gate against built pages: complete pages pass, and each failure is refused.
const SOURCE = 'abc1234567';
const GATE_DATA = {
  source: { short: SOURCE },
  domains: [{ id: 'core', name: 'Core' }],
  apps: [{ name: 'core_kit' }, { name: 'core_db' }],
};
const SECTIONS = {
  landing: ['what', 'live', 'map', 'activity', 'governance', 'explore'],
  domain: ['what', 'numbers', 'size', 'apps', 'dependencies', 'structure', 'decisions', 'share', 'related'],
  app: ['what', 'numbers', 'explore', 'dependencies', 'domain', 'usage', 'related', 'decisions', 'share', 'navigation'],
};
const VISUALS = { landing: 5, domain: 4, app: 6 };
const BLOCKS = ['what', 'why', 'explore', 'learn', 'connected'];
const FILL = 'Measured words about this section, long enough to count.';
const B = 'https://korczis.github.io/prismatic-site';
const md = (path) => `/md${path === '/' ? '/index' : path.replace(/\/$/, '')}.md`;
// The page contract block of a page: `linkedFrom` are the addresses its "Linked from" names.
function contractHtml(path, { linkedFrom = [path === '/' ? '/apps/core_kit/' : '/'], drop = [], empty = [], source = SOURCE, interactive = true, noMd = false } = {}) {
  const blocks = BLOCKS.filter((b) => !drop.includes(b)).map((b) => {
    if (empty.includes(b)) return `<div data-block="${b}"><h3>${b}</h3></div>`;
    if (b === 'explore') return `<div data-block="explore"><h3>Explore</h3><p>${FILL}</p>${interactive ? '<button type="button">Copy</button>' : ''}</div>`;
    if (b === 'connected') return `<div data-block="connected"><h3>Connected</h3><p>${FILL}</p><ul data-connected="out"><li><a href="${B}/">Home</a></li></ul><ul data-connected="in">${linkedFrom.map((h) => `<li><a href="${B}${h}">${h}</a></li>`).join('')}</ul></div>`;
    return `<div data-block="${b}"><h3>${b}</h3><p>${FILL}</p></div>`;
  }).join('');
  return `<section id="page-contract" data-contract-source="${source}">${noMd ? '' : `<button data-copy-url="${B}${md(path)}">Copy</button>`}${blocks}</section>`;
}
function detailHtml({ kind, self, drop = [], empty = [], unlinked = '', swap = false, nav = true, visuals = VISUALS[kind], open = '', og, card }) {
  let ids = SECTIONS[kind].filter((s) => !drop.includes(s));
  if (swap) ids = [ids[1], ids[0], ...ids.slice(2)];
  const navHtml = nav ? `<nav>${SECTIONS[kind].map((s) => `<a href="#${s}">${s}</a>`).join('')}</nav>` : '';
  const body = ids.map((s, i) => `<div id="${s}" data-detail="${s}"><h2>${s}</h2>${empty.includes(s) ? '' : `<p>${FILL} <a href="${B}/apps/core_db/">core_db</a> ${self}</p><pre><code>{:core_kit, in_umbrella: true} cd prismatic-platform</code></pre>`}${s === 'share' && card ? `<img data-share-card="${card}">` : ''}${i === 0 ? unlinked : ''}${i < visuals ? '<figure data-viz="v" data-kind="bars"></figure>' : ''}</div>`).join('\n');
  return { body: `${navHtml}${body}${open}`, og };
}
// A page: its main content, its contract and links to every page it is said to link to.
function pageHtml(path, { main = '', og = null, links = [], contract = {} } = {}) {
  return `<!doctype html><html><head><title>x</title>${og ? `<meta property="og:image" content="${B}${og}">` : ''}</head><body><main id="main">${main}${links.map((h) => `<a href="${B}${h}">${h}</a>`).join('')}${contractHtml(path, contract)}</main></body></html>`;
}
const PATHS = ['/', '/domains/core/', '/apps/core_kit/', '/apps/core_db/'];
function site(over = {}) {
  const files = {};
  const llms = [];
  for (const path of PATHS) {
    const kind = path === '/' ? 'landing' : path.startsWith('/domains/') ? 'domain' : 'app';
    const key = path.split('/')[2] || 'index';
    const og = `/og/${path === '/' ? 'index' : `${kind === 'app' ? 'apps' : 'domains'}--${key}`}.png`;
    const d = detailHtml({ kind, self: key === 'index' ? 'Home' : key, card: kind === 'landing' ? undefined : og.slice(4, -4), ...(over.detail?.[path] || {}) });
    const links = path === '/' ? PATHS.slice(1) : ['/'];
    const page = over.page && path in over.page ? over.page[path] : pageHtml(path, { main: d.body, og: (over.og?.[path]) ?? og, links, contract: over.contract?.[path] || {} });
    if (page !== null) files[`${path.slice(1)}index.html`] = page;
    files[md(path).slice(1)] = '# x';
    if (!over.unlisted?.includes(path)) llms.push(`- [x](${B}${path})`);
    files[og.slice(1)] = 'png';
  }
  for (const f of over.remove || []) delete files[f];
  files['llms.txt'] = llms.join('\n');
  return files;
}
function gateRun(files, { gates } = {}) {
  const copy = siteCopy({ data: ['data/gates.toml'] });
  writeFileSync(join(copy.dir, 'data/platform.json'), JSON.stringify(GATE_DATA));
  if (gates !== undefined) writeFileSync(join(copy.dir, 'data/gates.toml'), gates);
  const pub = join(copy.dir, 'public');
  write(pub, files);
  const r = run(join(copy.dir, 'scripts/check-detail.mjs'), ['--site', pub]);
  copy.done();
  return r;
}

test('check-detail passes complete pages', () => {
  const r = gateRun(site());
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /4 pages carry the five-block contract from commit abc1234567.*4 detail pages \(1 landing, 1 domain, 2 app\).*PASS/);
});

test('check-detail refuses a thin page, a missing, empty or misplaced section, an unlinked name and too few visuals', () => {
  const r = gateRun(site({
    detail: {
      '/domains/core/': { drop: ['structure'], empty: ['numbers'], nav: false, visuals: 1 },
      '/apps/core_db/': { swap: true, unlinked: '<p>It needs core_kit, unlinked.</p>', open: '<div data-detail="tail"><p>never closed' },
    },
    page: { '/apps/core_kit/': pageHtml('/apps/core_kit/', { main: '<h1>core_kit</h1><p>A stub that names core_db.</p>', links: ['/'] }) },
  }));
  assert.equal(r.code, 1);
  assert.match(r.err, /\/domains\/core\/: no section "structure" \(Structure\)/);
  assert.match(r.err, /\/domains\/core\/: section "numbers" \(Numbers\) is empty/);
  assert.match(r.err, /\/domains\/core\/: the page's navigation does not link section "what"/);
  assert.match(r.err, /\/domains\/core\/: draws 1 visual\(s\); a domain page owes 4/);
  assert.match(r.err, /\/apps\/core_kit\/: no section "what"/);
  assert.match(r.err, /\/apps\/core_kit\/: draws 0 visual\(s\)/);
  assert.match(r.err, /\/apps\/core_db\/: section "numbers" is out of the listed order/);
  assert.match(r.err, /\/apps\/core_db\/: section "numbers" names core_kit without linking it/);
  assert.ok(!/names core_db without|names prismatic|in_umbrella/.test(r.err), 'its own name, code and hosts are not findings');
});

test('check-detail refuses a missing, empty, misplaced or stale contract block, a false "Linked from", no Markdown and no llms.txt line', () => {
  const r = gateRun(site({
    contract: {
      '/': { drop: ['why'], linkedFrom: ['/apps/core_kit/'] },
      '/domains/core/': { empty: ['learn'], interactive: false, source: 'old0000000' },
      '/apps/core_kit/': { linkedFrom: ['/nowhere/', '/apps/core_db/'] },
      '/apps/core_db/': { noMd: true },
    },
    unlisted: ['/apps/core_db/'],
    remove: ['md/domains/core.md'],
  }));
  assert.equal(r.code, 1);
  assert.match(r.err, /^✗ \/: contract: no "why" block \(Why it matters\)/m);
  assert.match(r.err, /\/domains\/core\/: contract: block "learn" \(Learn\) is empty/);
  assert.match(r.err, /\/domains\/core\/: contract: Explore holds nothing interactive/);
  assert.match(r.err, /\/domains\/core\/: contract: stale, derived at old0000000 while data\/platform.json is at abc1234567/);
  assert.match(r.err, /\/domains\/core\/: contract: no Markdown for language models at \/md\/domains\/core\.md/);
  assert.match(r.err, /\/apps\/core_kit\/: contract: "Linked from" names \/nowhere\/, which is not a page/);
  assert.match(r.err, /\/apps\/core_kit\/: contract: "Linked from" names \/apps\/core_db\/, which does not link here/);
  assert.match(r.err, /\/apps\/core_db\/: contract: no Markdown for language models$/m);
  assert.match(r.err, /\/apps\/core_db\/: llms.txt does not list it/);
  const order = gateRun(site({ page: { '/': pageHtml('/', { main: detailHtml({ kind: 'landing', self: 'Home' }).body, links: PATHS.slice(1) }).replace('<div data-block="what">', '<div data-block="tmp">').replace('<div data-block="explore">', '<div data-block="what"><p>Measured words, long enough.</p></div><div data-block="explore">').replace('data-block="tmp"', 'data-block="x"') } }));
  assert.match(order.err, /^✗ \/: contract: block "why" is out of order/m);
  const none = gateRun(site({ page: { '/': '<main id="main"><p>no contract</p></main>' } }));
  assert.match(none.err, /^✗ \/: no page contract/m);
});

test('check-detail refuses a share card that is not the page own and a missing card image', () => {
  const r = gateRun(site({ og: { '/apps/core_kit/': '/og/index.png' }, remove: ['og/apps--core_db.png'] }));
  assert.equal(r.code, 1);
  assert.match(r.err, /\/apps\/core_kit\/: section "share" shows the share card apps--core_kit, but og:image is \/og\/index\.png/);
  assert.match(r.err, /\/apps\/core_db\/: its share card \/og\/apps--core_db\.png does not exist/);
  const bare = gateRun(site({ og: { '/apps/core_kit/': '' } }));
  assert.match(bare.err, /og:image is missing/);
});

test('check-detail refuses a missing page, an unknown kind, a gate without its lists and a missing site', () => {
  const missing = gateRun(site({ page: { '/apps/core_db/': null } }));
  assert.equal(missing.code, 1);
  assert.match(missing.err, /\/apps\/core_db\/: missing: the app page of core_db/);
  const noLanding = gateRun(site({ page: { '/': null } }));
  assert.match(noLanding.err, /^✗ \/: missing: the landing page$/m);
  // A contract that is never closed is read to the end of the page, not lost.
  const open = gateRun(site({ page: { '/apps/core_db/': pageHtml('/apps/core_db/', { main: detailHtml({ kind: 'app', self: 'core_db', card: 'apps--core_db' }).body, og: '/og/apps--core_db.png', links: ['/'] }).replace('</section></main>', '</main>') } }));
  assert.equal(open.code, 0, open.err);
  const real = readFileSync(join(ROOT, 'data/gates.toml'), 'utf8');
  const odd = gateRun(site(), { gates: real.replace('kind = "app"', 'kind = "widget"') });
  assert.match(odd.err, /unknown kind of detail page "widget"/);
  const bare = gateRun(site(), { gates: '[[gate]]\nid = "detail"\nwhat = "x"\nwhere = "all"\n' });
  assert.equal(bare.code, 1);
  assert.match(bare.err, /no detail gate with its blocks, pages and sections/);
  const copy = siteCopy({ data: ['data/gates.toml'] });
  writeFileSync(join(copy.dir, 'data/platform.json'), JSON.stringify(GATE_DATA));
  const none = run(join(copy.dir, 'scripts/check-detail.mjs'), ['--site', join(copy.dir, 'nowhere')]);
  assert.equal(none.code, 1);
  assert.match(none.err, /no built site/);
  copy.done();
});
