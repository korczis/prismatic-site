// The site's one script layer: theme, the Pro shell's sidebar, and the visual layer every chart
// goes through (rule project.viz-component-layer, gate scripts/check-viz.mjs).
//
// A renderer in static/js/viz/<kind>.js registers itself with
//   PrismaticSite.viz('<kind>', { controls(data, ctx) -> [control], render(data, params, ctx) -> option })
// or, for a visual with nothing to set, `static: '<reason>'` in place of controls. The layer then,
// for every <figure data-viz data-kind="<kind>">:
//   - fetches its data (data-src, once per address) and builds the parameters panel from controls();
//   - keeps every parameter in the address (?<id>.<key>=<value>), so a configured view is a link;
//   - draws through ecInit(), the only call of echarts.init, with motion (off under
//     prefers-reduced-motion), ARIA from the box's label, the theme's tokens and a ResizeObserver;
//   - maximizes the frame to the viewport (?max=<id>, Escape restores, focus returns, the rest is
//     inert), takes it full screen, and copies a link to the current view;
//   - sends a click on a mark that carries a `url` to that page.
(function () {
  'use strict';
  const root = document.documentElement;
  const base = (root.dataset.base || '/').replace(/\/$/, '');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const site = window.PrismaticSite || { queue: [] };
  const renderers = {};
  const frames = new Map();
  const cache = new Map();

  // ---------------------------------------------------------------------------------------------
  // Theme: the stored choice, else the system's; a change redraws every chart in the new tokens.
  function setTheme(dark) {
    root.classList.toggle('dark', dark);
    try { localStorage.setItem('color-theme', dark ? 'dark' : 'light'); } catch (e) { /* private mode */ }
    frames.forEach((f) => draw(f));
  }
  function theme() {
    const css = getComputedStyle(root);
    const v = (name) => css.getPropertyValue(name).trim();
    return {
      text: v('--viz-text'), strong: v('--viz-strong'), muted: v('--viz-muted'), grid: v('--viz-grid'), surface: v('--viz-surface'),
      palette: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => v(`--viz-c${i}`)),
      font: getComputedStyle(document.body).fontFamily,
    };
  }

  // ---------------------------------------------------------------------------------------------
  // The Pro shell: the desktop sidebar collapses to its icons and remembers it.
  // The drawer below lg: Flowbite Drawer owns open, close, Escape, backdrop and scroll lock. From lg
  // up the sidebar is always visible, so it must not stay aria-hidden; below lg a closed drawer is
  // inert, opening moves focus in and closing returns it to the toggle (korczis.github.io, measured).
  function drawer() {
    const aside = document.getElementById('sidebar');
    const toggle = document.getElementById('toggleSidebarMobile');
    if (!aside) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    let instance = null;
    const setAttr = (name, value) => {
      if (value === null) { if (aside.hasAttribute(name)) aside.removeAttribute(name); } else if (aside.getAttribute(name) !== value) aside.setAttribute(name, value);
    };
    const sync = () => {
      const locked = root.hasAttribute('data-viz-max');
      if (desktop.matches) {
        if (instance && instance.isVisible()) instance.hide();
        setAttr('aria-hidden', null);
        setAttr('inert', locked ? '' : null);
        return;
      }
      const closed = aside.getAttribute('aria-hidden') === 'true' || aside.classList.contains('-translate-x-full');
      setAttr('inert', closed || locked ? '' : null);
      if (closed) setAttr('aria-hidden', 'true');
    };
    window.addEventListener('load', () => {
      instance = window.FlowbiteInstances ? window.FlowbiteInstances.getInstance('Drawer', 'sidebar') : null;
      if (instance && instance._options) instance._options.backdropClasses = 'fixed inset-0 z-10 bg-gray-900/50 dark:bg-gray-900/90';
      sync();
    });
    let wasOpen = false;
    new MutationObserver(() => {
      sync();
      if (desktop.matches) return;
      const open = !aside.hasAttribute('inert');
      if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open && !wasOpen) { const first = aside.querySelector('a[href]'); if (first) first.focus(); } else if (!open && wasOpen && toggle) toggle.focus();
      wasOpen = open;
    }).observe(aside, { attributes: true, attributeFilter: ['aria-hidden', 'class'] });
    desktop.addEventListener('change', sync);
    sync();
  }

  function sidebar() {
    const button = document.getElementById('toggleSidebar');
    if (!button) return;
    const label = () => {
      const collapsed = root.dataset.sidebar === 'collapsed';
      button.setAttribute('aria-expanded', String(!collapsed));
      button.setAttribute('aria-label', collapsed ? button.dataset.labelExpand : button.dataset.labelCollapse);
    };
    label();
    button.addEventListener('click', () => {
      const collapsed = root.dataset.sidebar !== 'collapsed';
      if (collapsed) root.dataset.sidebar = 'collapsed'; else delete root.dataset.sidebar;
      try { localStorage.setItem('sidebar-collapsed', collapsed ? '1' : '0'); } catch (e) { /* private mode */ }
      label();
      setTimeout(() => frames.forEach((f) => f.chart && f.chart.resize()), 220);
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Address state.
  const query = () => new URLSearchParams(location.search);
  function writeQuery(mutate) {
    const q = query();
    mutate(q);
    const s = q.toString();
    history.replaceState(history.state, '', `${location.pathname}${s ? `?${s}` : ''}${location.hash}`);
  }
  const number = new Intl.NumberFormat('en-GB');

  // ---------------------------------------------------------------------------------------------
  // The one door to ECharts.
  function ecInit(frame) {
    const box = frame.box;
    if (!box.offsetWidth || !box.offsetHeight) return null;
    const chart = window.echarts.init(box, null, { renderer: 'canvas' });
    const set = chart.setOption.bind(chart);
    chart.setOption = (option, notMerge) => {
      const t = frame.theme;
      const decorated = Object.assign({
        animation: !reduced,
        animationDuration: 850,
        animationEasing: 'cubicOut',
        animationDelay: (i) => Math.min(i * 14, 420),
        animationDurationUpdate: 380,
        color: t.palette,
        textStyle: { fontFamily: t.font, color: t.text },
        aria: { enabled: true, label: { description: box.getAttribute('aria-label') } },
      }, option);
      decorated.tooltip = Object.assign({ confine: true, backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.strong, fontFamily: t.font } }, option.tooltip || {});
      return set(decorated, notMerge);
    };
    new ResizeObserver(() => chart.resize()).observe(box);
    chart.on('click', (e) => {
      const spec = renderers[frame.kind];
      if (spec.click && spec.click(e, frame.ctx) === false) return;
      const url = e.data && e.data.url;
      if (url) location.href = `${base}${url}`;
    });
    return chart;
  }

  // ---------------------------------------------------------------------------------------------
  // Parameters: declared by the renderer, read from the address, edited in the panel.
  function readParams(frame) {
    const q = query();
    const params = {};
    for (const c of frame.controls) {
      const raw = q.get(`${frame.id}.${c.key}`);
      const allowed = c.type === 'select' ? c.options.map((o) => String(o.value)) : null;
      if (raw !== null && (!allowed || allowed.includes(raw))) params[c.key] = c.type === 'range' ? Number(raw) : raw;
      else params[c.key] = frame.defaults[c.key] !== undefined ? frame.defaults[c.key] : c.value;
    }
    return params;
  }
  function setParam(frame, key, value, { render = true } = {}) {
    frame.params[key] = value;
    const control = frame.controls.find((c) => c.key === key);
    const fallback = frame.defaults[key] !== undefined ? frame.defaults[key] : control && control.value;
    writeQuery((q) => {
      if (value === fallback || value === '' || value === null || value === undefined) q.delete(`${frame.id}.${key}`);
      else q.set(`${frame.id}.${key}`, String(value));
    });
    const input = frame.el.querySelector(`[data-param="${key}"]`);
    if (input && String(input.value) !== String(value ?? '')) input.value = value ?? '';
    if (render) draw(frame);
  }
  function buildControls(frame) {
    const panel = frame.el.querySelector('[data-viz-controls]');
    const toggle = frame.el.querySelector('[data-viz-action="controls"]');
    panel.textContent = '';
    if (!frame.controls.length) { toggle.hidden = true; return; }
    for (const c of frame.controls) {
      const id = `viz-${frame.id}-${c.key}`;
      const wrap = document.createElement('div');
      const label = document.createElement('label');
      label.htmlFor = id;
      label.className = 'mb-1 block text-xs font-medium text-gray-900 dark:text-white';
      label.textContent = c.label;
      let input;
      if (c.type === 'select') {
        input = document.createElement('select');
        for (const o of c.options) {
          const opt = document.createElement('option');
          opt.value = String(o.value);
          opt.textContent = o.label;
          input.appendChild(opt);
        }
        input.addEventListener('change', () => setParam(frame, c.key, input.value));
      } else {
        input = document.createElement('input');
        input.type = 'range';
        input.min = c.min; input.max = c.max; input.step = c.step || 1;
        input.addEventListener('input', () => setParam(frame, c.key, Number(input.value)));
      }
      input.id = id;
      input.dataset.param = c.key;
      input.className = c.type === 'select'
        ? 'block w-full min-w-40 rounded-lg border border-gray-300 bg-white p-2 text-sm text-gray-900 focus:border-primary-500 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white'
        : 'h-2 w-40 cursor-pointer appearance-none rounded-lg bg-gray-200 accent-primary-700 dark:bg-gray-700';
      input.value = String(frame.params[c.key] ?? '');
      wrap.append(label, input);
      panel.appendChild(wrap);
    }
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-900 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700';
    reset.textContent = 'Reset';
    reset.addEventListener('click', () => {
      for (const c of frame.controls) setParam(frame, c.key, frame.defaults[c.key] !== undefined ? frame.defaults[c.key] : c.value, { render: false });
      draw(frame);
    });
    panel.appendChild(reset);
    // A view that arrives configured opens with its parameters showing.
    if (frame.controls.some((c) => query().has(`${frame.id}.${c.key}`))) openControls(frame, true);
  }
  function openControls(frame, open) {
    const panel = frame.el.querySelector('[data-viz-controls]');
    const toggle = frame.el.querySelector('[data-viz-action="controls"]');
    panel.classList.toggle('hidden', !open);
    panel.classList.toggle('flex', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  // ---------------------------------------------------------------------------------------------
  // Maximize, full screen, share.
  let maxed = null;
  function maximize(frame, on, { focus = true } = {}) {
    const button = frame.el.querySelector('[data-viz-action="maximize"]');
    if (on && maxed && maxed !== frame) maximize(maxed, false, { focus: false });
    frame.el.dataset.max = String(on);
    button.setAttribute('aria-pressed', String(on));
    if (on) root.dataset.vizMax = frame.id; else delete root.dataset.vizMax;
    const aside = document.getElementById('sidebar');
    if (aside) { if (on) aside.setAttribute('inert', ''); else if (window.matchMedia('(min-width: 1024px)').matches) aside.removeAttribute('inert'); }
    for (const el of document.querySelectorAll('#topbar, footer, main > *')) {
      if (!el.contains(frame.el)) el.inert = on;
    }
    for (const el of frame.el.parentElement ? [...frame.el.parentElement.children] : []) {
      if (el !== frame.el) el.inert = on;
    }
    maxed = on ? frame : null;
    writeQuery((q) => { if (on) q.set('max', frame.id); else q.delete('max'); });
    if (focus) button.focus();
    setTimeout(() => frame.chart && frame.chart.resize(), 30);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && maxed && !document.fullscreenElement) maximize(maxed, false); });
  function share(frame) {
    const url = new URL(location.href);
    url.hash = `viz-${frame.id}`;
    const status = frame.el.querySelector('.viz-status');
    const done = () => { status.textContent = 'Link to this view copied.'; };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url.toString()).then(done, () => { status.textContent = url.toString(); });
    else status.textContent = url.toString();
  }

  // ---------------------------------------------------------------------------------------------
  // Drawing.
  function draw(frame) {
    if (!frame.data) return;
    frame.theme = theme();
    frame.ctx = {
      id: frame.id, base, theme: frame.theme, reduced, number,
      width: frame.box.offsetWidth,
      defaults: frame.defaults,
      set: (key, value, opts) => setParam(frame, key, value, opts),
      status: (text) => { frame.el.querySelector('.viz-status').textContent = text || ''; },
    };
    if (!frame.chart) frame.chart = ecInit(frame);
    if (!frame.chart) return;
    const option = renderers[frame.kind].render(frame.data, frame.params, frame.ctx);
    frame.chart.setOption(option, true);
    frame.el.dataset.drawn = 'true';
  }
  async function load(src) {
    if (!cache.has(src)) cache.set(src, fetch(`${base}/${src}`).then((r) => { if (!r.ok) throw new Error(`${src}: HTTP ${r.status}`); return r.json(); }));
    return cache.get(src);
  }
  async function mount(el) {
    const kind = el.dataset.kind;
    const spec = renderers[kind];
    const status = el.querySelector('.viz-status');
    if (!spec) { status.textContent = `No renderer for ${kind}.`; return; }
    const frame = { el, id: el.dataset.viz, kind, box: el.querySelector('.viz-box'), defaults: JSON.parse(el.dataset.defaults || '{}') };
    frames.set(frame.id, frame);
    el.querySelector('[data-viz-action="controls"]').addEventListener('click', () => openControls(frame, el.querySelector('[data-viz-controls]').classList.contains('hidden')));
    el.querySelector('[data-viz-action="maximize"]').addEventListener('click', () => maximize(frame, el.dataset.max !== 'true'));
    el.querySelector('[data-viz-action="share"]').addEventListener('click', () => share(frame));
    el.querySelector('[data-viz-action="fullscreen"]').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().then(() => setTimeout(() => frame.chart && frame.chart.resize(), 60));
    });
    try {
      frame.data = el.dataset.src ? await load(el.dataset.src) : {};
    } catch (error) {
      status.textContent = `The data for this visual could not be loaded (${error.message}).`;
      return;
    }
    frame.theme = theme();
    frame.controls = spec.static ? [] : spec.controls(frame.data, { defaults: frame.defaults, theme: frame.theme });
    frame.params = readParams(frame);
    buildControls(frame);
    // Draw once laid out, then settle: never inside a hidden or zero-width box.
    setTimeout(() => { draw(frame); setTimeout(() => frame.chart && frame.chart.resize(), 300); }, 30);
    // A visual in a closed tab or drawer has no size yet; it is drawn when it gets one.
    new ResizeObserver(() => { if (!frame.chart && frame.box.offsetWidth) draw(frame); }).observe(frame.box);
    if (query().get('max') === frame.id) maximize(frame, true, { focus: false });
  }

  site.viz = (name, spec) => { renderers[name] = spec; };
  site.queue.forEach(([name, spec]) => site.viz(name, spec));
  site.queue = [];
  site.frames = frames;
  site.renderers = renderers;
  site.theme = theme;
  site.base = base;
  window.PrismaticSite = site;

  function start() {
    drawer();
    sidebar();
    const toggle = document.getElementById('theme-toggle');
    if (toggle) toggle.addEventListener('click', () => setTheme(!root.classList.contains('dark')));
    document.querySelectorAll('[data-palette-open]').forEach((b) => b.addEventListener('click', () => window.dispatchEvent(new CustomEvent('palette:open'))));
    document.querySelectorAll('figure[data-viz]').forEach(mount);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
