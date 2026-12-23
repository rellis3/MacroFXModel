// node js/core/ccyStrength.test.mjs
import assert from 'node:assert/strict';
import { coreStore, MAIN } from './ccyStrength.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-02T14:00:00Z');   // a Wednesday: the FX week is open
const sc = (arr) => arr.map(([ccy, score], i) => ({ ccy, score, rank: i + 1 }));
const d1 = [['CAD', 1.8], ['AUD', 1.7], ['NZD', 1.0], ['JPY', 0], ['USD', -0.3], ['GBP', -0.6], ['EUR', -1.6], ['CHF', -2.0]];
const w1 = [['AUD', 2.4], ['USD', 2.0], ['CAD', 1.6], ['GBP', 0], ['JPY', -0.6], ['NZD', -0.8], ['EUR', -1.2], ['CHF', -3.4]];
const h4 = [['CHF', 0.6], ['NZD', 0.4], ['GBP', 0.3], ['EUR', 0.1], ['JPY', 0], ['USD', -0.2], ['AUD', -0.2], ['CAD', -1.0]];
const strength = { ok: true, asOf: '2026-12-02T13:55:00Z', closed: false, anchored: false, closeLabel: null, unit: 'σ', horizons: {
  '1H': { available: false, reason: 'only 3 of 28 pairs', pairs: 3 },
  '4H': { available: true, from: '2026-12-02T10:00:00Z', to: '2026-12-02T14:00:00Z', pairs: 28, unitPct: 0.064, scores: sc(h4), leader: 'CHF', laggard: 'CAD', spread: 1.6 },
  '1D': { available: true, from: '2026-12-01T14:00:00Z', to: '2026-12-02T14:00:00Z', pairs: 28, unitPct: 0.13, scores: sc(d1), leader: 'CAD', laggard: 'CHF', spread: 3.8 },
  '1W': { available: true, from: '2026-11-25T14:00:00Z', to: '2026-12-02T14:00:00Z', pairs: 28, unitPct: 0.3, scores: sc(w1), leader: 'AUD', laggard: 'CHF', spread: 5.8 },
} };

const core = coreStore(strength, now);
assert.deepEqual(checkEnvelope(core), []);
assert.equal(core.ok, true);
assert.equal(core.stale, false);
assert.equal(core.asOf, '2026-12-02T13:55:00.000Z');
assert.equal(core.sources[0].id, '/api/ccy-strength');
assert.equal(core.data.main, MAIN);
assert.deepEqual(core.data.ccys.CAD.d1, { score: 1.8, rank: 1, pct: 0.234 });
assert.equal(core.data.ccys.CHF.w1.rank, 8);
assert.equal(core.data.ccys.USD.h1, null);
assert.equal(core.data.windows.h1.available, false);
// stale: bars two hours old while the week is open; not stale on a Saturday
assert.equal(coreStore({ ...strength, asOf: '2026-12-02T11:30:00Z' }, now).stale, true);
assert.equal(coreStore({ ...strength, asOf: '2026-12-04T21:55:00Z' }, Date.parse('2026-12-05T12:00:00Z')).stale, false);
// a dead feed still has a valid envelope
const dead = coreStore({ ok: false, error: 'no price bars yet' }, now);
assert.deepEqual(checkEnvelope(dead), []);
assert.equal(dead.ok, false);
assert.equal(dead.data.ccys.USD.d1, null);


console.log('ccyStrength core: ok');

// session-anchored windows: fxday / london from a buildAnchored payload; the since-the-open readers are checked on fxday, 1D kept as a reference
const fxd = [['AUD', 1.2], ['CAD', 0.9], ['NZD', 0.5], ['JPY', 0.1], ['USD', -0.2], ['GBP', -0.4], ['CHF', -0.9], ['EUR', -1.2]];
const anchored = { ok: true, profile: { basis: 'seasonal', n: 16000, minSlot: 600, pairs: 28 }, windows: {
  FXDAY: { available: true, label: 'since 17:00 New York (the FX day)', anchor: '2026-12-01T22:00:00.000Z', from: '2026-12-01T22:00:00.000Z', to: '2026-12-02T14:00:00.000Z', elapsedH: 16, varShare: 0.81, unitBasis: 'seasonal', pairs: 28, unitPct: 0.12, scores: sc(fxd), leader: 'AUD', laggard: 'EUR', spread: 2.4 },
  LONDON: { available: false, reason: 'London has not opened yet in this FX day (08:00 London)' } } };
