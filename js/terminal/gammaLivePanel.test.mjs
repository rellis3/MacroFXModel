// node --test js/terminal/gammaLivePanel.test.mjs : the Options tab's live gamma chart (pure half) and the lines it shares with the Chart tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readPrefs, optionLines, volLines, dpFor, priceWord, gammaLiveHtml, statLine } from './gammaLivePanel.js';
import { levelsFromDay, dayFromBars } from './kchartCore.js';

const now = Date.parse('2026-12-17T10:00:00Z'), t0 = Date.parse('2026-12-17T00:00:00Z') / 1000;
const bars = [{ time: t0 - 300, open: 90, high: 120, low: 80, close: 99 }, { time: t0, open: 100, high: 101, low: 99.5, close: 100.5 }, { time: t0 + 300, open: 100.5, high: 102, low: 100, close: 101 }];
const lv = { oh_p50: 1, oh_p75: 2, oh_p90: 3, ol_p50: 1, ol_p75: 2, ol_p90: 3, cup_p50: 0.5, cup_p75: 1.5, cdn_p50: 0.5, cdn_p75: 1.5, hl_p50: 4 };
const qb = { ok: true, session: '2026-12-17', levels: { DE30: lv } };

test('a market outside the Replay gets its forecast lines off the London open, from its own bars', () => {
  const L = levelsFromDay(dayFromBars('DE30', bars, now), now, qb);
  assert.equal(L.calc, 'qlike'); assert.equal(L.lines.filter(l => l.kind === 'ql').length, 12);
  assert.ok(Math.abs(L.lines.find(l => l.id === 'ql:oh_p75').price - 102) < 1e-9, 'hangs off 100, the 00:00 open, not the bar before midnight');
  assert.equal(L.lines.find(l => l.id === 'sess:hi').price, 102); assert.equal(L.lines.find(l => l.id === 'sess:lo').price, 99.5);
});
test('a board for another session draws no forecast line and says so; no bars today is an honest empty answer', () => {
  const L = levelsFromDay(dayFromBars('DE30', bars, now), now, { ...qb, session: '2026-12-18' });
  assert.equal(L.calc, null); assert.match(L.note, /not ready for this session/);
  assert.equal(levelsFromDay(dayFromBars('DE30', [], now), now, qb).ok, false);
});
test('the chart lines: the Profile set without its minor lines, else the stored four inside the window', () => {
  const p = { lines: [{ type: 'call_wall', price: 105, label: 'CALL WALL 1', strength: 0.9 }, { type: 'vanna_flip', price: 99, label: 'V', strength: 1 }] };
  assert.deepEqual(optionLines(p, null).map(l => [l.title, l.lineWidth]), [['Call wall 1 · by gamma', 2]]);
  assert.deepEqual(optionLines(null, { spot: 100, rm: 2, flip: 101, mp: 100, cw: 150, pw: null }).map(l => l.title), ['Gamma flip · main expiry', 'Max pain · main expiry']);
  assert.deepEqual(optionLines(null, null), []);
});
test('the forecast switch draws the same prices as the Chart tab, near ones sharing a label', () => {
  const v = volLines('DE30', bars, qb, now); assert.ok(v.lines.length >= 10 && v.lines.length <= 12); assert.ok(v.lines.some(l => Math.abs(l.price - 103) < 1e-9)); assert.ok(v.lines.every(l => !/so far/.test(l.title)));
  assert.match(volLines('CORN', bars, qb, now).note, /no forecast lines/); assert.deepEqual(volLines('DE30', bars, null, now).lines, []);
});
test('a shut market is not called live', () => {
  const t = Date.parse('2026-12-24T18:00:00Z') / 1000, rows = [{ time: t - 900 }, { time: t }];
  assert.match(priceWord(rows, (t + 1000) * 1000), /is live/); assert.match(priceWord(rows, (t + 40000) * 1000), /looks shut.*24 Dec,? 18:15 London/); assert.equal(priceWord([], 0), '');
});
test('what the browser remembers is cleaned; prices read at the market\'s precision; the panel carries its honesty line slot', () => {
  assert.deepEqual(readPrefs(null), { tf: 'M15', bands: true, lines: true, vol: true, bars: true, flow: false, flowMode: 'net' }); assert.equal(readPrefs('{"tf":"X","vol":false}').vol, false); assert.equal(readPrefs('{"tf":"H1"}').tf, 'H1');
  assert.deepEqual([dpFor('EUR/USD', 1.07), dpFor('USD/JPY', 155), dpFor('NAS100_USD', 26000), dpFor('XCU/USD', 5), dpFor('WTICO_USD', 60)], [5, 3, 1, 3, 2]);
  for (const id of ['gl-host', 'gl-curve', 'gl-tf', 'gl-sw', 'gl-note']) assert.ok(gammaLiveHtml().includes(`id="${id}"`));
});

// site review 2026-12-28: "7425.8 · dealers estimated long gamma at 7427.9" put two prices side by side with nothing to tell them apart
test('the line over the chart names the live price and the price the gamma state was read at, with its time', () => {
  const g = { state: 'long', price: 7427.9, priceAt: Date.UTC(2026, 11, 28, 14, 5) };
  assert.equal(statLine(7425.8, 1, g, true), 'live price 7425.8 · dealers estimated long gamma, read at 7427.9 (14:05 London)');
  assert.equal(statLine(7425.8, 1, g, false), "dealers estimated long gamma, read at 7427.9 (14:05 London)");   // shut: one last price, at the top of the tab
  assert.equal(statLine(50524.4, 1, { state: null, why: 'only 40 contracts are open' }), 'live price 50524.4 · no gamma read: only 40 contracts are open');
  assert.equal(statLine(null, 1, null), '');
});
