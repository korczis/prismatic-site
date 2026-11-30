// Tabs that keep their place in the address: a Flowbite Pro tab list ([data-tabs-toggle]) inside a
// [data-url-state="<key>"] element writes the open tab to ?<key>=<tab id>, opens it again on load, and
// moves between tabs with the arrow keys, Home and End (the WAI-ARIA tabs pattern). Flowbite owns
// showing and hiding; a chart in a tab that opens is drawn then (static/js/site.js).
(function () {
  'use strict';
  function wire(group) {
    const key = group.dataset.urlState;
    const tabs = [...group.querySelectorAll('[role="tab"]')];
    const open = (tab, focus) => {
      tab.click();
      if (focus) tab.focus();
    };
    const want = new URLSearchParams(location.search).get(key);
    const first = tabs.find((t) => t.id === want);
    if (first) open(first, false);
    for (const tab of tabs) {
      tab.addEventListener('click', () => {
        const q = new URLSearchParams(location.search);
        if (tab === tabs[0]) q.delete(key); else q.set(key, tab.id);
        const s = q.toString();
        history.replaceState(history.state, '', `${location.pathname}${s ? `?${s}` : ''}${location.hash}`);
      });
      tab.addEventListener('keydown', (e) => {
        const i = tabs.indexOf(tab);
        const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        open(tabs[(next + tabs.length) % tabs.length], true);
      });
    }
  }
  window.addEventListener('load', () => document.querySelectorAll('[data-url-state]').forEach(wire));
})();
