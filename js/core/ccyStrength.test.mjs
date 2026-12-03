// node js/core/ccyStrength.test.mjs
import assert from 'node:assert/strict';
import { coreStore, compare, check, signCheck, spearman, deskOcRows, MAIN } from './ccyStrength.js';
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

// checks
assert.equal(check('USD', 'x', 'w', 1, 1.25).verdict, 'agree');
assert.equal(check('USD', 'x', 'w', 1, 1.5).verdict, 'differ');
assert.equal(check('USD', 'x', 'w', 1, null).verdict, 'old-missing');
assert.equal(check('USD', 'x', 'w', null, null), null);
assert.equal(signCheck('USD', 's', 'w', 0.5, -2, 2).verdict, 'differ');
assert.equal(signCheck('USD', 's', 'w', 0.05, -2, 2).verdict, 'agree');      // core flat
assert.equal(signCheck('USD', 's', 'w', 0.5, -0.1, 2).verdict, 'agree');     // other flat on its own scale
assert.equal(spearman({ A: 3, B: 2, C: 1 }, { A: 30, B: 20, C: 10 }), 1);
assert.equal(spearman({ A: 3, B: 2, C: 1 }, { A: 10, B: 20, C: 30 }), -1);
assert.deepEqual(deskOcRows({ EURUSD: { oc: 0.2 }, GBPUSD: { oc: 0.4 }, EURGBP: { oc: -0.1 }, GOLD: { oc: 1 } }).map(r => r.ccy), ['GBP', 'EUR', 'USD']);

// compare: replay (same unit), fx-perf (% -> σ), market-live (rank/sign), price read (identity)
const order = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'], val = (arr, c) => arr.find(x => x[0] === c)[1];
const replay = { ccys: order, steps: [
  { t: Date.parse('2026-12-02T13:45:00Z'), h: { '4H': order.map(c => val(h4, c)), '1D': order.map(c => val(d1, c) + (c === 'JPY' ? 1 : 0)), '1W': order.map(c => val(w1, c)) } },
  { t: Date.parse('2026-12-02T14:15:00Z'), h: { '1D': order.map(() => 9) } },   // after the core: ignored
] };
const mOrder = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
const fxPerf = { matrix: { '1d': { ok: true, from: '2026-12-01', to: '2026-12-02', ccys: mOrder, avg: mOrder.map(c => val(d1, c) * 0.13 * 8 / 7) }, '1w': { ok: false } } };
const marketLive = { date: '2026-12-02', ccy: d1.map(([ccy, s]) => ({ ccy, score: ccy === 'USD' ? 0.9 : s, pairs: 7 })) };
const priceRead = { ok: true, rows: [{ ccy: 'CAD', s4h: -1, s1d: 1.8, read: 'mixed' }] };
const cmp = compare({ core, replay, fxPerf, marketLive, priceRead, now });
const get = (way, m, c) => cmp.rows.find(r => r.way === way && r.measure === m && r.ccy === c);
assert.equal(get('replay', 'value 1D (σ)', 'JPY').verdict, 'differ');
assert.equal(get('replay', 'value 1D (σ)', 'USD').verdict, 'agree');
assert.match(get('replay', 'rank 1D', 'USD').note, /15 min before the core/);
assert.equal(get('fx-perf', 'value 1D (σ)', 'CAD').diff, 0);
assert.equal(get('fx-perf', 'rank 1D', 'CHF').verdict, 'agree');
assert.equal(cmp.rows.some(r => r.way === 'fx-perf' && r.measure.includes('1W')), false);
assert.equal(get('market-live', 'sign 1D', 'USD').verdict, 'differ');
assert.equal(get('market-live', 'rank 1D', 'USD').other, 4);
assert.equal(cmp.rows.some(r => r.way === 'market-live' && r.measure.startsWith('value')), false);
assert.equal(get('price-read', 'price read 1D score (σ)', 'CAD').verdict, 'agree');
const ra = cmp.rankAgreement.find(x => x.way === 'fx-perf' && x.window === '1D');
assert.equal(ra.spearman, 1); assert.equal(ra.exact, 8); assert.equal(ra.top.same, true); assert.equal(ra.bottom.core, 'CHF');
assert.equal(cmp.summary.checks, cmp.rows.length);
assert.equal(cmp.byWay['market-live'].differ >= 1, true);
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
const mlA = { date: '2026-12-02', ccy: fxd.map(([ccy, s]) => ({ ccy, score: s, pairs: 7 })) };
const cmpA = compare({ core: coreA, marketLive: mlA, now });
assert.equal(cmpA.rows.filter(r => r.way === 'market-live').every(r => r.measure.endsWith('FXDAY')), true, 'rows on the anchored window only');
const raF = cmpA.rankAgreement.find(x => x.way === 'market-live' && x.window === 'FXDAY'), raD = cmpA.rankAgreement.find(x => x.way === 'market-live' && x.window === '1D');
assert.equal(raF.spearman, 1); assert.equal(raD.ref, 'rolling, before'); assert.ok(raD.spearman < 1);
assert.equal(compare({ core, marketLive: mlA, now }).rows.some(r => r.way === 'market-live' && r.measure === 'rank 1D'), true, 'no fxday: falls back to 1D as before');
console.log('ccyStrength core: anchored ok');

