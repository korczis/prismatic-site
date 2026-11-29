// The miner end to end, against a fixture platform repository, run in a copy of scripts/ so the
// repository's own data/platform.json is never touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { git, repo, run, siteCopy, tmp, write } from '../helpers/sandbox.mjs';

const LONG = 'The core application keeps the shared types and supervision every other one needs.';
function fixture(dir) {
  write(dir, {
    'CLAUDE.md': '# Contract\n\n**Doctrine**: 3 pillars (A1+B2+\nC3). More.\n',
    '.claude/modules/reference/protocols/core-enforcement-protocols.md': '# P\n\n### A1 (Alpha One) — The first\n\n- A first point that is long enough to keep.\n- Zweiter Punkt? no: a second point long enough.\n\n### Other (X)\n',
    '.aiad/policies/b2.policy.md': '---\nname: B2 — Beta Two\npillar: B2\n---\n# B2\n\n## Proclaimed Claim\n\n> Every claim of this pillar is quoted from\n> a blockquote that runs across lines.\n\n## Why\n',
    '.aiad/policies/zz-b2.policy.md': '---\npillar: B2\n---\n',
    'docs/c3.md': '# C3: Gamma Doctrine\n\n- Gamma rule one is long enough to keep.\n',
    'apps/prismatic_core/mix.exs': 'defmodule PrismaticCore.MixProject do\n  def project, do: [app: :prismatic_core]\n  defp deps, do: [\n    {:jason, "~> 1.4"}\n  ]\nend\n',
    'apps/prismatic_core/README.md': `# prismatic_core\n\n## Abstract\n\n${LONG}\n`,
    'apps/prismatic_core/lib/prismatic_core.ex': 'defmodule PrismaticCore do\n  use GenServer\nend\n',
    'apps/prismatic_core/lib/mix/tasks/foo.ex': 'defmodule Mix.Tasks.Foo do\nend\n',
    'apps/prismatic_core/test/prismatic_core_test.exs': 'defmodule PrismaticCoreTest do\nend\n',
    'apps/prismatic_web/mix.exs': 'defp deps, do: [\n  {:prismatic_core, in_umbrella: true},\n  {:ghost_app, in_umbrella: true},\n  {:phoenix, "~> 1.7"}\n]\n',
    'apps/prismatic_web/README.md': '# prismatic_web\n\nTato aplikace je webové rozhraní pro uživatele.\n\n## Original English content\n\nThe web application, written by ops@example.org for everyone who uses it daily.\n',
    'apps/prismatic_web/lib/prismatic_web/live/page.ex': 'defmodule PrismaticWeb.PageLive do\n  use Phoenix.LiveView\nend\n',
    'apps/not_an_app/README.md': 'no mix.exs here\n',
    'docs/adrs/adr-0000-template.md': '# ADR-NNNN: [Title]\n',
    'docs/adrs/ADR-0001-first.md': `# ADR-0001: First decision\n\n**Status:** Accepted\n**Date:** 2026-01-05\n\n## Context\n\n${LONG}\n\n## Decision\n\nWe use prismatic_core everywhere, as ADR-0002 and ADR-0099 describe in detail for all.\n`,
    'docs/adrs/ADR-0002-second.md': '# ADR-0002 — Second\n\nStatus: Proposed\n\n## Context\n\nKontext je zde napsán česky, což se nepublikuje.\n',
    '.ai/repo/rules/project/x.v1.md': '---\nid: project.x\nversion: 1\ntitle: "A rule"\ndescription: Every page says what it is.\nclass: blocking\nstatus: active\ntags: [a, b]\n---\nbody\n',
    '.ai/repo/rules/vendor/majordomus/rules/y.v2.md': '---\ntitle: Vendor rule\n---\n',
    '.ai/repo/rules/project/untitled.v1.md': 'no front matter\n',
    '.ai/repo/workflows/w.md': '---\ntitle: Work\n---\n# Ignored\n\nHow work moves from a start to a landed change, step by step.\n',
    '.ai/repo/workflows/plain.md': '# Plain workflow\n\nshort\n',
    '.ai/repo/workflows/README.md': '# Index\n',
    'cases/secret/notes.md': 'Zebracorp is the client; this folder is never read.\n',
    'e2e-playwright/a.spec.ts': 'test()\n',
    '.claude/skills/s/SKILL.md': 'skill\n',
    '.claude/agents/a.md': 'agent\n',
    'Makefile': 'all:\n',
  });
}

