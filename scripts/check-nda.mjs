#!/usr/bin/env node
// NDA gate: no name under a confidentiality agreement may reach this public repository or the
// site built from it (rule project.nda-never-named). The names are never in the repository
// (scripts/lib/nda.mjs says where they come from); this gate scans, case-insensitively, blind to
// diacritics and as whole words:
//   - every tracked text file, and every untracked file git would add (binaries and vendor
//     bundles are skipped; data/platform.json is scanned like everything else);
//   - the built site, when given a directory (--site public);
//   - every commit message in <base>..HEAD and the branch name.
// It prints only "<file>:<line> matches a denylisted name", never the name.
//
// With no denylist it skips locally (exit 0) but fails in CI (CI set): there a missing list means
// the secret was never set. In CI a missing base ref fails too, unless the branch is the base's
// first push (no base exists anywhere), when every commit is scanned instead.
// --secret writes the composed list to a pipe, never to a terminal and never in CI, for the owner:
//   node scripts/check-nda.mjs --secret | gh secret set NDA_DENYLIST -R korczis/prismatic-site
//
// usage: node scripts/check-nda.mjs [--site <dir>] [--root <repository>] [--base <ref>]
//        node scripts/check-nda.mjs --secret | <consumer>
//        exit 0 clean or skipped, 1 on a match or a missing list in CI, 2 on bad arguments or
//        --secret to a terminal or in CI
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileDenylist, loadDenylist, matchingLines } from './lib/nda.mjs';
import { cliArgs } from './lib/cli.mjs';

const flags = cliArgs({ '--site': '<dir>', '--root': '<repository>', '--base': '<ref>', '--secret': true });
const opts = {
  root: flags.root ? resolve(flags.root) : join(dirname(fileURLToPath(import.meta.url)), '..'),
  site: flags.site ? resolve(flags.site) : null,
  base: flags.base || 'origin/master',
};

const { names, sources } = loadDenylist();
const SECRET_COMMAND = 'node scripts/check-nda.mjs --secret | gh secret set NDA_DENYLIST -R korczis/prismatic-site';
if (flags.secret) {
  // The names leave this process only into a pipe the owner wrote: never a screen, a log or CI.
  if (process.env.CI) { console.error('✗ nda: --secret never runs in CI'); process.exit(2); }
  if (process.stdout.isTTY) { console.error(`✗ nda: --secret writes the names only into a pipe: ${SECRET_COMMAND}`); process.exit(2); } // untested: needs a terminal on stdout; every test runs on pipes
  if (!names.length) { console.error('✗ nda: no denylist here to write'); process.exit(1); }
  process.stdout.write(`${names.join('\n')}\n`);
  console.error(`nda: ${names.length} names from ${sources.join(' and ')} written to the pipe`);
  process.exit(0);
}
if (!names.length) {
  if (process.env.CI) {
    console.error('✗ nda: no denylist in CI. The owner sets it once with:');
    console.error(`  ${SECRET_COMMAND}`);
    process.exit(1);
  }
  console.log('nda: skipped: no denylist (NDA_DENYLIST or the owner-level files of scripts/lib/nda.mjs)');
  process.exit(0);
}
const test = compileDenylist(names);
const findings = [];
const git = (...a) => spawnSync('git', ['-C', opts.root, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });

// Vendor bundles are third-party code built from node_modules; a minified bundle is one long line.
const SKIP = /(^|\/)(node_modules|vendor)\/|\.min\.(js|css)$|\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|otf|zip|gz)$/i;
function scanFile(path, label) {
  if (SKIP.test(label)) return 0;
  if (!existsSync(path) || statSync(path).size > 8 << 20) return 0;
  const buffer = readFileSync(path);
  if (buffer.subarray(0, 8000).includes(0)) return 0; // binary
  for (const line of matchingLines(test, buffer.toString('utf8'))) findings.push(`${label}:${line} matches a denylisted name`);
  return 1;
}

// 1. The repository's files: tracked, plus untracked ones git would add.
const listed = git('ls-files', '-z', '--cached', '--others', '--exclude-standard');
if (listed.status !== 0) {
  console.error(`✗ nda: ${opts.root} is not a git repository`);
  process.exit(2);
}
let files = 0;
for (const rel of new Set(listed.stdout.split('\0').filter(Boolean))) files += scanFile(join(opts.root, rel), rel);

// 2. The built site.
let pages = 0;
if (opts.site) {
  if (!existsSync(opts.site)) {
    console.error(`✗ nda: no site at ${opts.site}`);
    process.exit(2);
  }
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  for (const file of walk(opts.site)) pages += scanFile(file, `site/${relative(opts.site, file)}`);
}

// 3. What this branch adds to history: its commit messages and its name.
const hasHead = git('rev-parse', '--verify', '--quiet', 'HEAD').status === 0;
const hasBase = git('rev-parse', '--verify', '--quiet', opts.base).status === 0;
let range = 'no commits yet';
let commits = 0;
if (hasHead) {
  // Without the base (a first push, or a local repository with no remote) every commit is read.
  const log = git('log', '--format=%h%x1f%B%x1e', ...(hasBase ? [`${opts.base}..HEAD`] : ['HEAD'])).stdout;
  for (const entry of log.split('\x1e').map((e) => e.trim()).filter(Boolean)) {
    const [hash, body = ''] = entry.split('\x1f');
    commits += 1;
    for (const line of matchingLines(test, body)) findings.push(`commit ${hash}:${line} matches a denylisted name`);
  }
  range = hasBase ? `${commits} commit(s) since ${opts.base}` : `${commits} commit(s), the whole history (no ${opts.base})`;
}
const branch = git('rev-parse', '--abbrev-ref', 'HEAD').stdout.trim();
if (test(branch)) findings.push('the branch name matches a denylisted name');

if (findings.length) {
  for (const f of findings) console.error(`✗ ${f}`);
  console.error(`nda: ${findings.length} match(es), FAIL`);
  process.exit(1);
}
console.log(`nda: ${names.length} names from ${sources.join(' and ')}; ${files} files${opts.site ? `, ${pages} site files` : ''}, ${range}, PASS`);
