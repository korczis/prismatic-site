// The gates themselves, against fixtures built to fail them: a gate that cannot fail proves nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { git, repo, ROOT, run, siteCopy, tmp, write } from '../helpers/sandbox.mjs';
import { serve } from '../../scripts/serve.mjs';
import { exemptions } from '../../scripts/coverage.mjs';
import { pngSize, tags } from '../../scripts/lib/site.mjs';

const S = (name) => join(ROOT, 'scripts', name);
const LIST = { NDA_DENYLIST: 'Zebracorp' };

test('check-nda finds a name in files, the site, commits and the branch, and never prints it', () => {
  const t = tmp();
  write(t.dir, { 'clean.txt': 'nothing here\n', 'bin.png': Buffer.from([0, 1, 2]), 'vendor/x.js': 'Zebracorp\n' });
  const r = repo(t.dir);
  r.commit('feat: clean start');
  assert.match(run(S('check-nda.mjs'), ['--root', t.dir], { env: LIST }).out, /whole history/);
  git(t.dir, 'update-ref', 'refs/remotes/origin/master', 'HEAD');
  assert.match(run(S('check-nda.mjs'), ['--root', t.dir], { env: LIST }).out, /0 commit\(s\) since origin\/master, PASS/);
  write(t.dir, { 'leak.md': 'line one\nmeeting with ZEBRACORP\n', 'site/page.html': '<p>zebracorp</p>' });
  r.commit('docs: notes about Zebracorp');
  git(t.dir, 'checkout', '-q', '-b', 'zebracorp-work');
  const bad = run(S('check-nda.mjs'), ['--root', t.dir, '--site', join(t.dir, 'site')], { env: LIST });
  assert.equal(bad.code, 1);
  assert.match(bad.err, /leak\.md:2 matches/);
  assert.match(bad.err, /site\/page\.html:1 matches/);
  assert.match(bad.err, /commit [0-9a-f]+:1 matches/);
  assert.match(bad.err, /branch name/);
  assert.ok(!/zebracorp/i.test(bad.err.replace(/zebracorp-work/g, '')), 'the name itself is never printed');
  assert.equal(run(S('check-nda.mjs'), ['--root', t.dir, '--site', join(t.dir, 'nowhere')], { env: LIST }).code, 2);
  t.done();
});

test('check-nda: no list skips locally and fails in CI; --secret only into a pipe, never in CI', () => {
  const home = tmp();
  const none = { NDA_DENYLIST: undefined, HOME: home.dir, CI: undefined };
  assert.match(run(S('check-nda.mjs'), [], { env: none }).out, /skipped/);
  assert.equal(run(S('check-nda.mjs'), [], { env: { ...none, CI: 'true' } }).code, 1);
  assert.equal(run(S('check-nda.mjs'), ['--secret'], { env: none }).code, 1);
  const secret = run(S('check-nda.mjs'), ['--secret'], { env: { ...LIST, CI: undefined } });
  assert.equal(secret.code, 0);
  assert.equal(secret.out, 'Zebracorp\n');
  assert.equal(run(S('check-nda.mjs'), ['--secret'], { env: { ...LIST, CI: 'true' } }).code, 2);
  assert.equal(run(S('check-nda.mjs'), ['--root', home.dir], { env: LIST }).code, 2);
  home.done();
});

// A PNG header of a given size: all check-seo reads is the IHDR chunk.
const png = (w, h) => {
  const b = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  b.write('IHDR', 12, 'ascii');
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b;
};
const B = 'https://korczis.github.io/prismatic-site';
const head = ({ title, description, path, og = 'x', ld = 'crumbs', h1 = 1 }) => `<!doctype html><html lang="en"><head><title>${title}</title>
<meta name="description" content="${description}"><link rel="canonical" href="${B}${path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="P"><meta property="og:title" content="t"><meta property="og:description" content="d">
<meta property="og:url" content="${B}${path}"><meta property="og:image" content="${B}/og/${og}.png"><meta property="og:image:alt" content="a">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="t"><meta name="twitter:description" content="d"><meta name="twitter:image" content="${B}/og/${og}.png">
${ld === 'broken' ? '<script type="application/ld+json">{nope</script>' : ld === 'none' ? '' : `<script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'WebPage' }, ...(ld === 'crumbs' ? [{ '@type': 'BreadcrumbList' }] : [])] })}</script>`}
</head><body>${'<h1>T</h1>'.repeat(h1)}`;
const DESC = 'A description that is long enough for search engines to show it.';

