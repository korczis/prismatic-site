#!/usr/bin/env node
// Mines the facts the site publishes from the platform's repository (private, GitLab) into
// data/platform.json, the one derived input every page is generated from.
//
// What it reads, all at one commit through git plumbing (scripts/lib/git.mjs), never a working
// tree: apps/*/mix.exs and README.md, the Elixir sources under apps/*/lib and apps/*/test (counted,
// never copied), docs/adrs/, the doctrine (CLAUDE.md, the core enforcement protocols and the
// .aiad policies), the Majordomus layer under .ai/repo/, .claude/ (counted) and the commit log
// (dates and conventional types only, never a subject, a scope or an author).
// What it never reads: cases/, garden/, data/, anything under .ai/local/.
// Every mined sentence passes the text guard (scripts/lib/guard.mjs) or is dropped and counted.
//
// usage: node scripts/mine.mjs [--root <platform checkout>] [--ref <ref>] [--fetch] [--check]
//   --root   default $PRISMATIC_ROOT, else ../prismatic-platform next to this repository
//   --ref    default origin/main
//   --fetch  git fetch origin first
//   --check  exit 1 when data/platform.json differs from what the ref gives (nothing written)
//   exit 0 written or current, 1 stale (--check), a guard-free denylist in CI, or a failed read
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parse as parseToml } from 'smol-toml';
import { cliArgs } from './lib/cli.mjs';
import { createRepo } from './lib/git.mjs';
import { createGuard } from './lib/guard.mjs';
import { loadDenylist } from './lib/nda.mjs';
import { appDescription, clip, isCzech, mixDeps, paragraphs, plain, section, slug } from './lib/text.mjs';

const opts = cliArgs({ '--root': '<dir>', '--ref': '<ref>', '--fetch': true, '--check': true }, { derived: true });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'data/platform.json');
const platformRoot = resolve(opts.root || process.env.PRISMATIC_ROOT || join(ROOT, '../prismatic-platform'));
const ref = opts.ref || 'origin/main';

if (!existsSync(join(platformRoot, '.git'))) {
  console.error(`✗ mine: no platform checkout at ${platformRoot} (set --root or PRISMATIC_ROOT)`);
  process.exit(1);
}
if (opts.fetch) execFileSync('git', ['-C', platformRoot, 'fetch', '--quiet', 'origin'], { stdio: 'inherit' });

const { names } = loadDenylist();
if (!names.length) {
  console.error('✗ mine: no NDA denylist; mining without one could publish a client name. See scripts/lib/nda.mjs');
  process.exit(1);
}
const guard = createGuard(names);
const repo = createRepo(platformRoot, ref);
const source = repo.meta();
const domainsSpec = parseToml(readFileSync(join(ROOT, 'data/domains.toml'), 'utf8'));
const EXCLUDED = /^(cases|garden|data)\/|^\.ai\/local\//;

// ---------------------------------------------------------------------------------------------
// Applications.
const appEntries = repo.list('apps').filter((e) => e.type === 'tree' && repo.show(`${e.path}/mix.exs`) !== null);
const files = repo.files('apps').filter((f) => !EXCLUDED.test(f.path));
const appOf = (path) => path.split('/')[1];
const libLines = repo.grepCount('^', [':(glob)apps/*/lib/**/*.ex']);
const modules = repo.grepCount('^[[:space:]]*defmodule ', [':(glob)apps/*/lib/**/*.ex']);
const liveViews = repo.grepCount('use [A-Za-z.]+, :live_view|use Phoenix\\.LiveView', [':(glob)apps/*/lib/**/*.ex']);
const genServers = repo.grepCount('use GenServer', [':(glob)apps/*/lib/**/*.ex']);
const mixTasks = files.filter((f) => /^apps\/[^/]+\/lib\/mix\/tasks\/.+\.ex$/.test(f.path));

