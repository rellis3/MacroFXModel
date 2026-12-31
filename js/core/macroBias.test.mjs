import test from 'node:test'; import assert from 'node:assert/strict';
import { biasOf, tally, linkVotes, crowdNote, freeze, coreStore, MARKETS, VERSION } from './macroBias.js';
import { DESK_MAP } from './biasCall.js';
import { gradeShown, slimRead } from './shownCalls.js';

const now = Date.parse('2026-12-30T09:00:00Z'), D = '2026-12-29';
const gap = (d5, d20) => ({ ok: true, bp: -100, date: D, stale: false, chg: { d5: { bp: d5 }, d20: { bp: d20 } } });
const rr = { data: { ccys: { USD: { y2: { ageBd: 1, chg: { d5: { bp: 0 }, d20: { bp: 11 } } } } }, pairs: { EURUSD: gap(5, -11), USDJPY: gap(0, 8), AUDUSD: gap(0, -23) } } }, risk = { data: { direction: 'risk-on', components: { credit: { chg20bp: -16 } } } };
const item = (o = {}) => ({ id: 'GOLD', state: 'part-led', explainedPct: 35, n: 63, lead: 'risk', asOf: D, stale: false, components: [{ id: 'yield', held: true, corr: -0.12 }, { id: 'dollar', held: true, corr: -0.41 }, { id: 'risk', held: true, corr: 0.42 }], ...o });

test('one vote for each kind of fact, however many times it is said', () => {
  assert.deepEqual(tally([{ k: 'mood', side: 1 }, { k: 'mood', side: 1 }, { k: 'rates', side: -1 }]), { up: 1, down: 1, lean: 'mixed', clear: false });
  assert.equal(tally([]).lean, 'none'); assert.equal(tally([{ k: 'data', side: 1 }, { k: 'data', side: -1 }]).lean, 'none');
  assert.deepEqual([tally([{ k: 'a', side: -1 }, { k: 'b', side: -1 }]).lean, tally([{ k: 'a', side: -1 }, { k: 'b', side: -1 }]).clear], ['down', true]);
});
test('a pair uses the Pair page\'s facts: agreeing, cancelling and none', () => {
  const y = biasOf('USDJPY', 'USD/JPY', { rr, risk, now }); assert.equal(y.lean, 'up'); assert.equal(y.clear, true); assert.equal(y.for.length, 2); assert.equal(y.matters.word, 'not measured');
  assert.equal(biasOf('AUDUSD', 'AUD/USD', { rr, risk, now }).lean, 'mixed');
  const e = biasOf('EURUSD', 'EUR/USD', { rr, risk, now }); assert.equal(e.lean, 'none'); assert.match(e.neither[0], /but 0\.05 points back/);
});
test('today\'s bond futures are shown elsewhere and never vote', () => {
  const bonds = { today: { ZT: { bp: 9, at: now }, FGBS: { bp: -9, at: now } } }; assert.equal(biasOf('EURUSD', 'EUR/USD', { rr, risk, now, bonds }).lean, 'none');
});
test('any other market: a driver votes only with a steady link, in the direction of that link, and never on an old reading', () => {
  const v = linkVotes('GOLD', item(), { rr, week: { USD: 0.9 }, risk }); assert.deepEqual(v.map(x => [x.k, x.side]), [['dollar', -1], ['mood', 1]]);
  assert.equal(linkVotes('GOLD', item({ stale: true }), { rr, week: { USD: 0.9 }, risk }).length, 0);
  const nq = linkVotes('NQ', item({ components: [{ id: 'yield', held: true, corr: 0.52 }, { id: 'risk', held: true, corr: -0.61 }] }), { rr, week: {}, risk }); assert.deepEqual(nq.map(x => [x.k, x.side]), [['rates', 1], ['mood', 1]]);
});
test('the crowding note: a top-tier release today, never a rate decision, and the sign must match', () => {
  const ev = (event, o = {}) => ({ tier: 1, ms: now + 36e5, ccy: 'USD', event, kind: 'release', ...o }), cot = (pct, net) => ({ data: { markets: { EUR: { pct, net } } } });
  assert.match(crowdNote('EURUSD', { cot: cot(0, -80125), cal: [ev('FOMC Meeting Minutes')], now }).text, /crowded short EUR/);
  assert.equal(crowdNote('EURUSD', { cot: cot(0, 500), cal: [ev('FOMC Meeting Minutes')], now }), null); assert.equal(crowdNote('EURUSD', { cot: cot(0, -1), cal: [ev('Federal Funds Rate')], now }), null);
  assert.equal(crowdNote('EURUSD', { cot: cot(0, -1), cal: [ev('CPI m/m', { ms: now + 40 * 36e5 })], now }), null); assert.equal(crowdNote('NZDUSD', { cot: cot(0, -1), cal: [ev('CPI m/m')], now }), null);
});
test('frozen once: the page keeps the 08:00 rows, says what has changed since, and the calls record can score it', () => {
  const o = { rr, sz: { data: { releases: [] } }, risk }, a = coreStore(o, { now, date: '2026-12-31' }), f = freeze(a, now); assert.equal(f.ok, true); assert.equal(f.calls.USDJPY.c, 'LONG'); assert.equal(f.calls.EURUSD.c, 'FLAT');
  const b = coreStore({ ...o, risk: { data: { direction: 'risk-off' } } }, { frozen: f, now: now + 36e5, date: '2026-12-31' }); assert.equal(b.data.rows.find(r => r.id === 'USDJPY').lean, 'up'); assert.equal(b.data.changed.find(c => c.id === 'USDJPY').now, 'mixed');
  assert.equal(freeze(null, now).ok, false); assert.equal(coreStore({}, { now, date: 'x' }).ok, false); assert.equal(coreStore(o, { frozen: { ...f, version: 'old' }, now, date: 'x' }).data.frozenAt, null);
  const q = (bid, ask) => ({ bid, ask, sigmaPct: 0.5 }), am = slimRead({ at: f.at, macro: f, rows: { USDJPY: q(156, 156.02) } }), pm = { at: f.at, rows: { USDJPY: q(157, 157.02) } };
  const g = gradeShown([{ date: '2026-12-31', am: { ...am, shown: am.macro }, pm }], { today: '2026-12-31' }); assert.equal(g.engine, VERSION); assert.equal(g.horizons.day.calls, 1); assert.ok(g.horizons.day.mean > 0);
});
test('every market on the list is one the 08:00 read prices', () => { for (const [id] of MARKETS) assert.ok(DESK_MAP[id], id); });