// core-ccys-3: the today window (since 00:00 London, owner 2026-12-03); the since-the-open readers are checked on today; the reader mappers
import { todayRows, deskOcFromCore, VERSION, ANCHORED, WAYS } from './ccyStrength.js';
assert.equal(VERSION, 'core-ccys-3'); assert.equal(ANCHORED.today, 'TODAY');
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
assert.deepEqual(tr[0], { ccy: 'GBP', score: 1.1, rank: 1, pairs: 7 }); assert.equal(tr.at(-1).ccy, 'EUR'); assert.equal(tr.length, 8);
assert.deepEqual(tr.map(r => r.rank), [1, 2, 3, 4, 5, 6, 7, 8]);
assert.deepEqual(todayRows(coreA), [], 'no today window: empty (no fallback)'); assert.deepEqual(todayRows(dead), []); assert.deepEqual(todayRows(null), []);
// the desk card's rows: { cur, avg (%), n }
const dr = deskOcFromCore(coreT);
assert.deepEqual(dr[0], { cur: 'GBP', avg: 0.121, n: 7 }); assert.equal(dr.at(-1).cur, 'EUR'); assert.deepEqual(deskOcFromCore(coreA), []);
// compare: the since-the-open readers on TODAY rows, 1D as the rolling reference
const mlT = { date: '2026-12-02', ccy: tdy.map(([ccy, s]) => ({ ccy, score: s, pairs: 7 })) };
const cmpT = compare({ core: coreT, marketLive: mlT, now });
assert.equal(cmpT.rows.filter(r => r.way === 'market-live').every(r => r.measure.endsWith('TODAY')), true, 'rows on today only');
assert.equal(cmpT.rankAgreement.find(x => x.way === 'market-live' && x.window === 'TODAY').spearman, 1);
assert.equal(cmpT.rankAgreement.find(x => x.way === 'market-live' && x.window === '1D').ref, 'rolling, before');
assert.match(cmpT.rows.find(r => r.way === 'market-live').note, /00:00 London\), the reader since 00:00 London/);
assert.equal(compare({ core: coreA, marketLive: mlA, now }).rows.filter(r => r.way === 'market-live').every(r => r.measure.endsWith('FXDAY')), true, 'no today: fxday as before');
for (const id of ['market-live', 'jarvis-ccy', 'desk-oc']) assert.equal(WAYS[id].coreWindow, 'today');
assert.ok(WAYS['desk-oc'].switched.length && WAYS['jarvis-ccy'].switched.length && WAYS['market-live'].switched.length);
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
  assert.match(londonSnapLine(s), /^CHF \+2\.10σ, USD \+0\.20σ, AUD -1\.90σ \(core currency strength, since 08:00 London/);
  assert.equal(londonSnapLine(null), null);
  console.log('ccyStrength core: london snapshot ok');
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
