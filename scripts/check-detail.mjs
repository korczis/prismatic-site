#!/usr/bin/env node
// The detail gate over a built site (rule project.detail-pages-are-complete): every domain and
// application page is a full detail page, not a stub. For each kind of detail page listed under
// the `detail` gate in data/gates.toml (its address pattern, the visuals it owes and its sections
// in order) and for every page of that kind the data knows (data/platform.json):
//   - the page exists;
//   - every section is there as an element with data-detail="<id>", in the listed order, and
//     holds something: a visual, or at least 30 characters of text besides its headings;
//   - the page's "On this page" navigation links every section (href="#<id>");
//   - the page draws at least the visuals its kind owes (<figure data-viz>);
//   - no section names an application without linking it: outside links, every application name
//     of the data (a whole identifier) other than the page's own is a finding.
//
// usage: node scripts/check-detail.mjs [--site <dir>]
//   exit 0 clean, 1 on any finding (each printed as <page>: <reason>)
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'smol-toml';
import { cliArgs } from './lib/cli.mjs';
import { pages, text } from './lib/site.mjs';

const opts = cliArgs({ '--site': '<dir>' });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(opts.site || 'public');
const data = JSON.parse(readFileSync(join(ROOT, 'data/platform.json'), 'utf8'));
const gate = parse(readFileSync(join(ROOT, 'data/gates.toml'), 'utf8')).gate.find((g) => g.id === 'detail');
if (!gate || !gate.page || !gate.section) {
  console.error('✗ detail: data/gates.toml has no detail gate with its pages and sections');
  process.exit(1);
}

const findings = [];
const add = (page, reason) => findings.push(`${page}: ${reason}`);
let list;
try {
  list = pages(site);
} catch (error) {
  console.error(`✗ detail: ${error.message}`);
  process.exit(1);
}
const byPath = new Map(list.map((p) => [p.path, p]));

// The element that opens at `start` (an index of '<'), up to its matching close tag.
function element(html, start) {
  const name = /^<([a-z0-9]+)/i.exec(html.slice(start))[1];
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi');
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(start, m.index + m[0].length);
  }
  return html.slice(start);
}

const names = data.apps.map((a) => a.name).sort((a, b) => b.length - a.length);
const nameRe = new RegExp(`(?<![A-Za-z0-9_])(${names.join('|')})(?![A-Za-z0-9_])`, 'g');
const keys = { domain: data.domains.map((d) => d.id), app: data.apps.map((a) => a.name) };

let judged = 0;
for (const kind of gate.page) {
  const sections = gate.section.filter((s) => s.page === kind.kind);
  if (!keys[kind.kind]) { add(kind.path, `unknown kind of detail page "${kind.kind}" (domain or app)`); continue; }
  for (const key of keys[kind.kind]) {
    const path = kind.path.replace('<key>', key);
    const page = byPath.get(path);
    if (!page) { add(path, `missing: the ${kind.kind} page of ${key}`); continue; }
    judged += 1;
    const main = (/<main\b[\s\S]*<\/main>/.exec(page.html) || [''])[0];
    let last = -1;
    for (const s of sections) {
      const at = main.indexOf(`data-detail="${s.id}"`);
      if (at < 0) { add(path, `no section "${s.id}" (${s.title})`); continue; }
      if (at < last) add(path, `section "${s.id}" is out of the listed order`);
      last = at;
      const html = element(main, main.lastIndexOf('<', at));
      const words = text(html.replace(/<h[1-6]\b[\s\S]*?<\/h[1-6]>/gi, ''));
      if (!/<figure\b[^>]*data-viz=/.test(html) && words.length < 30) add(path, `section "${s.id}" (${s.title}) is empty`);
      if (!main.includes(`href="#${s.id}"`)) add(path, `the page's navigation does not link section "${s.id}"`);
      const loose = text(html.replace(/<a\b[\s\S]*?<\/a>/gi, ' ').replace(/<script\b[\s\S]*?<\/script>/gi, ' '));
      for (const m of new Set([...loose.matchAll(nameRe)].map((x) => x[1]))) if (!(kind.kind === 'app' && m === key)) add(path, `section "${s.id}" names ${m} without linking it`);
    }
    const visuals = (main.match(/<figure\b[^>]*data-viz=/g) || []).length;
    if (visuals < kind.visuals) add(path, `draws ${visuals} visual(s); a ${kind.kind} page owes ${kind.visuals}`);
  }
}

if (findings.length) {
  for (const f of findings) console.error(`✗ ${f}`);
  console.error(`detail: ${findings.length} finding(s) over ${judged} detail pages, FAIL`);
  process.exit(1);
}
console.log(`detail: ${judged} detail pages (${gate.page.map((k) => `${keys[k.kind].length} ${k.kind}`).join(', ')}), every section present, filled, linked from the page and naming no application without its link, PASS`);
