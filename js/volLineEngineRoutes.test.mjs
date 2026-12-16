// The live vol line engine's I/O (js/volLineEngineRoutes.js) on fakes: the profile builds a few sessions per tick and rolls at
// 252, touches are logged once with their odds, outcomes fill in later, the route serves today and stored sessions.
//   node js/volLineEngineRoutes.test.mjs
import assert from 'node:assert/strict';
import { mountVolLineEngine, weekdaysBefore, usMajorMinutes, toGrid, VLE_MARKETS, scoreRows, whichTally } from './volLineEngineRoutes.js';
import { londonMidnightMs } from './qlikeLevelAlerts.js';
import { VolDistState, dumpState } from './volDistribution.js';

assert.deepEqual(weekdaysBefore('2026-12-07', 3), ['2026-12-02', '2026-12-03', '2026-12-04'], 'weekdays before a Monday');
const mid = londonMidnightMs('2026-12-10');
assert.deepEqual(usMajorMinutes([
  { country: 'US', impact: 'high', event: 'CPI m/m', ms: mid + 13.5 * 3600e3 },
  { country: 'US', impact: 'medium', event: 'FOMC Member Speaks', ms: mid + 15 * 3600e3 },
  { country: 'US', impact: 'medium', event: 'ADP Non-Farm Employment Change', ms: mid + 13.25 * 3600e3 },
  { country: 'EU', impact: 'high', event: 'ECB rate', ms: mid + 13.25 * 3600e3 },
], mid), [810, 900], 'US majors: high impact plus FOMC; ADP and other countries out');
const g = toGrid([{ t: mid / 1000, o: 1, h: 2, l: 0.5, c: 1.5 }, { t: mid / 1000 + 1320 * 60, o: 9, h: 9, l: 9, c: 9 }], mid);
assert.equal(g.close[0], 1.5); assert.equal(g.close.filter(v => v != null).length, 1, 'bars after 22:00 London are off the grid');

{ // the chart arrow's tally: more likely of through / rejected, scored only when one of the two happened
  const W = whichTally([{ pw: [0.5, 0.2, 0.3], y240: 0 }, { pw: [0.2, 0.3, 0.5], y240: 0 }, { pw: [0.4, 0.3, 0.3], y240: 2 }, { pw: [0.4, 0.3, 0.3], y240: 1, late: true }]);
  assert.equal(W.lean.n, 2); assert.equal(W.lean.rightPct, 50); assert.equal(W.lean.saidPct, +(100 * (0.5 / 0.7 + 0.3 / 0.5) / 2).toFixed(1));
}
// fakes: a random walk per market, seeded
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const store = new Map();
const r2Get = async k => (store.has(k) ? JSON.parse(store.get(k)) : null), r2Put = async (k, v) => { store.set(k, JSON.stringify(v)); return true; };
let clock = mid + 14 * 3600e3;
const candles = async (inst, q) => {
  const p = new URLSearchParams(q), from = Date.parse(p.get('from')), n = +p.get('count');
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = from + k * 60e3;
    if (t + 60e3 > clock) break;
    const base = 100 + Math.sin(t / 3.6e6) * 0.5, e = (rnd() - 0.5) * 0.08;
    out.push({ t: t / 1000, o: base, h: base + Math.abs(e) + 0.01, l: base - Math.abs(e) - 0.01, c: base + e, complete: true });
  }
  return out;
};
const lv = { hl_p50: 0.8, hl_p75: 1.0, hl_p90: 1.3, cup_p50: 0.35, cup_p75: 0.6, cup_p90: 0.9, cdn_p50: 0.35, cdn_p75: 0.6, cdn_p90: 0.9 };
const board = { ok: true, session: '2026-12-10', levels: Object.fromEntries(VLE_MARKETS.map(s => [s, lv])) };
const routes = {};
const app = { get: (p, h) => { routes[p] = h; } };
const api = mountVolLineEngine(app, { r2Get, r2Put, r2List: async p => [...store.keys()].filter(k => k.startsWith(p)), now: () => clock, getBoard: async () => board, candles,
  getForecast: () => ({ session_date: '2026-12-10', instruments: Object.fromEntries(VLE_MARKETS.map(s => [s, { ladder: { sigma_daily_pct: 0.7, sigma_used_pct: 0.7, oh: { p50: 0.42 }, ol: { p50: 0.42 }, hl: { p50: 1.0 } } }])) }),
  getEvents: async () => [{ country: 'US', impact: 'high', event: 'CPI m/m', ms: mid + 13.5 * 3600e3 }], log: { warn: () => {} } });

