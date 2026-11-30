// Live facts from the platform's public mirror on GitHub, read by the browser while the page is open
// (ADR 0003): the newest commit's identifier and time, how many commits the mirror is ahead of the
// commit this site was mined at, and the state of its latest CI run. No commit message, branch name
// or other free text is shown: live text would bypass the miner's guard. One burst of requests per
// ten minutes (sessionStorage), unauthenticated; when GitHub cannot be reached the block says so and
// the mined snapshot stands.
(function () {
  'use strict';
  const box = document.querySelector('[data-live]');
  if (!box) return;
  const repo = box.dataset.live;
  const mined = box.dataset.mined;
  const API = `https://api.github.com/repos/${repo}`;
  const KEY = `live:${repo}:${mined}`;
  const set = (name, text, href) => {
    const el = box.querySelector(`[data-live-field="${name}"]`);
    if (!el) return;
    el.textContent = text;
    if (href && el.tagName === 'A') el.href = href;
  };
  const ago = (iso) => {
    const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    const [n, u] = s < 3600 ? [Math.round(s / 60), 'minute'] : s < 86400 ? [Math.round(s / 3600), 'hour'] : [Math.round(s / 86400), 'day'];
    return `${n} ${u}${n === 1 ? '' : 's'} ago`;
  };
  function paint(f) {
    set('commit', f.sha.slice(0, 10), `https://github.com/${repo}/commit/${f.sha}`);
    set('when', ago(f.date));
    set('ahead', f.ahead === null ? 'unknown' : f.ahead === 0 ? 'none: the site is current' : `${f.ahead} since this site was mined`);
    set('ci', f.ci || 'no run recorded', f.ciUrl);
    box.dataset.state = 'live';
    set('state', `Live from GitHub, read ${ago(f.at)}.`);
  }
  async function read() {
    const get = async (path) => {
      const r = await fetch(`${API}${path}`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    };
    const [commits, compare, runs] = await Promise.all([get('/commits?per_page=1'), get(`/compare/${mined}...HEAD`).catch(() => null), get('/actions/runs?per_page=1').catch(() => null)]);
    const run = runs && runs.workflow_runs && runs.workflow_runs[0];
    return { sha: commits[0].sha, date: commits[0].commit.committer.date, ahead: compare ? compare.ahead_by : null, ci: run ? (run.conclusion || run.status) : null, ciUrl: run ? run.html_url : null, at: new Date().toISOString() };
  }
  async function start() {
    let cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { /* storage refused */ }
    if (cached && Date.now() - Date.parse(cached.at) < 600000) { paint(cached); return; }
    box.dataset.state = 'loading';
    try {
      const f = await read();
      try { sessionStorage.setItem(KEY, JSON.stringify(f)); } catch { /* storage refused */ }
      paint(f);
    } catch (error) {
      box.dataset.state = 'offline';
      set('state', `GitHub could not be reached (${error.message}); the mined snapshot below stands.`);
    }
  }
  start();
})();
