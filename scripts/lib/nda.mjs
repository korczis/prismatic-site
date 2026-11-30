// The NDA denylist as a library (scripts/mine.mjs, scripts/check-nda.mjs).
// The names never live in this repository, which is public. They come from the environment
// (NDA_DENYLIST, newline-separated; CI sets it from a secret) or, locally, from two owner-level
// files outside any repository:
//   ~/.config/korczis-hub/nda-denylist.txt   the owner's names for every public repository
//   ~/.config/prismatic-site/nda-denylist.txt  the subjects and clients of the platform's cases
// Callers report only where a name matched, never which one.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const DENYLIST_FILES = [
  join(homedir(), '.config/korczis-hub/nda-denylist.txt'),
  join(homedir(), '.config/prismatic-site/nda-denylist.txt'),
];

const lines = (text) => text.split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);

// -> { names: [string], sources: [where the names came from] }
export function loadDenylist({ env = process.env, files = DENYLIST_FILES } = {}) {
  const names = new Set();
  const sources = [];
  if (env.NDA_DENYLIST) {
    lines(env.NDA_DENYLIST).forEach((n) => names.add(n));
    sources.push('NDA_DENYLIST');
  } else {
    for (const file of files) {
      if (!existsSync(file)) continue;
      lines(readFileSync(file, 'utf8')).forEach((n) => names.add(n));
      sources.push(file.replace(homedir(), '~'));
    }
  }
  return { names: [...names].filter((n) => n.length >= 2), sources };
}

const strip = (text) => text.normalize('NFD').replace(/\p{M}/gu, '');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One case-insensitive, whole-word matcher over every name, also blind to diacritics. An
// underscore counts as a word boundary, so an identifier that embeds a name still matches.
export function compileDenylist(names) {
  if (!names.length) return () => false;
  // A name of several words matches whatever joins them: a space in prose, a hyphen in a URL slug
  // (jan-novak), an underscore or a dot in an identifier. Matching only the space let slugs through.
  const alternation = names.map((n) => escapeRe(strip(n)).replace(/ +/g, '[\\s_.-]+')).sort((a, b) => b.length - a.length).join('|');
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternation})(?![\\p{L}\\p{N}])`, 'iu');
  return (text) => re.test(text) || re.test(strip(text));
}

// Line numbers (1-based) of a text where a denylisted name appears.
export function matchingLines(test, text) {
  const hits = [];
  text.split('\n').forEach((line, i) => { if (test(line)) hits.push(i + 1); });
  return hits;
}
