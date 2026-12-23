// node js/terminal/helixLiveProducer.test.mjs
import assert from 'node:assert/strict';
import * as P from './helixLiveProducer.js';
const T = Date.UTC(2026, 11, 23, 13, 31), M = 60_000;
const ev = (inst, up, kind = 'through', at = T, pri = 60) => { const id = `${kind}|${inst}|${at}`; return { e: { id, kind, inst, at, data: kind === 'cross' || kind === 'stretch' ? { side: up ? 'above' : 'below' } : { dir: up ? 'above' : 'below' } }, item: { id, kind, at, pri, focus: inst, kicker: kind.toUpperCase(), headline: `${inst} ${kind}`, sub: '', say: 'x.' } }; };
// unusual: same clock, earlier days
assert.match(P.unusual({ z: 2.2, rank: { z: { more: 0, n: 18 }, rng: { more: 9, n: 18 } } }).text, /furthest from VWAP by this time of day in 18 trading days/);
assert.deepEqual(P.unusual({ z: 1.4, rank: { z: { more: 2, n: 18 }, rng: { more: 9, n: 18 } } }), { text: 'Further from VWAP by now on only 2 of the last 18 trading days', rare: 1 });
assert.equal(P.unusual({ z: 0.2, rank: { z: { more: 0, n: 18 }, rng: null } }), null); assert.equal(P.unusual({ z: 1, rank: { z: { more: 9, n: 18 }, rng: { more: 9, n: 18 } } }), null); assert.equal(P.unusual(null), null);
// a dollar move: the third pair makes the story, the fourth joins it quietly
let r = P.produce([{ e: { kind: 'release', ccy: 'USD', at: T - 2 * M }, item: { id: 'rel', kind: 'release', at: T - 2 * M, pri: 100, kicker: 'DATA', headline: 'USD CPI m/m' } }], P.freshState(), T - 2 * M);
r = P.produce([ev('EURUSD', false), ev('GBPUSD', false)], r.state, T); assert.deepEqual(r.items.map(i => i.kind), ['through', 'through'], 'two is not a story'); assert.ok(r.items.every(i => !i.inStory));
r = P.produce([ev('USDJPY', true, 'cross', T + 3 * M)], r.state, T + 3 * M); const s = r.items.find(i => i.kind === 'story');
assert.equal(s.headline, 'The dollar is strengthening: 3 markets at once'); assert.equal(s.members[0].inst, 'EURUSD'); assert.match(s.sub, /2 min after: USD CPI m\/m/); assert.ok(!/because|caused|due to|drove/i.test(s.say + s.sub)); assert.equal(r.items.find(i => i.inst === 'USDJPY').inStory, true);
const q = P.produce([ev('USDCAD', true, 'stretch', T + 6 * M)], r.state, T + 6 * M); assert.equal(q.updates.length, 1); assert.equal(q.updates[0].id, s.id); assert.equal(q.updates[0].members.length, 4); assert.ok(!q.items.some(i => i.kind === 'story'));
assert.equal(P.produce([ev('USDCAD', true, 'line', T + 7 * M)], q.state, T + 7 * M).updates.length, 0, 'a market already in the story does not grow it');
// opposite ways, or spread out in time, is no story
assert.ok(!P.produce([ev('EURUSD', false), ev('GBPUSD', true), ev('USDJPY', true)], P.freshState(), T).items.some(i => i.kind === 'story'));
let z = P.freshState(); for (const [k, i] of [['EURUSD', 0], ['GBPUSD', 20], ['AUDUSD', 40]]) { const o = P.produce([ev(k, false, 'through', T + i * M)], z, T + i * M); z = o.state; assert.ok(!o.items.some(x => x.kind === 'story')); }
assert.match(P.produce([ev('NQ', false), ev('US30', false), ev('SPX500', false)], P.freshState(), T).items[0].headline, /^Stock indices are falling: 3 markets/); assert.match(P.produce([ev('WTI', true), ev('BRENT', true)], P.freshState(), T).items[0].headline, /^Crude oil is rising/);
// one market, three events in a pass: one item, the others named; rarity lifts it
const one = P.produce([ev('GOLD', true, 'line', T, 60), ev('GOLD', true, 'cross', T, 80)], P.freshState(), T, { scan: { markets: { GOLD: { z: 3, rank: { z: { more: 0, n: 17 } } } } } }).items; assert.equal(one.length, 1); assert.equal(one[0].kind, 'cross'); assert.deepEqual(one[0].also, ['line']); assert.equal(one[0].pri, 88);
// the hour after
const bars = Array.from({ length: 40 }, (_, i) => ({ time: T / 1000 - 1800 + i * 300 - ((T / 1000) % 300), close: 100 + i })), it = { at: T, kind: 'through', inst: 'NQ', dir: 1 };
assert.equal(P.outcomeOf(it, bars, 6, T + 30 * M), null); assert.deepEqual(P.outcomeOf(it, bars, 6, T + 66 * M), { sz: 2, cont: 1 }); assert.equal(P.outcomeOf({ ...it, dir: -1 }, bars, 6, T + 66 * M).cont, -1); assert.equal(P.outcomeOf({ ...it, dir: 0 }, bars, 6, T + 66 * M).cont, null); assert.equal(P.outcomeOf(it, bars.slice(0, 5), 6, T + 66 * M), null, 'no price, no score'); assert.equal(P.outcomeOf(it, bars, null, T + 66 * M), null);
const rows = Array.from({ length: 40 }, (_, i) => ({ t: T - i * 864e5 / 3, k: 'near', i: 'NQ', s: i % 4 ? 1.5 : 0.5, c: i % 2 ? 1 : -1, ...(i < 3 ? { r: 2 } : {}) })), ty = P.tally(rows);
assert.equal(ty[0].bigger, 75); assert.equal(ty[0].cont, 50); assert.equal(ty[0].thin, false); assert.equal(ty.find(x => x.kind === 'rare').thin, true); assert.match(P.recordLine(ty, 'near'), /75%.*50%.*40 alerts, 14 days/); assert.equal(P.recordLine(ty, 'rare'), null); assert.deepEqual(P.tally(null), []);
// the timeline
const span = { from: T, to: T + 100 * M, width: 1000 }, c = P.clusters([{ at: T + M, pri: 10, kind: 'near', fam: 'level' }, { at: T + 1.5 * M, pri: 90, kind: 'news' }, { at: T + 50 * M, pri: 5, kind: 'line' }, { at: T - M, pri: 1 }], span);
assert.equal(c.length, 2); assert.equal(c[0].items.length, 2); assert.equal(c[0].fam, 'news'); assert.equal(c[0].items[0].pri, 90); const a = P.activity([{ at: T, pri: 60 }], span); assert.equal(a.length, 7); assert.ok(a.every(v => v >= 0 && v <= 1));
console.log('helix live producer: ok');
