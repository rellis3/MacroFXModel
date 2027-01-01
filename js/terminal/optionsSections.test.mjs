// The Options tab's sections (js/terminal/optionsSections.js): every panel in exactly one section, both axes enforced.
//   node --test js/terminal/optionsSections.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, SECTION_KEYS, DEFAULT_SECTION, ALL_CARDS, sectionOfCard, pickSection, sectionOf, shows, navHtml, noteOf, guestsOf } from './optionsSections.js';
import { SURFACE_IDS } from './tabRegistry.js';

test('the tab opens on the read, and the six answers come first; the gamma chart is a fold under them (owner, 2027-01-01)', () => {
  assert.equal(DEFAULT_SECTION, 'read');
  assert.equal(SECTIONS[0].key, 'read');
  assert.equal(SECTIONS[0].cards[0], 'panel.opt.read');
  // 2026-12-30 (site map step 7, owner's change 4): this pinned The read as the second card. Zones near price now sits directly under the chart it describes,
  // then The read with the fear gauge under it (equity indices only), then The day ahead (moved up from Path & time).
  assert.deepEqual(SECTIONS[0].cards, ['panel.opt.read', 'panel.opt.vix', 'panel.opt.gammalive', 'panel.opt.zones', 'panel.opt.ahead']);
  assert.equal(sectionOfCard('panel.opt.ahead').key, 'read');
  assert.deepEqual(guestsOf('levels'), ['panel.macro.walls']); assert.deepEqual(guestsOf('read'), []); assert.ok(SURFACE_IDS.includes('panel.macro.walls'));
});

test('every Options panel in the registry is in exactly one section, and vice versa', () => {
  const reg = SURFACE_IDS.filter(id => id.startsWith('panel.opt.'));
  assert.deepEqual([...ALL_CARDS].sort(), [...reg].sort(), 'registry and sections disagree');
  for (const c of ALL_CARDS) {
    const owners = SECTIONS.filter(s => s.cards.includes(c));
    assert.equal(owners.length, 1, `${c} is in ${owners.length} sections`);
  }
});

test('no duplicate keys, labels, or trigger words across sections', () => {
  assert.equal(new Set(SECTION_KEYS).size, SECTION_KEYS.length);
  const labels = SECTIONS.map(s => s.label);
  assert.equal(new Set(labels).size, labels.length);
  const words = SECTIONS.flatMap(s => s.words);
  assert.equal(new Set(words).size, words.length, 'a word points at two sections');
  // a key must not collide with another section's word
  for (const s of SECTIONS) for (const o of SECTIONS) if (s !== o) assert.ok(!o.words.includes(s.key), `${s.key} is also a word of ${o.key}`);
});

test('pickSection takes a key, a word or rubbish', () => {
  assert.equal(pickSection('levels'), 'levels');
  assert.equal(pickSection('WALLS'), 'levels');
  assert.equal(pickSection('  hedging '), 'dealers');
  assert.equal(pickSection('nonsense'), DEFAULT_SECTION);
  assert.equal(pickSection(null), DEFAULT_SECTION);
  assert.equal(pickSection(''), DEFAULT_SECTION);
});

test('shows needs BOTH axes to allow the panel', () => {
  // in the section and allowed by the market class
  assert.equal(shows('vol', 'panel.opt.smile', () => true), true);
  // in the section but the market class says no (the smile is index-only)
  assert.equal(shows('vol', 'panel.opt.smile', () => false), false);
  // allowed by the market class but in a different section
  assert.equal(shows('levels', 'panel.opt.smile', () => true), false);
  // default groupShows lets everything through
  assert.equal(shows('vol', 'panel.opt.smile'), true);
});

test('sectionOfCard maps back, and is null for an unknown surface', () => {
  // 2026-12-30: Zones near price moved from Levels to The read, under the live chart (site map 2.19: merged into the chart)
  assert.equal(sectionOfCard('panel.opt.zones').key, 'read');
  assert.equal(sectionOfCard('panel.opt.lines').key, 'levels');
  assert.equal(sectionOfCard('panel.opt.gammalive').key, 'read');
  assert.equal(sectionOfCard('panel.deep.rates'), null);
});

test('every section has a note, and sectionOf never returns undefined', () => {
  for (const s of SECTIONS) {
    assert.ok(s.note.length > 30, `${s.key} has no usable note`);
    assert.ok(s.cards.length >= 1, `${s.key} has no cards`);
  }
  assert.equal(sectionOf('rubbish').key, DEFAULT_SECTION);
  assert.ok(noteOf('rubbish').length > 30);
});

test('the nav marks exactly one button selected and escapes its labels', () => {
  const html = navHtml('dealers');
  assert.equal((html.match(/aria-selected="true"/g) ?? []).length, 1);
  assert.match(html, /data-optsec="dealers"[^>]*aria-selected="true"/);
  assert.equal((html.match(/data-optsec=/g) ?? []).length, SECTIONS.length);
  assert.doesNotMatch(navHtml('read'), /<script|&(?!amp;|lt;|gt;|quot;)/);
  // an unknown section still renders, with the default marked
  assert.match(navHtml('nope'), /data-optsec="read"[^>]*aria-selected="true"/);
});
