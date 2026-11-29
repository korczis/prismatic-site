import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { cliArgs, header, STALE_HINT } from '../../scripts/lib/cli.mjs';
import { ROOT, run, tmp, write } from '../helpers/sandbox.mjs';

test('cliArgs parses flags, values, inline values and positionals', () => {
  const o = cliArgs({ '--check': true, '--root': '<dir>', '--base-url': '<url>' }, { positional: '<x>', argv: ['--check', '--root', 'r', '--base-url=u', 'p', '--', 'q'] });
  assert.deepEqual(o, { _: ['p', 'q'], check: true, root: 'r', baseUrl: 'u' });
  assert.deepEqual(cliArgs({ '--flag': true }, { argv: [] }), { _: [], flag: false });
});

test('the command-line contract: help, unknown flags, missing values, stale hint', () => {
  const t = tmp();
  const script = join(t.dir, 's.mjs');
  write(t.dir, { 's.mjs': `#!/usr/bin/env node\n// The header.\n// Second line.\nimport { cliArgs } from '${join(ROOT, 'scripts/lib/cli.mjs')}';\nconst o = cliArgs({ '--check': true, '--v': '<v>' }, { derived: true });\nif (o.check) process.exit(1);\n` });
  assert.equal(header(script), 'The header.\nSecond line.');
  assert.match(run(script, ['--help']).out, /The header\./);
  for (const args of [['--bogus'], ['stray'], ['--check=1'], ['--v'], ['--v', '--check'], ['--', 'x']]) assert.equal(run(script, args).code, 2, args.join(' '));
  const stale = run(script, ['--check']);
  assert.equal(stale.code, 1);
  assert.ok(stale.err.includes(STALE_HINT));
  t.done();
});
