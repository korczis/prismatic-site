#!/usr/bin/env node
// The tested build is the deployed build: one pin file per toolchain (.zola-version, .node-version),
// read by every CI job and deploy (.github/actions/setup), and this check refuses a machine whose
// tools differ from the pins, so a commit is never tested with one Zola or Node and built by CI
// with another. The pre-commit hook and the `toolchain` gate run it.
//
// usage: node scripts/check-toolchain.mjs [--zola <binary>]
//   --zola  the Zola binary to ask (default: zola on PATH)
//   exit 0 every tool matches its pin, 1 a tool differs or is missing
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliArgs } from './lib/cli.mjs';

const opts = cliArgs({ '--zola': '<binary>' });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pin = (file) => readFileSync(join(ROOT, file), 'utf8').trim();
const findings = [];

const wantZola = pin('.zola-version');
let haveZola = null;
try {
  haveZola = (execFileSync(opts.zola || 'zola', ['--version'], { encoding: 'utf8' }).match(/(\d+\.\d+\.\d+)/) || [])[1] || null;
} catch {
  findings.push(`zola: not found (the pin is ${wantZola})`);
}
if (haveZola && haveZola !== wantZola) findings.push(`zola: ${haveZola} here, ${wantZola} pinned in .zola-version`);

const wantNode = pin('.node-version');
const haveNode = process.versions.node;
if (haveNode.split('.')[0] !== wantNode.split('.')[0]) findings.push(`node: ${haveNode} here, ${wantNode} pinned in .node-version`);

if (findings.length) {
  for (const f of findings) console.error(`✗ toolchain: ${f}`);
  process.exit(1);
}
console.log(`toolchain: zola ${haveZola} and node ${haveNode} match .zola-version and .node-version, PASS`);