test('check-seo passes a sound site and names every defect of a broken one', () => {
  const good = tmp();
  write(good.dir, {
    'index.html': `${head({ title: 'Home page title', description: DESC, path: '/', og: 'index', ld: 'plain' })}<a href="${B}/a/">a</a></body></html>`,
    'a/index.html': `${head({ title: 'Page A title', description: `${DESC} A`, path: '/a/', og: 'a' })}</body></html>`,
    'og/index.png': png(1200, 630), 'og/a.png': png(1200, 630),
    '404.html': '<html lang="en"><title>Not found here</title></html>',
    'sitemap.xml': `<urlset><url><loc>${B}/</loc></url><url><loc>${B}/a/</loc></url></urlset>`,
    'robots.txt': `Sitemap: ${B}/sitemap.xml\n`,
  });
  const ok = run(S('check-seo.mjs'), ['--site', good.dir]);
  assert.equal(ok.code, 0, ok.err);
  const bad = tmp();
  write(bad.dir, {
    'index.html': `${head({ title: 'Short', description: 'too short', path: '/wrong/', og: 'gone', ld: 'none', h1: 2 }).replace('lang="en"', '')}</body></html>`,
    'a/index.html': `${head({ title: 'Same title here', description: DESC, path: '/a/', og: 'small', ld: 'plain' }).replace('summary_large_image', 'summary').replace('content="1200"', 'content="1"').replace(`twitter:image" content="${B}/og/small.png`, 'twitter:image" content="other')}</body></html>`,
    'b/index.html': `${head({ title: 'Same title here', description: DESC, path: '/b/', og: 'text', ld: 'broken' }).replace(/<meta property="og:title"[^>]*>/, '').replace(`${B}/og/text.png" `, `${B}/og/text.png" `).replace(/og:image" content="[^"]*"/, 'og:image" content="https://elsewhere/x.png"')}</body></html>`,
    'c/index.html': `${head({ title: 'Page C title', description: `${DESC} C`, path: '/c/', og: 'notpng' })}</body></html>`,
    'og/small.png': png(600, 315), 'og/notpng.png': 'not a png',
    '404.html': '<html><title>x</title></html>',
    'sitemap.xml': `<urlset><url><loc>${B}/</loc></url><url><loc>${B}/ghost/</loc></url></urlset>`,
  });
  const r = run(S('check-seo.mjs'), ['--site', bad.dir]);
  assert.equal(r.code, 1);
  for (const want of ['no <html lang>', 'title is 5', 'description is 9', '2 <h1>', 'canonical', 'no JSON-LD', 'missing from the built site', 'twitter:card', 'not declared 1200x630', 'is 600x315', 'differs from og:image', 'does not parse', 'og:title: missing', 'not under', 'not a PNG', 'share one title', 'share one description', 'og:url is not', '/404.html: no title', 'does not list /a/', 'lists https', '/robots.txt', 'no BreadcrumbList']) {
    assert.ok(r.err.includes(want), `expected a finding: ${want}`);
  }
  write(bad.dir, { '404.html': '' });
  assert.equal(run(S('check-seo.mjs'), ['--site', join(bad.dir, 'nowhere')]).code, 1);
  const empty = tmp();
  write(empty.dir, { 'index.html': `${head({ title: 'Home page title', description: DESC, path: '/', og: 'index', ld: 'plain' })}</body></html>`, 'og/index.png': png(1200, 630) });
  const missing = run(S('check-seo.mjs'), ['--site', empty.dir]);
  assert.match(missing.err, /404\.html: missing/);
  assert.match(missing.err, /sitemap\.xml: missing/);
  good.done(); bad.done(); empty.done();
});

