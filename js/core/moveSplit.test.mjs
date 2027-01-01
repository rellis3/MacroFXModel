// node --test js/core/moveSplit.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { linksFor, splitDay, splitSay, inputsOf, driversOf, coreStore, EARNED } from './moveSplit.js';
import { FX } from './stateHorizon.js';
import { sizedSay } from '../terminal/pairStoryCore.js';
// a made-up world: every pair is 1 x the dollar plus noise of its own; the yen also follows US yields
const days = []; for (let t = Date.parse('2026-08-03'); days.length < 100; t += 864e5) if (![0, 6].includes(new Date(t).getUTCDay())) days.push(new Date(t).toISOString().slice(0, 10));
let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - .5; }, prices = {}, lv = {}; let y = 4; const y2 = [];
for (const k of [...FX, 'SPX500', 'WTI', 'COPPER', 'DE30']) { prices[k] = []; lv[k] = 100; }
for (const date of days) { const usd = rnd() * .01, dy = rnd() * .1, sh = rnd() * .02; y += dy; y2.push({ date, value: y });
  for (const p of FX) lv[p] *= Math.exp((p.startsWith('USD') ? 1 : -1) * usd + (p === 'USDJPY' ? dy * .05 : 0) + rnd() * .001); lv.SPX500 *= Math.exp(sh); lv.DE30 *= Math.exp(sh * .8 + rnd() * .002); lv.WTI *= Math.exp(rnd() * .03); lv.COPPER *= Math.exp(rnd() * .02);
  for (const k of Object.keys(lv)) prices[k].push({ date, value: lv[k] }); }
const NEXT = '2026-12-31', live = { date: NEXT, markets: Object.fromEntries([...FX.map(p => [p, { chgPct: p.startsWith('USD') ? .5 : -.5 }]), ['SPX500', { chgPct: 1 }], ['DE30', { chgPct: .8 }], ['WTI', { chgPct: 0 }], ['COPPER', { chgPct: 0 }]]) };

test('a planted link is found, the parts and the rest add up to the move, and nothing of the day itself is used for the links', () => {
  const I = inputsOf(prices, y2), L = linksFor('EURUSD', I, NEXT), S = splitDay('EURUSD', L, k => (k === 'US2Y' ? 0 : Math.log(1 + live.markets[k].chgPct / 100)));
  assert.ok(L.fit > .9); assert.equal(S.parts[0].k, 'dollar'); assert.ok(S.parts[0].v < -.4 && S.parts[0].v > -.6, `dollar ${S.parts[0].v}`); assert.ok(Math.abs(S.parts.reduce((a, p) => a + p.v, 0) + S.rest - S.total) < 1e-9);
  const early = linksFor('EURUSD', I, days[80]); assert.ok(early.to < days[80]);
});
test('a link that runs the wrong way is left out, not told backwards', () => {
  const flip = inputsOf({ ...prices, DE30: prices.SPX500.map((p, i) => ({ date: p.date, value: 1e4 / p.value * (1 + (i % 2) * .001) })) }, y2), L = linksFor('DE30', flip, NEXT, driversOf('DE30').filter(d => d !== 'shares')); assert.deepEqual(L.b, [0]);
});
test('a market is never its own driver, and only markets that passed are split', () => {
  assert.ok(!driversOf('WTI').includes('oil') && !driversOf('SPX500').includes('shares') && !driversOf('NQ').includes('shares'));
  for (const [id, use] of Object.entries(EARNED)) assert.ok(use.every(d => driversOf(id).includes(d)), id); assert.ok(!('GOLD' in EARNED) && !('WTI' in EARNED) && !('SPX500' in EARNED));
});
test('the words: sized, the rest said plainly, a quiet day says nothing, a missing driver is named', () => {
  const S = (total, units, parts, rest, missing = []) => ({ total, units, parts, rest, missing });
  assert.equal(splitSay(S(-.54, -2, [{ k: 'dollar', v: -.43 }], -.11)), 'Of the 0.54% fall, about 0.43% went with the dollar in general. The other 0.11% is not explained by its usual links.');
  assert.match(splitSay(S(.5, 1.5, [{ k: 'dollar', v: .3 }, { k: 'yields', v: .18 }], .02)), /about 0\.30% went with the dollar in general and 0\.18% with US yields\. That is nearly all of it\./);
  assert.match(splitSay(S(.3, 1.2, [{ k: 'dollar', v: .6 }], -.3)), /^Its usual links point to a bigger rise: about 0\.60% from the dollar in general\. It rose 0\.30% less than that\./);
  assert.match(splitSay(S(.4, 1.2, [{ k: 'dollar', v: -.2 }], .6)), /^Nothing that usually moves it accounts for this 0\.40% rise\. The dollar in general usually would have pulled it the other way, by about 0\.20%\./);
  assert.match(splitSay(S(.5, 1.5, [{ k: 'dollar', v: .3 }], .2, ['yields'])), /No figure is held today for US yields/); assert.equal(splitSay(S(.1, .3, [{ k: 'dollar', v: .1 }], 0)), '');
});
test('the dataset: rows for the eight markets, no row without live prices, and the page drops a split of another day', () => {
  const e = coreStore({ prices, y2, live, bonds: { today: { ZT: { bp: 5 } } } }, Date.parse('2026-12-31T20:00:00Z')); assert.equal(e.ok, true); assert.deepEqual(Object.keys(e.data.rows).sort(), Object.keys(EARNED).sort()); assert.ok(e.data.rows.USDJPY.parts.some(p => p.k === 'yields'));
  assert.equal(coreStore({ prices, y2, live: null, bonds: null }).ok, false); assert.deepEqual(coreStore({ prices, y2, live, bonds: { last: { day: '2026-12-30', today: { ZT: { bp: 5 } } } } }).data.rows.USDJPY.missing, ['yields']);
  assert.ok(sizedSay({ split: e, live }, 'EURUSD').startsWith('Of the')); assert.equal(sizedSay({ split: e, live: { date: '2027-01-04' } }, 'EURUSD'), ''); assert.equal(sizedSay({ split: e, live }, 'GOLD'), '');
});
