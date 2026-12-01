#!/usr/bin/env node
// Every gate, in one place: data/gates.toml lists them (id, what, where) in order, and this script
// runs them. The about page renders the same list, so what the site claims about its gates is
// what this script does.
//
// Every gate runs as a child process under NODE_V8_COVERAGE=coverage/v8, so the coverage gate
// (last) judges what the whole run executed. A full run (no --from, no --only) starts with an
// empty coverage/.
//
// usage: node scripts/gates.mjs run [--ci] [--from <id>] [--only <id>]
//        node scripts/gates.mjs list
//   --ci    a gate whose `where` is "local" is skipped with its reason (CI has no private
//           platform checkout and no owner-level Flowbite Pro checker); CI also sets CI=true
//   exit 0 when no gate failed, 1 when one did, 2 on bad arguments
import { existsSync, readdirSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'smol-toml';
import { cliArgs } from './lib/cli.mjs';
import { cleanGitEnv } from './lib/git-env.mjs';

const opts = cliArgs({ '--ci': true, '--from': '<id>', '--only': '<id>' }, { positional: '<run|list>' });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { gate: GATES } = parse(readFileSync(join(ROOT, 'data/gates.toml'), 'utf8'));
const command = opts._[0];
if (!['run', 'list'].includes(command) || opts._.length > 1) {
  console.error('gates.mjs: say run or list; run with --help');
  process.exit(2);
}
if (command === 'list') {
  for (const g of GATES) console.log(`${g.id.padEnd(10)} ${g.where.padEnd(6)} ${g.what}`);
  process.exit(0);
}
for (const id of [opts.from, opts.only].filter(Boolean)) {
  if (!GATES.some((g) => g.id === id)) { console.error(`gates.mjs: no gate ${id} (node scripts/gates.mjs list)`); process.exit(2); }
}

const COVERAGE = join(ROOT, 'coverage');
// Never the hook's GIT_DIR and friends: see scripts/lib/git-env.mjs.
const env = { ...cleanGitEnv(process.env), NODE_V8_COVERAGE: join(COVERAGE, 'v8') };
const node = (script, ...args) => ({ cmd: process.execPath, args: [join(ROOT, script), ...args] });
const PLATFORM = process.env.PRISMATIC_ROOT || join(ROOT, '../prismatic-platform');
const FLOWBITE = join(homedir(), '.claude/skills/flowbite-pro/verify.mjs');
const PUBLISHED = process.env.PRISMATIC_PUBLISHED || join(homedir(), 'dev/prismatic-public-work/pub');

// id -> what to run, or a reason it cannot run here.
const RUN = {
  cli: () => ({ fn: cliGate }),
  toolchain: () => node('scripts/check-toolchain.mjs'),
  unit: () => ({ cmd: process.execPath, args: ['--test', '--test-reporter=dot', 'test/unit/*.test.mjs'] }),
  mirror: () => (existsSync(join(PLATFORM, '.git')) ? { cmd: process.execPath, args: [join(ROOT, 'ops/check-mirror.mjs')] } : { skip: `no platform checkout at ${PLATFORM}` }),
  // The site shows what is public: it is mined from the published mirror (ops/publish-platform.sh),
  // the same history the daily refresh in CI checks out.
  mine: () => (existsSync(join(PUBLISHED, '.git')) ? node('scripts/mine.mjs', '--check', '--root', PUBLISHED, '--ref', 'main') : { skip: `no published mirror at ${PUBLISHED}` }),
  derive: () => node('scripts/derive.mjs', '--check'),
  build: () => node('scripts/build.mjs'),
  og: () => (existsSync(join(ROOT, 'scripts/build-og.mjs')) ? node('scripts/build-og.mjs', '--check') : { skip: 'build-og.mjs missing' }),
  nda: () => node('scripts/check-nda.mjs', '--site', 'public'),
  seo: () => node('scripts/check-seo.mjs'),
  links: () => node('scripts/check-links.mjs'),
  detail: () => node('scripts/check-detail.mjs'),
  viz: () => node('scripts/check-viz.mjs'),
  flowbite: () => (existsSync(FLOWBITE) ? { cmd: process.execPath, args: [FLOWBITE, ROOT] } : { skip: `no Flowbite Pro checker at ${FLOWBITE}` }),
  e2e: () => node('scripts/e2e.mjs'),
  coverage: () => node('scripts/coverage.mjs'),
};

// Every script refuses an unknown flag with exit 2 (scripts/lib/cli.mjs).
function cliGate() {
  const scripts = readdirSync(join(ROOT, 'scripts')).filter((n) => n.endsWith('.mjs'));
  const bad = [];
  for (const n of scripts) {
    const r = spawnSync(process.execPath, [join(ROOT, 'scripts', n), '--bogus'], { cwd: ROOT, env, encoding: 'utf8' });
    if (r.status !== 2) bad.push(`${n} exited ${r.status} on --bogus`);
  }
  for (const b of bad) console.error(`✗ cli: ${b}`);
  if (!bad.length) console.log(`cli: ${scripts.length} scripts refuse an unknown flag`);
  return bad.length ? 1 : 0;
}

let gates = GATES;
if (opts.only) gates = GATES.filter((g) => g.id === opts.only);
else if (opts.from) gates = GATES.slice(GATES.findIndex((g) => g.id === opts.from));
if (!opts.only && !opts.from) rmSync(COVERAGE, { recursive: true, force: true });
mkdirSync(join(COVERAGE, 'v8'), { recursive: true });

const results = [];
for (const g of gates) {
  const started = Date.now();
  const plan = opts.ci && g.where === 'local' ? { skip: `local only: ${g.what}` } : RUN[g.id] ? RUN[g.id]() : { skip: 'no command for this gate' };
  console.log(`\n── ${g.id} ${'─'.repeat(Math.max(2, 60 - g.id.length))}`);
  let status;
  if (plan.skip) {
    console.log(`skip: ${plan.skip}`);
    status = 'SKIP';
  } else if (plan.fn) {
    status = plan.fn() === 0 ? 'PASS' : 'FAIL';
  } else {
    const r = spawnSync(plan.cmd, plan.args, { cwd: ROOT, env, stdio: 'inherit' });
    status = r.status === 0 ? 'PASS' : 'FAIL';
  }
  results.push({ id: g.id, status, seconds: ((Date.now() - started) / 1000).toFixed(1), reason: plan.skip || '' });
}

console.log('\n gate       result  seconds');
for (const r of results) console.log(` ${r.id.padEnd(10)} ${r.status.padEnd(7)} ${r.seconds.padStart(7)}${r.reason ? `  ${r.reason}` : ''}`);
const failed = results.filter((r) => r.status === 'FAIL');
console.log(`\ngates: ${results.length - failed.length - results.filter((r) => r.status === 'SKIP').length} passed, ${results.filter((r) => r.status === 'SKIP').length} skipped, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
