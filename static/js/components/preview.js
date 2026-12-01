// Preview cards: hovering, focusing or long-pressing a link to an application, domain, decision,
// pillar, rule or workflow shows a Flowbite Pro card with its title, what it is and its Open Graph
// image, from static/data/previews.json (made by scripts/derive.mjs, fetched once). Escape, leaving
// the link or a tap elsewhere closes it; a long press on a phone shows it without following the link.
(function () {
  'use strict';
  // data-base is the site's full base address; links are matched on its path.
  const base = (document.documentElement.dataset.base || '/').replace(/\/$/, '');
  const basePath = new URL(`${base}/`, location.href).pathname.replace(/\/$/, '');
  const KINDS = /^\/(apps|domains|adrs|doctrine|governance)\/[^/]+\/$/;
  let data = null;
  let card = null;
  let current = null;
  let timer = null;
  let pressed = false;
  const load = () => (data ||= fetch(`${base}/data/previews.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
  const key = (a) => {
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith(`${basePath}/`)) return null;
    const path = url.pathname.slice(basePath.length);
    return KINDS.test(path) ? path : null;
  };
  function build() {
    card = document.createElement('div');
    card.id = 'link-preview';
    card.setAttribute('role', 'tooltip');
    card.className = 'pointer-events-none fixed z-50 hidden w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-gray-200 bg-white text-sm shadow-lg dark:border-gray-700 dark:bg-gray-800';
    document.body.appendChild(card);
  }
  function hide() {
    clearTimeout(timer);
    if (card) card.classList.add('hidden');
    if (current) current.removeAttribute('aria-describedby');
    current = null;
  }
  async function show(a) {
    const path = key(a);
    if (!path) return;
    const p = (await load())[path];
    if (!p) return;
    if (!card) build();
    current = a;
    a.setAttribute('aria-describedby', 'link-preview');
    card.textContent = '';
    const img = document.createElement('img');
    img.src = `${base}${p.og}`;
    img.alt = '';
    img.width = 320;
    img.height = 168;
    img.className = 'aspect-[1200/630] w-full bg-gray-100 object-cover dark:bg-gray-700';
    const body = document.createElement('div');
    body.className = 'p-3';
    const kind = document.createElement('p');
    kind.className = 'font-mono text-xs uppercase tracking-wider text-primary-700 dark:text-primary-400';
    kind.textContent = p.kind;
    const title = document.createElement('p');
    title.className = 'mt-1 font-semibold text-gray-900 dark:text-white';
    title.textContent = p.title;
    const text = document.createElement('p');
    text.className = 'mt-1 text-gray-600 dark:text-gray-400';
    text.textContent = p.text;
    body.append(kind, title, text);
    card.append(img, body);
    const r = a.getBoundingClientRect();
    const below = r.bottom + 8 + 300 < innerHeight;
    card.style.left = `${Math.max(16, Math.min(r.left, innerWidth - 336))}px`;
    card.style.top = below ? `${r.bottom + 8}px` : `${Math.max(16, r.top - 308)}px`;
    card.classList.remove('hidden');
  }
  const target = (e) => (e.target.closest ? e.target.closest('a[href]') : null);
  document.addEventListener('pointerover', (e) => {
    const a = target(e);
    if (!a || e.pointerType === 'touch' || a === current) return;
    clearTimeout(timer);
    timer = setTimeout(() => show(a), 250);
  });
  document.addEventListener('pointerout', (e) => { if (target(e) && e.pointerType !== 'touch') hide(); });
  document.addEventListener('focusin', (e) => { const a = target(e); if (a && key(a)) show(a); else hide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  document.addEventListener('touchstart', (e) => {
    const a = target(e);
    hide();
    pressed = false;
    if (!a || !key(a)) return;
    timer = setTimeout(() => { pressed = true; show(a); }, 500);
  }, { passive: true });
  document.addEventListener('touchend', () => clearTimeout(timer));
  document.addEventListener('click', (e) => { if (pressed && target(e)) { e.preventDefault(); pressed = false; } }, true);
  window.PrismaticSite = Object.assign(window.PrismaticSite || {}, { preview: { show, hide } });
})();
