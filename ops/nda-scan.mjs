#!/usr/bin/env node
// Scans a repository's whole history at a ref for denylisted names (scripts/lib/nda.mjs): every
// blob reachable from the ref, every commit message and every author and committer identity.
// The report (a JSON file that never leaves this machine) lists the paths, commits and identities
// that match; stdout prints only counts, never a name. Used by ops/publish-platform.sh before and
// after the rewrite of the platform's public mirror.
//
// usage: node ops/nda-scan.mjs <repository> <ref> <report.json>
import { execFileSync, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { compileDenylist, loadDenylist } from '../scripts/lib/nda.mjs';

const [repo, ref, out] = process.argv.slice(2);
if (!repo || !ref || !out) { console.error('usage: node ops/nda-scan.mjs <repository> <ref> <report.json>'); process.exit(2); }
const { names } = loadDenylist();
if (!names.length) { console.error('nda-scan: no denylist'); process.exit(2); }
const test = compileDenylist(names);
const git = (args) => execFileSync('git', ['-C', repo, ...args], { maxBuffer: 1 << 30, encoding: 'utf8' });

const pathOf = new Map();
for (const line of git(['rev-list', '--objects', ref]).split('\n')) {
  const i = line.indexOf(' ');
  if (i > 0 && !pathOf.has(line.slice(0, i))) pathOf.set(line.slice(0, i), line.slice(i + 1));
}
const shas = [...pathOf.keys()];
const files = new Set();
const cat = spawn('git', ['-C', repo, 'cat-file', '--batch'], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = Buffer.alloc(0);
let next = 0;
let head = null;
const ask = () => { if (next < shas.length) cat.stdin.write(`${shas[next++]}\n`); else cat.stdin.end(); };
cat.stdout.on('data', (chunk) => {
  buf = Buffer.concat([buf, chunk]);
  for (;;) {
    if (!head) {
      const nl = buf.indexOf(10);
      if (nl < 0) return;
      const [sha, type, size] = buf.subarray(0, nl).toString().split(' ');
      head = { sha, type, size: Number(size) };
      buf = buf.subarray(nl + 1);
    }
    if (buf.length < head.size + 1) return;
    const body = buf.subarray(0, head.size);
    buf = buf.subarray(head.size + 1);
    if (head.type === 'blob' && head.size < 20e6 && !body.subarray(0, 8000).includes(0) && test(body.toString('utf8'))) files.add(pathOf.get(head.sha));
    head = null;
    ask();
  }
});
cat.on('close', () => {
  const msgHits = [];
  const idents = new Set();
  for (const entry of git(['log', ref, '--format=%H%x1f%an <%ae>%x1f%cn <%ce>%x1f%B%x1e']).split('\x1e').map((e) => e.trim()).filter(Boolean)) {
    const [hash, author, committer, body] = entry.split('\x1f');
    idents.add(author); idents.add(committer);
    if (test(body)) msgHits.push(hash.slice(0, 12));
  }
  const identHits = [...idents].filter((i) => test(i));
  writeFileSync(out, `${JSON.stringify({ ref, objects: shas.length, files: [...files].sort(), msgHits, identHits, idents: [...idents].sort() }, null, 1)}\n`);
  console.log(`nda-scan: ${shas.length} objects; ${files.size} path(s), ${msgHits.length} message(s), ${identHits.length} identit(ies) with a denylisted name`);
});
ask();
