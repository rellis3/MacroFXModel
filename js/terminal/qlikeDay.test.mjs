// js/terminal/qlikeDay.test.mjs: one set of forecast lines (the QLIKE lines) for the Pair page, its Morning sheet and the Chart tab.
// node --test js/terminal/qlikeDay.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qlikeLevels, withQlike, recordFor, recordFamily } from './forecastRecord.js';
import { createQlikeDay, openOf, linesNote, QLIKE_URL } from './qlikeDay.js';
import { forecastLines } from './kchartCore.js';
import { mergedLevels } from './cardTidy.js';
import { compose, withLive } from '../core/morningSheet.js';

const DAY = '2026-12-30', now = Date.parse('2026-12-30T10:30:00Z');
const board = { ok: true, session: DAY, levels: { EURUSD: { oh_p50: 0.2, oh_p75: 0.36, oh_p90: 0.55, ol_p50: 0.21, ol_p75: 0.38, ol_p90: 0.54, cup_p50: 0.19, cup_p75: 0.33, cdn_p50: 0.2, cdn_p75: 0.35, hl_p50: 0.48, hl_p75: 0.62, hl_p90: 0.8, asof: '2026-12-29' } } };

test('the QLIKE lines hang on the 00:00 London open, in the desk card\'s shape, dated', () => {
  const r = qlikeLevels(board, 'eurusd', 1.06, DAY); assert.equal(r.ok, true);
  assert.ok(Math.abs(r.levels.up.p50 - 1.06 * 1.002) < 1e-12); assert.ok(Math.abs(r.levels.down.p90 - 1.06 * (1 - 0.0054)) < 1e-12); assert.ok(Math.abs(r.levels.close.up.p75 - 1.06 * 1.0033) < 1e-12);
  assert.equal(r.levels.source, 'qlike'); assert.equal(r.levels.date, DAY); assert.equal(r.levels.medianPct, 0.48); assert.equal(recordFamily(r.levels), 'QLIKE');
  const rec = recordFor({ levels: r.levels }, r.levels.date, DAY); assert.equal(rec.ok, true); assert.equal(rec.lines.length, 6); assert.equal(rec.lines[0].full, 'QLIKE high p50');
});
test('a market the lines do not cover, another day\'s board and a missing open are named, never filled', () => {
  assert.match(qlikeLevels(board, 'BTCUSD', 48000, DAY).why, /do not cover this market/); assert.equal(qlikeLevels(board, 'BTCUSD', 48000, DAY).covered, false);
  assert.match(qlikeLevels({ ...board, session: '2026-12-29' }, 'EURUSD', 1.06, DAY).why, /are for 29 Dec, not for 30 Dec/);
  assert.match(qlikeLevels(board, 'EURUSD', null, DAY).why, /no 00:00 London open/); assert.match(qlikeLevels(null, 'EURUSD', 1.06, DAY).why, /not answered yet/);
  const card = { call: 'FLAT', levels: { open: 1.05, up: { p50: 1.06 }, down: { p50: 1.04 }, source: 'chosen', date: '2026-12-29' } };
  const no = withQlike(card, board, 'BTCUSD', 48000, DAY); assert.equal(no.card, card); assert.equal(no.qlike, false);
  const yes = withQlike(card, board, 'EURUSD', 1.06, DAY); assert.equal(yes.card.call, 'FLAT'); assert.equal(yes.card.levels.source, 'qlike'); assert.equal(card.levels.source, 'chosen');
  assert.match(linesNote(yes), /the QLIKE lines for 30 Dec/); assert.match(linesNote(no, { market: 'Bitcoin', fallback: true }), /^The QLIKE lines do not cover this market, so Bitcoin's lines here are the desk card's own/);
});
test('the holder asks once, keeps the board, and reads the open from today\'s live layer only', async () => {
  let calls = 0, changed = 0, t = now; const live = { date: DAY, markets: { EURUSD: { open: 1.06 } } };
  const q = createQlikeDay({ getJson: async u => { calls++; assert.equal(u, QLIKE_URL); return board; }, live: () => live, now: () => t, onChange: () => changed++ });
  assert.equal(q.cardOf('EURUSD', null).qlike, false);
  await Promise.all([q.load(), q.load()]); await q.load(); assert.equal(calls, 1); assert.equal(changed, 1);
  assert.equal(q.cardOf('EURUSD', { call: 'LONG' }).card.levels.up.p50, 1.06 * 1.002); assert.equal(q.levelsOf('EURUSD', 2).levels.open, 2);
  assert.equal(openOf({ date: '2026-12-29', markets: live.markets }, 'EURUSD', DAY), null);
  t += 6 * 60_000; await q.load(); assert.equal(calls, 2); assert.equal(changed, 1);
});
test('the page\'s level list, the sheet and the Chart tab read the same prices, and every chart tag carries the date', () => {
  const lv = qlikeLevels(board, 'EURUSD', 1.06, DAY).levels, m = { last: 1.0595, open: 1.06, hi: 1.0605, lo: 1.059, u: 0.002, at: now };
  const rows = mergedLevels({ levels: lv }, m, []); assert.ok(rows.some(r => r.labels.includes('QLIKE high p50') && Math.abs(r.price - lv.up.p50) < 1e-12)); assert.ok(!rows.some(r => r.kinds.includes('old')));
  const s = compose('EURUSD', { m, liveDate: DAY, levels: lv, runDate: DAY, options: [], fc: null }, now); assert.equal(s.lines.ok, true); assert.equal(s.lines.source, 'qlike'); assert.equal(s.lines.family, 'QLIKE');
  // a sheet the route built on the desk card's lines takes the page's QLIKE lines
  const old = { market: 'EURUSD', src: { m, liveDate: DAY, levels: { open: 1.05, up: { p50: 1.07 }, down: { p50: 1.03 }, source: 'chosen' }, runDate: '2026-12-29', options: [], fc: null } };
  const again = withLive(old, { m, liveDate: DAY, levels: lv }, now); assert.equal(again.lines.source, 'qlike'); assert.ok(again.rows.some(r => r.labels.includes('QLIKE low p75')));
  assert.equal(withLive(old, { m, liveDate: DAY }, now).lines.ok, false);
  const r = forecastLines('EURUSD', [], null, now, {}, { card: { levels: lv }, runDate: DAY, move: m, showRecord: true, showVariant: false });
  assert.equal(r.qlike, true); assert.equal(r.standsIn, false); assert.ok(r.lines.length >= 4 && r.lines.every(l => /30 Dec /.test(l.title) && l.set === 'record'));
  assert.match(r.note, /^Forecast lines for 30 Dec: the QLIKE lines, hung on the 00:00 London open and held all day\. The same prices as the Pair page/);
  assert.ok(r.lines.some(l => Math.abs(l.price - lv.up.p90) < 1e-12));
  const x = forecastLines('EURUSD', [], null, now, {}, { card: { levels: lv }, runDate: DAY, move: m, showRecord: true, showVariant: true });
  assert.ok(x.lines.some(l => l.set === 'extra' && /close up p50|projected/.test(l.title))); assert.ok(!x.lines.some(l => /variant/.test(l.title)));
});
