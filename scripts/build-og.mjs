#!/usr/bin/env node
// Derives every page's Open Graph image (1200x630) from its front matter: the title, the
// description, extra.og_kicker (what kind of page it is) and extra.og_stat (a measured fact of the
// page), with the page's address at the bottom. The card is an SVG drawn deterministically here and
// rendered with rsvg-convert, then quantised with pngquant; only the PNG is kept, under
// static/og/<extra.og>.png, the name templates/partials/seo.html points og:image and twitter:image at.
//
// data/og.json records, per card, the hash of the SVG it was rendered from and of the PNG, so a card
// left behind by a changed title is caught without rendering anything (CI runs --check only and
// needs neither tool). A card is rendered again only when its SVG changed.
//
// usage: node scripts/build-og.mjs            render what changed, remove orphans
//        node scripts/build-og.mjs --check    exit 1 when a card is missing, stale, not 1200x630,
//                                             not the recorded render, over 120 KB, or orphaned
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'smol-toml';
import { cliArgs } from './lib/cli.mjs';

const opts = cliArgs({ '--check': true }, { derived: true });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'static/og');
const RECORD = join(ROOT, 'data/og.json');
const W = 1200;
const H = 630;
const MAX_BYTES = 120 * 1024;
const HOST = 'korczis.github.io/prismatic-site';

