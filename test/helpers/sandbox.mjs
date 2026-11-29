// Test helpers: temporary directories, a copy of this repository's scripts and data that a script
// can run in without touching the working tree, fixture git repositories, and running a script.
// The copy lives under a directory named site-copy-*, which scripts/coverage.mjs maps back to the
// repository's own files when their source is identical, so a script run in a copy counts.
import { cpSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

export function tmp(prefix = 'prismatic-site-test-') {
  // Under the gates (NODE_V8_COVERAGE) a copy of the repository outlives its test, inside
  // coverage/copies/: the coverage gate reads the copy's sources to map them back, and a full run
  // of the gates starts by clearing coverage/.
  const keep = prefix === 'site-copy-' && Boolean(process.env.NODE_V8_COVERAGE);
  const parent = keep ? join(ROOT, 'coverage/copies') : tmpdir();
  mkdirSync(parent, { recursive: true });
  const dir = mkdtempSync(join(parent, prefix));
  return { dir, done: () => { if (!keep) rmSync(dir, { recursive: true, force: true }); } };
}

// A copy of scripts/ (and the given data files) with node_modules linked in.
export function siteCopy({ data = [], extra = [] } = {}) {
  const t = tmp('site-copy-');
  cpSync(join(ROOT, 'scripts'), join(t.dir, 'scripts'), { recursive: true });
  mkdirSync(join(t.dir, 'data'), { recursive: true });
  for (const f of data) cpSync(join(ROOT, f), join(t.dir, f), { recursive: true });
  for (const f of extra) cpSync(join(ROOT, f), join(t.dir, f), { recursive: true });
  symlinkSync(join(ROOT, 'node_modules'), join(t.dir, 'node_modules'));
  return t;
}

export function write(dir, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

const GIT_ENV = { GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 't@example.org', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 't@example.org' };
export function git(dir, ...args) {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', env: { ...process.env, ...GIT_ENV }, stdio: ['ignore', 'pipe', 'pipe'] });
}
export function repo(dir) {
  git(dir, 'init', '-q', '-b', 'master');
  return {
    commit(message, date = '2026-01-05T10:00:00Z') {
      git(dir, 'add', '-A');
      execFileSync('git', ['-C', dir, 'commit', '-q', '--allow-empty', '-m', message], { env: { ...process.env, ...GIT_ENV, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
    },
  };
}

// Runs a script; env entries set to undefined are removed.
export function run(script, args = [], { env = {}, cwd = ROOT, input } = {}) {
  const merged = { ...process.env, ...env };
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete merged[k];
  const r = spawnSync(process.execPath, [script, ...args], { cwd, env: merged, encoding: 'utf8', input });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