test('check-links finds broken links, missing anchors, orphans and names without pages', () => {
  const site = siteCopy({ extra: ['data/nav.toml'] });
  write(site.dir, { 'data/platform.json': JSON.stringify({ apps: [{ name: 'prismatic_x' }], domains: [{ id: 'd' }], adrs: [{ id: 'adr-1', number: 1 }], pillars: [{ id: 'p', code: 'P' }], rules: [{ id: 'r.one' }], workflows: [{ id: 'w' }] }) });
  const pub = join(site.dir, 'public');
  write(pub, {
    'index.html': `<a href="#top">x</a><a href="#nope">y</a><a href="${B}/apps/prismatic_x/#here">z</a><a href="${B}/apps/prismatic_x/#gone">z</a><a href="/prismatic-site/missing/">m</a><a href="https://korczis.github.io/">hub</a><a href="https://example.org/">e</a><a href="mailto:a@b">m</a><img src="logo.png"><span id="top"></span>`,
    'apps/prismatic_x/index.html': `<span id="here"></span><a href="${B}/">home</a>`,
    'orphan/index.html': '<p>nobody links here</p>',
    'logo.png': 'x',
  });
  const r = run(join(site.dir, 'scripts/check-links.mjs'), ['--site', pub], { env: { LINKS_ALL: '1' } });
  assert.equal(r.code, 1);
  for (const want of ['#nope', '#gone', 'broken link: /missing/', '/orphan/: no other page links to it', 'the page of domain d', 'the page of ADR 1', 'the page of pillar P', 'rule-r-one', 'workflow w', 'menu item Architecture']) assert.ok(r.err.includes(want), want);
  assert.equal(run(join(site.dir, 'scripts/check-links.mjs'), ['--site', join(pub, 'nowhere')]).code, 1);
  site.done();
});

test('check-viz refuses a second init, other libraries, unregistered or unused renderers', () => {
  const t = tmp();
  write(t.dir, {
    'static/js/site.js': 'echarts.init(a);',
    'static/js/other.js': "echarts.init(b); import x from 'd3';",
    'static/js/vendor/chart.min.js': '',
    'static/js/viz/a.js': "PrismaticSite.viz('b', { render() { return { series: [{ type: 'treemap', breadcrumb: { show: true } }], dataZoom: [{ type: 'inside' }] }; } }); rootToNode",
    'static/js/viz/unused.js': "PrismaticSite.viz('unused', { static: 'nothing to set' });",
    'templates/page.html': '{{ <viz id="x" kind="a" /> }} {{ <viz id="y" kind="ghost" label="L" /> }} {{ <viz id="z" label="L" /> }} {% set kinds = ["nope"] %}',
  });
  const r = run(S('check-viz.mjs'), ['--root', t.dir]);
  assert.equal(r.code, 1);
  for (const want of ['appears 2 time', 'prefers-reduced-motion', 'another chart library', 'is vendored', "expected exactly PrismaticSite.viz('a'", 'declares no parameters', 'built-in drill', 'breadcrumb', 'bare wheel', 'without a label', 'kind "ghost"', 'without a literal kind', 'renderer "nope"', 'unused.js: no template draws it']) assert.ok(r.err.includes(want), want);
  t.done();
});

test('gates: list, refusals, skips, a failing gate and an unknown one', () => {
  assert.match(run(S('gates.mjs'), ['list']).out, /^cli\s+all/m);
  assert.equal(run(S('gates.mjs'), []).code, 2);
  assert.equal(run(S('gates.mjs'), ['run', 'extra']).code, 2);
  assert.equal(run(S('gates.mjs'), ['run', '--only', 'nope']).code, 2);
  const home = tmp();
  const skips = run(S('gates.mjs'), ['run', '--only', 'mine'], { env: { PRISMATIC_PUBLISHED: join(home.dir, 'none') } });
  assert.match(skips.out, /no published mirror/);
  assert.match(run(S('gates.mjs'), ['run', '--only', 'flowbite'], { env: { HOME: home.dir } }).out, /no Flowbite Pro checker/);
  assert.match(run(S('gates.mjs'), ['run', '--ci', '--only', 'mine']).out, /local only/);
  assert.equal(run(S('gates.mjs'), ['run', '--only', 'viz']).code, 0);
  const copy = siteCopy({ data: ['data/gates.toml'] });
  write(copy.dir, {
    'data/gates.toml': `${readFileSync(join(ROOT, 'data/gates.toml'), 'utf8')}\n[[gate]]\nid = "mystery"\nwhat = "x"\nwhere = "all"\n`,
    'scripts/zz-loose.mjs': 'process.exit(0);\n',
  });
  const cli = run(join(copy.dir, 'scripts/gates.mjs'), ['run', '--from', 'cli', '--only', 'cli']);
  assert.equal(cli.code, 1);
  assert.match(cli.err, /zz-loose\.mjs exited 0/);
  assert.match(run(join(copy.dir, 'scripts/gates.mjs'), ['run', '--from', 'mystery']).out, /no command for this gate/);
  const og = run(join(copy.dir, 'scripts/gates.mjs'), ['run', '--only', 'og']);
  assert.ok(/build-og\.mjs missing|PASS|FAIL/.test(og.out));
  home.done(); copy.done();
});

