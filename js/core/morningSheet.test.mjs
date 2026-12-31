// node --test js/core/morningSheet.test.mjs: the morning sheet copies, never works out (js/core/morningSheet.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { clockSize, LEANS, afterBigDay, sheetOf, withLive, answer, compose, chanceText, pcText, sizesOf, clockOf, eventsOf, callOf, leadOf, FOOT, EVIDENCE, BOARD_DEFAULT } from './morningSheet.js';
import { ccysOf, evCcy } from './marketCcys.js';
import { levelCard } from '../terminal/levelEngineCore.js';
import { londonOpenMs } from '../terminal/reachCore.js';
import { mergedLevels, nearestLevels } from '../terminal/cardTidy.js';
import { eventsAhead } from '../terminal/pairLead.js';
import { headlineRows } from '../optionLevels.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';

const AM = Date.parse('2026-12-30T07:30:00Z'), DATE = '2026-12-30';   // a Wednesday morning, London = UTC
const lad = s => ({ ladder: { sigma_daily_pct: s, sigma_used_pct: s, event_tag: 'none', oh: { p50: s * 0.6, p75: s * 1.05, p90: s * 1.6 }, ol: { p50: s * 0.6, p75: s * 1.05, p90: s * 1.6 } } });
const lv = (o, s) => ({ open: o, up: { p50: o * (1 + s * 0.006), p75: o * (1 + s * 0.0105), p90: o * (1 + s * 0.016) }, down: { p50: o * (1 - s * 0.006), p75: o * (1 - s * 0.0105), p90: o * (1 - s * 0.016) }, source: s > 2 ? 'plain' : 'chosen' });
// the chosen forecast's own sizes: NQ's is well under the standard one, as on 29 Dec 2026 (1.02 against 1.62)
const CH = { EURUSD: { sigma_used_pct: 0.33, form: 'persist+iv' }, GOLD: { sigma_used_pct: 1.3, form: 'persist+iv' }, NQ: { sigma_used_pct: 0.8, form: 'persist+iv' }, GBPJPY: { sigma_used_pct: 0.45, form: 'persist' } };
const M = { EURUSD: [1.0628, 0.33], GOLD: [3543, 1.3], NQ: [27400, 1.2], GBPJPY: [211.4, 0.5], SILVER: [58.2, 2.2] };
const mkt = (o, s, k = 0) => ({ open: o, last: o * (1 + k / 100), hi: o * (1 + Math.max(k, 0.05) / 100), lo: o * (1 - 0.08 / 100), u: o * s * 0.006, rangeUsed: 0.31, at: AM - 60e3, nowU: 0.2, ref: { pdh: o * 1.004, pdl: o * 0.996, pdc: o * 0.9995, wo: o * 1.007 }, path: [1, 2, 3], pathT: [1, 2, 3] });
const FOMC = { key: 'US|fomc', ms: Date.parse('2026-12-30T19:00:00Z'), ccy: 'USD', event: 'FOMC Meeting Minutes', impact: 'high', certainty: 'confirmed' };
const inputs = (over = {}) => ({
  live: { date: DATE, at: new Date(AM - 60e3).toISOString(), markets: Object.fromEntries(Object.entries(M).map(([k, [o, s]]) => [k, mkt(o, s, 0.02)])) },
  run: { date: DATE, instruments: Object.fromEntries(Object.entries(M).map(([k, [o, s]]) => [k, { levels: lv(o, s) }])) },
  fc: { date: DATE, instruments: Object.fromEntries(Object.entries(M).map(([k, [, s]]) => [k, lad(s)])) },
  chosen: { date: DATE, instruments: CH },
  ru: { data: { markets: Object.fromEntries(Object.keys(M).map(k => [k, { medianPct: 0.47, forecastDate: DATE }])) } },
  calls: { data: { calls: { EURUSD: { call: 'FLAT', label: 'NEUTRAL', score: 0.02, why: 'no layer leans far enough either way', evidence: { tag: '-' }, topLayers: [{ name: 'Data surprises', contribution: -0.06 }] }, GOLD: { call: 'LONG', label: 'BULLISH', score: 0.5, why: 'Risk and credit leans bullish', evidence: { tag: 'V', text: 'x' }, topLayers: [] } } } },
  oi: { EURUSD: { oiAsOf: '2026-12-29', levels: [{ kind: 'call_wall', book: 'main', code: 'EUUF7', dte: 9, price: 1.0672, headline: true }, { kind: 'put_wall', book: 'main', price: 1.02, headline: false }, { kind: 'max_pain', book: 'main', price: 1.1167, headline: true }] } },
  refs: { data: { date: DATE, instruments: { EURUSD: { asia0006: { high: 1.0632, low: 1.0621 }, london0712: null, partial: {} } } } },
  cal: { data: { rows: [FOMC], impact: {} } },
  implied: { eurusd: { sigmaDayPct: 0.407, iv30Pct: 6.45, savedAtMs: AM - 45 * 60e3 }, gold: { sigmaDayPct: 1.3, savedAtMs: AM - 45 * 60e3 }, nq: { sigmaDayPct: 0.9, savedAtMs: AM - 45 * 60e3 } },
  horizon: { data: { items: [{ id: 'EURUSD', state: 'driver-led', lead: 'dollar', explainedPct: 77.6, n: 63, asOf: '2026-12-29', components: [{ id: 'dollar', name: 'Dollar', link: 'falls on days the dollar rises' }] }] } }, ...over });
