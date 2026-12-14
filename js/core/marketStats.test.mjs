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

// ── forward record (prereg market-stats-pd-break-forward) ──
{
  // simTrade: honest = a stop on the entry bar counts, the target only from the next bar; a bar with both is a loss (optimistic: the reverse)
  const bar = (h, l, c = (h + l) / 2) => ({ open: c, high: h, low: l, close: c });
  assert.deepEqual(MS.simTrade([bar(101, 99)], 0, 1, 100, 101, 99.5), { honest: -1, opt: 2, code: -1 }, 'entry bar touching both');
  assert.equal(MS.simTrade([bar(100.2, 99.9), bar(101.1, 100)], 0, 1, 100, 101, 99.5).honest, 2, 'target on the next bar wins 2R');
  assert.equal(MS.simTrade([bar(100.2, 99.9), bar(100.3, 100.1, 100.25)], 0, 1, 100, 101, 99.5).honest, 0.5, 'held to the close: R at the last close');
  assert.equal(MS.simTrade([bar(100.2, 99.9)], 0, -1, 100, 99, 100.5).code, 0);

  // two London days for the DE30 whole-day rule: yesterday 100-101, today opens 100.5 and breaks up at 10:00, then runs to 101.6
  const t0 = Date.parse('2026-12-17T00:00:00Z') / 1000, bars = [];
  for (let m = 0; m < 1320; m++) { const p = 100.5 + 0.5 * Math.sin(m / 50); bars.push({ time: t0 + m * 60, open: p, high: Math.min(101, p + 0.01), low: Math.max(100, p - 0.01), close: p }); }
  const t1 = t0 + 86400;
  for (let m = 0; m < 1320; m++) { const p = m < 600 ? 100.5 + 0.2 * Math.sin(m / 40) : Math.min(101.6, 100.95 + (m - 600) * 0.01); bars.push({ time: t1 + m * 60, open: p, high: p + 0.005, low: p - 0.005, close: p, spreadPct: 0.002 }); }
  const rule = MS.FORWARD.rules.find(r => r.id === 'DE30|PD|BREAK_t0.5_s0.5');
  const r = MS.forwardSession(bars, rule, '2026-12-18');
  assert.equal(r.status, 'trade'); assert.equal(r.side, 'LONG'); assert.equal(r.pos, 'in'); assert.equal(r.prevDate, '2026-12-17');
  assert.ok(Math.abs(r.RH - 101) < 1e-9 && Math.abs(r.RL - 100) < 1e-9);
  assert.equal(r.code, 1); assert.equal(r.rHonest, 1); assert.ok(r.netR < 1 && r.netR > 0.95, 'costs come off');
  assert.ok(r.liveCostR > 0);
  assert.equal(MS.forwardSession(bars, rule, '2026-12-17').status, 'no-prev-session');
  assert.equal(MS.forwardSession(bars, rule, '2026-12-19').status, 'no-session');
  // a day opening above yesterday's high is no trade
  const gap = bars.map(b => (b.time >= t1 ? { ...b, open: b.open + 5, high: b.high + 5, low: b.low + 5, close: b.close + 5 } : b));
  assert.equal(MS.forwardSession(gap, rule, '2026-12-18').status, 'opened-above');

  // merge replaces by date and rule; summary and envelope
  const merged = MS.mergeForward([{ ...r, netR: 9 }], [r, { ...r, date: '2026-12-21' }]);
  assert.equal(merged.length, 2); assert.equal(merged[0].netR, r.netR);
  const sum = MS.forwardSummary(merged);
  assert.equal(sum.standing.verdict, 'UNDERPOWERED'); assert.equal(sum.primary.trades, 0, 'a secondary rule is not in the primary pool');
  assert.equal(sum.rules.find(x => x.rule === rule.id).trades, 2);
  const fe = MS.forwardStore(merged, { now: Date.parse('2026-12-22T09:00:00Z') });
  assert.deepEqual(checkEnvelope(fe), []);
  // before the start date nothing counts
  assert.equal(MS.forwardSummary([{ ...r, date: '2026-12-11' }]).rules.find(x => x.rule === rule.id).trades, 0);
  console.log('core market-stats forward: ok');
}

