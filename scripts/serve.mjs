#!/usr/bin/env node
// A static server for a built site mounted under its base path, the way GitHub Pages serves it:
// /prismatic-site/<path> -> public/<path>, directory -> index.html, a miss -> 404.html with 404.
// Used by the browser audit (scripts/e2e.mjs) and for a local look at a production build.
//
// usage: node scripts/serve.mjs [--dir public] [--port 8137] [--prefix /prismatic-site]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { cliArgs } from './lib/cli.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

// A port nothing listens on now, chosen by the system.
export function freePort() {
  return new Promise((ok, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => ok(port)); });
  });
}

export function serve({ dir = 'public', port = 8137, prefix = '/prismatic-site' } = {}) {
  const rootDir = resolve(dir);
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith(prefix)) { res.writeHead(302, { location: `${prefix}/` }); res.end(); return; }
    let path = normalize(join(rootDir, decodeURIComponent(url.pathname.slice(prefix.length))));
    if (!path.startsWith(rootDir)) { res.writeHead(403); res.end(); return; }
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    if (!existsSync(path)) {
      res.writeHead(404, { 'content-type': TYPES['.html'] });
      res.end(existsSync(join(rootDir, '404.html')) ? readFileSync(join(rootDir, '404.html')) : 'not found');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    res.end(readFileSync(path));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const opts = cliArgs({ '--dir': '<dir>', '--port': '<port>', '--prefix': '<path>' });
  const port = Number(opts.port || 8137);
  await serve({ dir: opts.dir || 'public', port, prefix: opts.prefix || '/prismatic-site' });
  console.log(`serve: http://127.0.0.1:${port}${opts.prefix || '/prismatic-site'}/`);
}
