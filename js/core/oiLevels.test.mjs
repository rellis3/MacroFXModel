// js/core/oiLevels.test.mjs: the one list of option levels. Run: node js/core/oiLevels.test.mjs
import assert from 'node:assert/strict';
import { levelListOf } from './oiLevels.js';

const inst = { spot: 3609, dte: 28, primaryExpiry: { code: 'OGG7' }, callWall: 3787.2, putWall: 3587.2, maxPain: 3817.2, gammaFlip: 3620.4, gexFlip: 3643.4,
  callWalls: [{ strike: 3787.2, tier: 1, oi: 900 }], putWalls: [{ strike: 3587.2, tier: 1, oi: 800 }],
  dayExpiry: { dte: 0, maxPain: 3602, callWalls: [{ strike: 3612, tier: 1, oi: 90 }], putWalls: [{ strike: 3587.2, tier: 1, oi: 70 }] } };
const L = levelListOf(inst, { gamma: { state: 'short', switchPrice: 3633.6 }, futOf: p => p + 12.801 });
// the headline four come first, one of each, each with its book
assert.deepEqual(L.slice(0, 4).map(l => [l.kind, l.book, l.headline]), [['gamma_switch', 'whole', true], ['call_wall', 'main', true], ['put_wall', 'main', true], ['max_pain', 'main', true]]);
assert.equal(L.filter(l => l.headline).length, 4);
// the exchange strike is a round number; a flip has no strike
assert.equal(L[1].strike, 3800); assert.equal(L[1].code, 'OGG7'); assert.equal(L[1].oi, 900); assert.equal(L[0].strike, null);
// today's expiry is told from the main one even at one price, and nothing is listed twice
assert.ok(L.some(l => l.kind === 'put_wall' && l.book === 'day' && l.dte === 0 && l.price === 3587.2)); assert.ok(L.some(l => l.kind === 'max_pain' && l.book === 'day' && l.price === 3602));
assert.equal(new Set(L.map(l => `${l.kind}|${l.book}|${l.price}`)).size, L.length);
// no gamma read: no sign change; nothing in: nothing out
assert.ok(!levelListOf(inst, { gamma: { state: null, switchPrice: 1 } }).some(l => l.kind === 'gamma_switch')); assert.deepEqual(levelListOf(null), []);
// 2026-12-30: the largest gamma strike is the row with the most net gamma within 10% of the price, not the first row 10% away
{ const g = levelListOf({ ...inst, gexProfile: [{ strike: 3260, netGex: 1 }, { strike: 3490, netGex: -9 }, { strike: 3700, netGex: 4 }, { strike: 4200, netGex: 50 }] }, { gamma: null }).filter(l => l.kind === 'hvl'); assert.deepEqual(g.map(l => l.price), [3490]); }
console.log('ok js/core/oiLevels.test.mjs');
