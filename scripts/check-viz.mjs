#!/usr/bin/env node
// The visual layer gate (rule project.viz-component-layer, skill echarts-viz-layer), static:
//   - `echarts.init` appears exactly once in the site's scripts, in static/js/site.js (the layer's
//     ecInit), and site.js honours prefers-reduced-motion;
//   - no other chart library: no Chart.js, Cytoscape or D3 file, import or global;
//   - every static/js/viz/<kind>.js registers exactly one PrismaticSite.viz('<kind>', …) named
//     after its file, declares its parameters (controls(…)) or a reason it has none (static: …),
//     uses no ECharts built-in drill (rootToNode, zoomToNode, a visible breadcrumb), and every
//     inside dataZoom zooms only with Ctrl (zoomOnMouseWheel: 'ctrl');
//   - every kind a template draws (<viz … kind="x">) has its renderer, every renderer is drawn by
//     some template, and every <viz> carries a label (the box's accessible name).
//
// usage: node scripts/check-viz.mjs [--root <dir>]
//   exit 0 clean, 1 on any finding
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliArgs } from './lib/cli.mjs';
import { walk } from './lib/site.mjs';

const opts = cliArgs({ '--root': '<dir>' });
const ROOT = opts.root ? resolve(opts.root) : join(dirname(fileURLToPath(import.meta.url)), '..');
const findings = [];
const add = (where, reason) => findings.push(`${where}: ${reason}`);
const rel = (f) => relative(ROOT, f);

const js = walk(join(ROOT, 'static/js')).filter((f) => f.endsWith('.js') && !f.includes('/vendor/'));
const inits = js.flatMap((f) => (readFileSync(f, 'utf8').match(/echarts\.init\(/g) || []).map(() => rel(f)));
if (inits.length !== 1 || inits[0] !== 'static/js/site.js') add('static/js', `echarts.init appears ${inits.length} time(s) (${[...new Set(inits)].join(', ') || 'nowhere'}); the layer's ecInit in site.js must be the only one`);
const layer = existsSync(join(ROOT, 'static/js/site.js')) ? readFileSync(join(ROOT, 'static/js/site.js'), 'utf8') : '';
if (!layer.includes('prefers-reduced-motion')) add('static/js/site.js', 'does not honour prefers-reduced-motion');

const BANNED = /\b(Chart\.js|new Chart\(|chart\.js|cytoscape|from ['"]d3|d3\.select|require\(['"]d3)/i;
for (const f of js) if (BANNED.test(readFileSync(f, 'utf8'))) add(rel(f), 'uses another chart library (Chart.js, Cytoscape or D3)');
const vendorDir = join(ROOT, 'static/js/vendor');
if (existsSync(vendorDir)) for (const n of readdirSync(vendorDir)) if (/chart|cytoscape|d3/i.test(n) && n !== 'echarts.min.js') add(`static/js/vendor/${n}`, 'another chart library is vendored');

const vizDir = join(ROOT, 'static/js/viz');
const kinds = existsSync(vizDir) ? readdirSync(vizDir).filter((n) => n.endsWith('.js')).map((n) => n.replace(/\.js$/, '')) : [];
for (const kind of kinds) {
  const file = `static/js/viz/${kind}.js`;
  const src = readFileSync(join(ROOT, file), 'utf8');
  const regs = [...src.matchAll(/PrismaticSite\.viz\(\s*'([^']+)'/g)].map((m) => m[1]);
  if (regs.length !== 1 || regs[0] !== kind) add(file, `registers ${regs.length ? regs.join(', ') : 'nothing'}; expected exactly PrismaticSite.viz('${kind}', …)`);
  if (!/\bcontrols\s*\(/.test(src) && !/\bstatic\s*:\s*['"`]/.test(src)) add(file, 'declares no parameters (controls()) and no reason to have none (static: …)');
  if (/rootToNode|zoomToNode/.test(src)) add(file, 'uses an ECharts built-in drill (rootToNode/zoomToNode); the drill is the layer\'s');
  if (/breadcrumb\s*:\s*\{\s*show\s*:\s*true/.test(src)) add(file, 'shows the ECharts breadcrumb; the drill is the layer\'s');
  for (const m of src.matchAll(/type:\s*'inside'[^}]*\}/g)) if (!/zoomOnMouseWheel:\s*'ctrl'/.test(m[0])) add(file, 'an inside dataZoom zooms on the bare wheel (zoomOnMouseWheel: \'ctrl\')');
}

const templates = walk(join(ROOT, 'templates')).filter((f) => f.endsWith('.html'));
const used = new Set();
for (const f of templates) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/<viz\b([^>]*?)\/>/g)) {
    const kind = (m[1].match(/\bkind="([^"]+)"/) || [])[1];
    if (!kind) { add(rel(f), 'a <viz> without a literal kind'); continue; }
    used.add(kind);
    if (!kinds.includes(kind)) add(rel(f), `draws kind "${kind}", which has no static/js/viz/${kind}.js`);
    if (!/\blabel=/.test(m[1])) add(rel(f), `a <viz kind="${kind}"> without a label`);
  }
  for (const m of src.matchAll(/set kinds = \[([^\]]*)\]/g)) for (const k of m[1].matchAll(/"([^"]+)"/g)) if (!kinds.includes(k[1])) add(rel(f), `loads renderer "${k[1]}", which does not exist`);
}
for (const kind of kinds) if (!used.has(kind)) add(`static/js/viz/${kind}.js`, 'no template draws it');

if (findings.length) {
  for (const f of findings) console.error(`✗ ${f}`);
  console.error(`viz: ${findings.length} finding(s), FAIL`);
  process.exit(1);
}
console.log(`viz: one echarts.init (site.js), ${kinds.length} renderers (${kinds.map((k) => basename(k)).join(', ')}) each with parameters, all drawn, no other chart library, PASS`);
