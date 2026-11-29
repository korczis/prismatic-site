// The applications table: filter by words and domain, sort by any column; the state lives in the
// address (?q=, ?domain=, ?sort=, ?dir=) so a filtered, sorted table is a link. Every row is in the
// page already, so without JavaScript the table is complete, only static.
document.addEventListener('alpine:init', () => {
  window.Alpine.data('appsTable', () => ({
    q: '',
    domain: '',
    sort: 'name',
    dir: 1,
    shown: 0,
    init() {
      const s = new URLSearchParams(location.search);
      this.q = s.get('q') || '';
      this.domain = s.get('domain') || '';
      this.sort = s.get('sort') || 'name';
      this.dir = s.get('dir') === 'desc' ? -1 : 1;
      this.apply();
    },
    by(key) {
      this.dir = this.sort === key ? -this.dir : (key === 'name' || key === 'domain' ? 1 : -1);
      this.sort = key;
      this.sync();
    },
    sync() {
      const s = new URLSearchParams(location.search);
      const put = (k, v, d) => (v && v !== d ? s.set(k, v) : s.delete(k));
      put('q', this.q, '');
      put('domain', this.domain, '');
      put('sort', this.sort, 'name');
      put('dir', this.dir < 0 ? 'desc' : '', '');
      history.replaceState(null, '', `${location.pathname}${s.toString() ? `?${s}` : ''}`);
      this.apply();
    },
    apply() {
      const body = this.$refs.body;
      const rows = [...body.rows];
      const words = this.q.toLowerCase().split(/\s+/).filter(Boolean);
      const key = this.sort;
      const val = (r) => (key === 'name' || key === 'domain' ? r.dataset[key] : Number(r.dataset[key]));
      rows.sort((a, b) => {
        const x = val(a); const y = val(b);
        return (typeof x === 'number' ? x - y : x.localeCompare(y)) * this.dir || a.dataset.name.localeCompare(b.dataset.name);
      });
      let shown = 0;
      for (const r of rows) {
        const ok = (!this.domain || r.dataset.domain === this.domain) && words.every((w) => r.dataset.text.includes(w));
        r.hidden = !ok;
        if (ok) shown += 1;
        body.appendChild(r);
      }
      this.shown = shown;
    },
  }));
});
