// The gate runner's own paths: the cli gate (every script refuses an unknown flag) and a run that
// starts from a named gate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ROOT, run } from '../helpers/sandbox.mjs';

test('gates: the cli gate passes and --from starts at the named gate', () => {
  const cli = run(join(ROOT, 'scripts/gates.mjs'), ['run', '--only', 'cli']);
  assert.equal(cli.code, 0, cli.err);
  assert.match(cli.out, /scripts refuse an unknown flag/);
  // The last gate only: it judges whatever coverage there is, so its verdict is not the point here.
  const from = run(join(ROOT, 'scripts/gates.mjs'), ['run', '--from', 'coverage']);
  assert.match(from.out, /── coverage/);
  assert.doesNotMatch(from.out, /── viz/);
});
