// node --test js/terminal/forecastRecord.test.mjs : the forecast of record is one set of prices, printed by one function on the Pair ladder, the Chart tab and the live gamma chart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { recordLines, recordFor, oldForecast, lineDay } from './forecastRecord.js';
import { mergedLevels, ladderHtml, statusStripHtml, tidyText } from './cardTidy.js';
import { forecastLines, groupTitle, outOfView, loadVariantOn, saveVariantOn } from './kchartCore.js';
import { volLines } from './gammaLivePanel.js';
import { nextRelease } from './kchartEvents.js';

const now = Date.parse('2026-12-17T10:00:00Z'), t0 = Date.parse('2026-12-17T00:00:00Z') / 1000;
const bars = [{ time: t0, open: 100, high: 101, low: 99.5, close: 100.5 }, { time: t0 + 300, open: 100.5, high: 102, low: 100, close: 101 }];
const lv = { oh_p50: 1, oh_p75: 2, oh_p90: 3, ol_p50: 1, ol_p75: 2, ol_p90: 3, cup_p50: 0.5, cup_p75: 1.5, cdn_p50: 0.5, cdn_p75: 1.5, hl_p50: 4 };
const qb = { ok: true, session: '2026-12-17', levels: { DE30: lv } };
const card = { call: 'FLAT', rating: 'FLAT', levels: { source: 'chosen', open: 100, up: { p50: 100.9, p75: 101.8, p90: 102.7 }, down: { p50: 99.2, p75: 98.3, p90: 97.4 } } };
const prices = xs => xs.map(x => x.price).sort((a, b) => a - b), six = [97.4, 98.3, 99.2, 100.9, 101.8, 102.7];

