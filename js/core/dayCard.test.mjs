// node js/core/dayCard.test.mjs: the decision tiers, weighting, day map, plan, text and the forward grade (js/core/dayCard.js).
import assert from 'node:assert/strict';
import * as C from './dayCard.js';
import { checkEnvelope } from './registry.js';

const range = { h1: 0.6, hl75: 0.8, oh: 0.3, oh75: 0.5, ol: 0.3, ol75: 0.5, volPct: 40 };
const h1 = { view: 'SHORT', prob: 0.497, evidence: 'R', confidence: 'WEAK' };
const neutral = { view: 'NEUTRAL', prob: 0.5, evidence: null };
const asset = over => ({ asset: 'EURUSD', label: 'EUR/USD', cls: 'FX', horizons: { h20: neutral, h5: neutral, h1 }, range, lastClose: 1.1, entry: { px: 1.1 },
  catalysts: { h1: { meetings: [], events: [] } }, positioning: { line: 'no extreme crowd' }, alignment: { state: 'NO VIEW' },
  breakdown: { eventRisk: { level: 'LOW' }, positioning: { score: 0.2 }, layers: [{ id: 'structural', name: 'Structural', score: 0.4 }],
    day: { score: -0.5, strength: 'weak', replay: { hit: 0.497 }, layers: [{ id: 'price', name: 'Price', score: -0.3 }] } }, ...over });

// c. FX with nothing validated: STAND ASIDE, 50%, the 1-day lean shown only; the day map still drawn, no plan
let c = C.cardOf(asset());
assert.equal(c.bias, 'STAND ASIDE'); assert.equal(c.tier, 'NO EDGE'); assert.equal(c.prob, 0.5); assert.match(c.basis, /leans SHORT .*shown only/);
assert.equal(c.plan, null); assert.equal(c.map.high, 1.1033); assert.equal(c.map.low, 1.0967); assert.equal(c.map.anchorSrc, 'stamped at London 00:00');
assert.ok(c.weighting.every(w => !w.counts), 'nothing counts on a stand-aside card');
assert.equal(c.weighting.find(w => w.id === 'fund:structural').vote, 1); assert.equal(c.weighting.find(w => w.id === 'day').vote, -1);
assert.match(c.text, /no tested edge/); assert.match(c.text, /coin flip/);

// a. a validated 5-day rule: its direction and hit rate; plan from the range lines
c = C.cardOf(asset({ horizons: { h20: neutral, h5: { view: 'LONG', prob: 0.531, evidence: 'V', hold: 3, basis: 'gap shock fired' }, h1 } }));
assert.equal(c.bias, 'LONG'); assert.equal(c.tier, 'VALIDATED'); assert.equal(c.prob, 0.531); assert.equal(c.hold, 3);
assert.equal(c.plan.entry, 1.1); assert.equal(c.plan.stop, 1.0945); assert.equal(c.plan.t1, 1.1033); assert.equal(c.plan.t2, 1.1055); assert.equal(c.plan.rT1, 0.6);
assert.equal(c.weighting.find(w => w.id === 'rule').counts, true);

// b. an index with no rule: the tested drift LONG at 53.8%; JP225 is not in the drift test
c = C.cardOf(asset({ asset: 'UK100', label: 'FTSE 100', cls: 'IDX', entry: { px: 8000 } }));
assert.equal(c.bias, 'LONG'); assert.equal(c.tier, 'DRIFT'); assert.equal(c.prob, 0.538); assert.match(c.basis, /step-aside .*not applied/);
assert.equal(c.plan.stop, 7960); assert.equal(c.plan.t1, 8024); assert.equal(c.dp, 1);
assert.equal(C.cardOf(asset({ asset: 'JP225', cls: 'IDX' })).tier, 'NO EDGE');
// a validated SHORT on gold beats the drift, and says it runs against it
c = C.cardOf(asset({ asset: 'XAUUSD', label: 'Gold', cls: 'METAL', entry: { px: 2650 }, horizons: { h20: { view: 'SHORT', prob: 0.552, evidence: 'V', hold: 20, basis: 'dollar rule' }, h5: neutral, h1 } }));
assert.equal(c.bias, 'SHORT'); assert.match(c.basis, /against the tested long drift/); assert.equal(c.plan.stop, 2663.25); assert.equal(c.plan.t1, 2642.05);

