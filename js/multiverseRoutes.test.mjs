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
await mv.idle(); await mv.tick(); await mv.idle();
const lib = store.get('multiverse/lib15/EURUSD.json');
assert.ok(lib && lib.source === 'oanda-m15-server' && lib.n >= 250, 'EURUSD library built');
assert.ok(lib.dates.every(d => d < '2026-12-10'), 'today is never in the library');
assert.equal(store.get('multiverse/lib15/index.json').insts.EURUSD.n, lib.n);

// 2. the cloud answers from it, point in time
r = await call('/api/multiverse/cloud', { inst: 'EURUSD', paths: '0' });
assert.equal(r.ok, true, r.error); assert.equal(r.library.source, 'oanda-m15-server'); assert.equal(r.library.used, lib.n);
assert.ok(r.bands.length > 0 && r.close.length === 5 && r.close[0] < r.close[4]);

// 3. a failing market is noted and skipped for six hours; the queue moves on to the next
assert.ok(store.get('multiverse/lib15/GBPUSD.json'), 'the queue moved past the failing market');
const before = fetched; await mv.tick(); await mv.idle(); assert.equal(fetched, before, 'nothing left to build, nothing fetched');
r = await call('/api/multiverse/status');
assert.deepEqual(Object.keys(r.libraries).sort(), ['EURUSD', 'GBPUSD']); assert.ok(r.runs.errors.some(e => e.where === 'build NOPE'));

// 4. a laptop library is never overwritten
store.set('multiverse/lib15/GBPUSD.json', { ...store.get('multiverse/lib15/GBPUSD.json'), source: 'm1:data/m1_bidask' });
const k = 'multiverse/lib15/GBPUSD.json', snap = JSON.stringify(store.get(k));
const fn = mountMultiverse({ get() {} }, { r2Get: async x => (store.has(x) ? structuredClone(store.get(x)) : null), r2Put: async (x, v) => store.set(x, v), getBars: async () => recent, now: () => NOW + 30 * 86400e3, log: { log() {} }, localDir: null, getHistory: async () => hist, buildInsts: ['GBPUSD'] });
await fn.tick(); await fn.idle();
assert.equal(JSON.stringify(store.get(k)), snap);

// 5. the book: open trades read from the swing book, legs on shared dates, stored at a checkpoint before the outcome
{
  const book = [{ status: 'open', asset: 'EURUSD', sym: 'EUR_USD', side: 'LONG', size: 1, entry: 1.1, stopPct: 0.5 },
    { status: 'open', asset: 'GBPUSD', sym: 'GBP_USD', side: 'SHORT', size: 0.5, entry: 1.1, stopPct: 0.8 },
    { status: 'closed', asset: 'USDJPY', side: 'LONG', size: 1, entry: 150, stopPct: 1 }];
  const at = Date.parse('2026-12-10T12:05:00Z'), routes2 = new Map();
  const mvb = mountMultiverse({ get: (p, h) => routes2.set(p, h) }, { r2Get: async x => (store.has(x) ? structuredClone(store.get(x)) : null), r2Put: async (x, v) => store.set(x, structuredClone(v)),
    getBars: async () => recent.concat(synth('2026-12-10T11:00:00Z', at, 5).map(b => ({ ...b, open: b.open * recent.at(-1).close / 1.1, high: b.high * recent.at(-1).close / 1.1, low: b.low * recent.at(-1).close / 1.1, close: b.close * recent.at(-1).close / 1.1 }))),
    now: () => at, log: { log() {} }, localDir: null, getHistory: async () => hist, buildInsts: ['EURUSD'], getBook: async () => book });
  const b = await new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(routes2.get('/api/multiverse/book')({ query: {} }, res)).catch(reject); });
  assert.equal(b.ok, true, b.error); assert.equal(b.covered, 2); assert.equal(b.total, 2, 'closed trades are not in the book');
  assert.ok(b.legs.every(l => l.pStop >= 0 && l.pStop <= 1) && b.pAnyStop >= Math.max(...b.legs.map(l => l.pStop)) - 1e-12);
  assert.ok(b.q[0] < b.q[4] && b.comovement > 0 && b.independent.q.length === 5);
  await mvb.tick();
  const snap = store.get('multiverse/booksnap/2026-12-10-48.json');
  assert.ok(snap && snap.legs.length === 2 && snap.cloud.fine.length === 99 && snap.clock.fine.length === 99, 'the 12:00 book snapshot is stored');
}

