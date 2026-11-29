// The Open Graph cards in a copy of the repository: a render writes one 1200x630 PNG per page and
// records it, --check agrees, a changed card and an orphan are refused, and the next render
// replaces the one and removes the other. Needs rsvg-convert and pngquant (CI installs both).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { run, siteCopy, write } from '../helpers/sandbox.mjs';

test('build-og renders, records, checks, refuses stale cards and orphans', () => {
  const site = siteCopy({ extra: ['zola.toml'] });
  write(site.dir, {
    'content/_index.md': '+++\ntitle = "Prismatic"\n\n[extra]\nog = "index"\nog_stat = "1 application"\n+++\n',
    'content/apps/prismatic_osint_business_financial.md': '+++\ntitle = "prismatic_osint_business_financial"\ndescription = "A long identifier as the title, which has to shrink until it fits the column of the card."\n\n[extra]\nog = "apps--prismatic_osint_business_financial"\nog_kicker = "Application"\n+++\n',
  });
  const og = join(site.dir, 'scripts/build-og.mjs');
  const first = run(og);
  assert.equal(first.code, 0, first.err);
  assert.match(first.out, /2 cards, 2 rendered/);
  const png = join(site.dir, 'static/og/index.png');
  const bytes = readFileSync(png);
  assert.equal(bytes.readUInt32BE(16), 1200);
  assert.equal(bytes.readUInt32BE(20), 630);
  assert.equal(run(og, ['--check']).code, 0);
  assert.match(run(og).out, /0 rendered/);
  writeFileSync(png, Buffer.concat([bytes, Buffer.from('x')]));
  write(site.dir, { 'static/og/orphan.png': 'x' });
  const bad = run(og, ['--check']);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /stale/);
  assert.match(bad.err, /no page has this card/);
  assert.match(run(og).out, /1 rendered, 1 orphan/);
  assert.ok(!existsSync(join(site.dir, 'static/og/orphan.png')));
  assert.equal(run(og, ['--check']).code, 0);
  site.done();
});