// Commits that touched each application, by day.
const touched = {};
let hash = null;
let day = null;
for (const line of repo.log(['--no-merges', '--format=@%H %cs', '--name-only', '--', 'apps/']).split('\n')) {
  if (line.startsWith('@')) { [hash, day] = line.slice(1).split(' '); continue; }
  const m = line.match(/^apps\/([^/]+)\//);
  if (!m || !hash) continue;
  (touched[m[1]] ||= new Map()).set(hash, day);
}

function domainOf(name) {
  for (const d of domainsSpec.domain) if (d.match.some((re) => new RegExp(re).test(name))) return d.id;
  return null;
}

const apps = appEntries.map(({ name, path }) => {
  const readme = repo.show(`${path}/README.md`);
  const mix = repo.show(`${path}/mix.exs`);
  const description = appDescription(readme, mix, repo.show(`${path}/lib/${name}.ex`));
  const own = files.filter((f) => appOf(f.path) === name);
  const lib = own.filter((f) => /\/lib\/.+\.ex$/.test(f.path));
  const sum = (counts) => lib.reduce((n, f) => n + (counts[f.path] || 0), 0);
  const days = [...(touched[name]?.values() ?? [])].sort();
  const deps = mixDeps(mix);
  return {
    name,
    domain: domainOf(name),
    description: description ? guard.pass(description.text) : null,
    description_from: description ? description.from : null,
    umbrella_deps: deps.umbrella,
    external_deps: deps.external,
    metrics: {
      lib_files: lib.length,
      lib_lines: sum(libLines),
      modules: sum(modules),
      live_views: sum(liveViews),
      gen_servers: sum(genServers),
      test_files: own.filter((f) => /\/test\/.+_test\.exs$/.test(f.path)).length,
      mix_tasks: mixTasks.filter((f) => appOf(f.path) === name).length,
      bytes: own.reduce((n, f) => n + f.size, 0),
    },
    activity: { commits: days.length, first: days[0] ?? null, last: days.at(-1) ?? null },
  };
});
const known = new Set(apps.map((a) => a.name));
for (const app of apps) app.umbrella_deps = app.umbrella_deps.filter((d) => known.has(d));
for (const app of apps) app.dependents = apps.filter((o) => o.umbrella_deps.includes(app.name)).map((o) => o.name).sort();
const unclassified = apps.filter((a) => !a.domain).map((a) => a.name);
if (unclassified.length) {
  console.error(`✗ mine: no domain in data/domains.toml matches: ${unclassified.join(', ')}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------------------------
// Architecture decision records.
const STATUS = ['accepted', 'proposed', 'superseded', 'deprecated', 'implemented', 'rejected', 'draft'];
// ADR 0000 is the template, not a decision.
const adrFiles = repo.list('docs/adrs').filter((e) => e.type === 'blob' && /^adr-\d+.*\.md$/i.test(e.name) && !/^adr-0+[-.]/i.test(e.name));
const adrs = adrFiles.map(({ name, path }) => {
  const md = repo.show(path) || '';
  const number = Number(name.match(/^adr-(\d+)/i)[1]);
  const h1 = (md.match(/^#\s+(.+)$/m) || [, name])[1];
  const title = plain(h1).replace(/^ADR[-\s]?\d+\s*[:—–-]?\s*/i, '').trim();
  const head = md.split('\n').slice(0, 25).join('\n');
  const statusRaw = (head.match(/\*{0,2}Status\*{0,2}\s*:?\*{0,2}\s*:?\s*\**([A-Za-z]+)/i) || [])[1] || '';
  const status = STATUS.find((s) => statusRaw.toLowerCase().startsWith(s)) || 'unknown';
  const date = (head.match(/\b(20\d{2}-\d{2}-\d{2})\b/) || [])[1] || null;
  const english = (body) => (body ? paragraphs(body).find((p) => !isCzech(p)) : null);
  const context = english(section(md, 'Context'));
  const decision = english(section(md, '(Decision|Rozhodnutí)'));
  const related = [...new Set([...md.matchAll(/ADR[-\s]?0*(\d{1,4})\b/gi)].map((m) => Number(m[1])))].filter((n) => n !== number).sort((a, b) => a - b);
  const mentions = [...new Set([...md.matchAll(/\b((?:prismatic|app_ai|app|ai)_[a-z0-9_]+)\b/g)].map((m) => m[1]))].filter((a) => known.has(a)).sort();
  return {
    id: slug(name.replace(/\.md$/, '')),
    path,
    number,
    title: guard.pass(title) ?? `ADR ${number}`,
    status,
    date,
    context: context ? guard.pass(clip(context, 360)) : null,
    decision: decision ? guard.pass(clip(decision, 480)) : null,
    related,
    apps: mentions,
  };
}).sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
const adrNumbers = new Set(adrs.map((a) => a.number));
for (const adr of adrs) adr.related = adr.related.filter((n) => adrNumbers.has(n));

// ---------------------------------------------------------------------------------------------
// Doctrine: the pillar list CLAUDE.md declares, each described from the core enforcement
// protocols, else its .aiad policy, else any Markdown document headed by the pillar's name.
const claude = repo.show('CLAUDE.md') || '';
const declared = claude.match(/\*\*Doctrine\*\*:\s*(\d+)\s+pillars\s*\(([^)]+)\)/s);
if (!declared) { console.error('✗ mine: CLAUDE.md declares no doctrine pillar list'); process.exit(1); }
const pillarCodes = declared[2].replace(/\s+/g, '').split('+').filter(Boolean);
const protocols = repo.show('.claude/modules/reference/protocols/core-enforcement-protocols.md') || '';
const policyFiles = repo.list('.aiad/policies').filter((e) => e.type === 'blob' && e.name.endsWith('.md'));
const policyByPillar = {};
for (const p of policyFiles) {
  const md = repo.show(p.path) || '';
  const m = md.match(/^pillar:\s*([A-Z0-9]+)/m);
  if (m && !policyByPillar[m[1]]) policyByPillar[m[1]] = md;
}
const bullets = (body) => String(body ?? '').split('\n').map((l) => l.match(/^\s*[-*]\s+(.+)/)?.[1]).filter(Boolean)
  .map((l) => plain(l)).filter((l) => l.length > 8 && !isCzech(l)).slice(0, 6).map((l) => clip(l, 220));
const pillars = pillarCodes.map((code, index) => {
  const esc = code.replace(/[^A-Z0-9]/g, '');
  const block = protocols.match(new RegExp(`^###\\s+${esc}\\s*\\(([^)]+)\\)\\s*(?:—\\s*(.+))?\\n([\\s\\S]*?)(?=^###? |^## |(?![\\s\\S]))`, 'm'));
  let expansion = null; let subtitle = null; let points = []; let from = null;
  if (block) {
    [expansion, subtitle] = [block[1], block[2] || null];
    points = bullets(block[3]);
    from = 'core enforcement protocols';
  } else if (policyByPillar[esc]) {
    const md = policyByPillar[esc];
    const nm = md.match(/^name:\s*[A-Z0-9]+\s*—\s*(.+)$/m);
    expansion = nm ? nm[1].trim() : null;
    const claim = section(md, 'Proclaimed Claim') || md.split(/^---$/m).slice(2).join('---') || '';
    points = bullets(claim);
    if (!points.length) points = paragraphs(claim, { quotes: true }).filter((p) => !isCzech(p)).slice(0, 2).map((p) => clip(p, 260));
    from = '.aiad policy';
  } else {
    // Only a document headed as a doctrine or a pillar counts: a code comment such as
    // "# FAST: ..." inside a fence would otherwise describe the pillar wrongly.
    const hit = repo.grepCount(`^# ${esc}(:| —) .*(Doctrine|Pillar)`, ['*.md', ':!cases', ':!garden']);
    const path = Object.keys(hit).sort()[0];
    if (path) {
      const md = repo.show(path) || '';
      expansion = (md.match(new RegExp(`^# ${esc}(?::| —)\\s*(.+)$`, 'm')) || [])[1]?.trim() || null;
      points = bullets(md);
      from = 'repository document';
    }
  }
  return {
    code,
    id: slug(code),
    order: index + 1,
    expansion: guard.pass(expansion ? plain(expansion) : null),
    subtitle: guard.pass(subtitle ? plain(subtitle) : null),
    points: points.map((p) => guard.pass(p)).filter(Boolean),
    from,
  };
});

// ---------------------------------------------------------------------------------------------
// The Majordomus layer: rules (front matter only) and workflows (title and first paragraph).
function frontMatter(md) {
  const m = String(md ?? '').match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const out = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) continue;
    let value = kv[2].trim();
    if (/^\[.*\]$/.test(value)) value = value.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean);
    else value = value.replace(/^["']|["']$/g, '');
    out[kv[1]] = value;
  }
  return out;
}
const aiFiles = repo.files('.ai/repo').filter((f) => !EXCLUDED.test(f.path));
const rules = aiFiles.filter((f) => /\/rules\/.+\.v\d+\.md$/.test(f.path)).map((f) => {
  const fm = frontMatter(repo.show(f.path));
  const origin = f.path.includes('/rules/vendor/') ? `vendor:${f.path.split('/rules/vendor/')[1].split('/')[0]}` : 'project';
  return {
    id: fm.id || f.path.split('/').pop().replace(/\.v\d+\.md$/, ''),
    version: Number(fm.version) || 1,
    title: guard.pass(fm.title ? plain(fm.title) : null),
    description: guard.pass(fm.description ? clip(plain(fm.description), 320) : null),
    class: fm.class || null,
    status: fm.status || null,
    tags: Array.isArray(fm.tags) ? fm.tags : [],
    origin,
  };
}).filter((r) => r.title).sort((a, b) => a.id.localeCompare(b.id));
const workflows = aiFiles.filter((f) => /\.ai\/repo\/workflows\/[^/]+\.md$/.test(f.path) && !f.path.endsWith('README.md')).map((f) => {
  const md = repo.show(f.path) || '';
  const fm = frontMatter(md);
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
  const title = fm.title || (body.match(/^#\s+(.+)$/m) || [])[1] || f.path.split('/').pop();
  const lead = paragraphs(body).find((p) => !isCzech(p));
  return {
    id: slug(f.path.split('/').pop().replace(/\.md$/, '')),
    title: guard.pass(plain(title)),
    summary: lead ? guard.pass(clip(lead, 300)) : null,
  };
}).filter((w) => w.title).sort((a, b) => a.id.localeCompare(b.id));

// ---------------------------------------------------------------------------------------------
// Whole-tree measures: languages, tests, the agent layer.
const tree = repo.files('').filter((f) => !EXCLUDED.test(f.path));
const extensions = {};
for (const f of tree) {
  const ext = (f.path.match(/\.([a-z0-9]+)$/i) || [, '(none)'])[1].toLowerCase();
  (extensions[ext] ||= { files: 0, bytes: 0 });
  extensions[ext].files += 1;
  extensions[ext].bytes += f.size;
}
const LANGUAGE = { ex: 'Elixir', exs: 'Elixir script', heex: 'HEEx', js: 'JavaScript', mjs: 'JavaScript', ts: 'TypeScript', rs: 'Rust', py: 'Python', sh: 'Shell', md: 'Markdown', yaml: 'YAML', yml: 'YAML', json: 'JSON', css: 'CSS', html: 'HTML', toml: 'TOML', pl: 'Prolog', lean: 'Lean', erl: 'Erlang', sql: 'SQL', zig: 'Zig', go: 'Go', st: 'Smalltalk' };
const languages = Object.entries(extensions).filter(([ext]) => LANGUAGE[ext])
  .reduce((acc, [ext, v]) => {
    const name = LANGUAGE[ext];
    (acc[name] ||= { name, files: 0, bytes: 0, extensions: [] });
    acc[name].files += v.files; acc[name].bytes += v.bytes; acc[name].extensions.push(ext);
    return acc;
  }, {});
const count = (re) => tree.filter((f) => re.test(f.path)).length;

// ---------------------------------------------------------------------------------------------
// Activity: commits and merges per ISO week, and conventional types per month. Only dates and
// the type token are read; subjects, scopes and authors never leave the platform.
const TYPES = ['feat', 'fix', 'refactor', 'chore', 'docs', 'test', 'perf', 'ci', 'build', 'style', 'revert'];
const monday = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const weeks = {};
const months = {};
for (const line of repo.log(['--no-merges', '--format=%cs%x09%s']).split('\n').filter(Boolean)) {
  const [date, subject = ''] = line.split('\t');
  const type = TYPES.find((t) => new RegExp(`^${t}(\\(|!|:)`).test(subject)) || 'other';
  const w = monday(date);
  (weeks[w] ||= { commits: 0, merges: 0 }).commits += 1;
  const m = date.slice(0, 7);
  (months[m] ||= Object.fromEntries([...TYPES, 'other'].map((t) => [t, 0])))[type] += 1;
}
for (const date of repo.log(['--merges', '--format=%cs']).split('\n').filter(Boolean)) {
  (weeks[monday(date)] ||= { commits: 0, merges: 0 }).merges += 1;
}
// Every week between the first and the last, zeros included, so a time axis has no holes.
const weekKeys = Object.keys(weeks).sort();
const series = [];
for (let d = new Date(`${weekKeys[0]}T00:00:00Z`); d <= new Date(`${weekKeys.at(-1)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 7)) {
  const k = d.toISOString().slice(0, 10);
  series.push([k, weeks[k]?.commits ?? 0, weeks[k]?.merges ?? 0]);
}

const totals = {
  apps: apps.length,
  modules: apps.reduce((n, a) => n + a.metrics.modules, 0),
  lib_lines: apps.reduce((n, a) => n + a.metrics.lib_lines, 0),
  lib_files: apps.reduce((n, a) => n + a.metrics.lib_files, 0),
  test_files: count(/_test\.exs$/),
  live_views: apps.reduce((n, a) => n + a.metrics.live_views, 0),
  gen_servers: apps.reduce((n, a) => n + a.metrics.gen_servers, 0),
  mix_tasks: mixTasks.length,
  e2e_specs: count(/^e2e-playwright\/.+\.spec\.[jt]s$/),
  adrs: adrs.length,
  pillars: pillars.length,
  rules: rules.length,
  workflows: workflows.length,
  claude_skills: count(/^\.claude\/skills\/[^/]+\/SKILL\.md$/),
  claude_agents: count(/^\.claude\/agents\/.+\.md$/),
  commits: series.reduce((n, [, c]) => n + c, 0),
  merges: series.reduce((n, [, , m]) => n + m, 0),
  umbrella_edges: apps.reduce((n, a) => n + a.umbrella_deps.length, 0),
  files: tree.length,
};

const data = {
  $schema: './platform.schema.json',
  source: { ...source, repository: 'prismatic-platform', public: 'https://github.com/korczis/prismatic-platform' },
  totals,
  domains: domainsSpec.domain.map((d) => ({ id: d.id, name: d.name, summary: d.summary, icon: d.icon, apps: apps.filter((a) => a.domain === d.id).map((a) => a.name).sort() })),
  apps: apps.sort((a, b) => a.name.localeCompare(b.name)),
  adrs,
  pillars,
  rules,
  workflows,
  languages: Object.values(languages).sort((a, b) => b.bytes - a.bytes),
  activity: { weeks: series, months: Object.entries(months).sort(([a], [b]) => a.localeCompare(b)).map(([month, types]) => ({ month, ...types })), types: [...TYPES, 'other'] },
  redacted: guard.dropped(),
};

const json = `${JSON.stringify(data, null, 2)}\n`;
if (opts.check) {
  const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  if (current !== json) { console.error(`✗ mine: data/platform.json is not what ${ref} (${source.short}) gives`); process.exit(1); }
  console.log(`mine: data/platform.json is current with ${ref} (${source.short})`);
  process.exit(0);
}
writeFileSync(OUT, json);
console.log(`mine: ${source.short} (${source.date.slice(0, 10)}): ${totals.apps} apps, ${totals.modules} modules, ${totals.adrs} ADRs, ${totals.pillars} pillars, ${totals.rules} rules, ${series.length} weeks; ${data.redacted} field(s) withheld by the guard -> data/platform.json`);
