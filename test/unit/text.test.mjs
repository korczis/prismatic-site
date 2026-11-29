import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appDescription, clip, isCzech, mixDeps, paragraphs, plain, section, slug } from '../../scripts/lib/text.mjs';

test('plain strips Markdown and keeps code text', () => {
  assert.equal(plain('**Bold** [link](x) ![img](y) [![b](c)](d) `a**b` _em_ <b>t</b> <!-- c --> [r][ref]'), 'Bold link a**b em t r');
  assert.equal(plain(null), '');
});

test('isCzech recognises Czech by háček, acutes and function words', () => {
  assert.equal(isCzech('Příliš'), true);
  assert.equal(isCzech('áéíó text'), true);
  assert.equal(isCzech('Tato aplikace je dobrá'), true);
  assert.equal(isCzech('An English sentence about the café.'), false);
});

test('paragraphs skip structure, colons, continuations and boilerplate', () => {
  const md = [
    '# Heading', '', 'A paragraph that is long enough to keep, across', 'two lines.', '',
    '```', 'code that is not a paragraph at all', '```', '', '- a list item that is long enough', '',
    'An introduction that ends with a colon:', '', 'continuing in lower case is not a paragraph', '',
    'app_name starts with an identifier and is kept.', '', 'Documentation for Foo.', '', 'short', '',
    '> A quoted paragraph long enough to keep it.',
  ].join('\n');
  assert.deepEqual(paragraphs(md), ['A paragraph that is long enough to keep, across two lines.', 'app_name starts with an identifier and is kept.']);
  assert.deepEqual(paragraphs('> A quoted paragraph long enough to keep it.', { quotes: true }), ['A quoted paragraph long enough to keep it.']);
  assert.deepEqual(paragraphs(undefined), []);
});

test('section returns the body up to the next heading of its level', () => {
  const md = '# T\n## Abstract\nbody one\n### Sub\nsub body\n## Next\nother';
  assert.equal(section(md, 'Abstract'), 'body one\n### Sub\nsub body');
  assert.equal(section(md, /Ne(x)t/), 'other');
  assert.equal(section(md, 'Missing'), null);
});

test('clip cuts after a sentence, never after e.g., else at a word', () => {
  assert.equal(clip('short'), 'short');
  assert.equal(clip('One sentence here. Another sentence that runs on.', 30), 'One sentence here.');
  assert.equal(clip('Words, e.g. many of them in a row without any stop at all here', 30), 'Words, e.g. many of them in a…');
  assert.equal(clip(null), '');
});

test('appDescription takes each source in order of trust', () => {
  const long = 'This is an English sentence that is comfortably longer than forty characters.';
  assert.deepEqual(appDescription(`## Abstract\n\n${long}`, ''), { text: long, from: 'README abstract' });
  assert.equal(appDescription(`**${long}**`, '').from, 'README tagline');
  assert.equal(appDescription('', `description: "${long}"`).from, 'mix.exs description');
  assert.equal(appDescription(`# T\n\n## Původní\n\nČeský odstavec je zde, ale to nestačí na nic.\n\n## Original English content\n\n${long}`, '').from, 'README');
  assert.equal(appDescription('', `description: """\n${long}\n"""`).from, 'mix.exs description');
  assert.equal(appDescription('', '', `@moduledoc """\n${long}\n"""`).from, '@moduledoc');
  assert.equal(appDescription('', ''), null);
});

test('mixDeps separates umbrella from other dependencies', () => {
  const mix = '{:core, in_umbrella: true},\n  {:web, in_umbrella: true},\n  {:jason, "~> 1.4"},\n  {:core, in_umbrella: true}';
  assert.deepEqual(mixDeps(mix), { umbrella: ['core', 'web'], external: 1 });
  assert.deepEqual(mixDeps(null), { umbrella: [], external: 0 });
});

test('slug folds diacritics and punctuation', () => {
  assert.equal(slug('Majordomus.ADR-Integrity — Ž'), 'majordomus-adr-integrity-z');
});