const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Inter's advance widths, roughly, in em: enough to wrap without overflowing the card.
const width = (text, size, bold) => [...text].reduce((w, ch) => w + (/[ il.,:;'|!]/.test(ch) ? 0.28 : /[mwMW@]/.test(ch) ? 0.86 : /[A-Z0-9]/.test(ch) ? 0.66 : 0.55), 0) * size * (bold ? 1.04 : 1);
export function wrap(text, size, max, lines, bold = false) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const out = [];
  let line = '';
  for (let i = 0; i < words.length; i += 1) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (width(next, size, bold) <= max) { line = next; continue; }
    if (line) out.push(line);
    line = words[i];
    if (out.length === lines) break;
  }
  if (out.length < lines && line) out.push(line);
  const used = out.join(' ').split(/\s+/).length;
  if (used < words.length && out.length) out[out.length - 1] = `${out[out.length - 1].replace(/[,;:.—-]*$/, '')}…`;
  return out.slice(0, lines);
}

function pages() {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  return walk(join(ROOT, 'content')).filter((f) => f.endsWith('.md')).map((file) => {
    const fm = parse(readFileSync(file, 'utf8').split('+++')[1]);
    const rel = relative(join(ROOT, 'content'), file);
    const path = `/${rel.replace(/(^|\/)_index\.md$/, '$1').replace(/\.md$/, '/')}`.replace(/\/+$/, '/');
    return { file: rel, key: fm.extra?.og, path, title: fm.title, description: fm.description, kicker: fm.extra?.og_kicker || fm.extra?.eyebrow || 'Prismatic', stat: fm.extra?.og_stat || null };
  }).sort((a, b) => a.key.localeCompare(b.key));
}

// The page's address for the card's corner, shortened in the middle when it would reach the brand.
export function address(path) {
  const full = `${HOST}${path}`;
  if (width(full, 20) <= 760) return full;
  const keep = Math.floor(full.length * (760 / width(full, 20))) - 1;
  return `${full.slice(0, Math.ceil(keep / 2))}…${full.slice(full.length - Math.floor(keep / 2))}`;
}

export function card(p, site) {
  const home = p.key === 'index';
  const title = home ? 'Due diligence and OSINT you can check, as one platform.' : p.title;
  const description = home ? site.description : (p.description || site.description);
  // A long identifier (prismatic_osint_business_financial) is one word: the size shrinks until
  // the longest word fits the column, never below 36.
  let titleSize = title.length > 60 ? 50 : 60;
  while (titleSize > 36 && Math.max(...title.split(/\s+/).map((w) => width(w, titleSize, true))) > 780) titleSize -= 2;
  const titleLines = wrap(title, titleSize, 780, 3, true);
  const descLines = wrap(description, 26, 780, titleLines.length > 2 ? 2 : 3);
  const top = 200;
  const lh = titleSize * 1.12;
  const descTop = top + titleLines.length * lh + 22;
  const pill = p.stat ? esc(p.stat) : null;
  const pillW = pill ? Math.min(760, width(p.stat, 22) + 44) : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#111827"/><stop offset="1" stop-color="#172554"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<g opacity="0.95">
  <path d="M760 352 H905" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
  <path d="M1000 150 L1130 410 H870 Z" fill="#1d4ed8" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
  <path d="M1066 280 L1200 230" stroke="#eda100" stroke-width="7" stroke-linecap="round"/>
  <path d="M1080 312 L1200 306" stroke="#1baf7a" stroke-width="7" stroke-linecap="round"/>
  <path d="M1094 344 L1200 382" stroke="#e87ba4" stroke-width="7" stroke-linecap="round"/>
</g>
<g font-family="Inter, Helvetica, Arial, sans-serif">
  <text x="72" y="96" fill="#ffffff" font-size="34" font-weight="700">Prismatic</text>
  <text x="72" y="150" fill="#93c5fd" font-size="22" font-weight="600" letter-spacing="2.5">${esc(p.kicker.toUpperCase())}</text>
  ${titleLines.map((l, i) => `<text x="72" y="${Math.round(top + i * lh + titleSize * 0.8)}" fill="#ffffff" font-size="${titleSize}" font-weight="800">${esc(l)}</text>`).join('\n  ')}
  ${descLines.map((l, i) => `<text x="72" y="${Math.round(descTop + i * 36 + 26)}" fill="#d1d5db" font-size="26">${esc(l)}</text>`).join('\n  ')}
  ${pill ? `<rect x="72" y="526" rx="22" width="${Math.round(pillW)}" height="44" fill="#1e3a8a"/><text x="94" y="556" fill="#dbeafe" font-size="22" font-weight="600">${pill}</text>` : ''}
  <text x="${W - 72}" y="94" fill="#9ca3af" font-size="20" text-anchor="end">${esc(address(p.path))}</text>
</g>
</svg>
`;
}

// PNG dimensions from the IHDR chunk.
export function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const site = parse(readFileSync(join(ROOT, 'zola.toml'), 'utf8'));
const record = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : {};
const list = pages();
const findings = [];
const next = {};
let rendered = 0;
for (const p of list) {
  if (!p.key) { findings.push(`${p.file}: no extra.og key`); continue; }
  const svg = card(p, site);
  const svgHash = sha(svg);
  const png = join(OUT, `${p.key}.png`);
  const have = existsSync(png) ? readFileSync(png) : null;
  const fresh = have && record[p.key]?.svg === svgHash && record[p.key]?.png === sha(have);
  if (opts.check) {
    if (!have) { findings.push(`static/og/${p.key}.png: missing (${p.file})`); continue; }
    if (!fresh) findings.push(`static/og/${p.key}.png: stale against its card (${p.file})`);
    const size = pngSize(have);
    if (!size || size.width !== W || size.height !== H) findings.push(`static/og/${p.key}.png: not ${W}x${H}`);
    if (have.length > MAX_BYTES) findings.push(`static/og/${p.key}.png: ${have.length} bytes, over ${MAX_BYTES}`);
    next[p.key] = record[p.key];
    continue;
  }
  if (fresh) { next[p.key] = record[p.key]; continue; }
  mkdirSync(OUT, { recursive: true });
  execFileSync('rsvg-convert', ['-w', String(W), '-h', String(H), '-f', 'png', '-o', png], { input: svg });
  execFileSync('pngquant', ['--force', '--speed', '1', '--strip', '--ext', '.png', '24', png]);
  next[p.key] = { svg: svgHash, png: sha(readFileSync(png)) };
  rendered += 1;
}
const keys = new Set(list.map((p) => `${p.key}.png`));
const orphans = existsSync(OUT) ? readdirSync(OUT).filter((f) => !keys.has(f)) : [];
if (opts.check) {
  for (const o of orphans) findings.push(`static/og/${o}: no page has this card`);
  if (findings.length) {
    for (const f of findings.slice(0, 40)) console.error(`✗ og: ${f}`);
    console.error(`og: ${findings.length} finding(s), FAIL`);
    process.exit(1);
  }
  console.log(`og: ${list.length} cards current, ${W}x${H}, each under ${MAX_BYTES / 1024} KB`);
  process.exit(0);
}
for (const o of orphans) unlinkSync(join(OUT, o));
writeFileSync(RECORD, `${JSON.stringify(Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b))), null, 1)}\n`);
console.log(`og: ${list.length} cards, ${rendered} rendered, ${orphans.length} orphan(s) removed`);
