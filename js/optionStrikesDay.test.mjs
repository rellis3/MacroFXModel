// node js/optionStrikesDay.test.mjs
import assert from 'node:assert/strict';
import { strikesDay, gamma76, expiryMs } from './optionStrikesDay.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const D = '2026-12-22', und = (f = 'ESH7', p = 7300) => ({ 20261222: { fut: f, px: p }, 20261223: { fut: f, px: p } });
const row = (id, vol, oi, iv, g) => [id, 1, 1.2, vol, oi, iv, g, 1, 0];
const C = 'ES261222C07300000', P = 'ES261222P07260000', L = 'ES261223C07300000';
const S = [
  { t: `${D}T14:00:00Z`, spot: 7300, und: und(), rows: [row(C, 100, 0, 0.1, 0.004), row(L, 5, 10, 0.1, 0.002)] },
  { t: `${D}T14:15:00Z`, spot: 7290, und: und('ESH7', 7290), rows: [row(C, 60, 50, 0.1, 0.005), row(P, 40, 20, 0.12, 0)] },
  { t: `${D}T14:30:00Z`, spot: 7280, und: und('ESH7', 7280), rows: [row(C, 130, 50, 0.1, 0.003), row(P, 45, 20, 0.12, 0.004)] },
  { t: `${D}T21:15:00Z`, spot: 7310, und: und(), rows: [row(C, 999, 50, 0.1, 0.009)] },
];
const d = strikesDay(S, { root: 'ES', date: D }), c = d.contracts.find(x => x.cp === 'C'), p = d.contracts.find(x => x.cp === 'P');
ok(new Date(expiryMs('ES', D)).toISOString() === `${D}T21:00:00.000Z` && new Date(expiryMs('GC', D)).toISOString() === `${D}T18:30:00.000Z`, 'expiry cuts: index 16:00 New York, gold 13:30');
ok(new Date(expiryMs('ES', '2026-10-28')).toISOString() === '2026-10-28T20:00:00.000Z', 'the cut follows New York clock changes');
ok(d.t.length === 3, 'a snapshot after the cut is not used');
ok(JSON.stringify(c.n) === '[150,150,180]', 'open interest is the day figure throughout; a fall in volume (a missing class) is never new trading later');
ok(p.from === 1 && p.n[0] === null && p.g[0] === null, 'nothing before a contract was first recorded');
const want = gamma76(7290, 7260, (expiryMs('ES', D) - Date.parse(S[1].t)) / (365 * 864e5), 0.12) * 7290 ** 2 * 0.01 * 50;
ok(Math.abs(p.g[1] / want - 1) < 1e-3, 'a missing gamma comes from the last implied vol');
ok(Math.abs(c.g[0] - 0.004 * 7300 ** 2 * 0.01 * 50) < 60, 'dollar gamma of one contract for a 1% move');
const l = strikesDay(S, { root: 'ES', date: D, book: 'later' });
ok(l.contracts.length === 1 && l.expiry === '2026-12-23' && l.t.length === 4, 'the later book leaves out today');
const roll = [{ ...S[0], und: { 20261222: { fut: 'ESZ6', px: 7240 }, 20261223: { fut: 'ESZ6', px: 7240 }, 20261224: { fut: 'ESH7', px: 7300 } }, rows: [row(L, 5, 10, 0.1, 0.002), row('ES261224C07300000', 5, 10, 0.1, 0.002)] }];
const r = strikesDay(roll, { root: 'ES', date: D, book: 'later' });
ok(r.expiries.length === 1 && r.fut === 'ESZ6' && r.px[0] === 7240, 'expiries on another contract month are left out');
const E = [{ t: `${D}T14:00:00Z`, spot: 1.074, und: und('6EH7', 1.074), rows: [row('EUR261222C00001072', 5, 5, 0.07, 30), row('EUR261223C00001072', 5, 10, 0.07, 30), row('EUR261223P00001078', 5, 10, 0.07, 0)] }];
const e = strikesDay(E, { root: 'EUR', date: D, book: 'later' });
ok(JSON.stringify(e.contracts.map(x => x.K)) === '[1.0725,1.0775]' && e.contracts.every(x => x.g[0] > 0), 'euro strikes are on their true grid');
ok(Math.abs(e.contracts[0].g[0] - 30 * 1.074 ** 2 * 0.01 * 125000) < 1, 'euro dollar gamma of one contract');
ok(strikesDay(E, { root: 'EUR', date: D }) === null && strikesDay([], { root: 'ES', date: D }) === null, "the euro's same-day options and an empty day give nothing");
console.log(`optionStrikesDay: ${n} checks OK`);
