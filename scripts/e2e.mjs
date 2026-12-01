#!/usr/bin/env node
// The browser audit: the site in a real Chromium (playwright-core's headless shell) with axe-core.
// It builds the site for a local address, serves it the way GitHub Pages does (scripts/serve.mjs)
// and checks:
//   - every page of the sitemap loads with no console error, page error or failed request;
//   - a sample of every kind of page has no axe WCAG 2.1 AA violation, in the light and the dark
//     theme, and no horizontal overflow on a 390 px phone;
//   - every visual on the sample is drawn into a non-empty canvas; every parameter of every visual
//     is set to each of its values; a changed parameter survives a reload through the address;
//     maximize, Escape, the ?max= deep link, full screen and the link-to-this-view button work;
//     a click on a mark with a url opens that page; a missing renderer, unloadable data and a
//     zero-width box are reported, not thrown;
//   - the command palette (⌘K, Ctrl+K, "/", arrows, Enter, Escape), the theme toggle and its
//     persistence, the applications table (words, domain, sort, all kept in the address), the
//     decisions filter, the phone drawer and the desktop sidebar collapse;
//   - an application's explorer tabs (kept in the address, arrow keys), copying a snippet and a
//     page's Markdown (with a clipboard, without one, and when the Markdown cannot load), preview
//     cards (pointer, keyboard, Escape, a long press on a phone), and the landing's live facts
//     against a stubbed GitHub API in every state it can answer (read, cached, current, quiet,
//     offline): the audit never depends on GitHub.
// The site's own scripts run under JS coverage; coverage/browser.json holds, per static/js file,
// the lines that ran and the lines that never did (scripts/coverage.mjs judges them).
//
// usage: node scripts/e2e.mjs [--port <n>] [--no-build] [--quick]
//   --no-build  reuse coverage/e2e-site from an earlier run
//   --quick     the sample only, not every page of the sitemap
//   exit 0 clean, 1 on any finding
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { cliArgs } from './lib/cli.mjs';
import { freePort, serve } from './serve.mjs';
import { lines, merge, paint } from './lib/v8lines.mjs';

const opts = cliArgs({ '--port': '<n>', '--no-build': true, '--quick': true });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
// A free port unless one is named: another worktree's audit may hold any fixed one.
const PORT = Number(opts.port) || await freePort();
const PREFIX = '/prismatic-site';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const BASE = `${ORIGIN}${PREFIX}`;
const OUT = join(ROOT, 'coverage/e2e-site');

const findings = [];
const fail = (where, reason) => { findings.push(`${where}: ${reason}`); console.error(`✗ ${where}: ${reason}`); };
const step = (label) => console.log(`e2e: ${label}`);

if (!opts.noBuild) {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts/build.mjs'), '--base-url', BASE, '--out', OUT], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) { console.error('✗ e2e: the build failed'); process.exit(1); }
}
const server = await serve({ dir: OUT, port: PORT, prefix: PREFIX });
const browser = await chromium.launch();
const pages = [];
// Chromium keeps precise coverage only for the scripts of the current document, so every page's
// coverage is harvested before each navigation and reload and merged here, per file.
const painted = new Map();
async function harvest(page, { restart = true } = {}) {
  for (const entry of await page.coverage.stopJSCoverage()) {
    const url = entry.url.split('?')[0];
    if (!url.startsWith(`${BASE}/js/`) || url.includes('/vendor/')) continue;
    const file = `static/js/${url.slice(`${BASE}/js/`.length)}`;
    const state = paint(entry.source, entry.functions);
    const was = painted.get(file);
    painted.set(file, was && was.source === entry.source ? { source: entry.source, state: merge(was.state, state) } : { source: entry.source, state });
  }
  if (restart) await page.coverage.startJSCoverage({ resetOnNavigation: false });
}