// flags: a release today, a crowd with the call, top-decile vol
c = C.cardOf(asset({ asset: 'US500', cls: 'IDX', range: { ...range, volPct: 95 }, catalysts: { h1: { meetings: [], events: [{ ccy: 'USD', event: 'CPI m/m' }] } },
  positioning: { line: 'ES specs at the 95th percentile (crowded long): the crowd sits WITH the call (size down)' } }));
assert.deepEqual(c.flags.map(f => f.id), ['event', 'crowd', 'vol']); assert.match(c.text, /⚠ today: USD CPI m\/m/);
// no range forecast: no map, no plan, the card still decides
c = C.cardOf(asset({ asset: 'NAS100', cls: 'IDX', range: null })); assert.equal(c.bias, 'LONG'); assert.equal(c.map, null); assert.equal(c.plan, null);

// the envelope and order: validated, drift, stand aside
const mo = { asOf: '2026-12-08T00:20:00Z', data: { today: '2026-12-08', assets: { EURUSD: asset(), UK100: asset({ asset: 'UK100', cls: 'IDX', entry: { px: 8000 } }),
  GBPUSD: asset({ asset: 'GBPUSD', horizons: { h20: neutral, h5: { view: 'SHORT', prob: 0.531, evidence: 'V', hold: 3, basis: 'x' }, h1 } }) } } };
const env = C.coreStore(mo, { now: Date.parse('2026-12-08T00:30:00Z') });
assert.deepEqual(checkEnvelope(env), []);
assert.deepEqual(env.data.cards.map(x => x.asset), ['GBPUSD', 'UK100', 'EURUSD']);
assert.match(env.data.headline, /1 validated call, 1 tested-drift/);
assert.equal(C.coreStore(null).ok, false);

