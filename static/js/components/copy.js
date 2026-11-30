// One-click copy, copy and paste friendly. A [data-copy="<id>"] button copies the text of the
// element with that id (a usage snippet); a [data-copy-url="<address>"] button copies the text at
// that address (the page as Markdown for language models). When the clipboard is refused, the text
// is put into a selected text box beside the button, so Ctrl-C or the phone's own Copy takes it.
(function () {
  'use strict';
  const say = (button, text) => {
    button.dataset.copied = text;
    const status = document.querySelector('[data-copy-status]');
    if (status) status.textContent = text;
    const label = button.querySelector('[data-copy-label]');
    if (label) { const was = label.dataset.idle || label.textContent; label.dataset.idle = was; label.textContent = text; setTimeout(() => { label.textContent = was; }, 1800); }
  };
  function fallback(button, text) {
    let box = button.parentElement.querySelector('textarea[data-copy-fallback]');
    if (!box) {
      box = document.createElement('textarea');
      box.dataset.copyFallback = '';
      box.readOnly = true;
      box.setAttribute('aria-label', 'Text to copy');
      box.className = 'mt-2 block h-32 w-full rounded-lg border border-gray-300 bg-gray-50 p-2 font-mono text-xs text-gray-900 dark:border-gray-600 dark:bg-gray-700 dark:text-white';
      button.insertAdjacentElement('afterend', box);
    }
    box.value = text;
    box.focus();
    box.select();
    say(button, 'Selected: press Ctrl-C to copy.');
  }
  async function copy(button) {
    let text;
    try {
      if (button.dataset.copy) text = document.getElementById(button.dataset.copy).textContent;
      else {
        const r = await fetch(button.dataset.copyUrl);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        text = await r.text();
      }
    } catch (error) {
      say(button, `Could not load the text (${error.message}).`);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      say(button, 'Copied.');
    } catch {
      fallback(button, text);
    }
  }
  document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-copy], [data-copy-url]');
    if (!button) return;
    e.preventDefault();
    copy(button);
  });
})();