// A page with coverage running and every error it raises recorded against `label()`.
// The public mirror's GitHub API, stubbed: the audit never depends on GitHub, and every answer the
// landing's live block (static/js/components/live.js, ADR 0003) can meet is served on purpose.
const ago = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
const GITHUB = {
  ok: { commits: [{ sha: 'a'.repeat(40), commit: { committer: { date: ago(2) } } }], compare: { ahead_by: 3 }, runs: { workflow_runs: [{ conclusion: 'success', status: 'completed', html_url: 'https://github.com/korczis/prismatic-platform/actions/runs/1' }] } },
  current: { commits: [{ sha: 'b'.repeat(40), commit: { committer: { date: ago(0.2) } } }], compare: { ahead_by: 0 }, runs: { workflow_runs: [{ conclusion: null, status: 'in_progress', html_url: 'https://github.com/korczis/prismatic-platform/actions/runs/2' }] } },
  quiet: { commits: [{ sha: 'c'.repeat(40), commit: { committer: { date: ago(72) } } }], compare: null, runs: null },
  offline: { commits: null, compare: null, runs: null },
};
async function github(route, mode) {
  const answer = GITHUB[mode];
  const part = /\/compare\//.test(route.request().url()) ? 'compare' : /\/actions\/runs/.test(route.request().url()) ? 'runs' : 'commits';
  await route.fulfill(answer[part] ? { status: 200, contentType: 'application/json', body: JSON.stringify(answer[part]) } : { status: 503, contentType: 'application/json', body: '{}' });
}

async function open(contextOptions = {}, { clipboard = true, mirror = 'ok' } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...contextOptions });
  await context.route('https://api.github.com/**', (route) => github(route, mirror));
  if (clipboard) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN }).catch(() => {});
  else await context.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refused')) } }); }); // untested: runs inside the page (addInitScript), never in Node
  const page = await context.newPage();
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  for (const name of ['goto', 'reload']) {
    const original = page[name].bind(page);
    page[name] = async (...args) => { await harvest(page); return original(...args); };
  }
  page.label = () => page.url().replace(BASE, '') || '/';
  // A step that provokes an error on purpose (the 404 page, unloadable data) says so here.
  page.expected404 = false;
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (page.expected404 && /40\d|50\d/.test(m.text())) return;
    fail(page.label(), `console error: ${m.text().slice(0, 200)}`); // untested: runs only when a page logs an error, which is the finding itself
  });
  page.on('pageerror', (e) => fail(page.label(), `page error: ${e.message.slice(0, 200)}`));
  page.on('requestfailed', (r) => { if (!r.failure()?.errorText.includes('ERR_ABORTED')) fail(page.label(), `request failed: ${r.url()} (${r.failure()?.errorText})`); });
  page.on('response', (r) => { if (r.status() >= 400 && !page.expected404 && r.url().startsWith(ORIGIN)) fail(page.label(), `HTTP ${r.status()}: ${r.url().replace(ORIGIN, '')}`); });
  pages.push(page);
  return page;
}
const go = async (page, path, { wait = 'load' } = {}) => page.goto(`${BASE}${path}`, { waitUntil: wait });
// A visual in a closed tab is drawn when its tab opens (static/js/site.js): open the tab first.
// Behind a maximized visual nothing can be clicked, and a closed tab's visual stays undrawn.
const reveal = async (page, sel) => {
  const tab = await page.$eval(sel, (f) => { const panel = f.closest('[role="tabpanel"]'); return panel && panel.classList.contains('hidden') && !document.documentElement.dataset.vizMax ? panel.getAttribute('aria-labelledby') : null; }); // untested: runs inside the page (page.$eval), never in Node
  if (tab) await page.click(`#${tab}`);
  return page.$eval(sel, (f) => !f.closest('[role="tabpanel"].hidden')); // untested: runs inside the page (page.$eval), never in Node
};
const drawn = async (page) => {
  const ids = await page.$$eval('figure[data-viz]', (fs) => fs.map((f) => f.dataset.viz));
  for (const id of ids) {
    if (!(await reveal(page, `figure[data-viz="${id}"]`))) continue;
    try {
      await page.waitForSelector(`figure[data-viz="${id}"][data-drawn="true"]`, { timeout: 8000 });
      const w = await page.$eval(`figure[data-viz="${id}"] canvas`, (c) => c.width);
      if (!w) fail(page.label(), `visual ${id} has an empty canvas`);
    } catch {
      fail(page.label(), `visual ${id} was never drawn`); // untested: runs only when a visual is not drawn, which is the finding itself
    }
  }
  return ids;
};

