#!/usr/bin/env node
// The build: vendored bundles and fonts, the stylesheet, then Zola. Derived pages and the Open
// Graph images are inputs (committed; npm run derive and npm run og write them), so the build
// never needs the private platform checkout and CI builds exactly what was reviewed.
//
// usage: node scripts/build.mjs [--base-url <url>] [--out <dir>]
//   --base-url  default zola.toml's (production); the browser audit builds for 127.0.0.1
//   --out       default public/
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliArgs } from './lib/cli.mjs';

const opts = cliArgs({ '--base-url': '<url>', '--out': '<dir>' });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
run(process.execPath, [join(ROOT, 'scripts/vendor.mjs')]);
run(join(ROOT, 'node_modules/.bin/tailwindcss'), ['-i', 'styles/app.css', '-o', 'static/css/app.css', '--minify']);
const zola = ['build', '--force', '-o', resolve(ROOT, opts.out || 'public')];
if (opts.baseUrl) zola.push('--base-url', opts.baseUrl);
run('zola', zola);
