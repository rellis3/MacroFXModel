// node js/helixLiveRecorder.test.mjs: the day's log on fake feeds: complete, once each, saved, reloaded after a restart, scored an hour later.
import assert from 'node:assert/strict';
import { createRecorder, dayKey, londonMidnight } from './helixLiveRecorder.js';
const T0 = Date.UTC(2026, 11, 23, 9, 0), M = 60_000, kv = new Map(); let t = T0, puts = 0;
const m = nowU => ({ last: 100 + nowU, open: 100, nowU, chgPct: nowU, touched: [], u: 1, path: [] }), sc = (last, z) => ({ last, vwap: 100, z, adr: 4, used: 0.5, levels: [], ema: null, rank: { z: { more: 0, n: 17 }, rng: null } });
const F = { snap: { ok: true, open: true, date: '2026-12-23', markets: { EURUSD: m(0.2), GBPUSD: m(0.1), AUDUSD: m(0) }, reactions: [{ ccy: 'EUR', event: 'IFO', ms: T0 - 30 * M, actual: '89', estimate: '88' }], ccy: [], tape: { label: 'mixed' } }, wire: [{ id: 'a', ms: T0 - 90 * M, title: 'Old story', tier: 1, touches: ['USD'] }, { id: 'c', ms: T0 - 95 * M, title: 'Tier three', tier: 3, touches: [] }], scan: { ok: true, markets: { EURUSD: sc(100, 0.2) } } };
const deps = { market: async () => F.snap, news: async () => F.wire, scan: async () => F.scan, bars: () => Array.from({ length: 60 }, (_, i) => ({ time: T0 / 1000 - 1200 + i * 300, close: 100 + i })), usual: () => 6, oi: async () => null, stocks: async () => { throw new Error('down'); }, get: async k => kv.get(k) ?? null, put: async (k, v) => { puts++; kv.set(k, v); }, now: () => t };
const R = createRecorder(deps); assert.equal(R.view().ok, false);
await R.tick(); let v = R.view(); assert.deepEqual(v.items.map(i => i.headline).sort(), ['EUR IFO', 'Old story'], 'what was already published is on the timeline at its own time; tier three is not'); assert.ok(v.items.every(i => i.earlier)); assert.equal(v.from, londonMidnight('2026-12-23'));
const r1 = v.rev; t += M; F.snap = { ...F.snap, markets: { EURUSD: m(-1.6), GBPUSD: m(-1.2), AUDUSD: m(-1.1) } }; F.scan = { ok: true, markets: { EURUSD: sc(95, -2.4) } }; F.wire = [{ id: 'b', ms: t, title: 'New story', tier: 1, touches: ['USD'] }, ...F.wire];
await R.tick(); v = R.view(r1, '2026-12-23'); assert.equal(v.all, false); assert.deepEqual(v.items.map(i => i.kind).sort(), ['cross', 'cross', 'news', 'story', 'stretch']); const eu = v.items.find(i => i.inst === 'EURUSD'); assert.ok(eu.inStory && eu.also.length === 1 && /furthest from VWAP/.test(eu.unusual)); assert.match(v.items.find(i => i.kind === 'story').headline, /dollar is strengthening: 3/);
const n = R.view().items.length; t += M; await R.tick(); assert.equal(R.view().items.length, n, 'nothing new, nothing added'); assert.equal(R.view(R.view().rev, '2026-12-23').items.length, 0);
t += 70 * M; const out = await R.tick(); assert.ok(out.scored >= 4); const e2 = R.view().items.find(i => i.inst === 'EURUSD'); assert.equal(e2.o.cont, -1); assert.equal(e2.o.sz, 2); assert.ok(R.view().score.some(s => s.kind === 'cross' && s.n === 2 && s.thin)); assert.equal((await R.tick()).scored, 0, 'scored once');
assert.ok(kv.has(dayKey('2026-12-23')) && kv.has('helix_live_score_v1')); assert.ok(puts <= 4);
// a restart picks the day up and does not repeat it
const R2 = createRecorder(deps); await R2.tick(); assert.equal(R2.view().items.length, R.view().items.length); assert.equal(R2.view().score[0].n, R.view().score[0].n);
// a failed read of the record stops the pass and writes nothing
const R3 = createRecorder({ ...deps, get: async () => { throw new Error('kv down'); } }), p0 = puts; await assert.rejects(R3.tick()); assert.equal(puts, p0); await R3.tick().catch(() => {}); assert.equal(R3.view().ok, false);
// a new day starts empty and the old one is kept
t = T0 + 24 * 3600e3; F.snap = { ...F.snap, date: '2026-12-24', reactions: [] }; F.wire = []; await R.tick(); assert.equal(R.view().date, '2026-12-24'); assert.equal(R.view().items.length, 0); assert.ok(R.view(5, '2026-12-23').all); assert.ok(JSON.parse(kv.get(dayKey('2026-12-23'))).items.length >= n);
assert.equal(londonMidnight('2026-07-01'), Date.UTC(2026, 5, 30, 23));
console.log('helix live recorder: ok');