// the forward grade on the London day's bar
const bars = { UK: [{ date: '2026-12-08', o: 8000, h: 8030, l: 7990, c: 8010 }], GU: [{ date: '2026-12-08', o: 1.1, h: 1.106, l: 1.094, c: 1.098 }], EU: [{ date: '2026-12-08', o: 1.1, h: 1.104, l: 1.099, c: 1.1 }] };
const g = C.gradeCards([{ date: '2026-12-08', data: mo.data }], bars, a => ({ UK100: 'UK', GBPUSD: 'GU', EURUSD: 'EU' })[a]);
const uk = g.rows.find(r => r.asset === 'UK100'), gu = g.rows.find(r => r.asset === 'GBPUSD'), eu = g.rows.find(r => r.asset === 'EURUSD');
assert.equal(uk.outcome, 'TP1'); assert.equal(uk.r, 0.6); assert.equal(uk.hit, true); assert.equal(uk.reachedHigh, true); assert.equal(uk.reachedLow, false);
assert.equal(gu.outcome, 'BOTH (order unknown: counted as stop)'); assert.equal(gu.r, -1); assert.equal(gu.hit, true, 'closed lower: the SHORT bias was right');
assert.equal(eu.hit, undefined, 'stand aside is not graded for direction'); assert.equal(eu.reachedHigh, true);
assert.equal(g.byTier.all.graded, 2); assert.equal(g.byTier.all.meanR, -0.2); assert.equal(g.byTier.map.mapDays, 3);
assert.equal(C.gradeCards([{ date: '2026-12-09', data: mo.data }], bars, () => 'UK').rows[0].status, 'pending');
// the live trace through the London day (5-minute bars since 00:00)
const ukCard = C.cardOf(asset({ asset: 'UK100', label: 'FTSE 100', cls: 'IDX', entry: { px: 8000 } }));   // stop 7960, TP1 8024
let lv = C.liveTrack(ukCard, [{ t: 'a', h: 8010, l: 7990, c: 8005 }, { t: 'b', h: 8030, l: 8000, c: 8020 }, { t: 'c', h: 8021, l: 8001, c: 8012 }]);
assert.equal(lv.entry, 8000); assert.equal(lv.movePct, 0.15); assert.equal(lv.rightNow, true); assert.equal(lv.first, 'TP1'); assert.equal(lv.tp1At, 'b');
assert.equal(lv.rNow, 0.6); assert.equal(lv.highPct, 0.375); assert.equal(lv.reachedHigh, true); assert.equal(lv.path.length, 3);
lv = C.liveTrack(ukCard, [{ t: 'a', h: 8030, l: 7950, c: 7990 }]);
assert.match(lv.first, /BOTH/); assert.equal(lv.rNow, -1); assert.equal(lv.rightNow, false);
lv = C.liveTrack(ukCard, [{ t: 'a', h: 8010, l: 7990, c: 7980 }]); assert.equal(lv.first, null); assert.equal(lv.rNow, -0.5);
const aside = C.liveTrack(C.cardOf(asset()), [{ t: 'a', h: 1.101, l: 1.099, c: 1.1011 }]);
assert.equal(aside.rightNow, null); assert.equal(aside.rNow, null); assert.equal(aside.movePct, 0.1);
assert.equal(C.liveTrack(ukCard, []), null);
const board = C.liveBoard([ukCard, C.cardOf(asset())], { UK100: [{ t: 'a', h: 8010, l: 7990, c: 8005 }], EURUSD: [{ t: 'a', h: 1.1, l: 1.1, c: 1.1 }] });
assert.deepEqual([board.summary.calls, board.summary.rightNow, board.summary.byTier.DRIFT.calls], [1, 1, 1]);
// the rates-coupling context line (US CPI / Fed days only; never the bias)
{
  const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
  const y = days.map((d, i) => [d, 4 + 0.01 * Math.sin(i) + 0.001 * i]);
  const up = days.map((d, i) => [d, 100 * Math.exp(0.01 * Math.sin(i))]);      // returns move with the 2y changes
  const cp = C.couplingOf(up, y, '2026-11-30');
  assert.equal(cp.n, 20); assert.ok(cp.corr > 0.9); assert.equal(cp.to, '2026-11-29', 'only days before the card day');
  assert.equal(C.couplingOf(up.slice(0, 10), y, '2026-11-30'), null, 'too few days');
  const dn = days.map((d, i) => [d, 100 * Math.exp(-0.01 * Math.sin(i))]);
  assert.ok(C.couplingOf(dn, y, '2026-11-30').corr < -0.9);
  const cpi = { catalysts: { h1: { meetings: [], events: [{ ccy: 'USD', event: 'CPI m/m' }] } } };
  const fed = { catalysts: { h1: { meetings: [{ ccy: 'USD', bank: 'Fed' }], events: [] } } };
  assert.equal(C.usRatesEventOf(cpi), 'US CPI'); assert.equal(C.usRatesEventOf(fed), 'Fed decision');
  assert.equal(C.usRatesEventOf({ catalysts: { h1: { meetings: [], events: [{ ccy: 'USD', event: 'PPI m/m' }, { ccy: 'EUR', event: 'CPI Flash Estimate y/y' }] } } }), null);
  const nq = asset({ asset: 'NAS100', label: 'Nasdaq 100', cls: 'IDX', ...cpi });
  const ln = C.ratesLineOf(nq, { corr: 0.54, n: 20, to: '2026-12-09' });
  assert.match(ln.line, /US CPI today: Nasdaq 100 has moved WITH the US 2y/); assert.match(ln.line, /a 2y jump has tended to mean UP/); assert.equal(ln.counts, false);
  assert.match(C.ratesLineOf(nq, { corr: -0.3, n: 20, to: 'x' }).line, /AGAINST.*a 2y jump has tended to mean DOWN/);
  assert.equal(C.ratesLineOf(asset({ asset: 'NAS100', cls: 'IDX' }), { corr: 0.5, n: 20 }), null, 'no CPI / Fed today: no line');
  assert.equal(C.ratesLineOf(asset({ asset: 'UK100', cls: 'IDX', ...cpi }), { corr: 0.5, n: 20 }), null, 'only the tested US indices');
  const withLine = C.cardOf(nq, { coupling: { NAS100: { corr: 0.54, n: 20, to: '2026-12-09' } } }), without = C.cardOf(nq);
  assert.equal(withLine.bias, without.bias, 'the line never changes the call'); assert.match(withLine.text, /ℹ US CPI today/); assert.equal(without.rates, null);
}
console.log('dayCard: ok');