// 8. the chosen path: the cloud carries one line through the paths, leaned by the outlook at its tested rate; snapshots store it before the outcome
{
  const r5 = new Map(), st5 = new Map(store);
  const outlookBody = { data: { today: '2026-12-10', assets: { EURUSD: { asset: 'EURUSD', horizons: { h1: { view: 'LONG', prob: 0.56 }, h5: { view: 'LEAN SHORT', prob: 0.5 }, h20: { view: 'NEUTRAL', prob: 0.5 } } } } } };
  mountMultiverse({ get: (p, h) => r5.set(p, h) }, { r2Get: async x => (st5.has(x) ? structuredClone(st5.get(x)) : null), r2Put: async (x, v) => { st5.set(x, structuredClone(v)); return true; },
    getBars: async () => recent, now: () => NOW, log: { log() {} }, localDir: null, getOutlook: async date => (date === '2026-12-10' ? outlookBody : null) });
  const c = await new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(r5.get('/api/multiverse/cloud')({ query: { inst: 'EURUSD', paths: '40' } }, res)).catch(reject); });
  assert.equal(c.ok, true, c.error); assert.ok(c.chosen, 'the cloud carries the chosen line');
  assert.equal(c.chosen.pts.length, 88 - c.k); assert.equal(c.chosen.lean.source, 'macro-outlook');
  assert.ok(c.chosen.pUp > 0.5 && c.chosen.pUp < 0.56, 'a 56% 1-day long, over the rest of the day only, leans up less than 56%');
  assert.ok(Math.abs(c.chosen.pUpCloud - c.chosen.pUp) < 1e-6, 'the cloud is tilted to the lean');
  const off = await new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(r5.get('/api/multiverse/cloud')({ query: { inst: 'EURUSD', paths: '40', chosen: '0' } }, res)).catch(reject); });
  assert.equal(off.chosen, null, 'chosen=0 leaves it off');
}

// 8b. scoring the chosen line: a flat line scores exactly like the flat benchmark; the same quantiles as the cloud give no tilt skill
{
  const st6 = new Map(), qs = Array.from({ length: 99 }, (_, i) => (i - 49) / 25);
  st6.set('multiverse/snap/2026-12-09/EURUSD-48.json', { v: 'multiverse-1', inst: 'EURUSD', date: '2026-12-09', k: 48, price: 1.1, sigma: 0.004, cloud: { close: qs, range: qs.map(Math.abs) }, clock: { close: qs, range: qs.map(Math.abs) },
    chosen: { pUp: 0.55, theta: 0.1, z: new Array(40).fill(0), close: qs } });
  const mv6 = mountMultiverse({ get() {} }, { r2Get: async x => (st6.has(x) ? structuredClone(st6.get(x)) : null), r2Put: async (x, v) => { st6.set(x, structuredClone(v)); return true; },
    getBars: async () => recent, now: () => NOW, log: { log() {} }, localDir: null });
  await mv6.scoreDay('2026-12-09', ['EURUSD']);
  const sc = st6.get('multiverse/score/2026-12-09.json');
  assert.equal(sc.rows.length, 1); assert.ok(sc.rows[0].chosen, 'the chosen line is scored');
  assert.ok(Math.abs(sc.day.lineSkill) < 1e-12, 'a flat line is the benchmark'); assert.ok(Math.abs(sc.day.tiltSkill) < 1e-12, 'untilted quantiles, no tilt skill');
  assert.equal(sc.day.leanN, 1); assert.ok(sc.day.leanHit === 0 || sc.day.leanHit === 1);
  assert.ok(Number.isFinite(st6.get('multiverse/score/_summary.json').days[0].lineSkill));
}

