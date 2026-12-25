// js/oiExpiryBasis.test.mjs: each option expiry on the future it settles into. The numbers are the shape of the 15-18 Dec 2026 captures. Run: node js/oiExpiryBasis.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { expiryBasis, futureDate, headerColumns, basisWords } from './oiExpiryBasis.js';
import { oiPlacedByFuture, oiForBots, oiBotBasisCols, oiExpiryShift, oiMatrixExpiryLegs, oiReprojectBasis } from './oi.js';
import { buildPlaced, captureRow, shiftedRow, placedRows, rollRisk, carryNear } from './oiCaptureLevels.js';
import { marketOf } from './core/oi.js';

const log = console.log; console.log = console.warn = () => {}; test.after(() => { console.log = log; });
/** A QuikStrike matrix: cols = [{ und, px, code, dte }], every expiry with the same strikes. */
const matrix = (cols, strikes, oi) => [...cols.flatMap((c, i) => (i ? [] : ['\t' + c.und])), ...cols.slice(1).map((c, i) => `${cols[i].px}\t${c.und}`), String(cols.at(-1).px),
  ...cols.map((c, i) => (i ? `${cols[i - 1].dte} DTE\t${c.code}` : `STRIKE\t${c.code}`)), `${cols.at(-1).dte} DTE`, '\t' + cols.map(() => 'C\tP').join('\t'),
  ...strikes.map(k => k + '\t' + cols.map((_, e) => oi(k, e).join('\t')).join('\t'))].join('\n');
const term = rows => rows.map(r => `${r.code}\tx\t${r.expiry.split('-').reverse().join('/')}\t${r.dte}\t${r.fut}\t\t\t\t\t\t${r.iv}`).join('\n');
const at = Date.parse('2026-12-16T06:45:00Z');
const C = [{ und: 'NQZ6', px: 26270, code: 'Q3CZ6', dte: 1 }, { und: 'NQZ6', px: 26270, code: 'NQZ6', dte: 3 }, { und: 'NQH7', px: 26538, code: 'Q4AZ6', dte: 6 }];
const K = Array.from({ length: 21 }, (_, i) => 25250 + i * 100);
const oi = (k, e) => (e === 1 && k === 26450 ? [9000, 10] : e === 1 && k === 25950 ? [10, 8000] : [50, 40]);
const nq = { rawOI: matrix(C, K, oi), rawIVTerm: term([{ code: 'Q3CZ6', expiry: '2026-12-16', dte: 1, fut: 26270, iv: 20 }, { code: 'NQZ6', expiry: '2026-12-18', dte: 3, fut: 26270, iv: 22 }, { code: 'Q4AZ6', expiry: '2026-12-21', dte: 6, fut: 26538, iv: 24 }]),
  spot: 26010, futures: 26289.3, basis: 279.3, dte: 3, savedAtMs: at };
const ask = (o = {}) => expiryBasis({ pair: 'NAS100_USD', ...nq, atMs: at, ...o });

