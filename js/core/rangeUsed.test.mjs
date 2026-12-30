// node --test js/core/rangeUsed.test.mjs: RANGE USED, the one definition (js/core/rangeUsed.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeUsed, medianOf, forecastFor, rowOf, forecastCheck, checkText, usedText, coreStore, qualityOf, DEFINITION, DATASET } from './rangeUsed.js';
import { checkEnvelope } from './registry.js';

const NOW = Date.parse('2026-12-22T15:00:00Z');
const latest = { session_date: '2026-12-22', computed_at: '2026-12-21T22:02:00Z', instruments: {
  EURUSD: { hl_median: 0.63, ladder_flat: { hl_p50: 0.64, oh_p50: 0.27, ol_p50: 0.28 } },
  GOLD: { hl_median: 3.1, ladder_flat: null },
  UK100: { hl_median: 1.81, ladder_flat: { hl_p50: 1.06 } } } };
const live = { EURUSD: { open: 1.07043, hi: 1.07197, lo: 1.0675, at: NOW - 30_000 }, GOLD: { open: 4000, hi: 4050, lo: 3990, at: NOW - 30_000 }, BTCUSD: { open: 90000, hi: 91000, lo: 89000, at: NOW - 30_000 } };

test('the function: (high - low) / open as % over the forecast median %, 2 dp; null on any bad input', () => {
  assert.equal(rangeUsed({ high: 1.07197, low: 1.0675, open: 1.07043, medianPct: 0.64 }), 0.65);
  assert.equal(rangeUsed({ high: 101, low: 99, open: 100, medianPct: 2 }), 1);
  for (const bad of [{ high: 1, low: 2, open: 1, medianPct: 1 }, { high: 2, low: 1, open: 0, medianPct: 1 }, { high: 2, low: 1, open: 1, medianPct: 0 }, { high: 2, low: 1, open: 1 }, {}]) assert.equal(rangeUsed(bad), null);
});
test('the 2026-12-22 case: the card ladder span overstated, the older median line understated', () => {
  // EUR/USD: range 0.506% of the open. Old card rule: range / (up p50 + down p50) = 0.506 / 0.55 = 92%. Old Monitor rule: / hl_median 0.63 = 80%.
  const m = { hi: 1.0730, lo: 1.06758, open: 1.07043 };
  const one = rangeUsed({ high: m.hi, low: m.lo, open: m.open, medianPct: 0.64 });
  assert.equal(one, 0.79);
  const spanRule = ((m.hi - m.lo) / m.open * 100) / (0.27 + 0.28);
  assert.ok(spanRule > 0.9, 'the medians of the up leg and the down leg do not add up to the median of the whole range');
});
test('the median: the fitted ladder first, the older line labelled, nothing invented', () => {
  assert.deepEqual(medianOf(latest.instruments.EURUSD), { pct: 0.64, basis: 'hl_p50' });
  assert.deepEqual(medianOf(latest.instruments.GOLD), { pct: 3.1, basis: 'hl_median' });
  assert.equal(medianOf({}), null); assert.equal(medianOf(null), null);
});
test('the forecast is the one for the London date: latest when it is, the dated store once latest has rolled on, else none', () => {
  assert.equal(forecastFor('2026-12-22', latest).from, 'latest');
  const rolled = { ...latest, session_date: '2026-12-23' };
  const f = forecastFor('2026-12-22', rolled, { session_date: '2026-12-22', instruments: { EURUSD: { ladder_flat: { hl_p50: 0.6 } } } });
  assert.equal(f.from, 'dated'); assert.equal(f.instruments.EURUSD.ladder_flat.hl_p50, 0.6);
  const none = forecastFor('2026-12-22', rolled, null);
  assert.equal(none.instruments, null); assert.match(none.why, /holds 2026-12-23, not 2026-12-22/);
});
test('the store: one row per live market, a reason where there is no figure, the envelope valid', () => {
  const env = coreStore({ date: '2026-12-22', live, latest, open: true }, NOW);
  assert.deepEqual(checkEnvelope(env), []); assert.equal(env.dataset, DATASET); assert.equal(env.layer, 3); assert.equal(env.ok, true); assert.equal(env.stale, false);
  const d = env.data; assert.equal(d.definition, DEFINITION); assert.equal(d.forecast.date, '2026-12-22'); assert.equal(d.n, 2);
  assert.equal(d.markets.EURUSD.used, 0.65); assert.equal(d.markets.EURUSD.usedPct, 65); assert.equal(d.markets.EURUSD.basis, 'hl_p50'); assert.equal(d.markets.EURUSD.forecastDate, '2026-12-22');
  assert.equal(d.markets.GOLD.used, 0.48); assert.equal(d.markets.GOLD.basis, 'hl_median');
  assert.equal(env.quality.byKey?.GOLD?.status ?? env.quality.status, 'warn');
  assert.equal(d.markets.BTCUSD.used, null); assert.match(d.markets.BTCUSD.why, /does not cover/);
  // the store rolled to tomorrow and no dated forecast: no figure against the wrong day, and it says why
  const rolled = coreStore({ date: '2026-12-22', live, latest: { ...latest, session_date: '2026-12-23' }, open: true }, NOW);
  assert.equal(rolled.ok, false); assert.equal(rolled.data.markets.EURUSD.used, null); assert.match(rolled.data.markets.EURUSD.why, /holds 2026-12-23/); assert.equal(rolled.stale, true);
  const dated = coreStore({ date: '2026-12-22', live, latest: { ...latest, session_date: '2026-12-23' }, dated: { session_date: '2026-12-22', instruments: latest.instruments }, open: true }, NOW);
  assert.equal(dated.data.markets.EURUSD.used, 0.65); assert.equal(dated.data.forecast.from, 'dated');
  // a stale live price while open is said
  assert.match(coreStore({ date: '2026-12-22', live: { EURUSD: { ...live.EURUSD, at: NOW - 40 * 60_000 } }, latest, open: true }, NOW).staleWhy, /40 minutes old/);
  assert.equal(coreStore({ date: '2026-12-22', live: {}, latest }, NOW).ok, false);
});
test('quality: a high below its low or a median outside 0.02-25% withholds the figure', () => {
  const bad = rowOf('X', { open: 100, hi: 99, lo: 100 }, { ladder_flat: { hl_p50: 1 } }, '2026-12-22');
  assert.equal(qualityOf(bad, '2026-12-22').status, 'fail');
  const env = coreStore({ date: '2026-12-22', live: { X: { open: 100, hi: 101, lo: 99, at: NOW } }, latest: { session_date: '2026-12-22', instruments: { X: { ladder_flat: { hl_p50: 60 } } } } }, NOW);
  assert.equal(env.data.markets.X.used, null); assert.match(env.data.markets.X.why, /withheld/);
});
test('the forecast check scores the fitted median and the older line on the same market-days', () => {
  const ins = { A: { hl_median: 1.0, ladder_flat: { hl_p50: 0.8 } }, B: { hl_median: 2.0, ladder_flat: { hl_p50: 1.5 } }, C: { hl_median: 1, stale: true } };
  const c = forecastCheck([{ date: '2026-12-02', rows: [{ inst: 'A', hl: 0.9 }, { inst: 'B', hl: 1.4 }, { inst: 'C', hl: 5 }], instruments: ins },
    { date: '2026-12-01', rows: [{ inst: 'A', hl: 1.2 }, { inst: 'b', hl: 1.8 }, { inst: 'Z', hl: 1 }], instruments: ins }, { date: '2026-12-03', rows: [] }]);
  assert.deepEqual([c.days, c.from, c.to], [2, '2026-12-01', '2026-12-02']);
  assert.deepEqual(c.fitted, { over: 3, n: 4, share: 0.75 }); assert.deepEqual(c.older, { over: 1, n: 4, share: 0.25 });
  assert.match(checkText(c), /^forecast check: median exceeded on 75% of 4 market-days \(target 50%; 2 days 2026-12-01 to 2026-12-02/);
  // 2026-12-29: the forecast file's field name (hl_median) is no longer printed to the reader
  assert.match(checkText(c), /older median line \(the one the desk's vol check scores\) was exceeded on 25%: it runs wide/);
  assert.equal(forecastCheck([]), null); assert.equal(checkText(null), '');
  assert.match(coreStore({ date: '2026-12-22', live, latest, check: c }, NOW).data.check.text, /forecast check/);
});
test('the words every reader prints', () => {
  assert.equal(usedText({ used: 0.79, forecastDate: '2026-12-22', basis: 'hl_p50' }), 'range used 79% of the forecast median day (high-low), forecast of 22 Dec');
  assert.equal(usedText({ rangeUsed: 0.79, rangeUsedOf: { forecastDate: '2026-12-22', basis: 'hl_p50' } }, { date: false }), 'range used 79% of the forecast median day (high-low)');
  assert.match(usedText({ used: 1.2, forecastDate: '2026-12-22', basis: 'hl_median' }), /older median line/);
  assert.equal(usedText({ used: null }), ''); assert.equal(usedText(null), '');
});

test('the QLIKE lines set the size of day where they cover the market, and the fitted figure is kept beside it (owner 2026-12-30)', () => {
  const latest = { session_date: '2026-12-30', instruments: { EURUSD: { ladder_flat: { hl_p50: 0.59 } }, SUGAR: { ladder_flat: { hl_p50: 1.2 } } } };
  const live = { EURUSD: { open: 1, hi: 1.003, lo: 1, at: Date.parse('2026-12-30T09:00:00Z') }, SUGAR: { open: 10, hi: 10.06, lo: 10, at: Date.parse('2026-12-30T09:00:00Z') } };
  const d = coreStore({ date: '2026-12-30', live, latest, qlike: { session: '2026-12-30', levels: { EURUSD: { hl_p50: 0.5 } } } }, Date.parse('2026-12-30T09:01:00Z')).data;
  assert.equal(d.markets.EURUSD.basis, 'qlike'); assert.equal(d.markets.EURUSD.used, 0.6); assert.equal(d.markets.EURUSD.wasUsed, 0.51); assert.equal(d.markets.EURUSD.forecastDate, '2026-12-30');
  assert.equal(d.markets.SUGAR.basis, 'hl_p50'); assert.equal(d.line.n, 1); assert.match(d.definition, /QLIKE/); assert.match(usedText(d.markets.EURUSD), /QLIKE lines/);
  // a board for another session is not used
  assert.equal(coreStore({ date: '2026-12-30', live, latest, qlike: { session: '2026-12-29', levels: { EURUSD: { hl_p50: 0.48 } } } }).data.markets.EURUSD.basis, 'hl_p50');
});
