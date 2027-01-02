// node --test js/marketBoardsStress.test.mjs: the world-stress tiles print the number that set their colour, and credit is named by what tripped it
// (2026-12-22: credit went amber on a 1-year percentile while its text showed a 20-day change that was tightening; the basis went amber on a currency
// its text did not show). js/marketBoards.js creditBoard, basisBoard, worldStress.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creditBoard, basisBoard, worldStress, xccyBasis, ordinal } from './marketBoards.js';

const days = (k, f, start = Date.parse('2026-01-01')) => Array.from({ length: k }, (_, i) => ({ date: new Date(start + i * 864e5).toISOString().slice(0, 10), value: f(i) }));

test('credit: high against its year while TIGHTENING is "wide vs 1 year", never "widening"; the key readers switch on is unchanged', () => {
  // a calm year near 3.0, a jump to 3.9 forty days ago, easing back to 3.6: the 1-year percentile is high, the 20-day change is negative
  const hy = days(300, i => (i < 260 ? 3 + (i % 5) * 0.01 : i < 280 ? 3.9 : 3.9 - (i - 279) * 0.015));
  const b = creditBoard({ BAMLH0A0HYM2: hy }), r = b.rows.find(x => x.id === 'BAMLH0A0HYM2');
  assert.ok(r.chg20d < 0 && r.pctile1y >= 75 && r.oas < 450, JSON.stringify(r));
  assert.equal(b.state, 'widening', 'the machine key is unchanged (readers switch on it)');
  assert.equal(b.stateName, 'wide vs 1 year');
  assert.match(b.stateWhy, /percentile of the past year/); assert.match(b.stateWhy, new RegExp(`${r.oas}bp`));
  const t = worldStress({ credit: b }).tiles.find(x => x.id === 'credit');
  assert.equal(t.level, 'watch');
  // 2026-12-29: level and direction in one phrase (js/creditWords.js), the same words as the Credit section
  assert.match(t.detail, new RegExp(`^wide, narrowing: HY ${r.oas}bp, ${ordinal(r.pctile1y)} percentile of 1 year \\(${r.chg20d} in 20d\\)$`), 'the tile prints the percentile that set the colour, beside the 20-day change');
});
test('ordinals: a percentile on screen read "93th"', () => { assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 93, 99, 100].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '93rd', '99th', '100th']); });
test('credit: a 20-day rise is "widening" and the tile says so with the move', () => {
  const b = creditBoard({ BAMLH0A0HYM2: days(300, i => (i < 280 ? 3 + ((i * 7) % 100) * 0.01 : 3.5 + (i - 279) * 0.02)) }), r = b.rows.find(x => x.id === 'BAMLH0A0HYM2');
  assert.ok(r.chg20d >= 30 && r.chg20d < 75, JSON.stringify(r));
  assert.equal(b.state, 'widening'); assert.equal(b.stateName, 'widening');
  assert.match(worldStress({ credit: b }).tiles[0].detail, /^wide, widening: HY \d+bp, \d+(st|nd|rd|th) percentile of 1 year \(\+\d+ in 20d\)$/);
  // normal: the plain line, no state word
  const n = creditBoard({ BAMLH0A0HYM2: days(300, i => 3 + ((i * 7) % 100) * 0.01) });
  assert.equal(n.stateName, n.state);
  if (n.state === 'normal') assert.match(worldStress({ credit: n }).tiles[0].detail, /^HY \d+bp \(/);
});
test('credit: the stress level prints too, on the level alone and on a fast rise (the other branches never reached it)', () => {
  const slow = creditBoard({ BAMLH0A0HYM2: days(300, i => 7 + ((i * 7) % 100) * 0.01 + (i > 290 ? 0.6 : 0)) }), fast = creditBoard({ BAMLH0A0HYM2: days(300, i => (i < 280 ? 5 : 5 + (i - 279) * 0.1)) });
  for (const b of [slow, fast]) { const x = worldStress({ credit: b }).tiles[0]; assert.equal(b.state, 'stress'); assert.equal(x.level, 'stress'); assert.match(x.detail, /HY \d+bp/); assert.doesNotMatch(x.detail, /undefined|NaN/); }
});
test('basis: the state is set by the most negative of the four, and the tile prints that currency when it is not EUR or JPY', () => {
  const leg = (bp, fxb = 360) => { const S = 1.1, t = 60, ru = 3.9, rf = 2.0; // solve F for a target basis
    const F = S * (1 + (ru / 100) * t / 360) / (1 + ((bp / 100 + rf) / 100) * t / fxb); return { F, S, t, contract: '2027-03' }; };
  const rates = { USD: 3.9, EUR: 2.0, GBP: 2.0, JPY: 2.0, CHF: 2.0 };
  const pull = { asOf: 'x', legs: { EUR: leg(-8), JPY: leg(-12), GBP: leg(-41, 365), CHF: leg(-5) } };
  assert.ok(Math.abs(xccyBasis(pull.legs.GBP.F, 1.1, 60, 3.9, 2.0, 365) + 41) < 0.01);
  const b = basisBoard(pull, rates);
  assert.equal(b.state, 'dollars dear'); assert.equal(b.worstCcy, 'GBP'); assert.equal(b.worst, -41); assert.match(b.stateWhy, /most negative basis is GBP -41bp/); assert.match(b.note, /rate moves the market expects/); assert.equal(b.stateSays, 'beyond -30bp');
  const t = worldStress({ basis: b }).tiles[0];
  assert.equal(t.level, 'watch'); assert.equal(t.detail, /* 2026-12-30: the one beyond the line leads, so the line is not read over all three */ 'GBP -41bp, beyond -30bp (sets the colour); EUR -8bp, JPY -12bp');
  // when the shown currency is the one that set it, it is marked, not repeated
  const j = basisBoard({ asOf: 'x', legs: { EUR: leg(-8), JPY: leg(-35), GBP: leg(-10, 365), CHF: leg(-5) } }, rates);
  assert.equal(worldStress({ basis: j }).tiles[0].detail, 'JPY -35bp, beyond -30bp (sets the colour); EUR -8bp');
  // green: the two as before, nothing marked
  const ok = basisBoard({ asOf: 'x', legs: { EUR: leg(-8), JPY: leg(-12) } }, rates);
  assert.equal(worldStress({ basis: ok }).tiles[0].detail, 'EUR -8bp, JPY -12bp');
});
test('dollar funding reads the Credit page: tight overnight cash or the standing repo in use is amber, with both figures; test-sized use is not', () => {
  const plumb = (tap, text, thr = 'tight') => ({ flags: [], items: [], plumbing: { steps: [{ id: 'through', state: thr, asOf: '2026-12-30', text: "Overnight borrowing (SOFR) less the rate the Fed pays banks (IORB): +5bp on 30 Dec (year-end). Last 10 sessions." }, { id: 'tap', state: tap, asOf: '2026-12-31', text }] } });
  const t = worldStress({ funding: plumb('used on calendar dates', 'Standing Repo Facility: $20bn on 31 Dec. Largest in the last 20 sessions $20bn on 31 Dec (year-end).') }).tiles[0];
  assert.equal(t.level, 'watch'); assert.match(t.detail, /overnight cash tight \(\+5bp/); assert.match(t.detail, /\$20bn drawn from the Fed's standing repo, year-end/); assert.equal(t.asOf, '2026-12-30');
  const calm = worldStress({ funding: plumb('unused', 'Standing Repo Facility: $0.01bn on 31 Dec.', 'flowing') }).tiles[0];
  assert.equal(calm.level, 'ok'); assert.ok(!/standing repo|quiet/.test(calm.detail));
});
