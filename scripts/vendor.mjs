#!/usr/bin/env node
// Copies the pinned browser bundles and the Inter font out of node_modules so the site self-hosts
// them (no CDN), and bundles ECharts with only what the site draws (scripts/lib/echarts-entry.mjs).
// static/js/vendor/ and static/fonts/ are ignored by git and rebuilt by every build.
//
// usage: node scripts/vendor.mjs
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { cliArgs } from './lib/cli.mjs';

cliArgs();
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = join(ROOT, 'static/js/vendor');
const BUNDLES = {
  'flowbite.min.js': 'node_modules/flowbite/dist/flowbite.min.js',
  'alpine.min.js': 'node_modules/alpinejs/dist/cdn.min.js',
};
const FONTS_TARGET = join(ROOT, 'static/fonts');
const FONT_DIR = 'node_modules/@fontsource-variable/inter/files';
const FONTS = ['inter-latin-wght-normal.woff2', 'inter-latin-ext-wght-normal.woff2'];

mkdirSync(TARGET, { recursive: true });
mkdirSync(FONTS_TARGET, { recursive: true });
for (const name of readdirSync(TARGET)) if (!(name in BUNDLES) && name !== 'echarts.min.js') rmSync(join(TARGET, name));
for (const [name, source] of Object.entries(BUNDLES)) copyFileSync(join(ROOT, source), join(TARGET, name));
for (const name of FONTS) copyFileSync(join(ROOT, FONT_DIR, name), join(FONTS_TARGET, name));
copyFileSync(join(ROOT, FONT_DIR, '../LICENSE'), join(FONTS_TARGET, 'OFL.txt'));
buildSync({
  entryPoints: [join(ROOT, 'scripts/lib/echarts-entry.mjs')],
  outfile: join(TARGET, 'echarts.min.js'),
  bundle: true, minify: true, format: 'iife', target: 'es2020', legalComments: 'eof', logLevel: 'warning',
});
console.log(`vendor: ${Object.keys(BUNDLES).length + 1} bundles -> static/js/vendor/, ${FONTS.length} fonts -> static/fonts/`);