// ── calibration record (prereg market-stats-live-odds-calibration) ──
{
  const rows = MS.calibrationSession({ inst: 'EURUSD', cls: 'FX', table, bars5: live5.length ? b5 : [], bars30: b30, date: '2026-12-10', fr: 'L' });
  assert.ok(rows.length > 10, 'a full London day gives rows');
  for (const r of rows) { assert.ok([0, 1].includes(r.yA) && [0, 1].includes(r.yB)); assert.ok(r.pA >= 0 && r.pA <= 1 && r.rwA >= 0 && r.rwA <= 1); assert.equal(r.date, '2026-12-10'); }
  assert.ok(rows.some(r => r.key.startsWith('DAY|')) && rows.some(r => r.key.startsWith('PD|')), 'day clock and a range clock both present');
  // the state at each step uses only bars before it: cutting the day at 12:00 changes no row before 12:00
  const cut = MS.calibrationSession({ inst: 'EURUSD', cls: 'FX', table, bars5: b5.filter(b => MS.zp('Europe/London', b.time).min < 720 || MS.zp('Europe/London', b.time).date !== '2026-12-10'), bars30: b30, date: '2026-12-10', fr: 'L' });
  const early = k => +k.split('|')[1] <= 360;
  const a = rows.filter(r => early(r.key)).map(r => r.key + r.pA + r.pB).sort(), b = cut.filter(r => early(r.key)).map(r => r.key + r.pA + r.pB).sort();
  assert.deepEqual(b, a.filter(k => b.includes(k)).length === b.length ? b : a, 'early-step odds do not depend on later bars');
  assert.deepEqual(MS.calibrationSession({ inst: 'EURUSD', cls: 'FX', table, bars5: b5, bars30: b30, date: '2026-12-12', fr: 'L' }), [], 'no session, no rows');
  assert.deepEqual(MS.calibrationSession({ inst: 'EURUSD', cls: 'FX', table, bars5: b5, bars30: b30, date: '2026-12-10', fr: 'U' }), [], 'FX has no US frame');
  // folding: counts add up, a market re-folded for the same day is replaced in recent, store stays small
  let S = MS.foldCalibration(null, rows); S = MS.foldCalibration(S, rows.map(r => ({ ...r, date: '2026-12-16' })));
  const n = Object.values(S.cells).reduce((s, c) => s + c[0], 0);
  assert.equal(n, rows.length * 4, 'two sides, two days');
  assert.equal(S.days['2026-12-16'][0], rows.length * 2);
  S = MS.foldCalibration(S, rows.map(r => ({ ...r, date: '2026-12-16' })));   // re-fold the same day: recent not doubled (cells do add: the server guards against re-runs)
  assert.equal(S.recent.filter(r => r.date === '2026-12-16').length, rows.length);
  const sum = MS.calibrationSummary(S);
  assert.equal(sum.sessions, 1, 'only sessions from the start date count'); assert.equal(sum.standing.verdict, 'UNDERPOWERED');
  assert.ok(sum.buckets.length === 10 && sum.markets.EURUSD.n > 0 && Number.isFinite(sum.brierP) && Number.isFinite(sum.brierRW));
  const env = MS.calibrationStore(S, { now: Date.parse('2026-12-17T09:00:00Z') });
  assert.deepEqual(checkEnvelope(env), []); assert.ok(env.data.recent.length > 0);
  // verdicts at power: perfectly calibrated -> VALIDATED; a bucket 20 points off -> NULL
  const mk = (gapHit) => { const cells = {}, days = {}; for (let b = 0; b < 10; b++) { const p = b / 10 + 0.05, hit = Math.min(1, Math.max(0, p + (b === 2 ? gapHit : 0))); cells[`X|PD|A|${b}`] = [1000, 1000 * p, 1000 * p, 1000 * hit, 1000 * (p * (1 - hit) ** 2 + (1 - p) * hit ** 2) * 0 + 1000 * (hit * (1 - p) ** 2 + (1 - hit) * p ** 2), 1000 * (hit * (1 - p) ** 2 + (1 - hit) * p ** 2)]; }
    for (let d = 0; d < 70; d++) days[`2027-01-${String(d % 28 + 1).padStart(2, '0')}x${d}`] = [10, 2, 2]; return { version: MS.CALIBRATION.version, cells, days, recent: [] }; };
  assert.equal(MS.calibrationSummary(mk(0)).standing.verdict, 'VALIDATED');
  assert.equal(MS.calibrationSummary(mk(0.2)).standing.verdict, 'NULL');
  console.log('core market-stats calibration: ok');
}

