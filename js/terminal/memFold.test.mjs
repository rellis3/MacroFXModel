import test from 'node:test';
import assert from 'node:assert/strict';
import { memFold, foldIsOpen, rememberFold } from './memFold.js';
import { leadText } from './corrView.js';
import { halves, worldMonitorHtml } from './worldMonitorView.js';
import { DEEP_ALL, DEEP_SECTIONS, sectionOf, parseDeepHash, sectionOfCard } from './deepDive.js';

const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
test('a fold remembers what the reader did and only falls back to its default before that', () => {
  const s = box(); assert.equal(foldIsOpen('x', true, s), true); rememberFold('x', false, s); assert.equal(foldIsOpen('x', true, s), false); rememberFold('x', true, s); assert.equal(foldIsOpen('x', false, s), true);
  assert.equal(memFold({ id: 'x', title: 't', body: '' }), ''); assert.match(memFold({ id: 'x', title: 't', preview: 'now 5', body: 'b' }), /data-mf-pre="x">now 5</);
});
test('the correlation line counts the pairs that moved and names the market most of them share', () => {
  const p = (a, b, base, now, label) => ({ a, b, base, now, label }), t = leadText([p('USDJPY', 'NQ', -0.02, 0.38, 'flipped'), p('USDJPY', 'GOLD', -0.2, 0.1, 'flipped'), p('EURUSD', 'GOLD', 0.4, 0.41, 'steady')], 60);
  assert.match(t, /2 of 3 key-market pairs/); assert.match(t, /2 of them involve <b>USD\/JPY/);
  assert.match(leadText([p('EURUSD', 'GOLD', 0.4, 0.41, 'steady')], 60), /Nothing has changed by more than luck/); assert.equal(leadText([], 60), '');
});
test('the world monitor keeps every section once, in two columns, and an empty live read prints a dash', () => {
  const s = (id, n) => ({ id, label: id, unit: 'pct', rows: Array.from({ length: n }, (_, i) => ({ id: i ? `${id}${i}` : 'NQ', label: id, ok: true, unit: 'pct', level: 1, d1: 0.1, w1: 0.1, ytd: 0.1, z: 0.1, asOf: '2026-12-28' })) });
  const secs = [s('a', 10), s('b', 12), s('c', 2), s('d', 6), s('e', 7)]; assert.deepEqual(halves(secs).flat().map(x => x.id), ['a', 'b', 'c', 'd', 'e']);
  const html = worldMonitorHtml({ ok: true, sections: secs, sources: [] }); assert.equal((html.match(/<table/g) ?? []).length, 2); assert.match(html, /data-wm-live="NQ"><span[^>]*>shut or no price</);
  assert.match(worldMonitorHtml({ ok: true, sections: secs, sources: [] }, { live: { NQ: { chgPct: -0.62 } } }), /-0\.62%|−0\.62%/);
});
test('All sections holds every Deep dive card once and is not itself one of the sections', () => {
  assert.equal(new Set(DEEP_ALL.cards).size, DEEP_ALL.cards.length); assert.equal(DEEP_ALL.cards.length, DEEP_SECTIONS.reduce((a, x) => a + x.cards.length, 0));
  assert.equal(sectionOf('all'), DEEP_ALL); assert.deepEqual(parseDeepHash('#deep=GOLD/all'), { inst: 'GOLD', section: 'all' }); assert.equal(sectionOfCard('rates').key, 'rates');
});
