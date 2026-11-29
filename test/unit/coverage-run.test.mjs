// The coverage gate as a script: it reads Node coverage files (mapping a test's copy back to the
// repository and removing the copy), reads the browser's, and names every line no test ran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, run, tmp } from '../helpers/sandbox.mjs';

test('coverage reads Node and browser readings, maps copies, names the gaps', () => {
  const t = tmp();
  const copy = join(t.dir, 'site-copy-fixture');
  mkdirSync(join(copy, 'scripts/lib'), { recursive: true });
  cpSync(join(ROOT, 'scripts/lib/text.mjs'), join(copy, 'scripts/lib/text.mjs'));
  const v8 = join(t.dir, 'v8');
  mkdirSync(v8);
  const ran = (path) => ({ url: pathToFileURL(path).href, functions: [{ functionName: '', isBlockCoverage: true, ranges: [{ startOffset: 0, endOffset: 40, count: 1 }] }] });
  writeFileSync(join(v8, 'a.json'), JSON.stringify({ result: [ran(join(copy, 'scripts/lib/text.mjs')), ran(join(ROOT, 'scripts/lib/nda.mjs')), { url: 'node:fs' }] }));
  writeFileSync(join(v8, 'broken.json'), '{');
  const browser = join(t.dir, 'browser.json');
  writeFileSync(browser, JSON.stringify({ 'static/js/site.js': { covered: [1], uncovered: [2] } }));
  const r = run(join(ROOT, 'scripts/coverage.mjs'), ['--node', v8, '--browser', browser]);
  assert.equal(r.code, 1);
  assert.match(r.err, /never ran under the tests/);
  assert.match(r.out, /coverage: \d+ files/);
  const none = run(join(ROOT, 'scripts/coverage.mjs'), ['--node', join(t.dir, 'nothing'), '--browser', join(t.dir, 'nothing.json')]);
  assert.match(none.err, /no Node coverage/);
  assert.match(none.err, /no browser coverage/);
  t.done();
});
