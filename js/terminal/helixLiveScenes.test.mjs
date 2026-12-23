// node js/terminal/helixLiveScenes.test.mjs: each screen draws from a real-shaped item, escapes what it is given, and never prints a hole.
import assert from 'node:assert/strict';
import * as S from './helixLiveScenes.js';
const X = '<img src=x>', row = { inst: 'NQ', kind: 'pdh', label: X, price: 101, dist: 0.02, with: [X] };
const D = { now: { tiles: [{ seg: 'fx', label: X, big: X, small: X, dir: 1 }] }, board: { title: X, rows: [{ key: 'GOLD', label: X, last: 3600.5, chg: -2.5, pct: -0.07, path: [1, 2, 3] }, { key: 'NQ', label: 'NQ', last: 1, chg: null, pct: 0, path: [] }] }, levels: { rows: [row, { ...row, kind: 'turn', tests: 4, with: [] }], last: { NQ: 100 } }, vwap: { rows: [{ label: X, z: 2.4 }, { label: 'a', z: -9 }] }, strength: { rows: [{ ccy: X, score: 1 }, { ccy: 'JPY', score: -0.4 }] },
  oi: { inst: 'NQ', live: 100, pcRatio: null, maxPain: 98, savedAt: '2026-12-23T07:00:00Z', rows: [{ type: 'call_wall', label: X, price: 104, tier: 'strong' }, { type: 'put_wall', label: 'put wall', price: 96 }] }, stocks: { rows: [{ sym: X, name: X, pct: 3, last: 1, news: [{ title: X }] }, { sym: 'B', name: 'B', pct: -1, last: 2 }], up: 1, n: 2, open: false }, sectors: { rows: [{ name: X, pct: 1 }, { name: 'b', pct: -2 }], open: true }, news: { rows: [{ t: '09:00', title: X, source: X, tier: 1, keys: [X] }] }, score: { rows: [{ kind: 'near', label: X, n: 40, days: 14, bigger: 61, cont: null, thin: false }, { kind: 'x', label: 'y', n: 2, days: 1, bigger: 50, cont: 50, thin: true }] }, calendar: { events: [{ at: '13:30', who: X, name: X, inMin: 30 }], earnings: [{ name: X, date: 'd', when: 'w' }] } };
assert.deepEqual(Object.keys(D).sort(), [...S.SCENE_IDS].sort());
for (const [scene, data] of Object.entries(D)) { const h = S.sceneHtml({ scene, data }); assert.ok(h.length > 80, scene); assert.ok(!h.includes('<img'), `${scene} escapes`); assert.ok(!/undefined|NaN|>null/.test(h), scene); }
assert.match(S.sceneHtml({ scene: 'oi', data: D.oi }), /price now/); assert.equal(S.sceneHtml({ scene: 'chart' }), ''); assert.equal(S.sceneHtml(null), '');
assert.equal(S.barsToChart([], {}), null); assert.equal(S.barsToChart([1, 2, 3].map(t => ({ time: t, open: 1, high: 1, low: 1, close: 1 })), null).bars.length, 3);
// the painter runs on a stub canvas, with and without VWAP
const calls = []; const g = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 40 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : (...a) => { calls.push([k, ...a]); }), set: (t, k, v) => { t[k] = v; return true; } });
const bars = Array.from({ length: 30 }, (_, i) => [i * 300, 1 + i / 100, 1.02 + i / 100, 0.99 + i / 100, 1.01 + i / 100, 1 + i / 200]);
S.drawChart(g, 900, 400, { bars, emaSeries: [[0, 1, 1.01], [900, 1.02, 1.01]], sigma: 0.05, open: 1 }, [{ label: 'prior day high', price: 1.2, fam: 'level' }, { label: 'call wall', price: 1.21, fam: 'oi' }], { tc: () => '1,2,3', time: () => '09:00' });
assert.ok(calls.some(c => c[0] === 'fillText' && /VWAP/.test(c[1]))); assert.ok(calls.every(c => c.slice(1).every(v => typeof v !== 'number' || Number.isFinite(v))), 'no NaN reaches the canvas');
assert.doesNotThrow(() => S.drawChart(g, 300, 200, null, [], { tc: () => '', time: () => '' }));
const vh = S.sceneHtml({ scene: 'vwap', data: { rows: [2, 1.5, 1, 0.5, 0.2, 0.1, -0.3, -2.4].map((z, i) => ({ label: `m${i}`, z })) } }); assert.equal((vh.match(/ min"/g) ?? []).length, 2); assert.ok(!/min"[^>]*><b>m7/.test(vh), 'the most stretched market is never left out');
console.log('helix live scenes: ok');