const sitemap = readFileSync(join(OUT, 'sitemap.xml'), 'utf8');
const all = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(BASE, ''));
const pick = (re) => all.find((p) => re.test(p));
const SAMPLE = ['/', '/architecture/', '/activity/', '/apps/', pick(/^\/apps\/.+\//), '/domains/', pick(/^\/domains\/.+\//), '/adrs/', pick(/^\/adrs\/.+\//), '/doctrine/', pick(/^\/doctrine\/.+\//), '/governance/', pick(/^\/governance\/rule-/), pick(/^\/governance\/workflow-/), '/about/'].filter(Boolean);

// 1. Every page loads clean.
const main = await open();
if (!opts.quick) {
  step(`${all.length} pages of the sitemap`);
  for (const path of all) {
    await go(main, path, { wait: 'networkidle' });
    if (!(await main.title())) fail(path, 'no title');
  }
}

// 2. Accessibility and phone overflow on the sample, light and dark; 404 as well.
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
for (const scheme of ['light', 'dark']) {
  step(`axe WCAG 2.1 AA, ${scheme}, ${SAMPLE.length + 1} pages`);
  const page = await open({ colorScheme: scheme });
  for (const path of [...SAMPLE, '/no-such-page/']) {
    page.expected404 = path === '/no-such-page/';
    await go(page, path, { wait: 'networkidle' });
    await drawn(page);
    const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    if (dark !== (scheme === 'dark')) fail(path, `the ${scheme} system theme was not followed`);
    await page.evaluate(axeSource);
    const result = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
    for (const v of result.violations) fail(`${path} (${scheme})`, `axe ${v.id}: ${v.help} (${v.nodes.length}× e.g. ${v.nodes[0]?.target.join(' ')})`);
  }
}
step('phone overflow');
const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
for (const path of SAMPLE) {
  await go(phone, path, { wait: 'networkidle' });
  const over = await phone.evaluate(() => {
    const el = document.getElementById('main-content'); // untested: runs inside the page (page.evaluate), never in Node
    return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, el ? el.scrollWidth - el.clientWidth : 0); // untested: runs inside the page (page.evaluate), never in Node
  });
  if (over > 1) fail(`${path} (390px)`, `overflows horizontally by ${over}px`);
}
step('phone drawer');
await go(phone, '/');
await phone.click('#toggleSidebarMobile');
await phone.waitForTimeout(400);
const box = await phone.$eval('#sidebar', (s) => s.getBoundingClientRect().left);
if (box < -1) fail('/ (390px)', 'the menu button does not open the sidebar drawer');

// 3. Visuals: every parameter, round trips, maximize, deep links, clicks.
const vizPage = await open();
for (const path of SAMPLE) {
  await go(vizPage, path, { wait: 'networkidle' });
  const ids = await drawn(vizPage);
  if (!ids.length) continue;
  step(`visuals on ${path}: ${ids.join(', ')}`);
  const kinds = await vizPage.evaluate(() => Object.keys(window.PrismaticSite.renderers));
  for (const id of ids) {
    const sel = `figure[data-viz="${id}"]`;
    await reveal(vizPage, sel);
    const kind = await vizPage.$eval(sel, (f) => f.dataset.kind);
    if (!kinds.includes(kind)) fail(path, `renderer ${kind} is not registered`);
    // Every value of every parameter.
    await vizPage.click(`${sel} [data-viz-action="controls"]`);
    const controls = await vizPage.$$eval(`${sel} [data-param]`, (els) => els.map((e) => ({ key: e.dataset.param, tag: e.tagName, options: e.tagName === 'SELECT' ? [...e.options].map((o) => o.value) : [], min: e.min, max: e.max })));
    for (const c of controls) {
      const input = `${sel} [data-param="${c.key}"]`;
      if (c.tag === 'SELECT') {
        for (const v of c.options.slice(0, 40)) { await vizPage.selectOption(input, v); await vizPage.waitForTimeout(30); }
        await vizPage.selectOption(input, c.options[0]);
      } else {
        for (const v of [c.max, c.min]) {
          await vizPage.$eval(input, (e, val) => { e.value = val; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
          await vizPage.waitForTimeout(30);
        }
      }
    }
    // A changed parameter survives a reload through the address.
    const first = controls.find((c) => c.tag === 'SELECT' && c.options.length > 1);
    if (first) {
      await vizPage.selectOption(`${sel} [data-param="${first.key}"]`, first.options[1]);
      const want = `${id}.${first.key}=${encodeURIComponent(first.options[1])}`;
      if (!vizPage.url().includes(want)) fail(path, `${id}.${first.key} is not kept in the address`);
      await vizPage.reload({ waitUntil: 'networkidle' });
      await drawn(vizPage);
      await reveal(vizPage, sel);
      const got = await vizPage.$eval(`${sel} [data-param="${first.key}"]`, (e) => e.value);
      if (got !== first.options[1]) fail(path, `${id}.${first.key} did not survive a reload (${got})`);
      const open = await vizPage.$eval(`${sel} [data-viz-controls]`, (p) => !p.classList.contains('hidden'));
      if (!open) fail(path, `${id}: a configured view does not open with its parameters showing`);
      await vizPage.click(`${sel} [data-viz-controls] button`); // Reset
      if (vizPage.url().includes(`${id}.`)) fail(path, `${id}: Reset leaves parameters in the address`);
    }
    // Maximize, Escape, focus.
    await vizPage.click(`${sel} [data-viz-action="maximize"]`);
    const maxed = await vizPage.evaluate((s) => document.querySelector(s).dataset.max === 'true' && !!document.documentElement.dataset.vizMax, sel);
    if (!maxed) fail(path, `${id}: maximize does not fill the viewport`);
    if (!vizPage.url().includes(`max=${id}`)) fail(path, `${id}: maximize is not kept in the address`);
    await vizPage.keyboard.press('Escape');
    const restored = await vizPage.evaluate((s) => document.querySelector(s).dataset.max === 'false' && document.activeElement === document.querySelector(`${s} [data-viz-action="maximize"]`), sel);
    if (!restored) fail(path, `${id}: Escape does not restore the visual and return focus`);
    // The link-to-this-view button reports what it did.
    await vizPage.click(`${sel} [data-viz-action="share"]`);
    await vizPage.waitForTimeout(100);
    const status = await vizPage.$eval(`${sel} .viz-status`, (s) => s.textContent);
    if (!/copied|http/.test(status)) fail(path, `${id}: the share button says nothing (${status})`);
  }
  // A deep link opens maximized; maximizing another frame hands over.
  await go(vizPage, `${path}?max=${ids[0]}`, { wait: 'networkidle' });
  await drawn(vizPage);
  if (!(await vizPage.$eval(`figure[data-viz="${ids[0]}"]`, (f) => f.dataset.max === 'true'))) fail(path, `?max=${ids[0]} does not open maximized`);
  if (ids[1]) {
    // The rest of the page is inert behind a maximized visual, so no user can reach the second
    // frame's button; the hand-over is the layer's safety net, exercised directly.
    await vizPage.$eval(`figure[data-viz="${ids[1]}"] [data-viz-action="maximize"]`, (b) => b.click());
    const handed = await vizPage.evaluate(([a, b]) => document.querySelector(`figure[data-viz="${a}"]`).dataset.max === 'false' && document.querySelector(`figure[data-viz="${b}"]`).dataset.max === 'true', ids);
    if (!handed) fail(path, 'maximizing a second visual does not restore the first');
    await vizPage.keyboard.press('Escape');
  } else {
    await vizPage.keyboard.press('Escape');
  }
}

step('full screen, chart clicks, sidebar collapse, theme');
await go(vizPage, '/architecture/', { wait: 'networkidle' });
await drawn(vizPage);
await vizPage.click('figure[data-viz="deps"] [data-viz-action="fullscreen"]');
await vizPage.waitForTimeout(300);
await vizPage.click('figure[data-viz="deps"] [data-viz-action="fullscreen"]').catch(() => {});
await vizPage.evaluate(() => document.fullscreenElement && document.exitFullscreen());
// A treemap group re-roots the view; the layer's drill, not ECharts'.
await vizPage.evaluate(() => { window.PrismaticSite.frames.get('arch-size').chart.trigger('click', { data: { domain: 'storage', name: 'Storage' } }); });
await vizPage.waitForTimeout(100);
if (!vizPage.url().includes('arch-size.root=storage')) fail('/architecture/', 'a click on a treemap domain does not zoom into it');
// A treemap leaf opens its page (to this page plus a hash here, so the document survives).
await vizPage.evaluate(() => { // untested: runs inside the page (page.evaluate), never in Node
  const here = `${location.pathname.slice(new URL(window.PrismaticSite.base).pathname.length)}${location.search}#viz-arch-size`; // untested: runs inside the page (page.evaluate), never in Node
  window.PrismaticSite.frames.get('arch-size').chart.trigger('click', { data: { url: here, name: 'leaf' } }); // untested: runs inside the page (page.evaluate), never in Node
});
await vizPage.waitForTimeout(150);
if (!vizPage.url().endsWith('#viz-arch-size')) fail('/architecture/', `a click on a treemap leaf went to ${vizPage.url()}`);
await vizPage.evaluate(() => { window.PrismaticSite.frames.get('deps').chart.trigger('click', { data: {} }); });
// A mark with a url opens it: first to this page's own address plus a hash (the document and its
// coverage survive), then for real after the harvest.
await vizPage.evaluate(() => {
  const here = `${location.pathname.slice(new URL(window.PrismaticSite.base).pathname.length)}${location.search}#viz-deps`; // untested: runs inside the page (page.evaluate), never in Node
  window.PrismaticSite.frames.get('deps').chart.trigger('click', { data: { url: here } }); // untested: runs inside the page (page.evaluate), never in Node
});
await vizPage.waitForTimeout(150);
if (!vizPage.url().endsWith('#viz-deps')) fail('/architecture/', `a click on a mark with a url went to ${vizPage.url()}`);
// The slider writes the visible range into the address.
await go(vizPage, '/activity/', { wait: 'networkidle' });
await drawn(vizPage);
await vizPage.evaluate(() => { window.PrismaticSite.frames.get('weekly').chart.dispatchAction({ type: 'dataZoom', startValue: 4, endValue: 20 }); });
await vizPage.waitForTimeout(200);
if (!/weekly\.from=/.test(vizPage.url())) fail('/activity/', 'the slider does not keep its range in the address');
// Sharing without a clipboard shows the link instead.
await vizPage.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
await vizPage.click('figure[data-viz="weekly"] [data-viz-action="share"]');
if (!(await vizPage.$eval('figure[data-viz="weekly"] .viz-status', (e) => e.textContent.includes('http')))) fail('/activity/', 'sharing without a clipboard does not show the link');
await go(vizPage, '/architecture/', { wait: 'networkidle' });
await drawn(vizPage);
await harvest(vizPage);
const target = (await vizPage.evaluate(() => window.PrismaticSite.frames.get('deps').data.nodes[0].url));
await Promise.all([
  vizPage.waitForURL(`${BASE}${target}`, { timeout: 5000 }).catch(() => fail('/architecture/', 'a click on a graph node does not open its page')),
  vizPage.evaluate((url) => { window.PrismaticSite.frames.get('deps').chart.trigger('click', { data: { url } }); }, target),
]);
// Sidebar collapse at 1440 px, and its persistence.
await vizPage.setViewportSize({ width: 1440, height: 900 });
await go(vizPage, '/', { wait: 'networkidle' });
await vizPage.click('#toggleSidebar');
await vizPage.reload({ waitUntil: 'networkidle' });
if ((await vizPage.evaluate(() => document.documentElement.dataset.sidebar)) !== 'collapsed') fail('/', 'the collapsed sidebar is not remembered');
await vizPage.click('#toggleSidebar');
if ((await vizPage.evaluate(() => document.documentElement.dataset.sidebar)) === 'collapsed') fail('/', 'the sidebar does not expand again');
await vizPage.waitForTimeout(300);
// Theme toggle and persistence.
const before = await vizPage.evaluate(() => document.documentElement.classList.contains('dark'));
await vizPage.click('#theme-toggle');
const after = await vizPage.evaluate(() => document.documentElement.classList.contains('dark'));
if (before === after) fail('/', 'the theme toggle does not switch the theme');
await vizPage.reload({ waitUntil: 'networkidle' });
if ((await vizPage.evaluate(() => document.documentElement.classList.contains('dark'))) !== after) fail('/', 'the chosen theme is not remembered');
await vizPage.click('#theme-toggle');

step('failure paths: no renderer, unloadable data, zero-width box');
const broken = await open();
await broken.route('**/prismatic-site/', async (route) => {
  const res = await route.fetch();
  const body = (await res.text()).replace('data-kind="treemap"', 'data-kind="no-such-kind"');
  await route.fulfill({ response: res, body });
});
await go(broken, '/', { wait: 'networkidle' });
if (!/No renderer/.test(await broken.$eval('figure[data-viz="size"] .viz-status', (s) => s.textContent))) fail('/', 'a missing renderer is not reported');
await broken.unroute('**/prismatic-site/');
broken.expected404 = true;
await broken.route('**/data/activity.json', (route) => route.fulfill({ status: 500, body: 'no' }));
await go(broken, '/activity/', { wait: 'networkidle' });
if (!/could not be loaded/.test(await broken.$eval('figure[data-viz="weekly"] .viz-status', (s) => s.textContent))) fail('/activity/', 'unloadable data is not reported');
await broken.unroute('**/data/activity.json');
broken.expected404 = false;
await broken.route('**/prismatic-site/domains/', async (route) => {
  const res = await route.fetch();
  const body = (await res.text()).replace('class="viz-box w-full" style="height: 480px"', 'class="viz-box w-full" style="height: 0px"');
  await route.fulfill({ response: res, body });
});
await go(broken, '/domains/', { wait: 'networkidle' });
await broken.waitForTimeout(400);
if (await broken.$('figure[data-viz="domains-size"] canvas')) fail('/domains/', 'a zero-height box was drawn into');
await broken.unroute('**/prismatic-site/domains/');

step('command palette');
await go(main, '/apps/', { wait: 'networkidle' });
for (const key of ['Meta+k', 'Control+k']) {
  await main.keyboard.press(key);
  await main.waitForSelector('#palette [role="dialog"]', { state: 'visible', timeout: 3000 }).catch(() => fail('/apps/', `${key} does not open the palette`));
  await main.keyboard.press('Escape');
  await main.waitForTimeout(150);
}
// "/" opens the palette unless the reader is typing: nothing focused, then "/".
await main.evaluate(() => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); });
await main.keyboard.press('/');
await main.waitForSelector('#palette [role="dialog"]', { state: 'visible', timeout: 3000 }).catch(() => fail('/apps/', '"/" does not open the palette'));
await main.keyboard.press('Control+k'); // toggles it closed
await main.waitForTimeout(150);
await main.click('nav#topbar button[data-palette-open]');
await main.waitForSelector('#palette [role="dialog"]', { state: 'visible' });
await main.fill('#palette input', 'zzzz-nothing');
await main.waitForTimeout(100);
await main.keyboard.press('ArrowDown'); // nothing to move through
await main.keyboard.press('Enter'); // nothing to open
await main.fill('#palette input', 'storage');
await main.waitForTimeout(150);
const count = await main.$$eval('#palette-results [role="option"]', (o) => o.length);
if (!count) fail('/apps/', 'the palette finds nothing for "storage"');
await main.keyboard.press('ArrowDown');
await main.keyboard.press('ArrowUp');
await main.locator('#palette-results [role="option"]').first().hover();
// Enter opens the chosen page. Measured first against a base that ends in "#", so the address
// changes only in its hash and the document (with the coverage of what just ran) survives; then
// once for real, below, after the harvest.
const pageBase = await main.evaluate(() => document.documentElement.dataset.base);
await main.evaluate(() => { document.documentElement.dataset.base = `${location.href.split('#')[0]}#`; });
await main.keyboard.press('Enter');
await main.waitForTimeout(150);
if (!/#\/(apps|domains)\//.test(main.url())) fail('/apps/', `Enter in the palette opened ${main.url()}`);
await main.evaluate((b) => { document.documentElement.dataset.base = b; }, pageBase);
await harvest(main);
await main.click('nav#topbar button[data-palette-open]');
await main.waitForSelector('#palette [role="dialog"]', { state: 'visible' });
await main.fill('#palette input', 'storage');
await main.waitForTimeout(150);
await Promise.all([main.waitForNavigation({ timeout: 5000 }).catch(() => fail('/apps/', 'Enter in the palette opens nothing')), main.keyboard.press('Enter')]);
if (!/\/(apps|domains)\//.test(main.url())) fail('/apps/', `the palette opened ${main.url()}`);
await go(main, '/', { wait: 'networkidle' });
await main.click('nav#topbar button[data-palette-open]');
await main.waitForSelector('#palette [role="dialog"]', { state: 'visible' });
await Promise.all([main.waitForNavigation({ timeout: 5000 }).catch(() => fail('/', 'a click in the palette opens nothing')), main.locator('#palette-results [role="option"]').nth(1).click()]);

step('applications table and decisions filter');
await go(main, '/apps/', { wait: 'networkidle' });
const total = await main.$$eval('tbody tr', (r) => r.length);
await main.fill('#apps-q', 'storage');
await main.selectOption('#apps-domain', 'storage');
await main.click('th button:has-text("Modules")');
await main.click('th button:has-text("Modules")');
await main.click('th button:has-text("Application")');
await main.click('th button:has-text("Modules")');
const visible = await main.$$eval('tbody tr', (r) => r.filter((x) => !x.hidden).length);
if (!(visible > 0 && visible < total)) fail('/apps/', `filtering shows ${visible} of ${total}`);
if (!/q=storage/.test(main.url()) || !/sort=modules/.test(main.url()) || !/domain=storage/.test(main.url())) fail('/apps/', `the table state is not in the address (${main.url()})`);
await main.reload({ waitUntil: 'networkidle' });
if ((await main.inputValue('#apps-q')) !== 'storage' || (await main.$$eval('tbody tr', (r) => r.filter((x) => !x.hidden).length)) !== visible) fail('/apps/', 'the table state does not survive a reload');
await main.fill('#apps-q', '');
await main.selectOption('#apps-domain', '');
await go(main, '/adrs/', { wait: 'networkidle' });
const statuses = await main.$$eval('#adr-status option', (o) => o.map((x) => x.value).filter(Boolean));
await main.selectOption('#adr-status', statuses[0]);
await main.fill('#adr-q', 'a');
const wrong = await main.$$eval('[data-status]', (li, s) => li.filter((x) => !x.hidden && x.dataset.status !== s).length, statuses[0]);
if (wrong) fail('/adrs/', 'the status filter shows other statuses');
if (!main.url().includes(`status=${statuses[0]}`)) fail('/adrs/', 'the status filter is not in the address');
await main.reload({ waitUntil: 'networkidle' });
await main.selectOption('#adr-status', '');
await main.fill('#adr-q', '');

step('explorer tabs, usage copy, page Markdown, preview cards');
const appPath = pick(/^\/apps\/.+\//);
const tabs = await open();
await go(tabs, appPath, { wait: 'networkidle' });
await tabs.click('#compare');
if (!tabs.url().includes('tab=compare')) fail(appPath, 'the open tab is not kept in the address');
await tabs.reload({ waitUntil: 'networkidle' });
if (await tabs.$eval('#panel-compare', (p) => p.classList.contains('hidden'))) fail(appPath, 'the tab in the address does not open on load');
await tabs.focus('#compare');
await tabs.keyboard.press('ArrowRight');
if ((await tabs.evaluate(() => document.activeElement.id)) !== 'timeline') fail(appPath, 'ArrowRight does not move to the next tab');
for (const key of ['Home', 'End', 'ArrowLeft', 'a']) await tabs.keyboard.press(key);
await tabs.click('#neighbourhood');
if (tabs.url().includes('tab=')) fail(appPath, 'the first tab leaves its key in the address');
await tabs.click('[data-copy="code-mix"]');
await tabs.waitForTimeout(200);
if (!(await tabs.evaluate(() => navigator.clipboard.readText())).includes('in_umbrella: true')) fail(appPath, 'a snippet copy does not copy the snippet');
await tabs.click('#page-contract [data-copy-url]');
await tabs.waitForTimeout(400);
if (!(await tabs.evaluate(() => navigator.clipboard.readText())).startsWith('# ')) fail(appPath, 'Copy as Markdown does not copy the page as Markdown');
await tabs.waitForTimeout(1900);
// Preview cards: the pointer, the keyboard, Escape and leaving.
const previewed = '#page-contract [data-connected="out"] a[href*="/domains/"]';
await tabs.hover(previewed);
await tabs.waitForTimeout(600);
const card = (page) => page.evaluate(() => { const c = document.getElementById('link-preview'); return Boolean(c && !c.classList.contains('hidden') && c.textContent.length > 20); }); // untested: runs inside the page (page.evaluate), never in Node
if (!(await card(tabs))) fail(appPath, 'hovering a domain link shows no preview card');
await tabs.mouse.move(2, 2);
await tabs.waitForTimeout(100);
await tabs.focus(previewed);
await tabs.waitForTimeout(300);
await tabs.keyboard.press('Escape');
if (await card(tabs)) fail(appPath, 'Escape does not close the preview card');
await tabs.focus('a[href="#what"]');
// Without a clipboard the text is selected in place; a Markdown that cannot load says so.
const bare = await open({}, { clipboard: false });
await go(bare, appPath, { wait: 'networkidle' });
await bare.click('[data-copy="code-mix"]');
await bare.click('[data-copy="code-mix"]');
await bare.waitForTimeout(150);
if (!(await bare.$('textarea[data-copy-fallback]'))) fail(appPath, 'without a clipboard the snippet is not offered for copying');
bare.expected404 = true;
await bare.route('**/md/**', (route) => route.fulfill({ status: 404, body: '' }));
await bare.click('#page-contract [data-copy-url]');
await bare.waitForTimeout(300);
if (!/Could not load/.test(await bare.$eval('#page-contract [data-copy-url]', (b) => b.dataset.copied || ''))) fail(appPath, 'a Markdown that cannot load is not reported');
bare.expected404 = false;
// A long press on a phone previews without following the link.
await go(phone, '/', { wait: 'networkidle' });
const pressedFrom = phone.url();
await phone.evaluate(() => { const a = [...document.querySelectorAll('#map a')].find((x) => /\/domains\/[^/]+\/$/.test(x.getAttribute('href'))); a.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [new Touch({ identifier: 1, target: a, clientX: 4, clientY: 4 })] })); document.body.dispatchEvent(new TouchEvent('touchstart', { bubbles: true })); a.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [new Touch({ identifier: 2, target: a, clientX: 4, clientY: 4 })] })); }); // untested: runs inside the page (page.evaluate), never in Node
await phone.waitForTimeout(700);
if (!(await card(phone))) fail('/ (390px)', 'a long press shows no preview card');
await phone.evaluate(() => { const a = [...document.querySelectorAll('#map a')].find((x) => /\/domains\/[^/]+\/$/.test(x.getAttribute('href'))); a.dispatchEvent(new TouchEvent('touchend', { bubbles: true })); a.click(); }); // untested: runs inside the page (page.evaluate), never in Node
await phone.waitForTimeout(300);
if (phone.url() !== pressedFrom) fail('/ (390px)', 'the click that ends a long press followed the link');