function setup() {
  const plat = tmp('platform-fixture-');
  fixture(plat.dir);
  const r = repo(plat.dir);
  r.commit('feat(core): start', '2026-01-05T10:00:00Z');
  git(plat.dir, 'checkout', '-q', '-b', 'side');
  write(plat.dir, { 'apps/prismatic_core/lib/extra.ex': 'defmodule PrismaticCore.Extra do\nend\n' });
  r.commit('fix: a side change', '2026-01-21T10:00:00Z');
  git(plat.dir, 'checkout', '-q', 'master');
  write(plat.dir, { 'notes.txt': 'x\n' });
  r.commit('a commit without a type', '2026-01-22T10:00:00Z');
  git(plat.dir, '-c', 'user.name=T', '-c', 'user.email=t@example.org', 'merge', '-q', '--no-ff', 'side', '-m', 'Merge side');
  const site = siteCopy();
  write(site.dir, { 'data/domains.toml': '[[domain]]\nid = "core"\nname = "Core"\nicon = "layers"\nsummary = "Everything."\nmatch = ["^prismatic_"]\n' });
  return { plat, site, mine: join(site.dir, 'scripts/mine.mjs'), out: join(site.dir, 'data/platform.json') };
}
const ENV = { NDA_DENYLIST: 'Zebracorp\nNobody Known' };

test('mine reads a commit, guards every sentence and never reads cases/', () => {
  const { plat, site, mine, out } = setup();
  const r = run(mine, ['--root', plat.dir, '--ref', 'HEAD'], { env: ENV });
  assert.equal(r.code, 0, r.err);
  const text = readFileSync(out, 'utf8');
  assert.ok(!text.includes('Zebracorp'));
  const d = JSON.parse(text);
  assert.equal(d.totals.apps, 2);
  const core = d.apps.find((a) => a.name === 'prismatic_core');
  const web = d.apps.find((a) => a.name === 'prismatic_web');
  assert.equal(core.description, LONG);
  assert.equal(web.description, null, 'the e-mail sentence is withheld');
  assert.ok(d.redacted >= 1);
  assert.deepEqual(web.umbrella_deps, ['prismatic_core']);
  assert.deepEqual(core.dependents, ['prismatic_web']);
  assert.equal(core.metrics.gen_servers, 1);
  assert.equal(core.metrics.mix_tasks, 1);
  assert.equal(web.metrics.live_views, 1);
  assert.equal(d.totals.adrs, 2);
  assert.equal(d.adrs[0].status, 'accepted');
  assert.deepEqual(d.adrs[0].related, [2]);
  assert.deepEqual(d.adrs[0].apps, ['prismatic_core']);
  assert.equal(d.adrs[1].context, null, 'Czech context is not quoted');
  assert.deepEqual(d.pillars.map((p) => [p.code, p.from]), [['A1', 'core enforcement protocols'], ['B2', '.aiad policy'], ['C3', 'repository document']]);
  assert.equal(d.pillars[1].points.length, 1);
  assert.deepEqual(d.rules.map((r) => r.origin), ['project', 'vendor:majordomus']);
  assert.equal(d.workflows.find((w) => w.id === 'w').title, 'Work');
  assert.equal(d.totals.merges, 1);
  assert.ok(d.activity.months.some((m) => m.other === 1));
  assert.equal(d.totals.e2e_specs, 1);
  // --check: current, then stale after tampering.
  assert.equal(run(mine, ['--root', plat.dir, '--ref', 'HEAD', '--check'], { env: ENV }).code, 0);
  writeFileSync(out, text.replace('"apps": 2', '"apps": 3'));
  const stale = run(mine, ['--root', plat.dir, '--ref', 'HEAD', '--check'], { env: ENV });
  assert.equal(stale.code, 1);
  assert.match(stale.err, /npm run derive/);
  plat.done(); site.done();
});

test('mine refuses without a checkout, a denylist, a pillar list or a domain for every app', () => {
  const { plat, site, mine } = setup();
  assert.equal(run(mine, ['--root', join(plat.dir, 'nowhere')], { env: ENV }).code, 1);
  const home = tmp();
  assert.match(run(mine, ['--root', plat.dir, '--ref', 'HEAD'], { env: { NDA_DENYLIST: undefined, HOME: home.dir } }).err, /no NDA denylist/);
  git(plat.dir, 'checkout', '-q', '-b', 'nodoc');
  write(plat.dir, { 'CLAUDE.md': 'no doctrine\n' });
  git(plat.dir, 'add', '-A');
  git(plat.dir, '-c', 'user.name=T', '-c', 'user.email=t@example.org', 'commit', '-q', '-m', 'docs: drop');
  assert.match(run(mine, ['--root', plat.dir, '--ref', 'nodoc'], { env: ENV }).err, /declares no doctrine/);
  write(site.dir, { 'data/domains.toml': '[[domain]]\nid = "x"\nname = "X"\nicon = "x"\nsummary = "x"\nmatch = ["^nothing$"]\n' });
  assert.match(run(mine, ['--root', plat.dir, '--ref', 'master'], { env: ENV }).err, /no domain/);
  home.done(); plat.done(); site.done();
});
