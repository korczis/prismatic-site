#!/usr/bin/env node
// The detail gate over a built site (rules project.detail-pages-are-complete and
// project.every-page-teaches). What it judges is listed under the `detail` gate in data/gates.toml.
//
// The page contract, on every page of the built site:
//   - the five blocks (gate.block: what it is, why it matters, explore, learn, connected) are there
//     as data-block="<id>" inside #page-contract, in order, each with something in it, and Explore
//     holds at least one interactive element (a button, a field or a visual);
//   - data-contract-source names the commit data/platform.json was mined at: a page built from an
//     older derivation is stale;
//   - every page its "Linked from" list names exists and really links to it, outside its own
//     contract block;
//   - its Markdown for language models (/md/…) exists, and static/llms.txt lists its address.
//
// The detail pages (gate.page: landing, domain, application), for every one the data knows:
//   - every section (gate.section) is there as data-detail="<id>", in order, filled (a visual, or
//     at least 30 characters of text besides its headings), and linked from the page's own
//     navigation (href="#<id>");
//   - it draws at least the visuals its kind owes;
//   - no section names an application without linking it (the page's own name excepted; code in
//     <pre> names identifiers by design and is left as it is);
//   - a section with a share card (data-share-card) shows the page's own Open Graph card, the one
//     its og:image names, and that image exists.
//
// usage: node scripts/check-detail.mjs [--site <dir>]
//   exit 0 clean, 1 on any finding (each printed as <page>: <reason>)
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'smol-toml';
import { cliArgs } from './lib/cli.mjs';
import { NAME_AFTER, NAME_BEFORE } from './lib/detail.mjs';
import { meta, pages, text } from './lib/site.mjs';