step('live facts from the public mirror: read, cached, current, quiet, offline');
const liveState = async (page) => page.$eval('[data-live]', (b) => ({ state: b.dataset.state, ahead: b.querySelector('[data-live-field="ahead"]').textContent, ci: b.querySelector('[data-live-field="ci"]').textContent })); // untested: runs inside the page (page.$eval), never in Node
for (const [mirror, want] of [['ok', { state: 'live', ahead: /^3 since/, ci: /success/ }], ['current', { state: 'live', ahead: /^none/, ci: /in_progress/ }], ['quiet', { state: 'live', ahead: /unknown/, ci: /no run recorded/ }], ['offline', { state: 'offline', ahead: /not read yet/, ci: /not read yet/ }]]) {
  const page = await open({}, { mirror });
  // A mirror that answers 503 on purpose logs it; that is the state under test, not a finding.
  page.expected404 = mirror === 'quiet' || mirror === 'offline';
  await go(page, '/', { wait: 'networkidle' });
  await page.waitForTimeout(200);
  const got = await liveState(page);
  if (got.state !== want.state || !want.ahead.test(got.ahead) || !want.ci.test(got.ci)) fail(`/ (mirror ${mirror})`, `the live block shows ${JSON.stringify(got)}`);
  if (mirror === 'ok') {
    await page.reload({ waitUntil: 'networkidle' });
    if ((await liveState(page)).state !== 'live') fail('/ (mirror ok)', 'the cached live facts are not shown after a reload');
  }
}

