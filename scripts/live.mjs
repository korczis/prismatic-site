#!/usr/bin/env node
// The live audit: a deployed site, read the way a visitor's browser reads it. Every page of its
// sitemap answers 200 with no console error and an og:image that is a PNG; every visual on the pages
// that have one is drawn; the command palette finds and opens a page; a page that does not exist
// answers 404. pages.yml runs it against the address it just deployed, so a deployment that breaks a
// page fails its own workflow; scripts/e2e.mjs runs it against the local build.
//
// usage: node scripts/live.mjs --base <url> [--limit <n>]
//   --base   the site's root, e.g. https://korczis.github.io/prismatic-site
//   --limit  check n pages sampled evenly across the sitemap, so every kind of page is in the
//            sample (all by default)
//   --github refuse: answer every GitHub API request with 403, as a spent rate limit does, to prove
//            the live block falls back to the snapshot (scripts/e2e.mjs runs it once)
//   exit 0 clean, 1 on any finding, 2 on bad arguments
import { chromium } from 'playwright-core';
import { cliArgs } from './lib/cli.mjs';

const opts = cliArgs({ '--base': '<url>', '--limit': '<n>', '--github': '<refuse>' });
if (!opts.base) {
  console.error('live.mjs: --base <url> is required');
  process.exit(2);
}
const BASE = opts.base.replace(/\/$/, '');
const findings = [];
const fail = (where, what) => findings.push(`${where}: ${what}`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
// The live block (static/js/components/live.js) reads GitHub's public API from the visitor's
// browser; GitHub answers 403 when its unauthenticated rate limit is spent, which the site cannot
// prevent. A refused GitHub request is not a page defect when the block falls back to the mined
// snapshot (data-state="offline"); that fallback is checked below for every page that had one.
const GITHUB = 'https://api.github.com/';
const refused = new Set();
if (opts.github === 'refuse') {
  await page.route(`${GITHUB}**`, (route) => { refused.add(page.url()); return route.fulfill({ status: 403, body: '{}' }); });
}
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  if (m.text().startsWith('Failed to load resource') && (m.location().url || '').startsWith(GITHUB)) { refused.add(page.url()); return; }
  fail(page.url(), `console error: ${m.text().slice(0, 160)}`);
});
page.on('pageerror', (e) => fail(page.url(), `page error: ${e.message.slice(0, 160)}`));

const sitemap = await page.request.get(`${BASE}/sitemap.xml`);
if (!sitemap.ok()) fail(`${BASE}/sitemap.xml`, `HTTP ${sitemap.status()}`);
// The sitemap names production addresses; a local build is read at the same paths under --base.
const paths = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname.replace(/^\/[^/]+/, ''));
const step = opts.limit ? Math.max(1, Math.floor(paths.length / Number(opts.limit))) : 1;
const list = paths.filter((_, i) => i % step === 0).slice(0, opts.limit ? Number(opts.limit) : paths.length);
const images = new Set();
let frames = 0;
let drawn = 0;
for (const path of list) {
  const r = await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  if (r.status() !== 200) { fail(path, `HTTP ${r.status()}`); continue; }
  const og = await page.$eval('meta[property="og:image"]', (m) => m.content).catch(() => null);
  if (og) images.add(new URL(og).pathname.replace(/^\/[^/]+/, '')); else fail(path, 'no og:image');
  const live = await page.$('[data-live]');
  if (live) {
    // Settled: live, offline (GitHub refused or unreachable), never left loading.
    const state = await page.waitForFunction(() => ['live', 'offline'].includes(document.querySelector('[data-live]').dataset.state), null, { timeout: 8000 })
      .then(() => page.$eval('[data-live]', (b) => b.dataset.state), () => 'unsettled');
    if (state === 'unsettled') fail(path, 'the live block never settles');
    if (refused.has(page.url()) && state !== 'offline') fail(path, 'GitHub refused the live block, which did not fall back to the snapshot'); // untested: live.js sets offline on every refusal
  }
  const n = await page.$$eval('figure[data-viz]', (f) => f.length);
  if (n) {
    frames += n;
    // A figure in a closed tab draws when its tab opens (the app explorer): open each such tab.
    const tabs = await page.$$eval('[role="tabpanel"].hidden', (ps) => ps
      .filter((p) => p.querySelector('figure[data-viz]')).map((p) => p.getAttribute('aria-labelledby')).filter(Boolean));
    for (const id of tabs) await page.click(`[id="${id}"]`, { timeout: 5000 }).catch(() => fail(path, `the tab ${id} does not open`)); // untested: the finding itself
    await page.waitForFunction((k) => document.querySelectorAll('figure[data-viz][data-drawn="true"]').length >= k, n, { timeout: 8000 }).catch(() => {});
    const d = await page.$$eval('figure[data-viz][data-drawn="true"]', (f) => f.length);
    drawn += d;
    if (d < n) fail(path, `${n - d} of ${n} visuals not drawn`);
  }
}
for (const image of images) {
  const r = await page.request.get(`${BASE}${image}`);
  if (!r.ok() || !(r.headers()['content-type'] || '').includes('png')) fail(image, `og:image HTTP ${r.status()} ${r.headers()['content-type'] || ''}`);
}

// The palette finds a page and opens it; a palette that does not open is one finding, not a crash.
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.keyboard.press('Control+k');
const opened = await page.waitForSelector('#palette [role="dialog"]', { state: 'visible', timeout: 5000 }).then(() => true, () => false);
if (!opened) fail('/', 'the palette does not open');
else {
  await page.fill('#palette input', 'storage');
  const found = await page.waitForFunction(() => document.querySelectorAll('#palette-results [role="option"]').length > 0, null, { timeout: 5000 }).then(() => true, () => false);
  if (!found) fail('/', 'the palette finds nothing'); // untested: the live and e2e sites always find "storage"; a broken palette fails to open first
  else await Promise.all([page.waitForNavigation({ timeout: 8000 }).catch(() => fail('/', 'the palette opens nothing')), page.keyboard.press('Enter')]);
}

const missing = await page.request.get(`${BASE}/no-such-page-${Date.now()}/`);
if (missing.status() !== 404) fail('/no-such-page/', `HTTP ${missing.status()}, not 404`);
await browser.close();

if (findings.length) {
  for (const f of findings.slice(0, 40)) console.error(`✗ ${f}`);
  console.error(`live: ${findings.length} finding(s) over ${list.length} pages, FAIL`);
  process.exit(1);
}
console.log(`live: ${list.length} pages 200 and clean, ${images.size} Open Graph images, ${drawn}/${frames} visuals drawn, palette and 404 work, PASS`);
