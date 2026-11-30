// The detail model (scripts/lib/detail.mjs) on a small platform, and the detail gate
// (scripts/check-detail.mjs) against pages built to fail it: a gate that cannot fail proves nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appDetail, closure, coupling, domainDetail, jaccard, linkify, months, ranks } from '../../scripts/lib/detail.mjs';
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

// ---------------------------------------------------------------------------------------------
// The gate against built pages.
const GATE_DATA = {
  domains: [{ id: 'core', name: 'Core' }],
  apps: [{ name: 'core_kit' }, { name: 'core_db' }],
};
const SECTIONS = { domain: ['what', 'numbers', 'size', 'apps', 'dependencies', 'structure', 'decisions', 'related'], app: ['what', 'numbers', 'dependencies', 'domain', 'related', 'decisions', 'navigation'] };
const FILL = 'Measured words about this section, long enough to count.';
function html({ kind, self, drop = [], empty = [], unlinked = '', swap = false, nav = true, visuals = kind === 'domain' ? 4 : 3, open = '' }) {
  let ids = SECTIONS[kind].filter((s) => !drop.includes(s));
  if (swap) ids = [ids[1], ids[0], ...ids.slice(2)];
  const navHtml = nav ? `<nav>${SECTIONS[kind].map((s) => `<a href="#${s}">${s}</a>`).join('')}</nav>` : '';
  const body = ids.map((s, i) => `<div id="${s}" data-detail="${s}"><h2>${s}</h2>${empty.includes(s) ? '' : `<p>${FILL} <a href="/apps/core_db/">core_db</a> ${self}</p>`}${i === 0 ? unlinked : ''}${i < visuals ? '<figure data-viz="v" data-kind="bars"></figure>' : ''}</div>`).join('\n');
  return `<!doctype html><html><head><title>x</title></head><body><main id="main">${navHtml}${body}${open}</main></body></html>`;
}

function gateRun(pages, { gates } = {}) {
  const copy = siteCopy({ data: ['data/gates.toml'] });
  writeFileSync(join(copy.dir, 'data/platform.json'), JSON.stringify(GATE_DATA));
  if (gates !== undefined) writeFileSync(join(copy.dir, 'data/gates.toml'), gates);
  const pub = join(copy.dir, 'public');
  write(pub, { 'index.html': '<main></main>', ...pages });
  const r = run(join(copy.dir, 'scripts/check-detail.mjs'), ['--site', pub]);
  copy.done();
  return r;
}
const complete = () => ({
  'domains/core/index.html': html({ kind: 'domain', self: 'Core' }),
  'apps/core_kit/index.html': html({ kind: 'app', self: 'core_kit' }),
  'apps/core_db/index.html': html({ kind: 'app', self: 'core_db' }),
});

test('check-detail passes complete detail pages', () => {
  const r = gateRun(complete());
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /3 detail pages \(1 domain, 2 app\).*PASS/);
});

test('check-detail refuses a thin page, a missing, empty or misplaced section, a missing link and too few visuals', () => {
  const r = gateRun({
    'domains/core/index.html': html({ kind: 'domain', self: 'Core', drop: ['structure'], empty: ['numbers'], nav: false, visuals: 1 }),
    'apps/core_kit/index.html': '<main id="main"><h1>core_kit</h1><p>A stub that names core_db.</p></main>',
    'apps/core_db/index.html': html({ kind: 'app', self: 'core_db', swap: true, unlinked: '<p>It needs core_kit, unlinked.</p>', open: '<div data-detail="tail"><p>never closed' }),
  });
  assert.equal(r.code, 1);
  assert.match(r.err, /\/domains\/core\/: no section "structure" \(Structure\)/);
  assert.match(r.err, /\/domains\/core\/: section "numbers" \(Numbers\) is empty/);
  assert.match(r.err, /\/domains\/core\/: the page's navigation does not link section "what"/);
  assert.match(r.err, /\/domains\/core\/: draws 1 visual\(s\); a domain page owes 4/);
  assert.match(r.err, /\/apps\/core_kit\/: no section "what"/);
  assert.match(r.err, /\/apps\/core_kit\/: draws 0 visual\(s\)/);
  assert.match(r.err, /\/apps\/core_db\/: section "numbers" is out of the listed order/);
  assert.match(r.err, /\/apps\/core_db\/: section "numbers" names core_kit without linking it/);
  assert.ok(!/names core_db without/.test(r.err), "a page's own name is not a finding");
  assert.match(r.err, /detail: \d+ finding\(s\) over 3 detail pages, FAIL/);
});

test('check-detail refuses a missing page, an unknown kind, a gate without sections and a missing site', () => {
  const pages = complete();
  delete pages['apps/core_db/index.html'];
  const missing = gateRun(pages);
  assert.equal(missing.code, 1);
  assert.match(missing.err, /\/apps\/core_db\/: missing: the app page of core_db/);
  const real = readFileSync(join(ROOT, 'data/gates.toml'), 'utf8');
  const odd = gateRun(complete(), { gates: real.replace('kind = "app"', 'kind = "widget"') });
  assert.match(odd.err, /unknown kind of detail page "widget"/);
  const bare = gateRun(complete(), { gates: '[[gate]]\nid = "detail"\nwhat = "x"\nwhere = "all"\n' });
  assert.equal(bare.code, 1);
  assert.match(bare.err, /no detail gate with its pages and sections/);
  const copy = siteCopy({ data: ['data/gates.toml'] });
  writeFileSync(join(copy.dir, 'data/platform.json'), JSON.stringify(GATE_DATA));
  const none = run(join(copy.dir, 'scripts/check-detail.mjs'), ['--site', join(copy.dir, 'nowhere')]);
  assert.equal(none.code, 1);
  assert.match(none.err, /no built site/);
  copy.done();
});

