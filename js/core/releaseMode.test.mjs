// node js/core/releaseMode.test.mjs
import assert from 'node:assert/strict';
import * as R from './releaseMode.js';
import { loadBook } from './releaseBook.js';
const T = Date.UTC(2026, 0, 13, 13, 30), M = 60_000, ev = (event, country = 'US', ms = T, impact = 'High') => ({ event, country, ms, impact, estimate: '0.3%', prev: '0.2%' });
const E = [ev('Unemployment Claims'), ev('CPI m/m'), ev('Core CPI m/m'), ev('FOMC Member Williams Speaks'), ev('Minor', 'US', T, 'Low'), ev('GDP m/m', 'GB', T + 5 * 3600e3)], G = R.groupsOf(E);
assert.equal(G.length, 2); assert.deepEqual(G[0].events.map(e => e.event), ['Unemployment Claims', 'CPI m/m', 'Core CPI m/m']); assert.equal(G[1].events[0].ccy, 'GBP'); assert.deepEqual(R.groupsOf(null), []);
assert.equal(R.pickGroup(G, T - 9 * M).active, true); assert.equal(R.pickGroup(G, T - 11 * M).active, false); assert.equal(R.pickGroup(G, T + 59 * M).ms, T); assert.equal(R.pickGroup(G, T + 61 * M).ms, T + 5 * 3600e3); assert.equal(R.pickGroup(G, T + 5 * 3600e3 - 5 * M).active, true); assert.equal(R.pickGroup(G, T + 9 * 3600e3), null); assert.equal(R.pickGroup(G, T + 9 * 3600e3, T).ms, T);
const book = await loadBook(); assert.equal(R.leadOf(G[0], book).event, 'CPI m/m'); assert.equal(R.leadOf({ events: [ev('Unemployment Rate'), ev('Non-Farm Employment Change'), ev('Average Hourly Earnings m/m')].map(e => ({ ...e, ccy: 'USD' })) }, book).event, 'Non-Farm Employment Change');
// reactions: from the last finished minute BEFORE the print, each horizon only once it has passed
const m1 = Array.from({ length: 100 }, (_, i) => { const time = T / 1000 - 1800 + i * 60; return { time, close: time < T / 1000 ? 100 : 101 + (time - T / 1000) / 600 }; });
const hist = []; for (let d = 1; d <= 20; d++) for (let k = -3; k <= 14; k++) hist.push({ time: T / 1000 - d * 86400 + k * 300, close: 100 + (k >= 0 ? 0.1 * (k + 1) : 0) });
let r = R.reaction(m1, hist, T, T + 16 * M); assert.equal(r.p0, 100); assert.equal(r.m[1].pct, 1); assert.equal(r.m[1].usual, null); assert.ok(r.m[5].x > 5); assert.ok(r.m[15].pct > 2); assert.equal(r.m[60].pct, null, 'an hour that has not passed has no number'); assert.ok(r.m[60].usual > 1);
assert.equal(R.reaction([], hist, T, T + M), null); assert.equal(R.reaction(m1, hist.slice(0, 5), T, T + 16 * M).m[15].usual, null);
// the view before and after
const g = R.pickGroup(G, T - 5 * M), history = () => ({ rows: [{ ms: T - 30 * 864e5, date: '2025-12-14', actual: '0.3%', forecast: '0.3%', beat: 'inline', z: 0 }, { ms: T, date: 'x', actual: 'LEAK' }] });
let v = R.buildView({ group: g, book, history, now: T - 5 * M }); assert.equal(v.phase, 'pre'); assert.equal(v.lead.actual, null); assert.equal(v.others.length, 2); assert.equal(v.history.length, 1, 'today is not its own history'); assert.ok(v.size.x30 > 3); assert.equal(v.cases.length, 2); assert.match(v.caveat, /did not pay/);
const log = [{ ms: T, country: 'US', event: 'CPI m/m', actual: '0.5%', lagSec: 74, surprise: { ok: true, diffText: '+0.2%', direction: 'above', z: 2.1 } }, { ms: T, country: 'US', event: 'Core CPI m/m', actual: '9%', surprise: { ok: false, why: 'held back' } }];
v = R.buildView({ group: g, book, history, log, rx: { NQ: r, X: null }, now: T + 16 * M }); assert.equal(v.lead.actual, '0.5%'); assert.equal(v.lead.dir, 'above'); assert.equal(v.lead.lagSec, 74); assert.equal(v.others.find(o => o.event === 'Core CPI m/m').held, 'held back'); assert.deepEqual(v.reactions.map(x => x.key), ['NQ']);
assert.equal(R.buildView({ group: null, now: T }).none, true); assert.deepEqual(R.marketsFor('CAD'), ['USDCAD', 'GOLD', 'NQ', 'USDJPY']); assert.equal(R.marketsFor('USD').length, 5);
console.log('release mode: ok');
