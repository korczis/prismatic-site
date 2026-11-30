// Usage examples of every application, derived from what is mined: its name (the OTP application),
// the applications that already depend on it, its test files, and the site's own files for agents.
// The site mines no source code, so no snippet quotes the platform's code; each is labelled
// illustrative (ADR 0003). Every snippet is highlighted here, at build time, into tokens
// [{ c: class, s: text }] the template renders as spans: no highlighter runs in the browser.

const MIRROR = 'https://github.com/korczis/prismatic-platform';

// Tokens of one line of a language: comments, strings, atoms, keywords, flags, numbers, plain.
const RULES = {
  elixir: [['com', /#.*/y], ['str', /"(?:[^"\\]|\\.)*"/y], ['atom', /:[a-z_][a-zA-Z0-9_?!]*|[a-z_][a-zA-Z0-9_]*:(?=\s)/y], ['kw', /\b(?:defp?|do|end|true|false|nil)\b/y], ['num', /\b\d+\b/y]],
  shell: [['com', /#.*/y], ['str', /'[^']*'|"(?:[^"\\]|\\.)*"/y], ['flag', /(?<=\s)--?[a-zA-Z][\w-]*/y], ['kw', /(?<=^|&&\s|\|\s)(?:git|cd|mix|iex|curl|jq)\b/y]],
  json: [['key', /"(?:[^"\\]|\\.)*"(?=\s*:)/y], ['str', /"(?:[^"\\]|\\.)*"/y], ['num', /-?\b\d+(?:\.\d+)?\b/y], ['kw', /\b(?:true|false|null)\b/y]],
};
export function highlight(code, lang) {
  const rules = RULES[lang] || [];
  const out = [];
  const push = (c, s) => { const last = out.at(-1); if (last && last.c === c) last.s += s; else out.push({ c, s }); };
  code.split('\n').forEach((line, li) => {
    if (li) push('', '\n');
    let i = 0;
    while (i < line.length) {
      let hit = null;
      for (const [c, re] of rules) {
        re.lastIndex = i;
        const m = re.exec(line);
        if (m && m[0].length) { hit = [c, m[0]]; break; }
      }
      if (hit) { push(hit[0], hit[1]); i += hit[1].length; } else { push('', line[i]); i += 1; }
    }
  });
  return out;
}

export function snippets(a, { base, consumers }) {
  const page = `${base}/apps/${a.name}/`;
  const list = [
    {
      id: 'mix', label: 'mix.exs', lang: 'elixir', consumers, note: consumers.length ? `How another application of the umbrella depends on it, as ${consumers.length === 1 ? 'one already does' : `${consumers.length} already do`}:` : 'How another application of the umbrella would depend on it; none does yet.',
      code: `# apps/<your_app>/mix.exs\ndefp deps do\n  [\n    {:${a.name}, in_umbrella: true}\n  ]\nend`,
    },
    {
      id: 'shell', label: 'Shell', lang: 'shell', note: `Get the public mirror, run its ${a.metrics.test_files} test file${a.metrics.test_files === 1 ? '' : 's'}, start it in a shell.`,
      code: `git clone ${MIRROR} && cd prismatic-platform\nmix deps.get\nmix test apps/${a.name}\niex -S mix   # then: Application.ensure_all_started(:${a.name})`,
    },
    {
      id: 'agent', label: 'Agent (JSON)', lang: 'shell', note: 'Read this page as data: every fact on it, for a script or an agent.',
      code: `curl -s ${base}/data/apps/${a.name}.json | jq '{name, domain, metrics, depends_on: .detail.depends_on}'`,
    },
    {
      id: 'llm', label: 'LLM (Markdown)', lang: 'shell', note: 'This page as clean Markdown, ready to paste into a language model.',
      code: `curl -s ${base}/md/apps/${a.name}.md`,
    },
  ];
  return list.map((s) => ({ ...s, page, tokens: highlight(s.code, s.lang) }));
}