// ── junction base rates (owner 2026-12-14: "keep it on how far, build the junction base rates") ───────────────────────
{
  // the real EURUSD table, read at a state a Multiverse fork can stand in
  const j = MS.junctionOdds(table, { minute: 600, used: 0.7, posFrac: 0.8, unit: 0.0075 });
  assert.ok(j, 'a live state finds its cell');
  assert.equal(j.from, 600, 'already on a 30-minute step');
  assert.equal(j.fromLabel, '10:00');
  assert.equal(j.bucket, '0.6-0.8');
  assert.equal(j.pos, 'high');
  assert.ok(j.n > 100, `a real sample stands behind it (${j.n})`);
  // every number arrives with its random walk, so the annotation cannot read as a claim without a control
  for (const side of ['newHigh', 'newLow']) {
    assert.ok(Number.isFinite(j[side].p) && Number.isFinite(j[side].rw), `${side} carries both its rate and the random walk`);
  }
  assert.equal(j.extPx, j.extADR * 0.0075, 'the push beyond the extreme is also given in price');

  // the minute is rounded UP to the step, exactly as the live card's tNext is, so a junction and the card read one cell
  assert.equal(MS.junctionOdds(table, { minute: 586, used: 0.7, posFrac: 0.8 }).from, 600);
  assert.equal(MS.junctionOdds(table, { minute: 601, used: 0.7, posFrac: 0.8 }).from, 630);

  // one definition of the bucket and the zone, shared with the live card
  assert.equal(MS.usedBucket(0.39), '<0.4');
  assert.equal(MS.usedBucket(0.4), '0.4-0.6');
  assert.equal(MS.usedBucket(5), '>=1.3', 'a huge day still lands in the top bucket, never undefined');
  assert.deepEqual([MS.posZone(0.1), MS.posZone(0.5), MS.posZone(0.9)], ['low', 'mid', 'high']);

  // IT SAYS HOW FAR, NEVER WHICH WAY: both sides always, and the symmetry is stated
  const w = MS.junctionWords(j);
  assert.match(w, /a new high/);
  assert.match(w, /a new low/);
  assert.match(w, /random walk/);
  assert.match(w, /How far, not which way/);
  assert.ok(!/\b(long|short|buy|sell|expect|likely to rise|will go)\b/i.test(w), `no direction word in: ${w}`);
  // a thin cell says so rather than being quietly dropped
  assert.match(MS.junctionWords({ ...j, n: 12 }), /Only 12 days: too few to lean on/);
  assert.ok(!/too few/.test(w), 'and a deep one does not');

  // a state with no cell, or a table with no clock, returns null rather than a guess
  assert.equal(MS.junctionOdds(table, { minute: 10, used: 0.7, posFrac: 0.8 }), null, 'before the table starts');
  assert.equal(MS.junctionOdds({ frames: { L: {} } }, { minute: 600, used: 0.7, posFrac: 0.8 }), null);
  assert.equal(MS.junctionOdds(table, { minute: 600, used: null, posFrac: 0.8 }), null);
  assert.equal(MS.junctionWords(null), '');
  console.log('core market-stats junctions: ok');
}
