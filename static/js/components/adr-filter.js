// The decisions list: filter by words and status, kept in the address (?q=, ?status=).
document.addEventListener('alpine:init', () => {
  window.Alpine.data('adrFilter', () => ({
    q: '',
    status: '',
    init() {
      const s = new URLSearchParams(location.search);
      this.q = s.get('q') || '';
      this.status = s.get('status') || '';
      this.apply();
    },
    sync() {
      const s = new URLSearchParams(location.search);
      if (this.q) s.set('q', this.q); else s.delete('q');
      if (this.status) s.set('status', this.status); else s.delete('status');
      history.replaceState(null, '', `${location.pathname}${s.toString() ? `?${s}` : ''}`);
      this.apply();
    },
    apply() {
      const words = this.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (const li of this.$refs.list.children) {
        li.hidden = !((!this.status || li.dataset.status === this.status) && words.every((w) => li.dataset.text.includes(w)));
      }
    },
  }));
});
