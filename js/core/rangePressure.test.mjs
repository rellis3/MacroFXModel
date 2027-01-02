// node js/core/rangePressure.test.mjs
import assert from 'node:assert/strict';
import * as RP from './rangePressure.js';
import { checkEnvelope } from './registry.js';
import { rangePressure, pressureWords } from '../rangePressure.js';
import { DESK_EVIDENCE } from '../deskEvidence.js';
import { auditStatus } from '../evidenceAudit.js';
const NOW = Date.parse('2026-12-23T07:00:00Z');
const n = 300, dates = Array.from({ length: n }, (_, i) => new Date(Date.parse('2026-12-22T00:00:00Z') - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
const flat = v => Array(n).fill(v), S = { vix: flat(17), vix3m: flat(20), vix9d: flat(15), spx: flat(7000), nq: flat(27000), dspx: Array.from({ length: n }, (_, i) => 20 + (i % 10)) };
const evidence = Object.fromEntries(DESK_EVIDENCE.map(e => [e.id, e])), audit = Object.fromEntries(DESK_EVIDENCE.map(e => [e.id, auditStatus(e.id)]));
const bundle = s => ({ dates, series: { ...S, ...s } });
// the maths is the old function's, to the byte: what atlas.html and its newsletter computed for themselves
for (const s of [{}, { vix: flat(25) }, { vix: [...flat(17).slice(0, -1), null] }, { vix9d: undefined }, { spx: [...flat(7000).slice(0, -1), 6000] }]) {
  const b = bundle(s), k = b.series, e = RP.coreStore({ bundle: b, evidence, audit }, NOW), old = rangePressure({ vix: k.vix, vix3m: k.vix3m, vix9d: k.vix9d, spx: k.spx, nq: k.nq, dspx: k.dspx });
  assert.equal(JSON.stringify(e.data.pressure), JSON.stringify(old)); assert.equal(e.data.sentence, pressureWords(old)); assert.deepEqual(checkEnvelope(e), []);
}
const calm = RP.coreStore({ bundle: bundle({}), evidence, audit }, NOW);
assert.equal(calm.data.line, 'Bigger-day signals: 0 of 4 on (closes of 22 Dec)'); assert.equal(calm.stale, false); assert.match(calm.data.words, /does not promise a quiet day/);
// a feed one close behind is said on the row and in the line
const behind = RP.coreStore({ bundle: bundle({ vix: [...flat(17).slice(0, -1), null] }), evidence, audit }, NOW);
assert.match(behind.data.line, /closes of 21 Dec to 22 Dec/); assert.match(behind.data.rows[0].mixedCloses, /VIX 21 Dec, VIX3M 22 Dec/); assert.equal(behind.quality.status, 'warn');
const on = RP.coreStore({ bundle: bundle({ vix: flat(25) }), evidence, audit }, NOW);
assert.equal(on.data.on, 1); assert.match(on.data.words, /near-term fear above 3-month fear/);
assert.equal(RP.coreStore({ bundle: bundle({}), evidence, audit }, NOW + 9 * 864e5).stale, true);
const none = RP.coreStore({ bundle: null }, NOW); assert.equal(none.ok, false); assert.equal(none.stale, true); assert.deepEqual(checkEnvelope(none), []);
// grades come from the ledger and its audit; a counted row is validated, a context row never is
for (const r of calm.data.rows) assert.equal(r.gradeOk, r.counted, r.key);
assert.equal(RP.gradeWords({ verdict: 'validated' }, 'reopened').ok, false); assert.equal(RP.gradeWords(null).ok, false);
for (const id of Object.values(RP.ROWS).flatMap(r => r.evidence)) assert.ok(evidence[id], id);
assert.ok(!/\b(bullish|bearish|buy|sell|go long|go short)\b/i.test(JSON.stringify([calm.data.line, calm.data.words, on.data.words])));
// one list (2027-01-02): the market-state engine's conditions are joined on, each counted once, and one count is printed
assert.equal(calm.data.unread, 2); assert.match(calm.data.words, /2 could not be read/);
const auditWord = { 'vix-inversion': 'PLAUSIBLE', 'vol-curve-front': 'ROBUST', 'forecast-miss-shock-idx': 'ROBUST', 'forecast-miss-month-end-fx': 'ROBUST', 'forecast-miss-shock-fx': 'ROBUST', 'gex-range-es': 'FRAGILE' };
const edges = [['forecast-miss-shock-fx', false], ['forecast-miss-shock-idx', true], ['forecast-miss-month-end-fx', true], ['vix-inversion', false], ['nq-down-week', true], ['gex-range-es', true]].map(([id, active]) => ({ id, active, why: 'x; y' }));
const one = RP.coreStore({ bundle: bundle({}), evidence, audit, auditWord, edges, stress: { inputs: { spx5: -1.93, vixChg5: 2 }, conditions: { fxCount: 3 } } }, Date.parse('2026-12-23T07:00:00Z')).data;
assert.deepEqual([one.on, one.n, one.unread, one.rows.length], [2, 6, 0, 9]); assert.equal(new Set(one.rows.flatMap(r => r.evidenceIds)).size, one.rows.flatMap(r => r.evidenceIds).length, 'no finding sits on two rows');
assert.deepEqual(one.forMarkets.fx, { name: 'Currencies', on: ['the turn of the month'], pct: 7 }); assert.equal(one.rows.find(r => r.key === 'shockIdx').value, 'S&P 500 -1.9%, VIX +2.0 over 5 sessions');
assert.equal(one.rows.find(r => r.key === 'gexEs').counted, false, 'a fragile finding is shown, never counted'); assert.equal(one.rows.find(r => r.key === 'vixInversion').strength, 'fair');
assert.equal(RP.nextSession(Date.parse('2027-01-02T09:00:00Z')), '2027-01-04'); assert.equal(RP.nextSession(Date.parse('2026-12-31T22:30:00Z')), '2027-01-01');
// the state engine holds "input not loaded" after a stall (2 Jan 2027): its own rule on the daily stress record answers; with neither, the market is unread, never "no sign"
const cold = edges.map(e => (/shock|gex/.test(e.id) ? { ...e, active: null, why: 'input not loaded' } : e)), held = RP.coreStore({ bundle: bundle({}), evidence, audit, auditWord, edges: cold, stress: { inputs: { spx5: -1.93, vixChg5: 2 }, conditions: { fxCount: 3, idxCount: 2 } } }, NOW).data;
assert.deepEqual([held.on, held.n, held.unread], [2, 6, 0]); assert.equal(held.rows.find(r => r.key === 'shockIdx').on, true); assert.equal(held.rows.find(r => r.key === 'shockFx').on, false); assert.equal(held.forMarkets.idx.unread, undefined);
assert.equal(RP.coreStore({ bundle: bundle({}), evidence, audit, auditWord, edges: cold }, NOW).data.forMarkets.idx.unread, 1);
console.log('core range-pressure: ok');
