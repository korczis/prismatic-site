import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGuard } from '../../scripts/lib/guard.mjs';
import { compileDenylist, loadDenylist, matchingLines } from '../../scripts/lib/nda.mjs';
import { tmp, write } from '../helpers/sandbox.mjs';

test('the guard drops every pattern and every denylisted name, and counts them', () => {
  const g = createGuard(['Acme Holding']);
  for (const bad of ['mail me at a.b@example.org', 'host 10.0.0.1', 'company 12345678 here', 'see /Users/x/file', 'box.local or tailscale', 'ACME holding sells']) {
    assert.equal(g.pass(bad), null, bad);
  }
  assert.equal(g.pass('A clean sentence with 2026-10-22 and 1,234,567 lines.'), 'A clean sentence with 2026-10-22 and 1,234,567 lines.');
  assert.equal(g.pass(null), null);
  assert.equal(g.pass(''), '');
  assert.equal(g.dropped(), 6);
});

test('the denylist matches whole words, blind to case, diacritics and underscores', () => {
  const t = compileDenylist(['Novák', 'Ab']);
  assert.equal(t('mr NOVAK said'), true);
  assert.equal(t('x_novák_y'), true);
  assert.equal(t('Novakova'), false);
  assert.equal(compileDenylist([])('anything'), false);
  assert.deepEqual(matchingLines(t, 'one\ntwo novak\nthree'), [2]);
});

test('the denylist comes from the environment first, else the owner files', () => {
  const t = tmp();
  write(t.dir, { 'a.txt': '# comment\nAlpha\n\nB\n', 'b.txt': 'Beta # trailing comment\n' });
  const files = [`${t.dir}/a.txt`, `${t.dir}/b.txt`, `${t.dir}/missing.txt`];
  assert.deepEqual(loadDenylist({ env: {}, files }).names, ['Alpha', 'Beta']);
  assert.equal(loadDenylist({ env: {}, files }).sources.length, 2);
  assert.deepEqual(loadDenylist({ env: { NDA_DENYLIST: 'Gamma\nDelta' }, files }), { names: ['Gamma', 'Delta'], sources: ['NDA_DENYLIST'] });
  assert.ok(Array.isArray(loadDenylist().names));
  t.done();
});

test('a name of several words matches across hyphens, underscores and dots too', () => {
  const test2 = compileDenylist(['Jan Novák']);
  for (const t of ['/cases/2026-01-01-jan-novak/', 'jan_novak_report', 'Jan.Novak', 'JAN   NOVÁK']) assert.ok(test2(t), t);
  assert.ok(!test2('jannovak'));
});
