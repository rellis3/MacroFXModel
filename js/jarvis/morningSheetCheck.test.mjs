// node --test js/jarvis/morningSheetCheck.test.mjs: the site's own check holds the morning sheet to the routes it copies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetChecks } from './morningSheetCheck.js';
import { checkSame, checkRules } from './publishedCheck.js';
import { answer } from '../core/morningSheet.js';

const now = Date.parse('2026-12-30T07:30:00Z'), DATE = '2026-12-30', o = 1.0628, L = { source: 'chosen', open: o, up: { p50: o + 0.002, p75: o + 0.0035, p90: o + 0.0055 }, down: { p50: o - 0.002, p75: o - 0.0035, p90: o - 0.0055 } };
const make = () => ({
  chosen: { session_date: DATE, instruments: { EURUSD: { sigma_used_pct: 0.31, form: 'persist+iv' } } },
  live: { date: DATE, at: new Date(now).toISOString(), markets: { EURUSD: { open: o, last: o + 0.0001, hi: o + 0.0003, lo: o - 0.0002, u: 0.002, rangeUsed: 0.11, at: now, ref: { pdh: o + 0.0044, pdl: o - 0.0044 } } } },
  run: { date: DATE, head: { book: { instruments: { EURUSD: { levels: L } } } } },
  oi: { data: { markets: { 'EUR/USD': { key: 'EUR/USD', oiAsOf: '2026-12-29', levels: [{ kind: 'call_wall', book: 'main', price: 1.0671, headline: true }, { kind: 'max_pain', book: 'main', price: 1.1167, headline: true }] } } } },
  used: { data: { markets: { EURUSD: { medianPct: 0.47, forecastDate: DATE } } } }, levels: { implied: { eurusd: { sigmaDayPct: 0.41, savedAtMs: now - 36e5 } } },
  calendar: { data: { rows: [{ key: 'a', ms: now + 36e5, ccy: 'EUR', event: 'CPI', impact: 'high' }], impact: {} } }, calls: { data: { calls: { EURUSD: { call: 'FLAT', why: 'x' } } } } });
const sheet = x => answer(['EURUSD'], { live: x.live, run: { date: x.run.date, instruments: x.run.head.book.instruments }, fc: { date: DATE, instruments: { EURUSD: { ladder: { sigma_daily_pct: 0.33, sigma_used_pct: 0.33 } } } }, chosen: { date: DATE, instruments: x.chosen.instruments }, ru: x.used, calls: x.calls, oi: { EURUSD: x.oi.data.markets['EUR/USD'] }, refs: null, cal: x.calendar, implied: x.levels.implied, horizon: null }, now, { board: true });
const faults = (s, x) => { const c = sheetChecks({ sheet: s, ...x, now }); return [...checkSame(c.same), ...checkRules(c.rules)]; };

test('a sheet composed from the routes agrees with every one of them', () => {
  const x = make(), c = sheetChecks({ sheet: sheet(x), ...x, now });
  assert.equal(c.same.length, 6 + 2 + 3 + 1 + 1 + 1); assert.ok(c.rules.every(r => r.ok === true)); assert.deepEqual(faults(sheet(x), x), []);
});
test('a source that moved under the sheet is a fault, one per figure', () => {
  const x = make(), s = sheet(x), y = make();
  y.run.head.book.instruments.EURUSD.levels = { ...L, up: { ...L.up, p90: o + 0.0065 } }; y.oi.data.markets['EUR/USD'].levels[0].price = 1.07; y.calls.data.calls.EURUSD.call = 'LONG';
  y.calendar.data.rows.unshift({ key: 'b', ms: now + 18e5, ccy: 'USD', event: 'Claims', impact: 'medium' }); y.levels.implied.eurusd.sigmaDayPct = 0.5; y.live.markets.EURUSD.rangeUsed = 0.3; y.used.data.markets.EURUSD.medianPct = 0.55; y.chosen.instruments.EURUSD.sigma_used_pct = 0.33;
  const ids = faults(s, y).map(f => f.id).join(' ');
  for (const w of ['ms:EURUSD:forecast', 'up_p90', 'call_wall', 'implied', 'ms:EURUSD:used', 'median', 'sheet-call', 'sheet-event']) assert.match(ids, new RegExp(w));
});
test('another day, another price stamp and a missing route are skipped, not faults', () => {
  const x = make(), s = sheet(x), y = make(); y.run.date = '2026-12-31'; y.live.markets.EURUSD.at = now + 60e3; y.live.markets.EURUSD.last = 1.09; y.oi = null; y.calendar = null; y.calls = null;
  assert.deepEqual(faults(s, y), []); assert.deepEqual(sheetChecks({}).same, []);
});
test('lines from one forecast and a day size from the other is a fault', () => {
  const x = make(), s = sheet(x); s.sheets.EURUSD.sizes.forecast.family = 'standard'; assert.ok(faults(s, x).some(f => /sizes the day with another forecast/.test(f.text)));
});
test('an option level the core holds and the sheet dropped is named', () => {
  const x = make(), s = sheet(x); s.sheets.EURUSD.src.options.pop(); assert.ok(faults(s, x).some(f => /max pain 1\.1167/.test(f.text)));
});