// 6. the weekend: the last full session, replayed from 07:00
{
  const sat = Date.parse('2026-12-12T15:00:00Z'), r3 = new Map();
  mountMultiverse({ get: (p, h) => r3.set(p, h) }, { r2Get: async x => (store.has(x) ? structuredClone(store.get(x)) : null), r2Put: async () => true,
    getBars: async () => synth('2026-11-20T00:00:00Z', Date.parse('2026-12-11T22:00:00Z'), 11), now: () => sat, log: { log() {} }, localDir: null, buildInsts: [],
    getOutlook: async date => ({ data: { today: '2026-12-12', assets: { EURUSD: { horizons: { h1: { view: 'LONG', prob: 0.7 } } } } } }) });
  const w = await new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(r3.get('/api/multiverse/cloud')({ query: { inst: 'EURUSD', paths: '0' } }, res)).catch(reject); });
  assert.equal(w.ok, true, w.error); assert.equal(w.lastSession, true); assert.equal(w.date, '2026-12-11'); assert.equal(w.k, 28); assert.equal(w.closed, true);
  assert.equal(w.wd, 4, 'Friday weights, not Saturday');
  const w2 = await new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(r3.get('/api/multiverse/cloud')({ query: { inst: 'EURUSD', paths: '20' } }, res)).catch(reject); });
  assert.equal(w2.chosen.lean.source, null, "Saturday's outlook is never laid on Friday's replay"); assert.ok(Math.abs(w2.chosen.pUp - 0.5) < 1e-12);
}

// 7. the scorecard: real results beat dev results, missing ones are null, the forward record comes from R2
{
  const fs = await import('node:fs'), os = await import('node:os'), pth = await import('node:path');
  const dir = fs.mkdtempSync(pth.join(os.tmpdir(), 'mvsc-')), r4 = new Map();
  fs.writeFileSync(pth.join(dir, 'realism_dev.json'), JSON.stringify({ dev: true, gate: { pass: true } }));
  fs.writeFileSync(pth.join(dir, 'walkforward_dev.json'), JSON.stringify({ dev: true, coverage90_pooled: 0.5 }));
  fs.writeFileSync(pth.join(dir, 'walkforward.json'), JSON.stringify({ dev: false, coverage90_pooled: 0.9 }));
  const st = new Map([['multiverse/score/_summary.json', { ok: true, days: [{ date: '2026-12-11', skillRange: 0.02 }] }]]);
  mountMultiverse({ get: (p, h) => r4.set(p, h) }, { r2Get: async x => st.get(x) ?? null, r2Put: async () => true, getBars: async () => [], now: () => NOW, log: { log() {} }, localDir: null, resultsDir: dir });
  const sc = await new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(r4.get('/api/multiverse/scorecard')({ query: {} }, res)).catch(reject); });
  assert.equal(sc.ok, true); assert.equal(sc.realism.devFile, true); assert.equal(sc.walkforward.coverage90_pooled, 0.9, 'the real run wins');
  assert.equal(sc.oracle, null); assert.equal(sc.forward.days.length, 1); assert.equal(sc.need, 60);
  fs.rmSync(dir, { recursive: true, force: true });
}

// 9. at the weekend the book replays the last full session (main's weekend replay), rather than saying libraries are missing
{
  const sat = Date.parse('2026-12-12T12:00:00Z'), r3 = new Map();
  mountMultiverse({ get: (p, h) => r3.set(p, h) }, { r2Get: async x => (store.has(x) ? structuredClone(store.get(x)) : null), r2Put: async () => true, getBars: async () => hist,
    now: () => sat, log: { log() {} }, localDir: null, getHistory: async () => hist, buildInsts: [], getBook: async () => [{ status: 'open', asset: 'EURUSD', sym: 'EUR_USD', side: 'LONG', size: 1, entry: 1.1, stopPct: 0.5 }] });
  const w = await new Promise((resolve, reject) => { const res = { set() {}, status() { return res; }, json: resolve }; Promise.resolve(r3.get('/api/multiverse/book')({ query: {} }, res)).catch(reject); });
  assert.equal(w.ok, true, w.error); assert.ok(w.date < '2026-12-12', 'a weekday session, not Saturday'); assert.equal(w.covered, 1);
}

console.log('multiverse routes: ok');
