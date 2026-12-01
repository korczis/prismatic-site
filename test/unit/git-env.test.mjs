// The gates never hand a hook's repository-local git variables to their children: a fixture
// repository created under a leaked GIT_DIR must not touch the repository that GIT_DIR names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LOCAL_GIT_ENV, cleanGitEnv } from '../../scripts/lib/git-env.mjs';

test('cleanGitEnv drops every repository-local git variable and keeps the rest', () => {
  const env = { PATH: '/bin', HOME: '/h', GIT_AUTHOR_NAME: 'a', GIT_CONFIG_KEY_0: 'k', GIT_CONFIG_VALUE_0: 'v' };
  for (const k of LOCAL_GIT_ENV) env[k] = 'x';
  const out = cleanGitEnv(env);
  for (const k of LOCAL_GIT_ENV) assert.equal(k in out, false, k);
  assert.equal('GIT_CONFIG_KEY_0' in out || 'GIT_CONFIG_VALUE_0' in out, false);
  assert.deepEqual(out, { PATH: '/bin', HOME: '/h', GIT_AUTHOR_NAME: 'a' });
});

test('the list matches what git itself calls local', () => {
  const git = execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual([...git].sort(), [...LOCAL_GIT_ENV].sort());
});

test('a fixture init under a leaked GIT_DIR leaves the named repository alone once cleaned', () => {
  const base = mkdtempSync(join(tmpdir(), 'git-env-'));
  const real = join(base, 'real');
  execFileSync('git', ['init', '-q', '-b', 'master', real]);
  const before = readFileSync(join(real, '.git/config'), 'utf8');
  const leaked = { ...process.env, GIT_DIR: join(real, '.git'), GIT_INDEX_FILE: join(real, '.git/index') };
  const fixture = join(base, 'fixture');
  execFileSync('git', ['init', '-q', '-b', 'master', fixture], { env: cleanGitEnv(leaked) });
  assert.equal(existsSync(join(fixture, '.git')), true);
  assert.equal(readFileSync(join(real, '.git/config'), 'utf8'), before);
  assert.doesNotMatch(before, /bare = true/);
});

test('without cleaning, a fixture commit lands in the named repository (the failure guarded against)', () => {
  const base = mkdtempSync(join(tmpdir(), 'git-env-raw-'));
  const real = join(base, 'real');
  const fixture = join(base, 'fixture');
  execFileSync('git', ['init', '-q', '-b', 'master', real]);
  execFileSync('mkdir', ['-p', fixture]);
  const commit = (env) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.org',
    '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', 'fixture'], { cwd: fixture, env });
  const count = () => execFileSync('git', ['-C', real, 'rev-list', '--all', '--count'], { encoding: 'utf8' }).trim();
  const leaked = { ...process.env, GIT_DIR: join(real, '.git') };
  execFileSync('git', ['init', '-q'], { cwd: fixture, env: cleanGitEnv(leaked) });
  commit(cleanGitEnv(leaked));
  assert.equal(count(), '0', 'cleaned: the real repository is untouched');
  commit(leaked);
  assert.equal(count(), '1', 'leaked: the fixture commit went into the real repository');
});
