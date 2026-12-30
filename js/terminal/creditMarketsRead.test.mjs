// 2026-12-30, the credit and markets review: one odd basis reading does not set the change, today is drawn once, one currency past the line is named, and an index with
// too few parts prints no figure.   node --test js/terminal/creditMarketsRead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { basisBoard } from '../marketBoards.js';
import { buildPlumbingRead } from '../fundingRead.js';
import { oiWallDistance } from '../paperBoardsCore.js';
import { foldLines } from './macroFoldLines.js';

const PULL = { asOf: '2026-12-29T17:44:00Z', legs: { EUR: { F: 1.0686, S: 1.0650, t: 76, contract: '2027-03' } } }, RATES = { USD: 4.14, EUR: 1.93 };
const H = [['22', 22.1], ['23', -6.6], ['24', -5], ['27', -5], ['28', -8.8]].map(([d, value]) => ({ date: `2026-12-${d}`, value }));
test('the basis change is against the middle of the last five readings, and a stored today is not counted twice', () => {
  const a = basisBoard(PULL, RATES, { EUR: H }).rows.find(r => r.ccy === 'EUR'), b = basisBoard(PULL, RATES, { EUR: [...H, { date: '2026-12-29', value: a.basis }] }).rows.find(r => r.ccy === 'EUR');
  assert.equal(a.vsMed5, Math.round((a.basis + 5) * 10) / 10);
  assert.deepEqual(b.spark, a.spark); assert.equal(b.chg5d, a.chg5d); assert.equal(a.spark.length, 6);
});
test('the plumbing read names the one currency past the line, and its state id is unchanged', () => {
  const row = (ccy, basis) => ({ ccy, basis }), S = { swaplines: [{ date: '2026-12-23', value: 0.35 }] };
  const one = buildPlumbingRead(S, { basis: { asOf: '2026-12-29', state: 'dollars dear', rows: [row('EUR', -3), row('GBP', 4.2), row('JPY', -7), row('CHF', -37.5)] } }).steps.find(s => s.id === 'offshore');
  assert.equal(one.state, 'dear'); assert.equal(one.stateSays, 'dear against the Swiss franc only');
  const two = buildPlumbingRead(S, { basis: { asOf: '2026-12-29', state: 'dollars dear', rows: [row('EUR', -33), row('CHF', -37.5)] } }).steps.find(s => s.id === 'offshore');
  assert.equal(two.stateSays, undefined);
});
test('a stored option move far too small for its market gives no distances and says why', () => {
  const [cad, eur] = oiWallDistance({ 'USD/CAD': { spot: 1.4413, callWall: 1.444, putWall: 1.4338, expectedMove: { daily: 0.0014 } }, 'EUR/USD': { spot: 1.0629, callWall: 1.0717, putWall: 1.0567, expectedMove: { daily: 0.0032 } } });
  assert.match(cad.why, /too small to be right/); assert.equal(cad.callWallD, undefined); assert.ok(eur.callWallD > 0);
});
test('the folded lines leave out a greyed fair-value model and a textbook name the market is not acting out', () => {
  const l = foldLines({ 'fx-fair-value': { rows: [{ ok: true, pair: 'EURJPY', gapPct: -5.1, r2: 0.08, date: '2026-12-29' }, { ok: true, pair: 'EURUSD', gapPct: -4.7, r2: 0.82, date: '2026-12-29' }] },
    'regime-board': { asOf: '2026-12-29', frames: [{ name: 'Dollar smile', state: 'Bottom (dollar soft)', conformity: { judged: 1, met: 0 } }, { name: 'Volatility', state: 'Normal', conformity: { judged: 2, met: 1 } }] } });
  assert.doesNotMatch(l.fxfv, /EUR\/JPY/); assert.match(l.fxfv, /EUR\/USD/);
  assert.doesNotMatch(l.lenses, /dollar soft/); assert.match(l.lenses, /1 textbook name left off/);
});
