#!/usr/bin/env node
// SEO and social gate over a built site (rule project.seo-complete). Every page (an index.html):
//   - one <title> of 10-70 characters and a meta description of 50-160, both unique on the site;
//   - <html lang>, exactly one <h1>, one canonical equal to the base plus the page's address;
//   - Open Graph: og:type, og:site_name, og:title, og:description, og:url (the canonical),
//     og:image 1200x630 that exists in the built site as a PNG of that size;
//   - twitter:card summary_large_image with title, description and image;
//   - every JSON-LD block parses, and every page but the home page carries a BreadcrumbList;
//   - sitemap.xml lists every page and nothing else, robots.txt names the sitemap.
// 404.html is checked for a title and a language only (search engines never index it).
//
// usage: node scripts/check-seo.mjs [--site <dir>] [--base <url>]
//   --site  default public/ (a production build: npm run build)
//   --base  default https://korczis.github.io/prismatic-site
//   exit 0 clean, 1 on any finding, each printed as <page>: <reason>
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cliArgs } from './lib/cli.mjs';
import { BASE, meta, pages, pngSize, tags, text } from './lib/site.mjs';

const opts = cliArgs({ '--site': '<dir>', '--base': '<url>' });
const site = resolve(opts.site || 'public');
const base = (opts.base || BASE).replace(/\/$/, '');
// Duplicates allowed, each with its reason. None today.
const EXEMPT = [];

const findings = [];
const add = (page, reason) => findings.push(`${page}: ${reason}`);
const one = (page, label, values) => {
  if (values.length !== 1) { add(page, `${values.length} ${label} (expected exactly one)`); return null; }
  return values[0];
};

let list;
try {
  list = pages(site);
} catch (error) {
  console.error(`✗ seo: ${error.message}`);
  process.exit(1);
}
const titles = new Map();
const descriptions = new Map();
for (const p of list) {
  const html = p.html;
  const url = `${base}${p.path}`;
  if (!/<html[^>]*\slang="[a-z]{2}/.test(html)) add(p.path, 'no <html lang>');
  const title = one(p.path, '<title>', [...html.matchAll(/<title>([\s\S]*?)<\/title>/g)].map((m) => text(m[1])));
  if (title !== null && (title.length < 10 || title.length > 70)) add(p.path, `title is ${title.length} characters (10-70)`);
  const description = one(p.path, 'meta description', meta(html, 'description'));
  if (description !== null && (description.length < 50 || description.length > 160)) add(p.path, `description is ${description.length} characters (50-160)`);
  if (title) titles.set(title, [...(titles.get(title) || []), p.path]);
  if (description) descriptions.set(description, [...(descriptions.get(description) || []), p.path]);
  const h1 = (html.match(/<h1\b/g) || []).length;
  if (h1 !== 1) add(p.path, `${h1} <h1> (expected exactly one)`);
  const canonical = one(p.path, 'canonical link', tags(html, 'link').filter((l) => l.rel === 'canonical').map((l) => l.href));
  if (canonical !== null && canonical !== url) add(p.path, `canonical ${canonical} is not ${url}`);
  for (const key of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'twitter:title', 'twitter:description', 'twitter:image']) {
    const v = meta(html, key);
    if (v.length !== 1 || !v[0]) add(p.path, `${key}: ${v.length ? 'empty' : 'missing'}${v.length > 1 ? ' or repeated' : ''}`);
  }
  if (meta(html, 'og:url')[0] && meta(html, 'og:url')[0] !== url) add(p.path, 'og:url is not the canonical address');
  if (meta(html, 'twitter:card')[0] !== 'summary_large_image') add(p.path, 'twitter:card is not summary_large_image');
  if (meta(html, 'og:image:width')[0] !== '1200' || meta(html, 'og:image:height')[0] !== '630') add(p.path, 'og:image is not declared 1200x630');
  const image = meta(html, 'og:image')[0];
  if (image) {
    if (!image.startsWith(`${base}/og/`)) add(p.path, `og:image ${image} is not under ${base}/og/`);
    else {
      const file = join(site, image.slice(base.length));
      if (!existsSync(file)) add(p.path, `og:image ${image.slice(base.length)} is missing from the built site`);
      else {
        const size = pngSize(readFileSync(file));
        if (!size || size.width !== 1200 || size.height !== 630) add(p.path, `og:image ${image.slice(base.length)} is ${size ? `${size.width}x${size.height}` : 'not a PNG'} (1200x630)`);
      }
    }
    if (meta(html, 'twitter:image')[0] !== image) add(p.path, 'twitter:image differs from og:image');
  }
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (!blocks.length) add(p.path, 'no JSON-LD');
  const types = [];
  for (const b of blocks) {
    try {
      const json = JSON.parse(b);
      for (const node of json['@graph'] || [json]) types.push(node['@type']);
    } catch (error) {
      add(p.path, `JSON-LD does not parse: ${error.message}`);
    }
  }
  if (p.path !== '/' && blocks.length && !types.includes('BreadcrumbList')) add(p.path, 'no BreadcrumbList in the JSON-LD');
}
const exempt = new Set(EXEMPT.map((e) => e.value));
for (const [label, map] of [['title', titles], ['description', descriptions]]) {
  for (const [value, where] of map) if (where.length > 1 && !exempt.has(value)) add(where.join(', '), `share one ${label}`);
}

// 404, sitemap, robots.
const notFound = join(site, '404.html');
if (!existsSync(notFound)) add('/404.html', 'missing');
else {
  const html = readFileSync(notFound, 'utf8');
  if (!/<title>[^<]{10,}<\/title>/.test(html)) add('/404.html', 'no title');
  if (!/<html[^>]*\slang=/.test(html)) add('/404.html', 'no <html lang>');
}
const sitemapFile = join(site, 'sitemap.xml');
if (!existsSync(sitemapFile)) add('/sitemap.xml', 'missing');
else {
  const listedUrls = new Set([...readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const built = new Set(list.map((p) => `${base}${p.path}`));
  for (const u of built) if (!listedUrls.has(u)) add('/sitemap.xml', `does not list ${u.slice(base.length)}`);
  for (const u of listedUrls) if (!built.has(u)) add('/sitemap.xml', `lists ${u} which is not a page`);
}
const robots = join(site, 'robots.txt');
if (!existsSync(robots) || !readFileSync(robots, 'utf8').includes(`Sitemap: ${base}/sitemap.xml`)) add('/robots.txt', 'does not name the sitemap');

if (findings.length) {
  for (const f of findings.slice(0, 200)) console.error(`✗ ${f}`);
  console.error(`seo: ${findings.length} finding(s) over ${list.length} pages, FAIL`);
  process.exit(1);
}
console.log(`seo: ${list.length} pages, titles and descriptions unique and within length, canonical, Open Graph, Twitter, JSON-LD, sitemap and robots, PASS`);
