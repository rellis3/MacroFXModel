// node js/core/cot.test.mjs
import assert from 'node:assert/strict';
import { coreStore, compare, check, parseReading, STALE_H, sharePct } from './cot.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-02T12:00:00Z');
const row = (sym, o) => ({ sym, label: sym, group: 'fx', reportDate: '2026-11-24', histLen: 156, openInterest: 100000, ...o });
const extremes = { reportDate: '2026-11-24', instruments: [
  row('EUR', { openInterest: 926089, specNet: -56223, specShare: -6.07, specShareChg: 2.772, weeklyChg: 20364, specSharePct: 11, specPct: 6, specShareZ: -1.48 }),
  // JPY arrives in USD-pair terms: +1.61% = long USDJPY = short the yen; 17th percentile in pair terms = 83rd in yen terms
  row('JPY', { openInterest: 477143, specNet: 7682, specShare: 1.61, specShareChg: -4.485, weeklyChg: -16108, specSharePct: 17, specPct: 19, specShareZ: -1.09 }),
  row('USD', { openInterest: 53810, specNet: -565, specShare: -1.05, specShareChg: 1.194, weeklyChg: 686, specSharePct: 56, specPct: 55, specShareZ: 0.22 }),
  row('GOLD', { openInterest: 373521, group: 'metals', specNet: 101411, specShare: 27.15, specShareChg: 1.906, weeklyChg: -1531, specSharePct: 39, specPct: 19, specShareZ: -0.3 }),
] };

// the store: currency terms, one percentile, envelope
const core = coreStore(extremes, now);
assert.deepEqual(checkEnvelope(core), []);
assert.equal(core.ok, true);
assert.equal(core.stale, false);
assert.equal(core.asOf, '2026-11-24T00:00:00.000Z');
assert.equal(core.sources[0].id, 'cot_extremes_v3');
assert.equal(core.data.reportDate, '2026-11-24');
assert.equal(core.data.release, '2026-11-27T20:30:00.000Z');
const J = core.data.markets.JPY;
assert.equal(J.net, -7682); assert.equal(J.netPctOI, -1.61); assert.equal(J.pct, 83); assert.equal(J.week.contracts, 16108); assert.equal(J.week.pp, 4.485);
assert.equal(J.pair, 'USDJPY'); assert.equal(J.pairSign, -1); assert.equal(J.flippedFromFeed, true);
assert.equal(core.data.markets.EUR.pct, 11);
assert.equal(core.data.markets.USD.pair, 'DXY');
assert.equal(core.data.markets.GOLD.trader, 'managed money (Disaggregated)');
assert.equal(core.data.markets.GOLD.terms, 'own');
assert.ok(core.notes.some(n => /No row: GBP/.test(n)));
// the KV value shape ({ ts, data }) is accepted too
assert.equal(coreStore({ ts: 1, data: extremes }, now).data.markets.EUR.net, -56223);
// stale past 14 days; empty -> not ok, stale
assert.equal(coreStore(extremes, Date.parse('2026-11-24T00:00:00Z') + (STALE_H + 1) * 36e5).stale, true);
const empty = coreStore(null, now);
assert.deepEqual(checkEnvelope(empty), []);
assert.equal(empty.ok, false); assert.equal(empty.stale, true); assert.equal(empty.asOf, null);

// checks
assert.equal(check('EUR', 'x', 'w', 11, 12).verdict, 'agree');
assert.equal(check('EUR', 'x', 'w', 11, 6).verdict, 'differ');
assert.equal(check('EUR', 'x', 'w', 11, null).verdict, 'old-missing');
assert.equal(check('EUR', 'x', 'w', null, null), null);
assert.deepEqual(parseReading('speculators at the 11th percentile, net short 6.1% of OI'), { pct: 11, share: -6.1 });
assert.deepEqual(parseReading('speculators at the 83th percentile'), { pct: 83, share: null });

// compare: every old way, turned into currency terms before the check
const prior = Array.from({ length: 155 }, (_, i) => (i % 100) - 50);   // 155 prior weeks; 1.61 ranks 52/100 of each block
const cmp = compare({ core, now,
  state: { instruments: { EURUSD: { pct: 11, share: -6.07, reportDate: '2026-11-24' }, USDJPY: { pct: 17, share: 1.61, reportDate: '2026-11-24' } } },
  extremes,
  history: { series: { JPY: { dates: [...prior.map((_, i) => `w${i}`), '2026-11-24'], specShare: [...prior.slice(0, 154), -2.875, 1.61] } } },
  legacy: { reportDate: null, data: { 'USD/JPY': { levNet: 13909, levNetChg: -15636, levPct: 2.7 }, 'XAU/USD': { levNet: -2298, levNetChg: 129, levPct: -22.5, _report: 'legacy' } } },
  factors: { rows: [{ ccy: 'USD', factors: { positioning: { value: 54, asOf: '2026-11-24' } } }, { ccy: 'JPY', factors: { positioning: { value: 83, asOf: '2026-11-24' } } }] },
  bias: { currencies: { JPY: { drivers: [{ key: 'positioning', reading: 'speculators at the 83th percentile, net short 1.6% of OI' }] } } } });