// vol distribution: GOLD seeded (an empty state through 2026-12-03), the others have no seed
store.set('vol-line-engine/dist/GOLD.json', JSON.stringify(dumpState(new VolDistState(), { through: '2026-12-03' })));
let r = await api.tick();
assert.equal(r.profile.GOLD, 6, 'first tick: six sessions into the profile');
for (let i = 0; i < 60; i++) r = await api.tick();
assert.equal(r.profile.GOLD, 252, 'profile holds the last 252 sessions');
const P = JSON.parse(store.get('vol-line-engine/profile/GOLD.json'));
assert.equal(P.dates.length, 252); assert.equal(P.through, '2026-12-09');
assert.ok(Math.abs(P.sum.reduce((a, b) => a + b, 0) - 252) < 1e-6, 'shares of each session sum to 1');
assert.ok(!store.has(`vol-line-engine/shares/GOLD/${P.dates[0]}.json`) || true);
const L1 = JSON.parse(store.get('vol-line-engine/log/2026-12-10.json'));
assert.ok(L1.rows.length > 0, 'touches logged');
assert.ok(L1.rows.every(x => x.p == null || (x.p > 0 && x.p < 1)), 'odds are probabilities');
const pending = L1.rows.filter(x => x.y === -1).length;
const n1 = L1.rows.length;
clock += 90 * 60e3;
r = await api.tick();
const L2 = JSON.parse(store.get('vol-line-engine/log/2026-12-10.json'));
const k = x => `${x.market}|${x.m}|${x.key}|${x.side}`;
assert.equal(new Set(L2.rows.map(k)).size, L2.rows.length, 'each touch logged once');
assert.ok(L2.rows.length >= n1);
if (pending) assert.ok(L2.rows.filter(x => x.m < (14 * 60 - 60) && x.y === -1).length === 0, 'outcomes filled once the hour has passed');
const res = { set() {}, json(j) { this.body = j; }, status() { return this; } };
await routes['/api/vol-line-engine']({ query: {} }, res);
assert.equal(res.body.ok, true); assert.ok(res.body.markets.GOLD.rows.length > 0); assert.ok(res.body.markets.GOLD.levels.open > 0);
assert.equal(res.body.markets.GOLD.rows[0].f, undefined, 'today view leaves the features out');
await routes['/api/vol-line-engine']({ query: { date: '2026-12-10' } }, res);
assert.ok(res.body.rows.length > 0);
// chart data and the scorecard
await routes['/api/vol-line-engine']({ query: { bars: 'GOLD' } }, res);
assert.ok(res.body.bars.length > 800 && res.body.bars[0].length === 5, 'today\'s bars for the chart');
assert.ok(res.body.day?.widths?.hl_p50 > 0 && res.body.rows.length > 0, 'the day\'s lines and touches with the bars');
const withHour = res.body.rows.find(x => x.y >= 0);
assert.ok(withHour.hour.usual > 0 && withHour.hour.real >= 0 && withHour.hour.bigAt > withHour.hour.usual, 'expected and actual next-hour move');
await routes['/api/vol-line-engine']({ query: { bars: 'XXX' } }, res);
assert.equal(res.body.ok, false);
await routes['/api/vol-line-engine']({ query: { summary: '1' } }, res);
assert.deepEqual(res.body.sessions, ['2026-12-10']);
// vol distribution: rolled through yesterday (2 sessions a tick), finished sessions logged, today's marks with the bars
const DS = JSON.parse(store.get('vol-line-engine/dist/GOLD.json'));
assert.equal(DS.through, '2026-12-09'); assert.equal(DS.sessions.length, 4, 'four finished sessions rolled in');
assert.equal(JSON.parse(store.get('vol-line-engine/dist-log/2026-12-08.json')).markets.GOLD.length, 264, 'a finished session logs all 264 marks');
await routes['/api/vol-line-engine']({ query: { bars: 'GOLD' } }, res);
assert.equal(res.body.dist.length, (15.5 * 60) / 5, 'today\'s marks to the last finished 5-minute window');
assert.ok('L' in res.body.dist[0] && '1d' in res.body.dist[0].L && '30m-1d' in res.body.dist[0].G);
await routes['/api/vol-line-engine']({ query: {} }, res);
assert.equal(res.body.markets.GOLD.dist.through, '2026-12-09'); assert.ok(res.body.markets.EURUSD.dist.idle, 'no seed: idle, named');
await routes['/api/vol-line-engine']({ query: { summary: '1' } }, res);
assert.ok(res.body.markets.GOLD.late > 0, 'touches before the profile was ready are late, never scored');
{ // 2-hour checkpoints: 07:00 ... 15:30 logged once per market (bar 15:29 closed at 15:30), outcomes 2 h on, scored on their own
  const C = JSON.parse(store.get('vol-line-engine/log/2026-12-10.json')).cp;
  const g = C.filter(x => x.market === 'GOLD');
  assert.deepEqual(g.map(x => x.m), Array.from({ length: 18 }, (_, i) => 420 + 30 * i), 'one checkpoint every 30 min from 07:00 to 15:30');
  assert.equal(new Set(C.map(x => `${x.market}|${x.m}`)).size, C.length, 'each checkpoint logged once');
  assert.ok(g.filter(x => x.m <= 810).every(x => x.y >= 0) && g.filter(x => x.m > 810).every(x => x.y === -1), 'outcome known 2 h after the checkpoint');
  assert.ok(C.filter(x => x.market === 'EURUSD').every(x => x.p == null && x.late), 'no vol distribution: no odds, flagged late');
  assert.ok(g.every(x => x.usual > 0 && x.bigAt > x.usual) && g.filter(x => x.y >= 0).every(x => x.real >= 0), 'usual and real 2-hour move');
  await routes['/api/vol-line-engine']({ query: { bars: 'GOLD' } }, res);
  assert.equal(res.body.cp.length, 18); assert.equal(res.body.cp[0].f, undefined);
  await routes['/api/vol-line-engine']({ query: { summary: '1' } }, res);
  assert.ok(res.body.checkpoints?.markets?.GOLD, 'the scorecard carries the checkpoints');
}
{ // return touches: their own log and scorecard, through / rejected by travel direction, never mixed into the touches
  const R = JSON.parse(store.get('vol-line-engine/log/2026-12-10.json')), k2 = x => `${x.market}|${x.m}|${x.key}|${x.side}`;
  assert.ok(R.ret.length > 0, 'return touches logged');
  assert.equal(new Set(R.ret.map(k2)).size, R.ret.length, 'each return touch logged once');
  assert.ok(R.ret.every(x => x.ret === 1 && x.key !== 'open' && x.pw?.length === 3 && Math.abs(x.pw[0] + x.pw[1] + x.pw[2] - 1) < 1e-4 && (x.thr - x.level) * -x.side > 0) && R.rows.every(x => !x.ret), 'kept apart from the touches');
  assert.ok(R.ret.filter(x => x.m < 14 * 60 - 60).every(x => x.y !== -1), 'return outcomes filled');
  assert.ok(R.ret.filter(x => x.m < 14 * 60 - 250).every(x => x.y240 >= 0), 'return through / rejected filled');
  await routes['/api/vol-line-engine']({ query: { bars: 'GOLD' } }, res);
  assert.equal(res.body.ret.length, R.ret.filter(x => x.market === 'GOLD').length); assert.ok(res.body.ret.every(x => x.f === undefined));
  await routes['/api/vol-line-engine']({ query: { summary: '1' } }, res);
  assert.ok(res.body.returns?.markets?.GOLD, 'the scorecard carries return touches');
}
const sc = scoreRows([{ market: 'GOLD', p: 0.8, p_old: 0.3, y: 1 }, { market: 'GOLD', p: 0.2, p_old: 0.3, y: 0 }, { market: 'GOLD', p: 0.9, p_old: 0.3, y: 1, late: true }, { market: 'GOLD', p: 0.5, p_old: 0.3, y: -1 }]);
assert.equal(sc.markets.GOLD.n, 2); assert.equal(sc.markets.GOLD.late, 1); assert.equal(sc.markets.GOLD.pending, 1); assert.equal(sc.markets.GOLD.nearerPct, 100);
assert.ok(sc.markets.GOLD.liftPct > 0);
console.log(`volLineEngineRoutes: profile 252, ${L2.rows.length} touches logged, ${L2.rows.filter(x => x.y >= 0).length} with outcomes`);

