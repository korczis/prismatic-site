// The toolchain check: it passes the pinned Zola, and refuses another version and a missing binary.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, run, tmp, write } from '../helpers/sandbox.mjs';

test('check-toolchain passes the pins and refuses another or a missing zola', () => {
  const t = tmp();
  const pinned = readFileSync(join(ROOT, '.zola-version'), 'utf8').trim();
  const fake = (name, version) => {
    write(t.dir, { [name]: `#!/bin/sh\necho "zola ${version}"\n` });
    chmodSync(join(t.dir, name), 0o755);
    return join(t.dir, name);
  };
  const ok = run(join(ROOT, 'scripts/check-toolchain.mjs'), ['--zola', fake('zola-ok', pinned)]);
  assert.equal(ok.code, 0, ok.err);
  assert.match(ok.out, /PASS/);
  const other = run(join(ROOT, 'scripts/check-toolchain.mjs'), ['--zola', fake('zola-old', '0.1.0')]);
  assert.equal(other.code, 1);
  assert.match(other.err, /0\.1\.0 here/);
  const none = run(join(ROOT, 'scripts/check-toolchain.mjs'), ['--zola', join(t.dir, 'no-such-zola')]);
  assert.equal(none.code, 1);
  assert.match(none.err, /not found/);
  t.done();
});
