// Plain-text extraction from the platform's Markdown and Elixir sources. Pure functions, shared
// by the miner and its tests.

// Markdown inline syntax to plain text: links keep their text, images and badges go, emphasis
// and code markers go, HTML tags go, whitespace collapses.
export function plain(md) {
  const codes = [];
  return String(md ?? '')
    .replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[\s(])[*_]([^*_\s][^*_]*?)[*_](?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)])
    .replace(/\s+/g, ' ')
    .trim();
}

// Czech prose is the insiders' summary in the platform's READMEs; the site is English.
const HACEK = /[ěščřžůťďňĚŠČŘŽŮŤĎŇ]/g;
const ACUTE = /[áéíóúýÁÉÍÓÚÝ]/g;
const CZECH_WORDS = /(?<![\p{L}])(je|jsou|pro|tato|tento|této|aplikace|které|který|nebo|také|přes|jako)(?![\p{L}])/giu;
export const isCzech = (text) => (String(text).match(HACEK) || []).length >= 1
  || (String(text).match(ACUTE) || []).length >= 3
  || (String(text).match(CZECH_WORDS) || []).length >= 2;

// The paragraphs of a Markdown text: blocks between blank lines, without headings, tables,
// lists, quotes, code fences and badge rows.
export function paragraphs(md, { quotes = false } = {}) {
  const blocks = [];
  let fence = false;
  let current = [];
  const flush = () => { if (current.length) blocks.push(current.join(' ')); current = []; };
  for (const raw of String(md ?? '').split('\n')) {
    const line = quotes ? raw.replace(/^\s*>\s?/, '') : raw;
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; flush(); continue; }
    if (fence) continue;
    if (!line.trim()) { flush(); continue; }
    if (/^\s*(#|\||>|[-*+] |\d+\. |<|\[!\[|!\[|---|===)/.test(line)) { flush(); continue; }
    current.push(line.trim());
  }
  flush();
  // A paragraph that ends in a colon introduces a list and one that starts in lower case
  // continues another; neither says anything on its own. Generated boilerplate says nothing.
  return blocks.map(plain).filter((p) => p.length >= 20 && !p.endsWith(':') && (!/^\p{Ll}/u.test(p) || /^[a-z][a-z0-9]*_[a-z0-9_]+\b/.test(p))
    && !/^Documentation for \w+\.?$/.test(p));
}

// The body of the first `## <heading>` (any level 2-4) whose title matches, up to the next
// heading of the same or a higher level.
export function section(md, title) {
  const lines = String(md ?? '').split('\n');
  const re = new RegExp(`^(#{2,4})\\s+${title.source ?? title}`, 'i');
  const start = lines.findIndex((l) => re.test(l));
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)[0].length;
  const end = lines.findIndex((l, i) => i > start && /^#+\s/.test(l) && l.match(/^#+/)[0].length <= level);
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
}

// At most `max` characters, cut after a whole sentence when one fits, else at a word with "…".
export function clip(text, max = 260) {
  const t = String(text ?? '').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  // "e.g. " and "i.e. " end no sentence.
  const masked = head.replace(/\b(e\.g|i\.e|etc|vs)\. /g, (m) => m.replace(/\. $/, '_ '));
  const stop = Math.max(masked.lastIndexOf('. '), masked.lastIndexOf('! '), masked.lastIndexOf('? '));
  if (stop > max * 0.45) return head.slice(0, stop + 1);
  return `${head.slice(0, head.lastIndexOf(' ')).replace(/[,;:\s—-]+$/, '')}…`;
}

// The English one-line description of an umbrella application, in order of trust:
// the README's Abstract, its bold tagline, the mix.exs description literal, its first English
// paragraph. -> { text, from } or null.
export function appDescription(readme, mixExs, moduledocSource = null) {
  const abstract = section(readme, 'Abstract');
  const fromAbstract = abstract && paragraphs(abstract).find((p) => p.length >= 40 && !isCzech(p));
  if (fromAbstract) return { text: clip(fromAbstract), from: 'README abstract' };
  const bold = String(readme ?? '').split('\n').map((l) => l.trim())
    .find((l) => /^\*\*[^*].{20,}\*\*\.?$/.test(l) && !isCzech(l));
  if (bold) return { text: clip(plain(bold)), from: 'README tagline' };
  const literal = String(mixExs ?? '').match(/(?:description:|@description)\s*"((?:[^"\\]|\\.){20,})"/);
  if (literal && !isCzech(literal[1])) return { text: clip(literal[1].replace(/\\"/g, '"')), from: 'mix.exs description' };
  const english = String(readme ?? '').split(/^##\s+Original English content/im)[1] ?? readme;
  const para = paragraphs(english).find((p) => p.length >= 40 && !isCzech(p) && !/^(This file|Navigation|Link|See )/i.test(p));
  if (para) return { text: clip(para), from: 'README' };
  const heredoc = String(mixExs ?? '').match(/description:\s*"""\n([\s\S]*?)"""/);
  const fromHeredoc = heredoc && paragraphs(heredoc[1]).find((p) => p.length >= 30 && !isCzech(p));
  if (fromHeredoc) return { text: clip(fromHeredoc), from: 'mix.exs description' };
  const doc = String(moduledocSource ?? '').match(/@moduledoc\s+(?:~[sS])?"""\n([\s\S]*?)"""/);
  const fromDoc = doc && paragraphs(doc[1]).find((p) => p.length >= 30 && !isCzech(p));
  if (fromDoc) return { text: clip(fromDoc), from: '@moduledoc' };
  return null;
}

// The umbrella applications an app's mix.exs depends on (`{:name, in_umbrella: true}`), and the
// count of its other declared dependencies.
export function mixDeps(mixExs) {
  const src = String(mixExs ?? '');
  const umbrella = [...src.matchAll(/\{:(\w+),[^}]*in_umbrella:\s*true/g)].map((m) => m[1]);
  const all = new Set([...src.matchAll(/^\s*\{:(\w+),\s*(?:"|~|">|in_umbrella|path|git|github|only|runtime|override)/gm)].map((m) => m[1]));
  for (const u of umbrella) all.delete(u);
  return { umbrella: [...new Set(umbrella)].sort(), external: all.size };
}

// A URL-safe slug.
export const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