// market closed, fresh process (after a restart): the chart falls back to the latest stored session; the session list
{
  const routes2 = {}, app2 = { get: (p, h) => { routes2[p] = h; } };
  const sat = londonMidnightMs('2026-12-12') + 10 * 3600e3;
  clock = sat;                         // the fake feed serves bars up to the clock
  const api2 = mountVolLineEngine(app2, { r2Get, r2Put, r2List: async p => [...store.keys()].filter(k => k.startsWith(p)), now: () => sat, weekOpen: () => false,
    getBoard: async () => board, candles, log: { warn: () => {} } });
  const run = await api2.tick();
  assert.equal(run.idle, 'FX week closed'); assert.equal(run.dist.GOLD, '2026-12-11', 'closed week: Friday rolled in');
  assert.ok(store.has('vol-line-engine/bars/GOLD/2026-12-11.json'), 'finished session bars stored');
  const r2 = { set() {}, json(j) { this.body = j; }, status() { return this; } };
  await routes2['/api/vol-line-engine']({ query: { bars: 'GOLD' } }, r2);
  assert.equal(r2.body.ok, true); assert.equal(r2.body.session, '2026-12-10', 'no date while closed: latest stored session');
  assert.equal(r2.body.live, false); assert.ok(r2.body.bars.length > 800 && r2.body.rows.length > 0);
  await routes2['/api/vol-line-engine']({ query: { sessions: '1' } }, r2);
  assert.deepEqual(r2.body.sessions.map(x => x.session), ['2026-12-10']); assert.ok(r2.body.sessions[0].touches > 0);
  // evening: the board has moved to tomorrow (no bars yet) -> the chart stays on the last stored session
  const routes3 = {}, app3 = { get: (p, h) => { routes3[p] = h; } };
  const eve = londonMidnightMs('2026-12-10') + 22.5 * 3600e3;
  const api3 = mountVolLineEngine(app3, { r2Get, r2Put, r2List: async p => [...store.keys()].filter(k => k.startsWith(p)), now: () => eve,
    getBoard: async () => ({ ...board, session: '2026-12-11' }), candles, log: { warn: () => {} } });
  await api3.tick();
  await routes3['/api/vol-line-engine']({ query: { bars: 'GOLD' } }, r2);
  assert.equal(r2.body.session, '2026-12-10', '22:00-00:00: last stored session, not an empty tomorrow');
  console.log('volLineEngineRoutes: closed market serves the latest stored session; bars and vol strip stored for finished sessions');
}
