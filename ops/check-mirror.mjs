#!/usr/bin/env node
// The mirror gate: the platform's public mirror (github.com/korczis/prismatic-platform) must carry
// the private origin/main as ops/publish-platform.sh last rewrote it. The rewrite's commit map
// (<work>/pub/.git/filter-repo/commit-map) says which public commit the current origin/main became;
// the gate fails when origin/main has moved past the last rewrite, or when the mirror's main is
// not that commit (someone pushed to it, or the last publish never pushed).
//
// usage: node ops/check-mirror.mjs [--platform <checkout>] [--work <dir>]
//   exit 0 current, 1 stale or diverged, 2 nothing to judge (no checkout or no rewrite here)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { cliArgs } from '../scripts/lib/cli.mjs';

const opts = cliArgs({ '--platform': '<checkout>', '--work': '<dir>' });
const platform = opts.platform || process.env.PRISMATIC_ROOT || join(homedir(), 'dev/prismatic-platform');
const work = opts.work || join(homedir(), 'dev/prismatic-public-work');
const map = join(work, 'pub/.git/filter-repo/commit-map');
if (!existsSync(join(platform, '.git')) || !existsSync(map)) {
  console.error(`mirror: nothing to judge (platform ${platform}, commit map ${map})`);
  process.exit(2);
}
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const source = git('-C', platform, 'rev-parse', 'origin/main');
const rewritten = new Map(readFileSync(map, 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split(' ')));
const expected = rewritten.get(source);
// The public mirror; a test points it at a local bare repository.
const MIRROR = process.env.PRISMATIC_MIRROR_URL || 'https://github.com/korczis/prismatic-platform.git';
// The network fails now and then (a DNS miss, a timeout): three tries, then a plain verdict.
function remoteMain() {
  for (let i = 0; i < 3; i += 1) {
    try { return git('ls-remote', MIRROR, 'refs/heads/main').split(/\s/)[0] || null; } catch { /* retried below */ }
    execFileSync('sleep', ['5']);
  }
  console.error('✗ mirror: github.com did not answer three times; the mirror could not be read');
  process.exit(1);
}
const remote = remoteMain();
if (!expected) {
  console.error(`✗ mirror: origin/main ${source.slice(0, 10)} was never rewritten; run ops/publish-platform.sh --push`);
  process.exit(1);
}
if (remote !== expected) {
  console.error(`✗ mirror: the public main is ${remote ? remote.slice(0, 10) : 'absent'}, the rewrite of origin/main is ${expected.slice(0, 10)}; run ops/publish-platform.sh --push`);
  process.exit(1);
}
console.log(`mirror: origin/main ${source.slice(0, 10)} is public as ${expected.slice(0, 10)}, PASS`);