// Coverage of the site's own scripts, merged over every page and every document that ran them.
for (const page of pages) await harvest(page, { restart: false });
const coverage = Object.fromEntries([...painted].map(([file, { source, state }]) => [file, lines(source, state)]));
mkdirSync(join(ROOT, 'coverage'), { recursive: true });
writeFileSync(join(ROOT, 'coverage/browser.json'), `${JSON.stringify(coverage, null, 1)}\n`);

// The live audit (scripts/live.mjs), the one pages.yml runs after each deployment, here against
// this local build, so it is proven before it ever judges production.
step('live audit of the local build');
// Asynchronously: the server it reads runs in this very process, and spawnSync would block it.
const live = await new Promise((resolve) => {
  const child = spawn(process.execPath, [join(ROOT, 'scripts/live.mjs'), '--base', BASE, '--limit', '25'], { env: process.env });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  child.on('close', (status) => resolve({ status, stdout, stderr }));
});
if (live.status !== 0) fail('live.mjs', (live.stderr || live.stdout).trim().split('\n').slice(-3).join(' | ')); // untested: runs only when the live audit finds a defect, which is the finding itself
else console.log(live.stdout.trim());

// Again with GitHub refusing (a spent rate limit, as CI runners and busy visitors see): the live
// block must fall back to the mined snapshot and the audit must stay clean.
step('live audit with GitHub refusing');
const refusedRun = await new Promise((resolve) => {
  const child = spawn(process.execPath, [join(ROOT, 'scripts/live.mjs'), '--base', BASE, '--limit', '2', '--github', 'refuse'], { env: process.env });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('close', (status) => resolve({ status, out }));
});
if (refusedRun.status !== 0) fail('live.mjs --github refuse', refusedRun.out.trim().split('\n').slice(-3).join(' | ')); // untested: the finding itself
else console.log(refusedRun.out.trim());

await browser.close();
server.close();
if (findings.length) {
  console.error(`e2e: ${findings.length} finding(s), FAIL`); // untested: runs only when the audit finds a defect, which is the finding itself
  process.exit(1); // untested: runs only when the audit finds a defect, which is the finding itself
}
console.log(`e2e: ${opts.quick ? 0 : all.length} pages clean, ${SAMPLE.length} sampled for axe (light and dark), phone overflow, visuals and interactions; coverage of ${Object.keys(coverage).length} scripts -> coverage/browser.json, PASS`);
