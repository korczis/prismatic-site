// The generator in a copy of the repository: it writes every derived file, --check agrees, a
// hand edit or an orphaned page is refused, and the next run removes the orphan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { run, siteCopy, write } from '../helpers/sandbox.mjs';

test('derive writes, checks, refuses edits and orphans, and cleans up', () => {
  const site = siteCopy({ data: ['data/platform.json', 'data/domains.toml', 'data/nav.toml', 'data/gates.toml', 'data/terms.toml'], extra: ['templates', 'static/js/viz'] });
  const derive = join(site.dir, 'scripts/derive.mjs');
  const first = run(derive);
  assert.equal(first.code, 0, first.err);
  const data = JSON.parse(readFileSync(join(site.dir, 'data/platform.json'), 'utf8'));
  for (const a of data.apps.slice(0, 3)) assert.ok(existsSync(join(site.dir, `content/apps/${a.name}.md`)));
  assert.ok(JSON.parse(readFileSync(join(site.dir, 'static/search.json'), 'utf8')).length > data.apps.length);
  assert.match(readFileSync(join(site.dir, 'static/llms.txt'), 'utf8'), /^# Prismatic/);
  assert.equal(run(derive, ['--check']).code, 0);
  const page = join(site.dir, 'content/about.md');
  writeFileSync(page, `${readFileSync(page, 'utf8')}hand edit\n`);
  assert.equal(run(derive, ['--check']).code, 1);
  write(site.dir, { 'content/apps/orphan.md': '+++\ntitle = "x"\n+++\n' });
  const orphan = run(derive, ['--check']);
  assert.equal(orphan.code, 1);
  assert.match(orphan.err, /no longer derived/);
  assert.equal(run(derive).code, 0);
  assert.ok(!existsSync(join(site.dir, 'content/apps/orphan.md')));
  assert.equal(run(derive, ['--check']).code, 0);
  site.done();
});
