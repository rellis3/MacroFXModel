// node js/terminal/helixLiveRelease.test.mjs
import assert from 'node:assert/strict';
import { DESK_EVIDENCE, shownVerdict } from '../deskEvidence.js';
import * as R from './helixLiveRelease.js';
import { sceneHtml } from './helixLiveScenes.js';
const BANNED = /\b(buy|sell|long|short|should|must|target|will|likely|bullish|bearish|expect|opportunit(y|ies)|entry)\b/i;
for (const [id, v] of Object.entries(R.RECORD.ids)) assert.equal(shownVerdict(DESK_EVIDENCE.find(e => e.id === id)).word, v, id);
const T = Date.UTC(2026, 0, 13, 13, 30), M = 60_000, lead = { ccy: 'USD', event: 'CPI m/m', estimate: '0.3%', prev: '0.2%', actual: null };
const v = { ok: true, active: true, ms: T, lead, others: [{ ccy: 'USD', event: 'Core CPI m/m', estimate: '0.3%', prev: '0.3%', actual: null }], history: [{ date: '2025-12-10', actual: '0.2%', forecast: '0.3%', beat: 'below', z: -1.1 }], size: { key: 'NQ', x30: 3.77, n: 100 }, cases: [{ side: 'above', n: 35, up: 9, down: 26, text: 'After a print above forecast, the Nasdaq fell in the first 30 minutes 26 times out of 35.' }], lines: [], reactions: [], horizons: [1, 5, 15, 60], caveat: 'Measured from just before the number. In our tests, joining did not pay.' };
const st = (told, since) => ({ told, since }), out = { ...v, lead: { ...lead, actual: '0.5%', diff: '+0.2%', dir: 'above', z: 2.1, lagSec: 74 } };
// the running order
assert.equal(R.nextRelease(v, st(null, 0), T - 9 * M), null); assert.equal(R.nextRelease(v, st(null, 2), T - 9 * M), 'pre'); assert.equal(R.nextRelease(v, st(null, 0), T - M), 'pre'); assert.equal(R.nextRelease(v, st(null, 0), T + 1000), 'wait'); assert.equal(R.nextRelease(v, st(null, 0), T + 7 * M), null); assert.equal(R.nextRelease(v, st(null, 1), T + 7 * M), 'board', 'late: the moves are shown without the number');
assert.equal(R.nextRelease(out, st(null, 0), T + 70_000), 'num'); const k = R.relKey(out); assert.equal(R.nextRelease(out, st(k, 0), T + 3 * M), null); assert.equal(R.nextRelease(out, st(k, 1), T + 3 * M), 'board'); assert.equal(R.nextRelease(out, st(k, 1), T + 20 * M), null); assert.equal(R.nextRelease(out, st(k, 3), T + 20 * M), 'board'); assert.equal(R.nextRelease({ ...v, active: false }, st(null, 9), T), null);
assert.equal(R.holding(v, st(null, 0), T - 3 * M), false); assert.equal(R.holding(v, st(null, 0), T - M), true); assert.equal(R.holding(v, st(null, 0), T + 5 * M), true); assert.equal(R.holding(v, st(null, 0), T + 7 * M), false); assert.equal(R.holding(out, st(k, 0), T + 2 * M), false);
assert.equal(R.pollEvery([T], T - 60_000), 10_000); assert.equal(R.pollEvery([T], T - 11 * M), 30_000); assert.equal(R.pollEvery([T], T + 40 * M), 30_000); assert.equal(R.pollEvery([T], T + 5 * 36e5), 10 * M); assert.equal(R.pollEvery([], T), 10 * M);
assert.equal(R.clock(599_000), '9:59'); assert.equal(R.clock(6500), '0:07'); assert.equal(R.clock(-5), '0:00');
// every screen: whole, honest about lateness, description only
const rx = { ...out, reactions: [{ key: 'NQ', p0: 1, last: 1, now: -0.9, m: { 1: { pct: -0.4, usual: null, x: null }, 5: { pct: -0.8, usual: 0.1, x: 8 }, 15: { pct: null, usual: 0.2, x: null }, 60: { pct: null, usual: 0.3, x: null } } }, { key: 'EURUSD', p0: 1, last: 1, now: 0, m: { 1: { pct: 0.1 }, 5: { pct: 0.2, usual: 0.1, x: 2 }, 15: {}, 60: {} } }] };
for (const [x, kind, t] of [[v, 'pre', T - 5 * M], [{ ...v, active: false }, 'pre', T - 5 * 36e5], [v, 'wait', T + M], [out, 'num', T + 74_000], [rx, 'board', T + 6 * M], [v, 'board', T + 7 * M], [{ ...v, size: null, cases: [], history: [], lead: { ...lead, estimate: null, prev: null } }, 'pre', T - M]]) {
  const i = R.relItem(x, kind, t), txt = `${i.kicker} ${i.headline} ${i.sub} ${i.say} ${i.record ?? ''}`, h = sceneHtml(i); assert.ok(!/undefined|NaN|null/.test(txt), txt); assert.ok(!BANNED.test(txt), txt); assert.ok(h.length > 120, kind); assert.ok(!/undefined|NaN|>null/.test(h), h.slice(0, 300)); }
assert.match(R.relItem(rx, 'board', T + 6 * M).headline, /Nasdaq −0\.80% 5 minutes after CPI m\/m, 8\.0× its usual/); assert.match(R.relItem(out, 'num', T).sub, /read 74 seconds after/); assert.match(R.relItem(v, 'board', T + 7 * M).sub, /has not reached our feeds/); assert.match(R.relItem(rx, 'board', T).record, /did not pay/);
assert.equal(R.relItem(null, 'pre', T), null); assert.ok(!sceneHtml(R.relItem({ ...v, lead: { ...lead, event: '<img>' } }, 'pre', T)).includes('<img'));
console.log('helix live release: ok');