const coreA = coreStore(strength, now, { anchored });
assert.deepEqual(checkEnvelope(coreA), []);
assert.deepEqual(coreA.data.ccys.AUD.fxday, { score: 1.2, rank: 1, pct: 0.144 });
assert.equal(coreA.data.windows.fxday.varShare, 0.81); assert.equal(coreA.data.windows.fxday.key, 'FXDAY');
assert.equal(coreA.data.windows.london.available, false); assert.equal(coreA.data.ccys.USD.london, null);
assert.equal(coreA.data.profile.basis, 'seasonal');
assert.equal(core.data.windows.fxday.available, false, 'no bars passed: the anchored windows say so, the rest is unchanged');
assert.deepEqual(core.data.ccys.CAD.d1, coreA.data.ccys.CAD.d1);
console.log('ccyStrength core: anchored ok');

// core-ccys-3: the today window (since 00:00 London, owner 2026-12-03); the since-the-open readers are checked on today; the reader mappers
import { todayRows, deskOcFromCore, VERSION, ANCHORED } from './ccyStrength.js';
assert.equal(VERSION, 'core-ccys-4'); assert.equal(ANCHORED.today, 'TODAY');
const tdy = [['GBP', 1.1], ['AUD', 0.8], ['CAD', 0.3], ['USD', 0.1], ['NZD', -0.1], ['JPY', -0.4], ['CHF', -0.7], ['EUR', -1.1]];
const anchoredT = { ...anchored, windows: { ...anchored.windows, TODAY: { available: true, label: 'since 00:00 London (today)', anchor: '2026-12-02T00:00:00.000Z', from: '2026-12-02T00:00:00.000Z', to: '2026-12-02T14:00:00.000Z', elapsedH: 14, varShare: 0.74, unitBasis: 'seasonal', pairs: 28, unitPct: 0.11, scores: sc(tdy), leader: 'GBP', laggard: 'EUR', spread: 2.2 } } };
const coreT = coreStore(strength, now, { anchored: anchoredT });
assert.deepEqual(checkEnvelope(coreT), []);
assert.deepEqual(coreT.data.ccys.GBP.today, { score: 1.1, rank: 1, pct: 0.121 });
assert.equal(coreT.data.windows.today.anchor, '2026-12-02T00:00:00.000Z'); assert.equal(coreT.data.windows.today.key, 'TODAY');
assert.deepEqual(coreT.data.ccys.AUD.fxday, coreA.data.ccys.AUD.fxday, 'fxday unchanged');
assert.equal(coreA.data.windows.today.available, false, 'a payload without TODAY says so');
// the live layer's rows (market-live .ccy): same shape as before, σ, strongest first; 28 pairs -> 7 per currency
const tr = todayRows(coreT);
// core-ccys-4: the two ends carry `clear` (the gap to the next currency against the window's noise floor; no bars here, so the stated 0.25 constant)
assert.deepEqual(tr[0], { ccy: 'GBP', score: 1.1, rank: 1, pairs: 7, clear: true }); assert.equal(tr.at(-1).ccy, 'EUR'); assert.equal(tr.at(-1).clear, true); assert.equal(tr.length, 8);
assert.deepEqual(tr[1], { ccy: 'AUD', score: 0.8, rank: 2, pairs: 7 }, 'the middle rows are unchanged');
assert.deepEqual(tr.map(r => r.rank), [1, 2, 3, 4, 5, 6, 7, 8]);
assert.deepEqual(todayRows(coreA), [], 'no today window: empty (no fallback)'); assert.deepEqual(todayRows(dead), []); assert.deepEqual(todayRows(null), []);
// the desk card's rows: { cur, avg (%), n }
const dr = deskOcFromCore(coreT);
assert.deepEqual(dr[0], { cur: 'GBP', avg: 0.121, n: 7 }); assert.equal(dr.at(-1).cur, 'EUR'); assert.deepEqual(deskOcFromCore(coreA), []);
console.log('ccyStrength core: today ok');

