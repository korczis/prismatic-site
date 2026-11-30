#!/usr/bin/env node
// Every line is tested (rule project.new-code-tested): every executable line of the site's own
// scripts (static/js/**/*.js, not vendor/) and of scripts/**/*.mjs must have run in some test, or
// carry a written reason why it cannot.
//
//   static/js   the browser audit's coverage (scripts/e2e.mjs -> coverage/browser.json)
//   scripts     Node's own coverage of every gate's run (NODE_V8_COVERAGE=coverage/v8, set by
//               scripts/gates.mjs for the unit tests and every gate it starts)
//
// A line that cannot run under the tests says why, on itself or alone on the line above it:
//   // untested: <reason>
// or a block between `// untested-begin: <reason>` and `// untested-end`. Where the file belongs
// to another worker's lane, the reason lives in EXEMPT below (matched by the line's text, so it
// survives edits elsewhere in the file). Every exemption is printed with its reason in every run;
// a marker without a reason, or an EXEMPT entry that matches no line, fails.
//
// usage: node scripts/coverage.mjs [--node <dir>] [--browser <file>]
//   --node     default coverage/v8;  --browser  default coverage/browser.json
//   exit 0 when every executable line ran or is exempt, 1 otherwise
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliArgs } from './lib/cli.mjs';
import { INERT, lines, merge, paint } from './lib/v8lines.mjs';
import { walk } from './lib/site.mjs';

const opts = cliArgs({ '--node': '<dir>', '--browser': '<file>' });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NODE_DIR = opts.node || join(ROOT, 'coverage/v8');
const BROWSER = opts.browser || join(ROOT, 'coverage/browser.json');

// Lines no test can reach, each with its reason; `match` is a substring of the line's text.
export const EXEMPT = [
  { file: 'scripts/mine.mjs', match: "if (opts.fetch) execFileSync('git', ['-C', platformRoot, 'fetch', '--quiet', 'origin']", because: '--fetch talks to the private platform remote; tests mine a local fixture that has none' },
];

// Line -> reason, from the markers in a source; and the markers without a reason.
export function exemptions(source) {
  const marker = /(?:^|[\s;{}(),])\/\/\s*untested(-begin|-end)?(?::\s*([^`]*?))?\s*$/;
  const exempt = new Map();
  const bad = [];
  let block = null;
  source.split('\n').forEach((text, i) => {
    const m = marker.exec(text);
    const n = i + 1;
    if (m && m[1] === '-end') { if (block === null) bad.push(n); block = null; return; }
    if (m && m[1] === '-begin') { if (!m[2]) bad.push(n); block = (m[2] || '').trim(); return; }
    if (block !== null) { exempt.set(n, block); return; }
    if (!m) return;
    if (!m[2]) { bad.push(n); return; }
    exempt.set(n, m[2].trim());
    if (text.trim().startsWith('//')) exempt.set(n + 1, m[2].trim());
  });
  if (block !== null) bad.push(source.split('\n').length);
  return { exempt, bad };
}


// File -> { covered, uncovered } from Node's coverage files.
function nodeCoverage(dir) {
  const painted = new Map();
  if (!existsSync(dir)) return painted;
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    let data;
    try { data = JSON.parse(readFileSync(join(dir, name), 'utf8')); } catch { continue; }
    for (const entry of data.result || []) {
      if (!entry.url || !entry.url.startsWith('file://')) continue;
      const path = fileURLToPath(entry.url);
      // A test runs a script in a copy of the repository (test/helpers/sandbox.mjs, site-copy-*);
      // it counts for the repository's file when the source is the same, byte for byte.
      const copy = path.match(/\/site-copy-[^/]+\/((?:scripts|ops)\/.+\.mjs)$/);
      const file = copy ? copy[1] : relative(ROOT, path);
      if (!/^(scripts|ops)\/.+\.mjs$/.test(file) || !existsSync(join(ROOT, file))) continue;
      const source = readFileSync(join(ROOT, file), 'utf8');
      if (copy && (!existsSync(path) || readFileSync(path, 'utf8') !== source)) continue;
      const state = paint(source, entry.functions);
      painted.set(file, painted.has(file) ? merge(painted.get(file), state) : state);
    }
  }
  const out = new Map();
  for (const [file, state] of painted) out.set(file, lines(readFileSync(join(ROOT, file), 'utf8'), state));
  return out;
}

const executable = (source) => source.split('\n').flatMap((t, i) => (INERT.test(t) ? [] : [i + 1]));

function main() {
  const node = nodeCoverage(NODE_DIR);
  const browser = existsSync(BROWSER) ? JSON.parse(readFileSync(BROWSER, 'utf8')) : null;
  const files = [
    ...walk(join(ROOT, 'scripts')).filter((f) => f.endsWith('.mjs')),
    ...(existsSync(join(ROOT, 'ops')) ? walk(join(ROOT, 'ops')) : []).filter((f) => f.endsWith('.mjs')),
    ...(existsSync(join(ROOT, 'static/js')) ? walk(join(ROOT, 'static/js')) : []).filter((f) => f.endsWith('.js') && !f.includes('/vendor/')),
  ].map((f) => relative(ROOT, f)).sort();
  const missing = [];
  const listed = [];
  const used = new Set();
  let judged = 0;
  if (!node.size) missing.push(`no Node coverage in ${relative(ROOT, NODE_DIR)} (run node scripts/gates.mjs run)`);
  if (!browser) missing.push(`no browser coverage at ${relative(ROOT, BROWSER)} (run node scripts/e2e.mjs)`);
  for (const file of files) {
    const source = readFileSync(join(ROOT, file), 'utf8');
    const text = source.split('\n');
    const reading = file.startsWith('static/') ? browser && browser[file] : node.get(file);
    if ((file.startsWith('static/') && !browser) || (!file.startsWith('static/') && !node.size)) continue;
    // A file no test loaded is wholly unread.
    const uncovered = reading ? reading.uncovered : executable(source);
    const { exempt, bad } = exemptions(source);
    for (const n of bad) missing.push(`${file}:${n}: an untested marker without a reason, or a block left open`);
    for (const n of uncovered) {
      judged += 1;
      const line = text[n - 1];
      const entry = EXEMPT.find((e) => e.file === file && line.includes(e.match));
      if (entry) { used.add(entry); listed.push(`${file}:${n}: ${entry.because}`); continue; }
      if (exempt.has(n)) { listed.push(`${file}:${n}: ${exempt.get(n)}`); continue; }
      missing.push(`${file}:${n}: never ran under the tests: ${line.trim().slice(0, 100)}`);
    }
  }
  // A stale exemption is named first: it is short, and it must never drown under a long list.
  for (const e of EXEMPT) {
    const src = existsSync(join(ROOT, e.file)) ? readFileSync(join(ROOT, e.file), 'utf8') : '';
    if (!src.includes(e.match)) missing.unshift(`${e.file}: an EXEMPT entry matches no line (${e.match.slice(0, 60)}…); remove it`);
  }
  for (const l of listed) console.log(`exempt  ${l}`);
  for (const m of missing) console.error(`missing ${m}`);
  console.log(`coverage: ${files.length} files, ${judged} executable line(s) not run by the tests: ${listed.length} exempt with a reason, ${missing.length} problem(s)`);
  // exitCode, not exit(): a long report written to a pipe is flushed before the process ends.
  process.exitCode = missing.length ? 1 : 0;
}

// Run as a script (also from a symlinked temporary directory), not when a test imports it.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
