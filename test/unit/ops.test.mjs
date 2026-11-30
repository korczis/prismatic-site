// The publishing tools in ops/ and the live audit, each against a fixture: the history scan finds a
// name in a blob, a slug and a message without printing it; the mirror gate passes a current
// mirror and refuses a stale or diverged one; the live audit refuses a broken site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freePort, serve } from '../../scripts/serve.mjs';
import { ROOT, git, repo, run, tmp, write } from '../helpers/sandbox.mjs';

const NAMES = { NDA_DENYLIST: 'Zebracorp Holding\nQuixote' };

test('nda-scan finds a name in a blob, a slug and a message, and never prints it', () => {
  const t = tmp();
  write(t.dir, { 'README.md': 'clean\n', 'docs/a.md': 'see /cases/2026-01-01-zebracorp-holding/\n' });
  repo(t.dir);
  git(t.dir, 'add', '-A');
  git(t.dir, 'commit', '-qm', 'docs: the Quixote report');
  const out = join(t.dir, 'report.json');
  const r = run(join(ROOT, 'ops/nda-scan.mjs'), [t.dir, 'HEAD', out], { env: NAMES });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /1 path\(s\), 1 message\(s\)/);
  assert.doesNotMatch(r.out, /Zebracorp|Quixote/i);
  const report = JSON.parse(readFileSync(out, 'utf8'));
  assert.deepEqual(report.files, ['docs/a.md']);
  assert.equal(run(join(ROOT, 'ops/nda-scan.mjs'), []).code, 2);
  assert.equal(run(join(ROOT, 'ops/nda-scan.mjs'), [t.dir, 'HEAD', out], { env: { NDA_DENYLIST: undefined, HOME: t.dir } }).code, 2);
  t.done();
});

test('check-mirror passes a current mirror, refuses a stale or diverged one, and says when it cannot judge', () => {
  const t = tmp();
  const platform = join(t.dir, 'platform');
  const work = join(t.dir, 'work');
  const mirror = join(t.dir, 'mirror.git');
  write(platform, { 'a.txt': 'a\n' });
  repo(platform);
  git(platform, 'add', '-A');
  git(platform, 'commit', '-qm', 'feat: a');
  const source = git(platform, 'rev-parse', 'HEAD').trim();
  git(platform, 'update-ref', 'refs/remotes/origin/main', source);
  write(join(work, 'pub'), { 'a.txt': 'a\n' });
  repo(join(work, 'pub'));
  git(join(work, 'pub'), 'add', '-A');
  git(join(work, 'pub'), 'commit', '-qm', 'feat: a');
  const published = git(join(work, 'pub'), 'rev-parse', 'HEAD').trim();
  git(t.dir, 'init', '-q', '--bare', mirror);
  git(join(work, 'pub'), 'push', '-q', mirror, 'HEAD:refs/heads/main');
  const check = (env = {}) => run(join(ROOT, 'ops/check-mirror.mjs'), ['--platform', platform, '--work', work], { env: { PRISMATIC_MIRROR_URL: mirror, ...env } });

  assert.equal(check().code, 2, 'no commit map: nothing to judge');
  write(join(work, 'pub/.git/filter-repo'), { 'commit-map': `old new\n${source} ${published}\n` });
  const pass = check();
  assert.equal(pass.code, 0, pass.err);
  assert.match(pass.out, /PASS/);

  write(platform, { 'b.txt': 'b\n' });
  git(platform, 'add', '-A');
  git(platform, 'commit', '-qm', 'feat: b');
  git(platform, 'update-ref', 'refs/remotes/origin/main', git(platform, 'rev-parse', 'HEAD').trim());
  const stale = check();
  assert.equal(stale.code, 1);
  assert.match(stale.err, /never rewritten/);

  git(platform, 'update-ref', 'refs/remotes/origin/main', source);
  writeFileSync(join(work, 'pub/.git/filter-repo/commit-map'), `old new\n${source} ${'0'.repeat(40)}\n`);
  const diverged = check();
  assert.equal(diverged.code, 1);
  assert.match(diverged.err, /the public main is/);

  const unreachable = check({ PRISMATIC_MIRROR_URL: join(t.dir, 'no-such-mirror.git') });
  assert.equal(unreachable.code, 1);
  assert.match(unreachable.err, /did not answer three times/);
  t.done();
});

test('live audit refuses a broken site and needs --base', async () => {
  assert.equal(run(join(ROOT, 'scripts/live.mjs'), []).code, 2);
  const t = tmp();
  const port = await freePort();
  const base = `http://127.0.0.1:${port}/prismatic-site`;
  write(t.dir, {
    'sitemap.xml': `<urlset><url><loc>${base}/a/</loc></url><url><loc>${base}/gone/</loc></url></urlset>`,
    'a/index.html': `<!doctype html><title>a</title><meta property="og:image" content="${base}/og/missing.png"><figure data-viz="x"></figure><script>console.error('broken')</script>`,
    'index.html': '<!doctype html><title>home</title>',
    '404.html': 'not found',
  });
  const server = await serve({ dir: t.dir, port });
  const r = await new Promise((resolve) => {
    import('node:child_process').then(({ spawn }) => {
      const child = spawn(process.execPath, [join(ROOT, 'scripts/live.mjs'), '--base', base], { env: process.env });
      let err = '';
      child.stderr.on('data', (d) => { err += d; });
      child.on('close', (code) => resolve({ code, err }));
    });
  });
  server.close();
  assert.equal(r.code, 1);
  for (const what of [/HTTP 404/, /console error/, /visuals not drawn/, /og:image HTTP 404/, /palette does not open/]) assert.match(r.err, what);
  t.done();
});
