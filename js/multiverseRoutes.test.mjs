// js/multiverseRoutes.test.mjs: the Multiverse routes build their own library from bar history when none is uploaded,
// never overwrite a laptop library, and then answer the cloud. No network: an in-memory R2 and synthetic 15-minute bars.
// Run: node js/multiverseRoutes.test.mjs
import assert from 'node:assert/strict';
import { mountMultiverse } from './multiverseRoutes.js';

const NOW = Date.parse('2026-12-10T11:01:00Z');                      // Thursday, 44 slots done in London (GMT)
function synth(fromIso, toMs, seed = 7) {
  let x = seed, p = 1.1; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648) - 0.5;
  const out = [];
  for (let t = Date.parse(fromIso) / 1000; t * 1000 + 900e3 <= toMs; t += 900) {
    const wd = new Date(t * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue;
    const o = p; p *= Math.exp(rnd() * 8e-4);
    out.push({ time: t, open: o, high: Math.max(o, p) * 1.0001, low: Math.min(o, p) * 0.9999, close: p });
  }
  return out;
}
const hist = synth('2025-09-01T00:00:00Z', Date.parse('2026-12-10T00:00:00Z'));
const recent = hist.filter(b => b.time * 1000 > NOW - 20 * 86400e3).concat(synth('2026-12-10T00:00:00Z', NOW, 3).map(b => ({ ...b, open: b.open * hist.at(-1).close / 1.1, high: b.high * hist.at(-1).close / 1.1, low: b.low * hist.at(-1).close / 1.1, close: b.close * hist.at(-1).close / 1.1 })));

const store = new Map(), routes = new Map();
const app = { get: (p, h) => routes.set(p, h) };
const call = (p, query = {}) => new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(routes.get(p)({ query }, res)).catch(reject); });
let fetched = 0;
const mv = mountMultiverse(app, {
  r2Get: async k => (store.has(k) ? structuredClone(store.get(k)) : null), r2Put: async (k, v) => { store.set(k, structuredClone(v)); return true; },
  getBars: async () => recent, now: () => NOW, log: { log() {} }, localDir: null,
  getHistory: async inst => { fetched++; if (inst === 'NOPE') throw new Error('no such market'); return hist; }, buildInsts: ['EURUSD', 'NOPE', 'GBPUSD'],
});

// 1. before any library: the cloud says it is building; the tick builds the first market in the list
let r = await call('/api/multiverse/cloud', { inst: 'EURUSD' });
assert.equal(r.ok, false); assert.match(r.error, /building/);
await mv.tick();
const lib = store.get('multiverse/lib15/EURUSD.json');
assert.ok(lib && lib.source === 'oanda-m15-server' && lib.n >= 250, 'EURUSD library built');
assert.ok(lib.dates.every(d => d < '2026-12-10'), 'today is never in the library');
assert.equal(store.get('multiverse/lib15/index.json').insts.EURUSD.n, lib.n);

// 2. the cloud answers from it, point in time
r = await call('/api/multiverse/cloud', { inst: 'EURUSD', paths: '0' });
assert.equal(r.ok, true, r.error); assert.equal(r.library.source, 'oanda-m15-server'); assert.equal(r.library.used, lib.n);
assert.ok(r.bands.length > 0 && r.close.length === 5 && r.close[0] < r.close[4]);

// 3. a failing market is noted and skipped for six hours; the tick moves on to the next
await mv.tick(); await mv.tick();
assert.ok(store.get('multiverse/lib15/GBPUSD.json'), 'the tick moved past the failing market');
const before = fetched; await mv.tick(); assert.equal(fetched, before, 'nothing left to build, nothing fetched');
r = await call('/api/multiverse/status');
assert.deepEqual(Object.keys(r.libraries).sort(), ['EURUSD', 'GBPUSD']); assert.ok(r.runs.errors.some(e => e.where === 'build NOPE'));

// 4. a laptop library is never overwritten
store.set('multiverse/lib15/GBPUSD.json', { ...store.get('multiverse/lib15/GBPUSD.json'), source: 'm1:data/m1_bidask' });
const k = 'multiverse/lib15/GBPUSD.json', snap = JSON.stringify(store.get(k));
const fn = mountMultiverse({ get() {} }, { r2Get: async x => (store.has(x) ? structuredClone(store.get(x)) : null), r2Put: async (x, v) => store.set(x, v), getBars: async () => recent, now: () => NOW + 30 * 86400e3, log: { log() {} }, localDir: null, getHistory: async () => hist, buildInsts: ['GBPUSD'] });
await fn.tick();
assert.equal(JSON.stringify(store.get(k)), snap);

console.log('multiverse routes: ok');