test('delivery dates and the header over the matrix', () => {
  assert.equal(new Date(futureDate('NAS100_USD', 'NQZ6', at)).toISOString().slice(0, 10), '2026-12-18');
  assert.equal(new Date(futureDate('EUR/USD', '6EZ6', at)).toISOString().slice(0, 10), '2026-12-14');
  assert.deepEqual(headerColumns(nq.rawOI).map(c => [c.und, c.code, c.dte, c.px]), C.map(c => [c.und, c.code, c.dte, c.px]));
});
test('roll week: the quote is on March, the December expiries get December\'s own gap, and days count to the expiry date', () => {
  const r = ask();
  assert.ok(r.ok && r.how === 'carry' && r.quote === 'NQH7', JSON.stringify(r));
  assert.deepEqual(r.cols.map(c => Math.round(c.basis)), [11, 11, 279]);
  assert.deepEqual(r.cols.map(c => c.dte), [0, 2, 5]);
  assert.match(basisWords(r, 279.3, 26010), /quote was on NQH7/);
});
test('before the roll: the quote is on December, the March weeklies are the ones moved', () => {
  const r = ask({ basis: 24, atMs: Date.parse('2026-12-09T06:45:00Z'), savedAtMs: Date.parse('2026-12-09T06:45:00Z') });
  assert.ok(r.ok && r.quote === 'NQZ6'); assert.equal(Math.round(r.cols[2].basis), 24 + 268);
});
test('a gap that fits neither future moves nothing and says so', () => {
  const r = ask({ basis: 140 });
  assert.equal(r.ok, false); assert.ok(r.cols.every(c => c.basis === null)); assert.match(basisWords(r, 140, 26010), /Roll week/);
});
const EC = [{ und: '6EH7', px: 1.0901, code: '2EUZ6', dte: 2 }, { und: '6EH7', px: 1.0901, code: 'EUZ6', dte: 9 }];
const eur = (day, basis) => ({ rawOI: matrix(EC, [1.07, 1.075, 1.08, 1.085, 1.09, 1.095], () => [100, 90]), rawIVTerm: '', spot: 1.0858, basis, futures: 1.0858 + basis, dte: 9, savedAtMs: Date.parse(`${day}T06:45:00Z`) });
test('an FX week already on the next future: only another capture\'s carry settles it', async () => {
  const c = eur('2026-12-09', 0.0002), later = eur('2026-12-16', 0.0042);
  const a = expiryBasis({ pair: 'EUR/USD', ...c, atMs: c.savedAtMs }); assert.equal(a.ok, false);
  const carry = await carryNear('2026-12-09', 'EUR/USD', { readCap: async d => (d === '2026-12-16' ? later : c), dates: ['2026-12-09', '2026-12-10', '2026-12-16'] });
  assert.ok(carry > 0);
  const b = expiryBasis({ pair: 'EUR/USD', ...c, atMs: c.savedAtMs, carry });
  assert.ok(b.ok && b.quote === '6EZ6'); assert.ok(Math.abs(b.cols[0].basis - 0.0044) < 0.0002, String(b.cols[0].basis));
});
test('the entry as drawn: levels on the main expiry\'s own gap, the stored entry untouched', async () => {
  const { inst, r } = await buildPlaced(nq, 'NAS100_USD');
  assert.ok(r.ok); assert.ok(Math.abs(inst.callWall - (26450 - 11.3)) < 1, `call wall ${inst.callWall}`); assert.ok(Math.abs(inst.putWall - (25950 - 11.3)) < 1, `put wall ${inst.putWall}`);
  assert.equal(inst.dte, 2);
  const stored = { pair: 'NAS100_USD', ...nq, basisAt: at, callWall: 26450 - 279.3, putWall: 25950 - 279.3, maxPain: 26200 - 279.3, primaryExpiry: { index: 1, code: 'NQZ6', dte: 3 }, expectedMove: { upper: 26300, lower: 25700 } };
  const copy = JSON.stringify(stored), p = oiPlacedByFuture(stored);
  assert.equal(JSON.stringify(stored), copy); assert.equal(Math.round(p.callWall - stored.callWall), 268); assert.equal(p.expectedMove.upper, 26300);
  assert.equal(oiPlacedByFuture(p), p, 'placed once');
  assert.equal(oiPlacedByFuture({ ...stored, oneBasis: true }).callWall, stored.callWall, 'a forward record keeps the single basis');
  assert.equal(Math.round(oiExpiryShift(stored).d), 268);
  assert.equal(Math.round(marketOf('NAS100_USD', stored, at).callWall), Math.round(26450 - 11.3));
  const re = oiPlacedByFuture(oiReprojectBasis(stored, { newBasis: 281.3 })); assert.ok(Math.abs(re.callWall - (26450 - 13.3)) < 1, 'the live re-basis still carries through');
});
test('what the bots trade: the same levels as the screen, the stored day counts, and nothing at all when the future is unknown', () => {
  const stored = { ...nq, basisAt: at, callWall: 26450 - 279.3, putWall: 25950 - 279.3, maxPain: 26200 - 279.3, callWalls: [{ strike: 26450 - 279.3, oi: 9000 }], putWalls: [{ strike: 25950 - 279.3, oi: 8000 }],
    primaryExpiry: { index: 1, code: 'NQZ6', dte: 3 }, dayExpiry: { code: 'Q3CZ6', dte: 1, maxPain: 26050 - 279.3, callWalls: [{ strike: 26150 - 279.3 }], putWalls: [], gexFlip: 26000 - 279.3, gexFlips: [{ price: 26000 - 279.3 }] } };
  const copy = JSON.stringify(stored), b = oiForBots(stored, 'NAS100_USD'), screen = oiPlacedByFuture({ ...stored, pair: 'NAS100_USD' });
  assert.equal(JSON.stringify(stored), copy, 'the stored entry is untouched');
  assert.equal(b.callWall, screen.callWall); assert.equal(Math.round(b.callWall - stored.callWall), 268); assert.equal(Math.round(b.callWalls[0].strike - stored.callWalls[0].strike), 268);
  for (const k of ['maxPain', 'gexFlip']) assert.equal(Math.round(b.dayExpiry[k] - stored.dayExpiry[k]), 268, `nearest expiry ${k}`);
  assert.equal(Math.round(b.dayExpiry.gexFlips[0].price - stored.dayExpiry.gexFlips[0].price), 268, 'the flip list moves with the flip');
  assert.deepEqual([b.dte, b.dayExpiry.dte, b.primaryExpiry.dte], [3, 1, 3]); assert.deepEqual([screen.dte, screen.dayExpiry.dte], [2, 0]);
  assert.equal(oiForBots({ ...stored, basis: 140 }, 'NAS100_USD').callWall, stored.callWall); assert.equal(oiForBots(null), null);
  const near = (x, cols) => oiMatrixExpiryLegs(x.rawOI, { basis: x.basis, cols }).map(l => [Math.round(l.strikes[0]), l.dte]);
  assert.deepEqual(near(stored, oiBotBasisCols(stored, 'NAS100_USD')), [[25239, 1], [25239, 3], [24971, 6]]);
  assert.deepEqual(near(b, oiBotBasisCols(b, 'NAS100_USD')), [[25239, 1], [25239, 3], [24971, 6]], 'the near book is the same from an entry already moved');
  assert.equal(oiBotBasisCols({ ...stored, basis: 140 }, 'NAS100_USD'), null);
});
test('without columns the matrix keeps one basis', () => {
  assert.deepEqual(oiMatrixExpiryLegs(nq.rawOI, { basis: 279.3 }).map(l => l.strikes[0]), [25250, 25250, 25250].map(k => k - 279.3));
});
test('archive rows: a new row applies its own correction, an old roll-week row is read again from its capture, others are left', async () => {
  const row = { spot: 26300, callWall: 26170.7, callWalls: [{ strike: 26170.7, oi: 9000 }], putWall: 25670.7, maxPain: 0, gexFlips: [], primaryDTE: 3, savedAtMs: at };
  const s = shiftedRow({ ...row, expiryShift: { d: 268, dte: 2, note: 'x' } });
  assert.deepEqual([s.callWall, s.callWalls[0].strike, s.maxPain, s.primaryDTE, s.rollNote], [26438.7, 26438.7, 0, 2, 'x']);
  const c = await captureRow(row, nq, 'NAS100_USD'); assert.ok(Math.abs(c.callWall - 26438.7) < 1); assert.equal(c.spot, 26010, 'the capture\'s own price, not the evening\'s');
  assert.equal(rollRisk('2026-12-16', 'NAS100_USD', 3), true); assert.equal(rollRisk('2026-11-10', 'NAS100_USD', 3), false); assert.equal(rollRisk('2026-11-10', 'BTC/USD', 3), false);
  const p = await placedRows({ '2026-11-10': row, '2026-12-16': row }, 'NAS100_USD', { readCap: async d => (d === '2026-12-16' ? nq : null) });
  assert.equal(p['2026-11-10'].callWall, row.callWall); assert.ok(p['2026-12-16'].callWall > 26400);
  const q = await placedRows({ '2026-12-16': row }, 'NAS100_USD', { readCap: async () => null }); assert.match(q['2026-12-16'].rollNote, /Roll week/); assert.equal(q['2026-12-16'].callWall, row.callWall);
});