// the 21:00 London snapshot
{
  const { londonSnapshot, londonSnapLine, londonSnapKey } = await import('./ccyStrength.js');
  const core = { ok: true, version: 'core-ccys-3', builtAt: '2026-12-03T21:01:00Z', data: { unit: 'σ', windows: {
    LONDON: { available: true, label: 'since 08:00 London (the London open)', from: '2026-12-03T08:00:00Z', to: '2026-12-03T21:00:00Z', pairs: 28, leader: 'CHF', laggard: 'AUD', spread: 4 },
    TODAY: { available: false, reason: 'no bars' } },
    ccys: { CHF: { LONDON: { score: 2.1, rank: 1, pct: 0.3 } }, AUD: { LONDON: { score: -1.9, rank: 8, pct: -0.2 } }, USD: { LONDON: { score: 0.2, rank: 3 } } } } };
  const s = londonSnapshot(core, { date: '2026-12-03', now: Date.parse('2026-12-03T21:02:00Z') });
  assert.equal(londonSnapKey('2026-12-03'), 'core_ccy_london_2026-12-03');
  assert.deepEqual(s.ccys.slice(0, 3).map(r => r.ccy), ['CHF', 'USD', 'AUD']);
  assert.deepEqual(s.missing, ['today']);
  assert.equal(s.windows.london.leader, 'CHF');
  assert.match(londonSnapLine(s), /^CHF \+2\.10, USD \+0\.20, AUD -1\.90 typical moves \(core currency strength, since 08:00 London/);   // the unit named for what it is (2026-12-22); numbers unchanged
  assert.equal(londonSnapLine(null), null);
  console.log('ccyStrength core: london snapshot ok');
}

// core-ccys-4 (2026-12-22): the unit named for what it is, a noise floor under every named leader, each window says whether it is adjusted for time of day
{
  const { UNIT, NOISE_FALLBACK, m5Noise, clearEnds, coreStore: cs, todayRows: trows } = await import('./ccyStrength.js');
  const { PAIRS } = await import('../ccyStrengthCore.js');
  assert.equal(coreT.data.unit, 'typical moves'); assert.equal(coreT.data.unitWas, 'σ'); assert.equal(coreT.data.unitChanged, '2026-12-22'); assert.equal(coreT.data.headline, 'today');
  assert.match(UNIT.definition, /median absolute move/); assert.match(UNIT.definition, /0\.67/);
  assert.deepEqual(coreT.data.ccys.GBP.today, { score: 1.1, rank: 1, pct: 0.121 }, 'no score changed with the unit\'s name');
  // rolling windows say they are NOT adjusted for time of day; the anchored ones (seasonal unit) say they are
  assert.equal(coreT.data.windows.d1.adjusted, false); assert.match(coreT.data.windows.d1.adjustedNote, /not adjusted for time of day/);
  assert.equal(coreT.data.windows.today.adjusted, true);
  // no bars passed in: the floor is the stated constant, and says so
  assert.deepEqual(coreT.data.windows.today.noise, { floor: NOISE_FALLBACK, basis: 'constant' });
  assert.deepEqual(coreT.data.windows.today.lead, { leader: 'GBP', laggard: 'EUR', gapTop: 0.3, gapBottom: 0.4 });
  // clearEnds: named only past the floor
  const sc8 = [['A', 1.0], ['B', 0.9], ['C', 0.2], ['D', 0], ['E', -0.1], ['F', -0.3], ['G', -0.6], ['H', -1.1]].map(([ccy, score]) => ({ ccy, score }));
  assert.deepEqual(clearEnds(sc8, 0.25), { leader: null, laggard: 'H', gapTop: 0.1, gapBottom: 0.5 }, 'A leads B by 0.1, inside a 0.25 floor: no clear leader');
  assert.deepEqual(clearEnds(sc8, 0.05), { leader: 'A', laggard: 'H', gapTop: 0.1, gapBottom: 0.5 });
  assert.deepEqual(clearEnds(sc8, 0.6), { leader: null, laggard: null, gapTop: 0.1, gapBottom: 0.5 });
  assert.deepEqual(clearEnds([], 0.25), { leader: null, laggard: null, gapTop: null, gapBottom: null });
  // m5Noise: the median across pairs of each pair's median |5-minute log move|, in %; too few pairs or bars -> null
  const t0 = Date.parse('2026-12-02T10:00:00Z'), mk = step => Array.from({ length: 60 }, (_, i) => ({ t: t0 + i * 300e3, c: 1 + (i % 2 ? step : 0) }));
  const bars = Object.fromEntries(PAIRS.map((p, k) => [p, { m5: mk(k < 14 ? 0.0002 : 0.0004) }]));
  const nf = m5Noise(bars); assert.equal(nf.pairs, 28); assert.ok(nf.pct > 0.019 && nf.pct < 0.041, String(nf.pct));
  assert.equal(m5Noise({ [PAIRS[0]]: { m5: mk(0.0002) } }), null); assert.equal(m5Noise(null), null);
  // with the bars, the floor is measured: the typical 5-minute move of a pair in the window's unit (unitPct), so a short window has a bigger floor
  const quiet = cs(strength, now, { anchored: anchoredT, bars });
  const f1 = quiet.data.windows.h4.noise, fw = quiet.data.windows.w1.noise;
  assert.equal(f1.basis, 'm5-bars'); assert.ok(f1.floor > fw.floor, `${f1.floor} > ${fw.floor}`);
  assert.equal(f1.floor, Math.max(0.01, Math.round((nf.pct / quiet.data.windows.h4.unitPct) * 100) / 100));
  // todayRows: an end inside the floor is flagged not clear (the live layer then does not nudge "new strongest")
  const tight = { ok: true, data: { windows: { today: { available: true, pairs: 28, lead: { leader: null, laggard: 'EUR' } } }, ccys: Object.fromEntries(tdy.map(([c, s], i) => [c, { today: { score: s, rank: i + 1 } }])) } };
  assert.equal(trows(tight)[0].clear, false); assert.equal(trows(tight).at(-1).clear, true);
  console.log('ccyStrength core: unit, noise floor and adjustment ok');
}

// the quant check (js/core/quality.js): a bad tick in one cross fails its triangles and is dropped; a stuck quote warns; consistent bars pass
{
  const { barsQuality, coreStore: cs } = await import('./ccyStrength.js');
  const { PAIRS } = await import('../ccyStrengthCore.js');
  const NOW = Date.parse('2026-12-02T14:02:00Z');                                  // a Wednesday, FX open
  const inUsd = { USD: 1, EUR: 1.16, GBP: 1.33, JPY: 1 / 155, CHF: 1.25, CAD: 0.72, AUD: 0.65, NZD: 0.58 };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  const path = Object.fromEntries(Object.keys(inUsd).map(c => [c, Array.from({ length: 100 }, () => 0)]));
  for (const c of Object.keys(inUsd)) if (c !== 'USD') for (let i = 1; i < 100; i++) path[c][i] = path[c][i - 1] + rnd() * 0.0008;
  const t0 = Math.floor(NOW / 300e3) * 300e3 - 99 * 300e3;
  const mk = () => Object.fromEntries(PAIRS.map(p => { const [b, q] = p.split('_');
    return [p, { m5: Array.from({ length: 100 }, (_, i) => ({ t: t0 + i * 300e3, c: (inUsd[b] * Math.exp(path[b][i])) / (inUsd[q] * Math.exp(path[q][i])) })), h1: [], d: [] }]; }));
  const good = barsQuality(mk(), NOW);
  assert.deepEqual(good.failed, []); assert.ok(Object.values(good.items).every(x => x.status === 'pass'), JSON.stringify(Object.entries(good.items).filter(([, x]) => x.status !== 'pass')));
  const bad = mk(); bad.EUR_JPY.m5.at(-1).c *= 1.02;                               // a 200bp bad tick
  bad.NZD_CHF.m5 = bad.NZD_CHF.m5.slice(0, -8);                                    // 40 minutes stale
  const q = barsQuality(bad, NOW);
  assert.deepEqual(q.failed, ['EUR_JPY']);
  assert.equal(q.items.EUR_JPY.issues.find(x => x.id === 'triangle').status, 'fail');
  assert.ok(q.items.EUR_JPY.issues.some(x => x.id === 'spike'));
  assert.equal(q.items.EUR_USD.status, 'pass');                                     // its neighbours are not blamed
  assert.equal(q.items.NZD_CHF.issues.find(x => x.id === 'stuck').status, 'warn');
  const c = cs({ ok: true, asOf: new Date(NOW - 60e3).toISOString(), horizons: {} }, NOW, { bars: bad });
  assert.deepEqual(checkEnvelope(c), []);
  assert.equal(c.quality.byKey.EUR_JPY, 'fail'); assert.equal(c.quality.status, 'fail');
  console.log('ccyStrength quality: ok');
}