const get = (ccy, way, m) => cmp.rows.find(r => r.ccy === ccy && r.way === way && r.measure === m);
assert.equal(get('JPY', 'cot-state', 'percentile').verdict, 'agree');
assert.equal(get('JPY', 'cot-state', 'net % of OI').other, -1.61);
assert.equal(get('EUR', 'extremes-raw', 'percentile').verdict, 'differ');
assert.equal(get('JPY', 'extremes-raw', 'percentile').other, 81);
assert.equal(get('JPY', 'cot-history', 'net % of OI').verdict, 'agree');
assert.equal(get('JPY', 'cot-history', 'week change, pp of OI').other, -4.485);   // -(1.61 - -2.875)
assert.equal(get('JPY', 'cot-legacy', 'net (contracts)').other, -13909);
assert.match(get('JPY', 'cot-legacy', 'net (contracts)').note, /no report date/);
assert.match(get('GOLD', 'cot-legacy', 'net % of OI').note, /legacy report/);
assert.equal(get('USD', 'fx-factors', 'percentile').verdict, 'agree');
assert.match(get('USD', 'fx-factors', 'percentile').note, /derived/);
assert.equal(get('JPY', 'bias-engine', 'percentile').verdict, 'agree');
assert.equal(get('JPY', 'bias-engine', 'net % of OI').other, -1.6);
assert.equal(cmp.summary.checks, cmp.rows.length);
assert.equal(cmp.summary.agree + cmp.summary.differ + cmp.summary.missing, cmp.rows.length);
assert.ok(cmp.ways['cot-state'].readers.length > 0);
// sharePct: the core's percentile rule, the one the history readers use since 2026-12-03 (cotHoloCore.pctRank, desk-terminal COT grid)
{
  const prior = Array.from({ length: 100 }, (_, i) => i);
  assert.equal(sharePct(prior, 50), 50); assert.equal(sharePct(prior, 1000), 100); assert.equal(sharePct(prior, -1), 0);
  assert.equal(sharePct(prior.slice(0, 50), 5), null, '50 prior + current = 51 < 52 reports');
  assert.equal(sharePct(prior.slice(0, 51), 5), 10);
  assert.equal(sharePct(prior, null), null); assert.equal(sharePct([1, NaN, null, 2, ...prior], 50), 51, "non-numbers dropped: 52 of 102 below");
  // only the last 155 prior reports count (156 with the current): 45 old highs outside the window do not drag the rank down
  const long = [...Array(45).fill(1e6), ...Array.from({ length: 155 }, (_, i) => i)];
  assert.equal(sharePct(long, 155), 100);
}
console.log('cot core: ok');

// the quant check (js/core/quality.js): a share that does not match net / open interest is withheld; a big week only warns
{
  const q = coreStore({ reportDate: '2026-11-24', instruments: [
    row('EUR', { openInterest: 926089, specNet: -56223, specShare: -6.07, specShareChg: 18, weeklyChg: 20364, specSharePct: 11, specShareZ: -1.48 }),   // 18pp week: warn
    row('GBP', { openInterest: 100000, specNet: -56223, specShare: -6.07, specShareChg: 1, weeklyChg: 1, specSharePct: 11, specShareZ: -1.48 }),       // share from another contract
    row('AUD', { openInterest: 200000, specNet: 20000, specShare: 10, specShareChg: 1, weeklyChg: 1, specSharePct: 140, specShareZ: 1 }),               // percentile 140
  ] }, now);
  assert.deepEqual(checkEnvelope(q), []);
  assert.equal(q.quality.byKey.EUR, 'warn'); assert.equal(q.data.markets.EUR.pct, 11);
  assert.equal(q.quality.byKey.GBP, 'fail'); assert.equal(q.data.markets.GBP.pct, null); assert.match(q.data.markets.GBP.withheld, /net \/ open interest/);
  assert.equal(q.quality.byKey.AUD, 'fail'); assert.equal(q.data.markets.AUD.netPctOI, null);
  assert.equal(core.quality.status, 'pass');
  console.log('cot quality: ok');
}