const opts = cliArgs({ '--site': '<dir>' });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = resolve(opts.site || 'public');
const data = JSON.parse(readFileSync(join(ROOT, 'data/platform.json'), 'utf8'));
const gate = parse(readFileSync(join(ROOT, 'data/gates.toml'), 'utf8')).gate.find((g) => g.id === 'detail');
if (!gate || !gate.page || !gate.section || !gate.block) {
  console.error('✗ detail: data/gates.toml has no detail gate with its blocks, pages and sections');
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
// The element carrying an attribute, or ''.
const find = (html, attr) => {
  const at = html.indexOf(attr);
  return at < 0 ? '' : element(html, html.lastIndexOf('<', at));
};
const main = (html) => (/<main\b[\s\S]*<\/main>/.exec(html) || [''])[0];
const words = (html) => text(html.replace(/<h[1-6]\b[\s\S]*?<\/h[1-6]>/gi, ''));
// A link's address as a path below the site's base: '/apps/x/' from 'https://…/prismatic-site/apps/x/?a=b#c'.
const below = (href) => {
  const m = /^(?:https?:\/\/[^/]+)?(?:\/prismatic-site)?(\/[^?#"]*)/.exec(href.replace(/&amp;/g, '&'));
  return m ? m[1] : null;
};
const hrefs = (html) => new Set([...html.matchAll(/\shref="([^"]+)"/g)].map((m) => below(m[1])).filter(Boolean));

// ---------------------------------------------------------------------------------------------
// The page contract, on every page.
const llms = existsSync(join(site, 'llms.txt')) ? readFileSync(join(site, 'llms.txt'), 'utf8') : '';
const contractOf = new Map(list.map((p) => [p.path, find(p.html, 'id="page-contract"')]));
let contracts = 0;
for (const page of list) {
  const c = contractOf.get(page.path);
  if (!c) { add(page.path, 'no page contract (#page-contract)'); continue; }
  contracts += 1;
  let last = -1;
  for (const b of gate.block) {
    const at = c.indexOf(`data-block="${b.id}"`);
    if (at < 0) { add(page.path, `contract: no "${b.id}" block (${b.title})`); continue; }
    if (at < last) add(page.path, `contract: block "${b.id}" is out of order`);
    last = at;
    const html = element(c, c.lastIndexOf('<', at));
    if (words(html).length < 20) add(page.path, `contract: block "${b.id}" (${b.title}) is empty`);
    if (b.id === 'explore' && !/<(button|input|select|figure)\b/.test(html)) add(page.path, 'contract: Explore holds nothing interactive');
  }
  const source = (/data-contract-source="([^"]*)"/.exec(c) || [])[1];
  if (source !== data.source.short) add(page.path, `contract: stale, derived at ${source || 'no commit'} while data/platform.json is at ${data.source.short} (npm run derive, then build)`);
  for (const path of [...find(c, 'data-connected="in"').matchAll(/\shref="([^"]+)"/g)].map((m) => below(m[1]))) {
    const from = byPath.get(path);
    if (!from) { add(page.path, `contract: "Linked from" names ${path}, which is not a page`); continue; }
    const own = contractOf.get(path) || '';
    if (!hrefs(from.html.replace(own, '')).has(page.path)) add(page.path, `contract: "Linked from" names ${path}, which does not link here`);
  }
  const md = (/data-copy-url="([^"]+)"/.exec(c) || [])[1];
  if (!md || !existsSync(join(site, below(md) || ''))) add(page.path, `contract: no Markdown for language models${md ? ` at ${below(md)}` : ''}`);
  if (!llms.includes(`prismatic-site${page.path}`) && !llms.includes(`prismatic-site${page.path.replace(/\/$/, '')})`)) add(page.path, 'llms.txt does not list it');
}

// ---------------------------------------------------------------------------------------------
// The detail pages.
const names = data.apps.map((a) => a.name).sort((a, b) => b.length - a.length);
const nameRe = new RegExp(`${NAME_BEFORE}(${names.join('|')})${NAME_AFTER}`, 'g');
const keys = { landing: [''], domain: data.domains.map((d) => d.id), app: data.apps.map((a) => a.name) };
let judged = 0;
for (const kind of gate.page) {
  if (!keys[kind.kind]) { add(kind.path, `unknown kind of detail page "${kind.kind}" (landing, domain or app)`); continue; }
  const sections = gate.section.filter((s) => s.page === kind.kind);
  for (const key of keys[kind.kind]) {
    const path = kind.path.replace('<key>', key);
    const page = byPath.get(path);
    if (!page) { add(path, `missing: the ${kind.kind} page${key ? ` of ${key}` : ''}`); continue; }
    judged += 1;
    const body = main(page.html).replace(contractOf.get(path) || '', '');
    let last = -1;
    for (const s of sections) {
      const at = body.indexOf(`data-detail="${s.id}"`);
      if (at < 0) { add(path, `no section "${s.id}" (${s.title})`); continue; }
      if (at < last) add(path, `section "${s.id}" is out of the listed order`);
      last = at;
      const html = element(body, body.lastIndexOf('<', at));
      if (!/<figure\b[^>]*data-viz=/.test(html) && words(html).length < 30) add(path, `section "${s.id}" (${s.title}) is empty`);
      if (!body.includes(`href="#${s.id}"`)) add(path, `the page's navigation does not link section "${s.id}"`);
      // Code names identifiers by design and is copied as it is: links stay out of it.
      const loose = text(html.replace(/<a\b[\s\S]*?<\/a>/gi, ' ').replace(/<(script|pre)\b[\s\S]*?<\/\1>/gi, ' '));
      for (const m of new Set([...loose.matchAll(nameRe)].map((x) => x[1]))) if (!(kind.kind === 'app' && m === key)) add(path, `section "${s.id}" names ${m} without linking it`);
      const card = (/data-share-card="([^"]*)"/.exec(html) || [])[1];
      if (card !== undefined) {
        const image = below(meta(page.html, 'og:image')[0] || '');
        if (image !== `/og/${card}.png`) add(path, `section "${s.id}" shows the share card ${card}, but og:image is ${image || 'missing'}`);
        else if (!existsSync(join(site, image))) add(path, `its share card ${image} does not exist`);
      }
    }
    const visuals = (body.match(/<figure\b[^>]*data-viz=/g) || []).length;
    if (visuals < kind.visuals) add(path, `draws ${visuals} visual(s); a ${kind.kind} page owes ${kind.visuals}`);
  }
}

if (findings.length) {
  for (const f of findings) console.error(`✗ ${f}`);
  console.error(`detail: ${findings.length} finding(s) over ${contracts} page contracts and ${judged} detail pages, FAIL`);
  process.exit(1);
}
console.log(`detail: ${contracts} pages carry the five-block contract from commit ${data.source.short}, each "Linked from" verified, Markdown and llms.txt present; ${judged} detail pages (${gate.page.map((k) => `${keys[k.kind].length} ${k.kind}`).join(', ')}) complete, PASS`);
