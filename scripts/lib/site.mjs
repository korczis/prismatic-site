// The built site as data, for the gates that read it (check-seo, check-links, e2e): every page
// (an index.html) with its address, and small HTML readers. Regular expressions are enough here:
// the HTML is Zola's output from this repository's own templates, not arbitrary markup.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export const BASE = 'https://korczis.github.io/prismatic-site';

export function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

// -> [{ file, rel, path, html }]: path is the address below the base, '/' for the home page.
export function pages(dir) {
  if (!existsSync(dir)) throw new Error(`no built site at ${dir}`);
  return walk(dir).filter((f) => f.endsWith('/index.html') || f === join(dir, 'index.html')).map((file) => {
    const rel = relative(dir, file);
    const path = `/${rel.replace(/index\.html$/, '')}`;
    return { file, rel, path, html: readFileSync(file, 'utf8') };
  }).sort((a, b) => a.path.localeCompare(b.path));
}

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// Every value of an attribute on tags of a name: attrs(html, 'meta') -> [{ name, content, ... }].
export function tags(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map((m) => {
    const out = {};
    for (const a of m[1].matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) out[a[1].toLowerCase()] = decode(a[3] ?? a[4]);
    return out;
  });
}

export const meta = (html, key) => tags(html, 'meta').filter((t) => t.name === key || t.property === key).map((t) => t.content);
export const text = (s) => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

// The size of a PNG from its IHDR chunk, or null when the bytes are not a PNG.
export function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}
