#!/usr/bin/env node
// Link gate over a built site (rule project.everything-interlinked):
//   - every internal href and src (the base's origin, or relative) resolves to a file of the
//     built site (the base path, query and hash stripped; a directory means its index.html), and
//     a link to #id on the same page names an id the page has;
//   - every page but the home page is linked from at least one other page (no orphans);
//   - every name the data knows leads to its page: each application, domain, decision, pillar,
//     rule and workflow of data/platform.json has the page scripts/derive.mjs promises it;
//   - every path of data/nav.toml is a page.
//
// usage: node scripts/check-links.mjs [--site <dir>] [--base <url>]
//   exit 0 clean, 1 on any finding (each printed as <page>: <reason>)
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'smol-toml';
import { cliArgs } from './lib/cli.mjs';
import { BASE, pages } from './lib/site.mjs';
import { slug } from './lib/text.mjs';

const opts = cliArgs({ '--site': '<dir>', '--base': '<url>' });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(opts.site || 'public');
const base = new URL(`${(opts.base || BASE).replace(/\/$/, '')}/`);
const prefix = base.pathname.replace(/\/$/, '');

const findings = [];
const add = (page, reason) => findings.push(`${page}: ${reason}`);
let list;
try {
  list = pages(site);
} catch (error) {
  console.error(`✗ links: ${error.message}`);
  process.exit(1);
}
const known = new Set(list.map((p) => p.path));

// A site path (below the base) -> the file that serves it, or null.
function resolveFile(path) {
  let file = join(site, decodeURIComponent(path));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  return existsSync(file) ? file : null;
}

const inbound = new Map(list.map((p) => [p.path, 0]));
let checked = 0;
for (const p of list) {
  const ids = new Set([...p.html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const targets = [...p.html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  const seen = new Set();
  for (const raw of targets) {
    if (/^(mailto:|tel:|data:|javascript:)/.test(raw)) continue;
    if (raw.startsWith('#')) {
      checked += 1;
      if (raw.length > 1 && !ids.has(decodeURIComponent(raw.slice(1)))) add(p.path, `links to #${raw.slice(1)}, which the page does not have`);
      continue;
    }
    const url = new URL(raw, new URL(p.path.slice(1), base));
    // Another origin, or another site on the same origin (the owner's hub at the origin's root),
    // is an external link.
    if (url.origin !== base.origin || (!url.pathname.startsWith(`${prefix}/`) && url.pathname !== prefix)) continue;
    checked += 1;
    const path = url.pathname.slice(prefix.length) || '/';
    if (!resolveFile(path)) { add(p.path, `broken link: ${path}`); continue; }
    if (url.hash.length > 1 && known.has(path)) {
      const target = list.find((x) => x.path === path);
      if (!target.html.includes(` id="${decodeURIComponent(url.hash.slice(1))}"`)) add(p.path, `links to ${path}${url.hash}, which that page does not have`);
    }
    if (known.has(path) && path !== p.path && !seen.has(path)) { inbound.set(path, inbound.get(path) + 1); seen.add(path); }
  }
}
for (const [path, n] of inbound) if (n === 0 && path !== '/') add(path, 'no other page links to it (orphan)');

// Every name leads to its page.
const data = JSON.parse(readFileSync(join(ROOT, 'data/platform.json'), 'utf8'));
const expect = (path, what) => { if (!known.has(path)) add(path, `missing: the page of ${what}`); };
for (const a of data.apps) expect(`/apps/${a.name}/`, `application ${a.name}`);
for (const d of data.domains) expect(`/domains/${d.id}/`, `domain ${d.id}`);
for (const a of data.adrs) expect(`/adrs/${a.id}/`, `ADR ${a.number}`);
for (const p of data.pillars) expect(`/doctrine/${p.id}/`, `pillar ${p.code}`);
for (const r of data.rules) expect(`/governance/rule-${slug(r.id)}/`, `rule ${r.id}`);
for (const w of data.workflows) expect(`/governance/workflow-${w.id}/`, `workflow ${w.id}`);
const nav = parse(readFileSync(join(ROOT, 'data/nav.toml'), 'utf8'));
for (const g of nav.group) for (const it of g.items) expect(it.path, `menu item ${it.label}`);

if (findings.length) {
  const shown = process.env.LINKS_ALL ? findings : findings.slice(0, 150);
  for (const f of shown) console.error(`✗ ${f}`);
  if (findings.length > shown.length) console.error(`… and ${findings.length - shown.length} more`);
  console.error(`links: ${findings.length} finding(s) over ${list.length} pages, FAIL`);
  process.exit(1);
}
console.log(`links: ${list.length} pages, ${checked} internal links and assets resolve, no orphans, every name has its page, PASS`);