test('coverage: markers need reasons, blocks close, readings are required', () => {
  const src = ['a(); // untested: a reason', '// untested: the next line', 'b();', '// untested-begin: a block', 'c();', '// untested-end', 'd(); // untested', '// untested-end', '// untested-begin:'].join('\n');
  const { exempt, bad } = exemptions(src);
  assert.deepEqual([...exempt.keys()], [1, 2, 3, 5]);
  assert.deepEqual(bad, [7, 8, 9, 9]);
  const t = tmp();
  const r = run(S('coverage.mjs'), ['--node', join(t.dir, 'none'), '--browser', join(t.dir, 'none.json')]);
  assert.equal(r.code, 1);
  assert.match(r.err, /no Node coverage/);
  assert.match(r.err, /no browser coverage/);
  const copy = siteCopy();
  // Only what the judgement needs, so its report stays short: coverage.mjs and its libraries,
  // a mine.mjs that no longer holds the line its exemption names, and a marker without a reason.
  for (const f of readdirSync(join(copy.dir, 'scripts'))) if (f.endsWith('.mjs') && f !== 'coverage.mjs') rmSync(join(copy.dir, 'scripts', f));
  write(copy.dir, { 'scripts/mine.mjs': '// nothing\n', 'scripts/bad.mjs': 'x(); // untested\n' });
  write(t.dir, { 'v8/c.json': JSON.stringify({ result: [{ url: `file://${join(copy.dir, 'scripts/bad.mjs')}`, functions: [{ ranges: [{ startOffset: 0, endOffset: 4, count: 0 }] }] }, { url: 'node:fs', functions: [] }] }), 'v8/broken.json': '{', 'browser.json': JSON.stringify({ 'static/js/site.js': { covered: [], uncovered: [1] } }) });
  const c = run(join(copy.dir, 'scripts/coverage.mjs'), ['--node', join(t.dir, 'v8'), '--browser', join(t.dir, 'browser.json')]);
  assert.equal(c.code, 1);
  assert.match(c.err, /matches no line/);
  assert.match(c.err, /without a reason/);
  t.done(); copy.done();
});

test('serve mounts the site under its prefix like GitHub Pages', async () => {
  const t = tmp();
  write(t.dir, { 'index.html': 'home', 'a/index.html': 'a', 'x.unknownext': 'x', '404.html': 'not here' });
  const server = await serve({ dir: t.dir, port: 8231, prefix: '/p' });
  const get = (path) => fetch(`http://127.0.0.1:8231${path}`, { redirect: 'manual' });
  assert.equal((await get('/elsewhere')).status, 302);
  assert.equal(await (await get('/p/')).text(), 'home');
  assert.equal(await (await get('/p/a/')).text(), 'a');
  assert.equal((await get('/p/x.unknownext')).headers.get('content-type'), 'application/octet-stream');
  assert.equal((await get('/p/..%2f..%2fetc%2fpasswd')).status, 403);
  const miss = await get('/p/missing/');
  assert.equal(miss.status, 404);
  assert.equal(await miss.text(), 'not here');
  server.close();
  const bare = tmp();
  const s2 = await serve({ dir: bare.dir, port: 8232 });
  assert.equal(await (await fetch('http://127.0.0.1:8232/prismatic-site/x')).text(), 'not found');
  s2.close();
  // The command line serves until stopped: it is stopped after it says where.
  const cli = spawnSync(process.execPath, [S('serve.mjs'), '--dir', t.dir, '--port', '8233', '--prefix', '/q'], { encoding: 'utf8', timeout: 2500 });
  assert.match(cli.stdout, /serve: http:\/\/127\.0\.0\.1:8233\/q\//);
  const dflt = spawnSync(process.execPath, [S('serve.mjs')], { encoding: 'utf8', timeout: 2500, cwd: t.dir });
  assert.match(dflt.stdout, /8137\/prismatic-site\//);
  t.done(); bare.done();
});

test('site readers', () => {
  assert.deepEqual(tags('<meta name="a" content="&quot;x&quot;"><meta property=\'b\' content=\'y\'>', 'meta'), [{ name: 'a', content: '"x"' }, { property: 'b', content: 'y' }]);
  assert.equal(pngSize(Buffer.from('short')), null);
  assert.deepEqual(pngSize(png(3, 4)), { width: 3, height: 4 });
  writeFileSync(join(tmp().dir, 'x'), '');
});
