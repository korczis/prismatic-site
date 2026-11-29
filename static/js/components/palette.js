// The command palette: ⌘K, Ctrl+K or "/" opens it anywhere; it searches search.json (every page of
// the site, written by scripts/derive.mjs) by every word typed, title matches first, and opens the
// chosen page. Escape closes it and focus returns where it was.
document.addEventListener('alpine:init', () => {
  window.Alpine.data('palette', (src) => ({
    open: false,
    query: '',
    items: [],
    loaded: false,
    active: 0,
    returnTo: null,
    get results() {
      const words = this.query.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length) return this.items.slice(0, 9);
      const scored = [];
      for (const it of this.items) {
        const title = it.title.toLowerCase();
        const hay = `${title} ${it.text.toLowerCase()} ${it.kind.toLowerCase()}`;
        if (!words.every((w) => hay.includes(w))) continue;
        const score = (title.startsWith(words[0]) ? 0 : title.includes(words[0]) ? 1 : 2) + (it.kind === 'Page' || it.kind === 'Index' ? -0.5 : 0);
        scored.push([score, it]);
      }
      return scored.sort((a, b) => a[0] - b[0] || a[1].title.localeCompare(b[1].title)).slice(0, 50).map((s) => s[1]);
    },
    async show() {
      this.returnTo = document.activeElement;
      this.open = true;
      this.$nextTick(() => this.$refs.input.focus());
      if (!this.loaded) {
        const r = await fetch(src);
        this.items = await r.json();
        this.loaded = true;
      }
    },
    close() {
      this.open = false;
      if (this.returnTo && this.returnTo.focus) this.returnTo.focus();
    },
    hotkey(e) {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !this.open)) {
        e.preventDefault();
        if (this.open) this.close(); else this.show();
      }
    },
    pick(i) { this.active = i; },
    move(d) {
      const n = this.results.length;
      if (!n) return;
      this.active = (this.active + d + n) % n;
      const el = document.getElementById(`palette-item-${this.active}`);
      if (el) el.scrollIntoView({ block: 'nearest' });
    },
    go(i = this.active) {
      const r = this.results[i];
      if (!r) return;
      // Closed first: a result on this same page (a hash) must not leave the dialog over it.
      this.open = false;
      location.href = `${document.documentElement.dataset.base.replace(/\/$/, '')}${r.url}`;
    },
  }));
});
