// js/helixFactCheckRoutes.test.mjs: the FACT CHECK runner in js/helixMemoryRoutes.js (pre-air, post-air with the 22:10 score, feed health, calibration), with fakes for R2, the own routes and Yahoo/Cboe.
import test from 'node:test'; import assert from 'node:assert/strict';
import { mountHelixMemory, FACT_PRE_KEY, FACT_SUMMARY_KEY } from './helixMemoryRoutes.js';

function fakeApp() { const routes = {}; const reg = m => (path, ...h) => { routes[`${m} ${path}`] = h; }; return { routes, get: reg('GET'), post: reg('POST') }; }
async function call(app, key, { query = {} } = {}) {
  const h = app.routes[key]; assert.ok(h, `no route ${key}`);
  let out = null, status = 200; const res = { set() { return res; }, status(s) { status = s; return res; }, json(j) { out = j; return res; } };
  const [guard, handler] = h; let passed = false; await guard({ query, headers: {} }, res, () => { passed = true; }); if (passed) await handler({ query, headers: {} }, res);
  return { status, out };
}
const pts = a => a.map(([date, value]) => ({ date, value }));

function setup(nowIso = '2026-11-27T22:15:00Z') {
  const store = new Map(); let t = Date.parse(nowIso), yahooCalls = 0, selfCalls = 0;
  store.set('helix/days/2026-11-27.json', { date: '2026-11-27', runs: { morning: { plan: [], claims: [], facts: [{ kind: 'mkt_move', key: 'USDJPY', value: 0.94, date: '2026-11-27' }, { kind: 'vix', key: 'VIX', value: 26.36, date: '2026-11-25' }] } } });
  const feeds = {
    '/api/rates-board': { ok: true, tenors: [{ k: '10y', level: 4.85, asOf: '2026-11-25' }], slopes: [] },
    '/api/fredhistory?keys=vix': { vix: [{ date: '2026-11-25', value: 26.36 }] },
    '/api/credit-board': { ok: true, rows: [{ label: 'US high yield', oas: 310, asOf: '2026-11-26' }] },
  };
  const Y = { 'JPY=X': pts([['2026-11-26', 159.3], ['2026-11-27', 159.5]]), 'EURUSD=X': pts([['2026-11-26', 1.0969], ['2026-11-27', 1.0937]]), '^TNX': pts([['2026-11-25', 4.86]]) };
  const app = fakeApp();
  const api = mountHelixMemory(app, {
    ownerOnly: (q, s, n) => n(), now: () => t, log: { log() {}, warn() {} },
    r2GetJSON: async k => (store.has(k) ? JSON.parse(JSON.stringify(store.get(k))) : null), r2PutJSON: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); return true; },
    sessionStatus: async () => ({ session_date: new Date(t).toISOString().slice(0, 10), instruments: { GOLD: { oc: 1.9, hl: 2.4, forecast: { hl_median: 1.6, oc_median: 0.8 } } } }),
    selfJson: async p => { selfCalls++; if (p.startsWith('/api/drill-series')) return { ok: true, dates: ['2026-11-26', '2026-11-27'], series: { usdjpy: [159.3, 160.8], eurusd: [1.0969, 1.0935] } }; return feeds[p] ?? null; },
    yahooDaily: async tk => { yahooCalls++; return Y[tk] ?? []; }, cboeDaily: async () => pts([['2026-11-25', 26.4]]),
  });
  return { app, api, store, setNow: iso => { t = Date.parse(iso); }, yahooCalls: () => yahooCalls, selfCalls: () => selfCalls };
}

test('pre-air: the disputed list, cached 20 minutes, kept in R2 for the podcast, and feed health for /api/services', async () => {
  const S = setup('2026-11-27T08:00:00Z');
  const r = await call(S.app, 'GET /api/helix/factcheck/pre');
  assert.equal(r.out.ok, true);
  assert.deepEqual(r.out.disputed.map(d => `${d.kind}:${d.key}`), ['mkt_move:USDJPY', 'mkt_close:USDJPY']);
  assert.equal(r.out.S, undefined, 'the second-source series are not sent');
  assert.ok(S.store.get(FACT_PRE_KEY)?.disputed?.length === 2);
  const y = S.yahooCalls(); await call(S.app, 'GET /api/helix/factcheck/pre'); assert.equal(S.yahooCalls(), y, 'cached');
  const h = S.api.feedHealth(); assert.deepEqual(h.flagged, ['oanda-daily']);
  assert.equal(r.out.items.find(x => x.kind === 'us_yield').outcome, 'agrees');
  assert.equal(r.out.items.find(x => x.kind === 'hy_oas').outcome, 'single-source');
  assert.equal(r.out.items.find(x => x.kind === 'vix').outcome, 'agrees');
});

test('post-air: with the 22:10 score, the day record is checked once into helix/factcheck/<date>.json and the summary', async () => {
  const S = setup('2026-11-27T22:15:00Z');
  await S.api.tick(); await S.api.factTick();
  const fc = S.store.get('helix/factcheck/2026-11-27.json'); assert.ok(fc);
  assert.deepEqual(fc.spoken.map(x => `${x.kind}:${x.outcome}`), ['mkt_move:disagrees', 'vix:agrees']);
  assert.deepEqual(fc.disputedFeeds, ['oanda-daily']);
  assert.ok(S.store.get(FACT_SUMMARY_KEY).days['2026-11-27'].feeds['oanda-daily'].disagrees >= 1);
  const n = S.selfCalls(); await S.api.factTick(); assert.equal(S.selfCalls(), n, 'once a day');
  const g = await call(S.app, 'GET /api/helix/factcheck', { query: { date: '2026-11-27' } }); assert.equal(g.out.ok, true); assert.equal(g.out.counts.disagrees, 1);
  const c = await call(S.app, 'GET /api/helix/calibration'); assert.equal(c.out.ok, true); assert.ok(c.out.kinds.mover_big); assert.deepEqual(c.out.factcheck.feeds['oanda-daily'].days, 1);
  assert.equal((await call(S.app, 'GET /api/helix/factcheck', { query: { date: 'x' } })).status, 400);
});
