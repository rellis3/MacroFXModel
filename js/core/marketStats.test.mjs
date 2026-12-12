// js/core/marketStats.test.mjs: the core market-stats dataset (js/core/marketStats.js). Run: node js/core/marketStats.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as MS from './marketStats.js';
import { checkEnvelope } from './registry.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const table = JSON.parse(fs.readFileSync(path.join(root, MS.WEB_DIR, 'EURUSD.json'), 'utf8'));

// five weekdays of 5-minute and 30-minute bars from a seeded walk (Mon 7 Dec 2026 00:00 UTC = London midnight in winter)
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const t0 = Date.parse('2026-12-07T00:00:00Z') / 1000, b5 = [];
let px = 1.08;
for (let t = t0; t < t0 + 5 * 86400; t += 300) {
  const o = px, c = o * (1 + (rnd() - 0.5) * 0.0012); px = c;
  b5.push({ time: t, open: o, high: Math.max(o, c) * (1 + rnd() * 0.0003), low: Math.min(o, c) * (1 - rnd() * 0.0003), close: c });
}
const b30 = [];
for (let i = 0; i < b5.length; i += 6) { const g = b5.slice(i, i + 6); b30.push({ time: g[0].time, open: g[0].open, high: Math.max(...g.map(x => x.high)), low: Math.min(...g.map(x => x.low)), close: g.at(-1).close }); }

// Friday 11 Dec 10:05 London: Asia set, London hour set, yesterday's range in play
const now = Date.parse('2026-12-11T10:05:00Z'), cut = now / 1000;
const live5 = b5.filter(b => b.time + 300 <= cut), live30 = b30.filter(b => b.time + 1800 <= cut);
const e = MS.coreStore({ inst: 'EURUSD', cls: 'FX', table, bars5: live5, bars30: live30, now });
assert.deepEqual(checkEnvelope(e), []);
assert.equal(e.ok, true); assert.equal(e.stale, false); assert.equal(e.quality.status === 'fail', false);
const L = e.data.frames.L;
assert.equal(L.date, '2026-12-11'); assert.equal(L.isToday, true); assert.equal(L.tNext, 630);
const names = L.ranges.map(r => r.name);
assert.ok(names.includes('ASIA') && names.includes('PD') && names.includes('LON_IB'));
assert.ok(!names.includes('CASH_IB'), 'FX has no cash ranges');
for (const r of L.ranges) { assert.ok(!('E' in r), 'bars are not shipped'); if (r.RH != null) assert.ok(r.RH >= r.RL); }
const asia = L.ranges.find(r => r.name === 'ASIA');
assert.equal(asia.status, 'active'); assert.ok(['in', 'above', 'below'].includes(asia.pos));
if (asia.pos === 'in' && asia.state !== 'both') assert.ok(asia.odds.clock && asia.odds.clock.n > 0 && asia.odds.clock.a.rw != null, 'clock odds carry the random walk');
assert.ok(L.day && L.day.adrN > 0 && L.day.used > 0);
assert.ok(Array.isArray(e.data.lines) && e.data.lines.length > 0);
for (const l of e.data.lines) assert.match(l, /rw|random walk/, 'every line shows its random walk');

// the same state computed twice from the same input is identical (pure; no clock inside)
assert.deepEqual(MS.coreStore({ inst: 'EURUSD', cls: 'FX', table, bars5: live5, bars30: live30, now }).data, e.data);

// before the London hour: it is building; at 00:20 the Asia range is building and the line set is yesterday's range only
const early = MS.coreStore({ inst: 'EURUSD', cls: 'FX', table, bars5: b5.filter(b => b.time + 300 <= Date.parse('2026-12-11T00:20:00Z') / 1000), bars30: live30, now: Date.parse('2026-12-11T00:20:00Z') });
assert.equal(early.data.frames.L.ranges.find(r => r.name === 'ASIA').status, 'building');
assert.ok(early.data.frames.L.ranges.find(r => r.name === 'ASIA').odds.touchEither.n > 0);

// late bars on an open market: stale, with the reason
const late = MS.coreStore({ inst: 'EURUSD', cls: 'FX', table, bars5: live5.slice(0, -12), bars30: live30, now });
assert.equal(late.stale, true); assert.match(late.staleWhy, /minutes old/);

// no table: fail, withheld; no bars: not ok
const none = MS.coreStore({ inst: 'XYZ', cls: null, table: null, bars5: live5, bars30: live30, now });
assert.equal(none.ok, false); assert.equal(none.quality.status, 'fail'); assert.ok(none.data.withheld);
assert.equal(MS.coreStore({ inst: 'EURUSD', cls: 'FX', table, bars5: [], bars30: [], now, barsError: 'down' }).ok, false);

// names, clock labels
assert.equal(MS.instOf('NAS100'), 'NQ'); assert.equal(MS.instOf('XAUUSD'), 'GOLD'); assert.equal(MS.instOf('EURUSD'), 'EURUSD');
assert.equal(MS.tlab('U', 930), '09:30 NY'); assert.equal(MS.tlab('L', 630), '10:30');

// the tables' summary and the base table
const idx = MS.indexStore({ index: { n_templates: 1460, negative_count: 1247, edge_candidates: [{ inst: 'NQ' }], cal_end: '2026-12-09' }, tables: { EURUSD: table, BAD: null }, now });
assert.deepEqual(checkEnvelope(idx), []);
assert.equal(idx.data.markets.EURUSD.frames.L.last, table.frames.L.last); assert.equal(idx.data.markets.BAD, null); assert.equal(idx.quality.counts.fail, 1);
const base = MS.baseStore({ inst: 'EURUSD', table, frame: 'L', now });
assert.deepEqual(checkEnvelope(base), []); assert.ok(base.data.frames.L.rates['PD|touch_either|in']);
assert.equal(MS.baseStore({ inst: 'EURUSD', table, frame: 'U', now }).ok, false, 'FX has no US frame');
console.log('core market-stats: ok');

// the Ask agent's view and market names
assert.equal(MS.instFromAny('XAU_USD'), 'GOLD'); assert.equal(MS.instFromAny('nas100'), 'NQ'); assert.equal(MS.instFromAny('EUR_USD'), 'EURUSD'); assert.equal(MS.instFromAny('DE30_EUR'), 'DE30');
const av = MS.askView(e);
assert.equal(av.ok, true); assert.ok(av.frames['London day'].ranges.length > 0); assert.match(av.read, /random walk/);
assert.ok(JSON.stringify(av).length < 8000, 'small enough for the transcript');
assert.equal(MS.askView(none).ok, false);
console.log('core market-stats ask view: ok');