test('one set of prices on the ladder, the chart and the gamma chart', () => {
  assert.deepEqual(prices(recordLines(card.levels)), six);
  assert.deepEqual(prices(mergedLevels(card, null).filter(r => r.kinds.includes('line'))), six);
  const F = forecastLines('DE30', bars, qb, now, {}, { card, runDate: '2026-12-17' });
  assert.deepEqual(prices(F.lines), six); assert.ok(F.lines.every(l => l.set === 'record')); assert.match(F.note, /forecast of record \(the chosen forecast\)/); assert.match(F.note, /17 Dec/);
  assert.deepEqual(prices(volLines('DE30', bars, qb, now, { card, runDate: '2026-12-17' }).lines), six);
});
test('the best-per-line set is a named variant beside the record; an earlier run\'s lines are drawn dated and greyed on every chart, with no stand-in unless the switch is on', () => {
  const both = forecastLines('DE30', bars, qb, now, {}, { card, runDate: '2026-12-17', showVariant: true });
  assert.ok(both.lines.filter(l => l.set === 'variant').length >= 8 && both.lines.filter(l => l.set === 'variant').every(l => /^variant: /.test(l.title)));
  const old = forecastLines('DE30', bars, qb, now, {}, { card, runDate: '2026-12-16' });
  // 2026-12-30: this used to draw the variant as a stand-in while its switch read "off", and the Pair chart drew the old lines as today's
  assert.deepEqual(prices(old.lines), six); assert.ok(old.lines.every(l => l.set === 'old' && /^16 Dec /.test(l.title))); assert.match(old.note, /16 Dec's, drawn from that day's open.*morning desk run.*its switch draws it/); assert.equal(old.standsIn, false);
  const oldBoth = forecastLines('DE30', bars, qb, now, {}, { card, runDate: '2026-12-16', showVariant: true }), v = oldBoth.lines.filter(l => l.set === 'variant');
  assert.ok(v.length >= 8 && v.every(l => /^variant: /.test(l.title)) && oldBoth.lines.some(l => l.set === 'old'));
  const G = volLines('DE30', bars, qb, now, { card, runDate: '2026-12-16' }); assert.deepEqual(prices(G.lines), six); assert.ok(G.old && G.lines.every(l => /^16 Dec /.test(l.title)));
  assert.equal(oldForecast({ ...card.levels, date: '2026-12-16' }, null, now), 'yesterday\'s forecast'); assert.equal(lineDay('2026-12-16'), '16 Dec');
  // a shut market keeps its last day: Friday's lines are still that day's when the live read is Friday's
  assert.equal(forecastLines('DE30', bars, qb, now, {}, { card, runDate: '2026-12-16', move: { at: Date.parse('2026-12-16T21:00:00Z') } }).lines[0].set, 'record');
  // a market with no desk card of any day: the variant stands in, says variant on every tag, and the switch is told
  const none = forecastLines('DE30', bars, qb, now, {}, { card: null, runDate: '2026-12-17' }); assert.equal(none.standsIn, true); assert.ok(none.lines.every(l => l.set === 'variant' && /^variant: /.test(l.title))); assert.match(none.note, /stands in for the forecast of record/);
  assert.equal(recordFor(null, '2026-12-17', '2026-12-17').ok, false);
  const m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; assert.equal(loadVariantOn(s), false); saveVariantOn(s, true); assert.equal(loadVariantOn(s), true);
});
test('near lines on a squeezed scale are one tag; lines off the scale are said', () => {
  const F = forecastLines('DE30', bars, qb, now, {}, { card, runDate: '2026-12-17', pxTol: 6 });
  assert.equal(F.lines.length, 1); assert.match(F.lines[0].title, /extreme high to extreme low · 6 lines/);
  assert.equal(groupTitle([{ label: 'high p50' }, { label: 'close up p75' }]), 'usual high · close up p75');
  const xs = [{ price: 102, title: 'high p50' }, { price: 98, title: 'low p50' }];
  assert.match(outOfView(xs, 99, 101, 100), /No line is in view.*nearest: high p50|No line is in view.*nearest: low p50/); assert.match(outOfView(xs, 99, 103, 100), /1 of 2 lines/); assert.equal(outOfView(xs, 97, 103), '');
});
test('the ladder\'s price row holds the move from the open in words, never in the distance column', () => {
  const h = ladderHtml(mergedLevels(card, { last: 100.5, nowU: -0.42, u: 0.85 }), { last: 100.5, nowU: -0.42 });
  const row = /ct-now">.*?<\/div>/.exec(h)[0]; assert.match(row, /0\.42u below today's open/); assert.match(row, />0<\/span><\/div>$/);
  assert.match(statusStripHtml({ card, m: { last: 1, chgPct: -0.0004 } }), /0\.00%/); assert.doesNotMatch(statusStripHtml({ card, m: { last: 1, chgPct: -0.0004 } }), /−0\.00/);
});
test('the next high-impact release for the market\'s own currencies', () => {
  const ev = [{ ms: now + 9e6, impact: 'High', country: 'GB', event: 'CPI' }, { ms: now + 5e6, impact: 'High', country: 'US', event: 'FOMC Minutes' }, { ms: now - 1, impact: 'High', country: 'US', event: 'old' }];
  assert.deepEqual(nextRelease(ev, 'EURUSD', now), { name: 'USD FOMC Minutes', ms: now + 5e6 }); assert.equal(nextRelease(ev, 'AUDNZD', now), null);
});
test('the feeds\' own codes in the analysts\' sentences read as words', () => {
  const t = tidyText('macro-regime-fx for 2026-12-24 is realUp|creditTighter|curveNormal: real yields rising (dReal 0.14), credit spreads tightening (dCredit -0.24). USDJPY carries a CONTINUE tag (ratio 1.303). Leg read is clean: USD bias +1 (currency ruling); the state card is BEAR (the levels read).');
  assert.match(t, /The macro state for 2026-12-24 is real yields up, credit tighter, curve normal/); assert.doesNotMatch(t, /dReal|dCredit|CONTINUE|\bLeg read|currency ruling|BEAR|\|/);
});

// 2026-12-30: a name tag is drawn only where it fits beside its own price; the lines themselves are all kept
test('tagRoom: near tags give way, headlines first, the edge is left clear, no line is dropped', async () => {
  const { tagRoom } = await import('./kchartCore.js');
  const L = [{ price: 100, lineWidth: 1 }, { price: 101, lineWidth: 2 }, { price: 120, lineWidth: 1 }, { price: 150.2, lineWidth: 1 }];
  const r = tagRoom(L, { taken: [119], room: 4, lo: 50, hi: 151 });
  assert.deepEqual(r.map(x => x.tag), [false, true, false, false]);
  assert.equal(r.length, 4);
  assert.ok(tagRoom(L, { room: 0 }).every(x => x.tag));
});