const S = (k, over, now = AM) => sheetOf(k, inputs(over), now);

test('a weekday morning at 07:30: price, used, lines, chances, the next release and the call are all there', () => {
  const s = S('EURUSD');
  assert.equal(s.clock.state, 'open'); assert.equal(s.date, DATE); assert.equal(s.used, 0.31); assert.ok(s.lines.ok);
  assert.ok(s.near.above.price > s.price && s.near.below.price < s.price);
  const ahead = s.rows.filter(r => !r.traded && !r.why); assert.ok(ahead.length >= 6); assert.ok(ahead.every(r => r.p > 0 && r.p < 1));
  assert.equal(s.events.next.name, 'FOMC Meeting Minutes'); assert.equal(s.events.today.length, 1);
  assert.equal(s.call.line, 'No call today: no layer leans far enough either way.');
  assert.match(s.lead.words, /^Driver-led: 78% .* most of it with the dollar \(to 29 Dec\)$/);
  assert.deepEqual(s.late, []);
});
test('the chance is the Level engine\'s own number for that price, and it falls with distance on each side', () => {
  const I = inputs(), s = sheetOf('EURUSD', I, AM), m = I.live.markets.EURUSD;
  for (const r of s.rows.filter(x => x.p != null)) {
    const c = levelCard({ sym: 'EURUSD', fc: I.fc.instruments.EURUSD, bars: [{ time: londonOpenMs(AM) / 1000, open: m.open, high: m.hi, low: m.lo, close: m.last }], nowMs: AM, level: r.price });
    assert.ok(Math.abs(c.reach.ROS.p - r.p) < 0.0006);
  }
  const up = s.rows.filter(r => r.side === 'above' && r.p != null).map(r => r.p); assert.deepEqual(up, [...up].sort((a, b) => a - b));
});
test('levels and nearest levels are the Pair page\'s own list, whatever price the page holds', () => {
  const I = inputs(), s = sheetOf('EURUSD', I, AM), m = { ...I.live.markets.EURUSD, last: 1.0641, hi: 1.0641 }, w = withLive(s, { m, liveDate: DATE }, AM);
  const mine = mergedLevels({ levels: I.run.instruments.EURUSD.levels }, m, headlineRows(I.oi.EURUSD, m.last)), n = nearestLevels(mine, m.last);
  assert.deepEqual(w.rows.map(r => [r.price, r.labels, r.dU]), mine.map(r => [r.price, r.labels, r.dU]));
  assert.equal(w.near.above.price, n.above.price); assert.equal(w.near.below.price, n.below.price); assert.equal(w.price, 1.0641);
  assert.ok(!('path' in w.src.m), 'the path of the day is not carried');
});
test('forecast lines are the desk card\'s prices, and an older run\'s lines are not drawn', () => {
  const s = S('EURUSD'), up = M.EURUSD[0] * (1 + 0.33 * 0.016);
  assert.ok(s.rows.some(r => r.prices.some(p => Math.abs(p - up) < 1e-9) && /high p90/.test(r.labels.join())));
  const o = S('EURUSD', { run: { date: '2026-12-29', instruments: inputs().run.instruments } });
  assert.equal(o.lines.ok, false); assert.match(o.lines.why, /dated 2026-12-29, not today/);
  const old = o.rows.filter(r => /p50|p75|p90/.test(r.labels.join()));
  assert.equal(old.length, 6); assert.ok(old.every(r => r.kinds.join() === 'old' && r.labels.length === 1 && /^yesterday's forecast, /.test(r.labels[0]) && r.p === null)); assert.ok(!o.says.some(t => /p90/.test(t)));
  assert.ok(![o.near.above, o.near.below].some(r => r?.kinds.includes('old')));
});
test('a level already traded today says so and carries no chance', () => {
  const s = S('EURUSD'), r = s.rows.find(x => /today's open/.test(x.labels.join()));
  assert.equal(r.traded, true); assert.equal(r.p, null); assert.equal(chanceText(r), 'already traded today');
});
test('price past the p90 line: said in plain words, with no line beyond it', () => {
  const I = inputs(), m = I.live.markets.EURUSD; m.last = 1.0705; m.hi = 1.0706; m.rangeUsed = 1.7; I.oi = {};
  const s = sheetOf('EURUSD', I, AM);
  assert.equal(s.past90, 'above'); assert.equal(s.near.above, null);
  assert.ok(s.says.some(t => /^Price is above every level on the list, apart from the day's own/.test(t))); assert.ok(s.says.some(t => /gone past its p90 line above \(1\.0684\d\).*one day in ten/.test(t)));
});
test('no option vol, an old one, and one still loading are three different sentences', () => {
  assert.equal(S('GBPJPY').sizes.words, 'No option vol for this market.'); assert.equal(S('GBPJPY').optionsWhy, 'no option levels are held for this market');
  const old = S('EURUSD', { implied: { eurusd: { sigmaDayPct: 0.4, savedAtMs: AM - 5 * 864e5 } } }).sizes;
  assert.equal(old.implied, null); assert.match(old.words, /last held is from 25 Dec, too old/);
  assert.match(S('EURUSD', { implied: null }).sizes.words, /has not answered/);
});
test('the two days are compared on one basis, one standard deviation, and the wider one is named', () => {
  const z = S('EURUSD').sizes;
  assert.equal(z.basis, 'one standard deviation of a day'); assert.equal(z.forecast.pct, 0.33); assert.equal(z.implied.pct, 0.407);
  assert.equal(z.wider, 'options'); assert.equal(z.words, 'Options price a day 23% bigger than the forecast.');
  // NQ: the lines are the chosen forecast's, so the size is too (0.8). Against the standard one (1.2) the sheet said options were 25% smaller, the opposite of the truth
  assert.equal(S('NQ').sizes.forecast.pct, 0.8); assert.equal(S('NQ').sizes.words, 'Options price a day 13% bigger than the forecast.'); assert.equal(S('NQ').sizes.note, LEANS);
  assert.equal(S('GBPJPY').sizes.note, undefined); assert.equal(S('SILVER').sizes.forecast.family, 'standard'); assert.equal(S('SILVER').sizes.forecast.pct, 2.2);
  // the chances are measured in the lines' own size of day (0.8), not the older 1.2, so there is no disagreement left to warn about
  assert.equal(S('NQ').src.fc.reachSigma, 0.8); assert.equal(S('NQ').gap, null); assert.ok(!S('NQ').flags.some(t => /disagree/.test(t))); assert.equal(S('SILVER').src.fc.reachSigma, undefined);
  const none = S('NQ', { chosen: { date: null, instruments: {} } }); assert.equal(none.sizes.forecast, null); assert.match(none.sizes.words, /chosen forecast for today is not held/); assert.ok(none.rows.some(r => r.p > 0), 'without the chosen forecast the chance falls back to the standard size');
  { const a = S('NQ').rows.filter(r => r.p > 0), b = new Map(none.rows.map(r => [r.price, r.p])); assert.ok(a.length && a.every(r => r.p <= b.get(r.price)), 'a smaller day gives no level a bigger chance'); }
 assert.equal(S('GOLD').sizes.wider, 'same');
  assert.equal(sizesOf({ market: 'EURUSD', size: null, implied: { sigmaDayPct: 0.4, savedAtMs: AM }, now: AM }).words, 'No forecast held for today to set beside it.');
});
test('after 22:00 the sheet says the day is over and gives no chance, never a zero', () => {
  const now = Date.parse('2026-12-30T22:30:00Z'), I = inputs(); for (const m of Object.values(I.live.markets)) m.at = now - 60e3;
  const s = sheetOf('EURUSD', I, now);
  assert.equal(s.clock.state, 'over'); assert.match(s.clock.line, /ended at 22:00.*no chance left to give/); assert.ok(s.rows.every(r => r.p === null)); assert.ok(!s.says.some(t => /chance/.test(t)));
});
test('before 03:00, the last hour, a stale price, a weekend and a day everything shuts', () => {
  const at = (iso, ageMin = 1) => { const now = Date.parse(iso), date = iso.slice(0, 10), I = inputs(); I.live.date = date; for (const m of Object.values(I.live.markets)) m.at = now - ageMin * 60e3; I.fc.date = date; I.run.date = date; return sheetOf('EURUSD', I, now); };
  assert.equal(at('2026-12-30T01:00:00Z').clock.state, 'early'); assert.ok(at('2026-12-30T01:00:00Z').rows.every(r => r.p === null));
  assert.equal(at('2026-12-30T21:20:00Z').clock.state, 'late'); assert.ok(at('2026-12-30T21:20:00Z').rows.some(r => r.p > 0));
  const old = at('2026-12-30T10:00:00Z', 90); assert.equal(old.clock.state, 'old'); assert.ok(old.rows.every(r => r.p === null));
  assert.match(at('2026-12-30T10:00:00Z', 30).clock.line, /30 minutes old/);
  assert.match(at('2027-01-02T10:00:00Z').clock.line, /weekend/); const ny = at('2027-01-01T10:00:00Z'); assert.equal(ny.clock.state, 'shut'); assert.match(ny.clock.line, /New Year's Day/); assert.ok(ny.rows.every(r => r.p === null));
  assert.equal(clockOf('BTCUSD', { last: 1, at: AM }, { date: '2027-01-02', liveDate: '2027-01-02', now: Date.parse('2027-01-02T10:00:00Z') }).state !== 'shut', true);
});
test('another day\'s open, high and low are not shown as today\'s', () => {
  const s = S('EURUSD', { live: { ...inputs().live, date: '2026-12-29' } });
  assert.equal(s.clock.state, 'noprice'); assert.equal(s.open, null); assert.equal(s.hi, null); assert.equal(s.used, null); assert.ok(!s.rows.some(r => /today's high|today's low/.test(r.labels.join()))); assert.ok(s.rows.every(r => !r.traded));
});
test('gold, an index, a cross and a market outside the model', () => {
  assert.ok(S('GOLD').flags.some(f => /3 points high/.test(f))); assert.ok(S('GOLD').rows.some(r => r.p > 0)); assert.equal(S('GOLD').call.call, 'LONG');
  assert.deepEqual(S('NQ').events.ccys, ['USD']); assert.ok(S('NQ').rows.some(r => r.p > 0)); assert.match(S('NQ').call.line, /^No call today/);
  assert.deepEqual(S('GBPJPY').events.ccys, ['GBP', 'JPY']); assert.equal(S('GBPJPY').events.next, null); assert.ok(S('GBPJPY').rows.some(r => r.p > 0)); assert.equal(S('GBPJPY').lead, null);
  const ag = S('SILVER'); assert.ok(ag.rows.every(r => r.p === null)); assert.ok(ag.rows.some(r => /not fitted/.test(r.why ?? '')));
});
test('a source that has not answered is named, and the rest of the sheet still stands', () => {
  const s = S('EURUSD', { calls: null, oi: null, cal: null, run: null, fc: null, chosen: null, horizon: null, refs: null, ru: null });
  assert.equal(s.call.line, 'Call unavailable: the bias system did not answer.'); assert.match(s.optionsWhy, /not answered/); assert.ok(s.price > 0);
  assert.deepEqual(s.late, ['the desk run', 'the forecast', 'the chosen forecast', 'the range used', 'the call', 'the option levels', 'the calendar']); assert.ok(s.rows.every(r => r.p === null));
  assert.equal(sheetOf('EURUSD', { live: null }, AM).clock.state, 'noprice');
});
test('events: the next one is the Pair tile\'s, a held usual move goes on its own release only, holidays are named', () => {
  const rows = [FOMC, { ms: Date.parse('2026-12-30T00:00:00Z'), ccy: 'EUR', event: 'Bank Holiday', impact: 'holiday', certainty: 'confirmed' }, { key: 'x', ms: AM + 36e5, ccy: 'EUR', event: 'CPI', impact: 'medium', certainty: 'expected' }];
  const e = eventsOf('EURUSD', rows, { key: 'US|fomc', times: 3.2, usual30Pct: 0.2, ordinary30Pct: 0.06, n: 40, size: 'words' }, AM);
  assert.deepEqual(e.holidays, ['EUR']); assert.deepEqual(e.today.map(x => x.sure), [false, true]); assert.equal(e.today.find(x => x.move).move.times, 3.2);
  assert.equal(e.next.key, eventsAhead(rows, ['EUR', 'USD'], { now: AM, ccyOf: evCcy })[0].key);
  assert.equal(eventsOf('EURUSD', rows, { key: 'other', times: 3 }, AM).today.find(x => x.move) ?? null, null);
});
test('the words never tell the reader to trade, and the foot names evidence that is on file', () => {
  const all = Object.keys(M).flatMap(k => { const s = S(k); return [...s.says, s.sizes.words, s.clock.line, s.lead?.words ?? '', ...s.flags]; }).concat(FOOT).join(' ');
  assert.ok(!/\b(buy|sell|entry|enter|target|stop loss|go long|go short|take profit)\b/i.test(all), all);
  for (const id of EVIDENCE) assert.ok(DESK_EVIDENCE.some(e => e.id === id), id);
  assert.equal(DESK_EVIDENCE.find(e => e.id === 'level-p2-reach').verdict, S('EURUSD').chance.word);
  assert.doesNotMatch(all, /—/);
});
test('the board gives the nearest levels a chance and the same numbers as the full sheet', () => {
  const I = inputs(), a = answer(['EURUSD', 'GOLD'], I, AM, { board: true }), full = sheetOf('EURUSD', I, AM), b = a.sheets.EURUSD;
  assert.equal(a.ok, true); assert.deepEqual(a.order, ['EURUSD', 'GOLD']); assert.equal(b.near.above.p, full.near.above.p); assert.equal(b.near.below.price, full.near.below.price); assert.deepEqual(b.says, full.says);
  assert.equal(answer([], I, AM).ok, false); assert.ok(BOARD_DEFAULT.length >= 6);
});
test('small helpers', () => {
  assert.equal(pcText(0.004), 'under 1%'); assert.equal(pcText(0.361), '36%'); assert.equal(pcText(0.996), 'over 99%'); assert.deepEqual(ccysOf('EURNOK'), ['EUR', 'NOK']); assert.deepEqual(ccysOf('GOLD'), ['USD']);
  assert.equal(callOf({ call: 'NO VIEW', why: 'not covered' }, true).line, 'No call today: not covered.'); assert.equal(leadOf(null), null);
  assert.equal(compose('EURUSD', { m: null, levels: null, runDate: null }, AM).rows.length, 0);
});
test('after a big day the sheet says the forecast already allows for it, and stays quiet otherwise', () => {
  // EUR/USD, 30 December 2026: res1 0.744, median 0.51 on a sigma of 0.38
  const l = { sigma_used_pct: 0.38, hl: { p50: 0.51 }, features: { res1: 0.744 } };
  assert.equal(afterBigDay(l).times, 1.6); assert.match(afterBigDay(l).words, /already allow for it/); assert.match(afterBigDay(l).words, /nothing about direction/);
  assert.equal(afterBigDay({ ...l, features: { res1: 0.3 } }), null); assert.equal(afterBigDay(null), null); assert.equal(afterBigDay({ ...l, features: undefined }), null);
});
test('options against the forecast is the vol-clock dial\'s own comparison, for its own day only; no dial leaves the older one', () => {
  const clock = { setup: { date: DATE }, tiles: [{ sym: 'EURUSD', ratio: 1.271, sigma: 0.32, tag: 'continue' }, { sym: 'NQ', ratio: 0.822, sigma: 1.61, tag: 'exhaust' }, { sym: 'GBPUSD', ratio: 1.01, sigma: 0.36, tag: 'fair' }] };
  const e = S('EURUSD', { clock }).sizes.clock; assert.equal(e.ratio, 1.271); assert.equal(e.options.pct, 0.407); assert.equal(e.words, 'Options price a day 27% bigger than the forecast, more than usual for this market.');
  assert.equal(S('NQ', { clock }).sizes.clock.words, 'Options price a day 18% smaller than the forecast, less than usual for this market.');
  assert.equal(clockSize(clock, 'GBPUSD', DATE).words, 'Options price about the same size of day as the forecast, about normal for this market.');
  assert.equal(S('EURUSD').sizes.clock, null); assert.equal(clockSize({ ...clock, setup: { date: '2026-12-29' } }, 'EURUSD', DATE), null); assert.equal(clockSize(clock, 'SPX500', DATE), null);
  const late = clockSize({ ...clock, setup: { date: '2026-12-31' } }, 'EURUSD', DATE); assert.equal(late.next, '2026-12-31'); assert.match(late.words, /moved on to the next session/); assert.equal(late.options, undefined);
});
