// js/replayVizCore.test.mjs: the replay player's state machine, the coverage line and the yield-curve frames. Pure; no DOM.
// node --test js/replayVizCore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPEEDS, initState, advance, step, seek, toggle, setSpeed, act, keyAction, coverageOf, curveFrames, curveBounds, curveCaption, strengthFrames, strengthBound, strengthRows, strengthCaption, recentSessions, londonStamp, vizByWord, VISUALS, fedFrames, fedCaption, windowLabel, corrFrames, corrCaption, regimeFrames, regimeCaption, regimeBound, monthLabel, REGIME_NAME } from './replayVizCore.js';

const mkS = (start, n, f) => Array.from({ length: n }, (_, k) => ({ date: new Date(Date.parse(`${start}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10), value: f(k) }));

test('initState starts on the last frame, paused; an empty or one-frame replay cannot play', () => {
  const s = initState(10); assert.equal(s.i, 9); assert.equal(s.playing, false); assert.equal(s.speed, 1);
  assert.equal(initState(0).n, 0); assert.equal(initState(1, { playing: true }).playing, false);
  assert.equal(initState(5, { speed: 99 }).speed, 1, 'an unknown speed falls back to x1');
});

test('advance moves by real time at the chosen speed, stops at the end, or loops', () => {
  let s = toggle(initState(10, { i: 0 }));
  assert.equal(s.playing, true);
  s = advance(s, 1000); assert.equal(s.i, SPEEDS[1], 'x1 = 3 frames in one second');
  s = setSpeed(s, 16); const before = s.i; s = advance(s, 100); assert.ok(s.i > before, 'x16 is faster');
  let e = { ...initState(5, { i: 3 }), playing: true }; e = advance(e, 5000);
  assert.equal(e.i, 4); assert.equal(e.playing, false, 'stops on the last frame');
  let l = { ...initState(5, { i: 3, loop: true }), playing: true }; l = advance(l, 1000);
  assert.equal(l.playing, true); assert.ok(l.i >= 0 && l.i < 5, 'loops back inside the frames');
  const p = initState(5); assert.equal(advance(p, 5000), p, 'paused does not move');
});

test('step, seek and the keyboard map; seek and step clamp and pause', () => {
  let s = { ...initState(5, { i: 2 }), playing: true };
  s = step(s, 1); assert.equal(s.i, 3); assert.equal(s.playing, false);
  assert.equal(step(seek(s, 0), -1).i, 0); assert.equal(seek(s, 99).i, 4); assert.equal(seek(s, -3).i, 0);
  assert.equal(keyAction(' '), 'toggle'); assert.equal(keyAction('ArrowLeft'), 'prev'); assert.equal(keyAction('Escape'), 'close'); assert.equal(keyAction('q'), null);
  assert.equal(act(initState(5), 'first').i, 0); assert.equal(act(initState(5, { i: 0 }), 'last').i, 4);
  assert.equal(act(initState(5), 'faster').speed, 4); assert.equal(act(setSpeed(initState(5), 16), 'faster').speed, 16); assert.equal(act(setSpeed(initState(5), 4), 'slower').speed, 1);
  assert.equal(act(initState(5), 'loop').loop, true);
});

test('pressing play on the last frame starts again from the first', () => {
  const s = toggle(initState(5)); assert.equal(s.i, 0); assert.equal(s.playing, true);
});

test('coverageOf says how much history there is and says so when it falls short of what was asked', () => {
  const none = coverageOf([], { from: '2026-08-01' }); assert.equal(none.n, 0); assert.match(none.text, /nothing to replay/);
  const frames = [{ t: '2026-10-01' }, { t: '2026-10-02' }, { t: '2026-10-05' }];
  const c = coverageOf(frames, { from: '2026-08-01' });
  assert.equal(c.n, 3); assert.equal(c.first, '2026-10-01'); assert.equal(c.last, '2026-10-05'); assert.equal(c.short, true);
  assert.match(c.text, /3 frames/); assert.match(c.text, /No history before .*1 Oct 2026/); assert.match(c.text, /asked for back to .*1 Aug 2026/);
  assert.equal(coverageOf(frames, { from: '2026-09-28' }).short, false, 'within a week of what was asked is not short');
  assert.match(coverageOf([{ t: Date.parse('2026-10-01T00:00:00Z') }]).text, /1 frame,/);
});

const S = (k) => ({
  effr: mkS('2026-08-01', 120, () => 3.6), us2y: mkS('2026-08-01', 120, i => 3.8 + i * 0.002), us5y: mkS('2026-08-01', 120, i => 3.9 + i * 0.002),
  us10y: mkS('2026-08-01', 120, i => 4.1 + i * 0.004 + (k ?? 0)), us30y: mkS('2026-08-01', 120, i => 4.6 + i * 0.003),
});

test('curveFrames: one frame per day in the window, only whole curves, slope in bp, dated by the print', () => {
  const r = curveFrames(S(), { days: 30 });
  assert.equal(r.ok, true); assert.ok(r.frames.length >= 30 && r.frames.length <= 32);
  assert.deepEqual(r.frames[0].data.pts.map(p => p.k), ['FF', '2y', '5y', '10y', '30y']);
  const f = r.frames[0]; assert.equal(f.data.s2s10, Math.round((f.data.pts[3].v - f.data.pts[1].v) * 100));
  assert.ok(r.frames.every((x, i, a) => i === 0 || a[i - 1].t < x.t), 'ascending, unique days');
  assert.match(r.note, /not what a screen showed/);
  const asc = r.frames.map(x => x.t); assert.ok(asc.at(-1) <= r.asOf);
});

test('curveFrames drops a day when a tenor has no print within 6 days, and never fills one', () => {
  const s = S(); s.us5y = s.us5y.filter(p => p.date < '2026-09-01' || p.date > '2026-09-20'); // a 19-day hole in the 5y
  const r = curveFrames(s, { days: 120 });
  assert.ok(!r.frames.some(f => f.t > '2026-09-08' && f.t < '2026-09-21'), 'frames inside the hole are dropped');
  assert.ok(r.frames.every(f => f.data.pts.length === 5));
});

test('curveFrames without data answers honestly', () => {
  assert.equal(curveFrames(null).ok, false); assert.equal(curveFrames({ us10y: [] }).frames.length, 0);
});

test('curveBounds covers every frame, curveCaption describes the day in plain words', () => {
  const r = curveFrames(S(), { days: 30 }), b = curveBounds(r.frames);
  assert.ok(b.lo < 3.6 && b.hi > 4.6);
  assert.match(curveCaption(r.frames, 0), /first day of this window/);
  const c = curveCaption(r.frames, r.frames.length - 1); assert.match(c, /upward-sloping|flat|inverted/); assert.match(c, /bp/);
  assert.doesNotMatch(c, /will|forecast|buy|sell/i, 'description only');
  assert.equal(curveCaption([], 0), ''); assert.equal(curveBounds([]), null);
});

const CC = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const series = { ccys: CC, stepMs: 900000, steps: [
  { t: Date.parse('2026-11-12T07:00:00Z'), closed: false, h: { '1H': [0.1, -0.2, 0.3, 0.0, -0.1, 0.2, 0.4, -0.5], '4H': null, '1D': [0, 0, 0, 0, 0, 0, 0, 0] } },
  { t: Date.parse('2026-11-12T07:15:00Z'), ok: false },
  { t: Date.parse('2026-11-12T07:30:00Z'), closed: false, h: { '1H': [1.2, -0.2, 0.3, 0.0, -0.1, 0.2, 0.4, -1.4], '4H': [0, 0, 0, 0, 0, 0, 0, 0], '1D': null } },
  { t: Date.parse('2026-11-12T07:45:00Z'), closed: false, h: { '1H': [-0.8, 0.9, 0.3, 0.0, -0.1, 0.2, 2.6, -1.4], '4H': [0, 0, 0, 0, 0, 0, 0, 0], '1D': null } },
] };

test('strengthFrames drops (and counts) a step the engine could not build; strengthRows ranks strongest first; null when the window has no reading', () => {
  const x = strengthFrames(series); assert.equal(x.frames.length, 3); assert.equal(x.dropped, 1); assert.equal(x.ccys.length, 8);
  const r = strengthRows(x.frames[2], '1H', CC); assert.equal(r[0].ccy, 'AUD'); assert.equal(r[0].rank, 1); assert.equal(r.at(-1).ccy, 'NZD'); assert.equal(r.length, 8);
  assert.equal(strengthRows(x.frames[0], '4H', CC), null); assert.equal(strengthRows(x.frames[0], '1M', CC), null);
  assert.equal(strengthFrames(null).frames.length, 0);
});

test('strengthBound is one scale for the whole replay, at least 1 sigma, rounded up to a half', () => {
  const x = strengthFrames(series); assert.equal(strengthBound(x.frames, '1H'), 3); assert.equal(strengthBound(x.frames, '4H'), 1); assert.equal(strengthBound([], '1H'), 1);
});

test('strengthCaption names the leader and laggard, who climbed, and says when there is no reading; it never forecasts', () => {
  const x = strengthFrames(series);
  const c = strengthCaption(x.frames, 2, '1H', CC); assert.match(c, /AUD is strongest \(\+2\.6σ\) and NZD weakest \(−1\.4σ\)/); assert.match(c, /climbed \d places/); assert.match(c, /London/);
  assert.match(strengthCaption(x.frames, 0, '4H', CC), /no 4H reading at this step/); assert.equal(strengthCaption([], 0, '1H', CC), '');
  assert.doesNotMatch(c, /will |forecast|buy|sell/i);
});

test('recentSessions: the last n weekday London dates before today, newest first, no weekends', () => {
  const d = recentSessions(Date.parse('2026-11-16T10:00:00Z'), 5); assert.deepEqual(d, ['2026-11-13', '2026-11-12', '2026-11-11', '2026-11-10', '2026-11-09']);
  const w = recentSessions(Date.parse('2026-11-15T10:00:00Z'), 2); assert.deepEqual(w, ['2026-11-13', '2026-11-12']);
  assert.match(londonStamp(Date.parse('2026-11-12T09:15:00Z')), /^Thu 12 Nov 09:15 London$/);
});

test('every replayable visual has words, a what-line, a surface and a card match; the words find it', () => {
  for (const v of VISUALS) { assert.ok(v.words.length && v.what.length > 30 && v.surface && (v.cardLabel || v.cardRe || v.headRe) && v.route, v.id); assert.equal(vizByWord(v.id).id, v.id); for (const w of v.words) assert.equal(vizByWord(w).id, v.id, w); }
  assert.equal(vizByWord('nothing'), null);
});

const fp = { asOf: '2026-11-12', series: {
  '2026-12-16': [['2026-11-10', 80, 2], ['2026-11-11', 90, 1], ['2026-11-12', 98.4, 0.5]],
  '2027-03-17': [['2026-11-10', 60, 5], ['2026-11-12', 87, 2]],
} };

test('fedFrames: one frame per tracker date, a window without that date is null (never filled), windows labelled by month, never as a meeting', () => {
  const r = fedFrames(fp); assert.equal(r.ok, true); assert.equal(r.frames.length, 3);
  assert.deepEqual(r.frames.map(f => f.t), ['2026-11-10', '2026-11-11', '2026-11-12']);
  assert.equal(r.frames[1].data.w[1].hike, null, 'the second window has no 11 Nov row'); assert.equal(r.frames[2].data.w[0].hike, 98.4);
  assert.deepEqual(r.windows.map(w => w.label), ['Dec 2026', 'Mar 2027']); assert.match(r.note, /not for a meeting/);
  assert.equal(windowLabel('2026-12-16'), 'Dec 2026');
  assert.equal(fedFrames({}).ok, false); assert.equal(fedFrames({ series: {} }).frames.length, 0);
});

test('fedCaption describes the nearest window and the biggest mover since the first day; it never forecasts', () => {
  const r = fedFrames(fp, { upper: [['2026-11-01', 4]], lower: [['2026-11-01', 3.75]] }), c = fedCaption(r.frames, 2);
  assert.match(c, /window starting Dec 2026/); assert.match(c, /above the range on that day \(3\.75 to 4\.00%\) are 98%/); assert.match(c, /below it 1%/); assert.match(c, /Mar 2027 window.s hike odds are up 27 points/);
  assert.doesNotMatch(c, /will |forecast|buy|sell/i); assert.doesNotMatch(fedCaption(r.frames, 0), /Since the first day/); assert.equal(fedCaption([], 0), '');
});

test('a Fed move is marked and the odds are never compared across it', () => {
  const doc = { series: { '2027-03-17': [['2026-12-08', 96, 2], ['2026-12-09', 90, 3], ['2026-12-10', 72, 10], ['2026-12-11', 91, 3], ['2026-12-14', 97, 3]] } };
  const r = fedFrames(doc, { upper: [['2026-09-17', 4], ['2026-12-10', 4.25]], lower: [['2026-09-17', 3.75], ['2026-12-10', 4]] });
  assert.equal(r.ranged, true); assert.deepEqual(r.frames.map(f => f.data.changed), [false, false, true, false, false]); assert.equal(r.frames[2].data.range, '4.00 to 4.25%');
  assert.match(fedCaption(r.frames, 1), /Since the first day .* down 6 points/); assert.match(fedCaption(r.frames, 2), /range changed on this date, from 3\.75 to 4\.00%/); assert.doesNotMatch(fedCaption(r.frames, 2), /points/);
  assert.match(fedCaption(r.frames, 4), /Since .*11 Dec.*first full day on this range.* up 6 points/);
  const bare = fedFrames(doc); assert.equal(bare.ranged, false); assert.doesNotMatch(fedCaption(bare.frames, 4), /points/, 'no range history, no comparison');
});

// a deterministic bundle: 6 markets over 260 sessions; spx and nq share a driver, dxy trades against it, the rest are independent noise
function bundle(n = 260) {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const dates = Array.from({ length: n }, (_, k) => new Date(Date.parse('2026-01-01T00:00:00Z') + k * 864e5).toISOString().slice(0, 10));
  const walk = (f) => { let v = 100; return Array.from({ length: n }, (_, k) => (v *= 1 + f(k))); };
  const common = Array.from({ length: n }, () => rnd() * 0.02);
  return { ok: true, dates, series: { spx: walk(k => common[k]), nq: walk(k => common[k] * 1.2 + rnd() * 0.004), dxy: walk(k => -common[k] * 0.8 + rnd() * 0.004), gold: walk(() => rnd() * 0.02), oil: walk(() => rnd() * 0.02), btc: walk(() => rnd() * 0.02) } };
}

test('corrFrames: one frame per session over the window, each from the bundle cut at that day (no later data), compact cells, a count against chance', () => {
  const b = bundle(), r = corrFrames(b, { sessions: 30, keys: ['spx', 'nq', 'dxy', 'gold', 'oil', 'btc'] });
  assert.equal(r.ok, true); assert.equal(r.frames.length, 30); assert.equal(r.frames.at(-1).t, b.dates.at(-1)); assert.equal(r.keys.length, 6);
  const f = r.frames[29]; assert.equal(f.data.r.length, 6); assert.ok(f.data.r[0][1] > 0.5, 'spx and nq move together'); assert.ok(f.data.r[0][2] < -0.3, 'spx and dxy move opposite ways');
  assert.equal(f.data.nPairs, 15); assert.equal(f.data.expected, undefined, 'no by-chance count: the pairs are not independent'); assert.equal(f.data.r[0][0], 1);
  // no lookahead: the last-but-one frame is identical whether or not the final session exists
  const cut = { dates: b.dates.slice(0, -1), series: Object.fromEntries(Object.entries(b.series).map(([k, v]) => [k, v.slice(0, -1)])) };
  const r2 = corrFrames(cut, { sessions: 30, keys: ['spx', 'nq', 'dxy', 'gold', 'oil', 'btc'] });
  assert.equal(r2.frames.at(-1).t, r.frames[28].t); assert.deepEqual(r.frames[28].data, r2.frames.at(-1).data, 'a frame does not change when later sessions exist');
});

test('corrFrames answers honestly when the bundle is too short or lacks the basket', () => {
  assert.equal(corrFrames({ dates: ['2026-01-01'], series: {} }).ok, false); assert.match(corrFrames(bundle(60)).error, /too short/);
  assert.match(corrFrames({ dates: bundle().dates, series: { spx: bundle().series.spx } }).error, /lacks the basket/); assert.equal(corrFrames(null).ok, false);
});

test('corrCaption counts the ringed pairs against chance and names the biggest change; description only', () => {
  const r = corrFrames(bundle(), { sessions: 30, keys: ['spx', 'nq', 'dxy', 'gold', 'oil', 'btc'] }), c = corrCaption(r.frames, 29, k => k.toUpperCase());
  // 2026-12-29: the sentence also says why the board's own usual count can differ
  assert.match(c, /of 15 pairs have a 20 session correlation further from their 120 session one than one correlation's own noise\. The usual count over these 30 sessions was \d+ \(the board's own/);
  assert.doesNotMatch(c, /will |forecast|buy|sell/i); assert.equal(corrCaption([], 0), '');
});

test('a market whose last value is older than the frame is named with its date', () => {
  const b = bundle(), n = b.dates.length; b.series.dxy = b.series.dxy.map((v, i) => (i >= n - 3 ? null : v)); b.series.oil = b.series.oil.map((v, i) => (i === n - 1 ? null : v));
  const r = corrFrames(b, { sessions: 30, keys: ['spx', 'nq', 'dxy', 'gold', 'oil', 'btc'] });
  assert.deepEqual(r.frames.at(-1).data.stale, [{ k: 'dxy', to: b.dates[n - 4] }], 'one row late is normal, two is stale'); assert.deepEqual(r.frames[10].data.stale, []);
  assert.match(corrCaption(r.frames, 29), /Behind this date, so read from their last value: dxy \(/); assert.doesNotMatch(corrCaption(r.frames, 10), /Behind this date/);
});

const regimeDoc = { ok: true, history: Array.from({ length: 80 }, (_, k) => {
  const m = new Date(Date.UTC(2020, k, 1)).toISOString().slice(0, 7), phase = Math.floor(k / 10) % 4;
  return { m, growth: [0.4, 0.3, -0.3, -0.4][phase] + (k % 3) * 0.01, inflation: [-0.3, 0.4, 0.3, -0.2][phase], regime: ['goldilocks', 'reflation', 'stagflation', 'deflation'][phase] };
}) };

test('regimeFrames: the last N months, dated the first of the month, a bad month dropped not filled; the caption says what the month is and how long it has lasted', () => {
  const r = regimeFrames(regimeDoc, { months: 36 }); assert.equal(r.ok, true); assert.equal(r.frames.length, 36); assert.equal(r.total, 80); assert.equal(r.frames.at(-1).t, '2026-08-01');
  const bad = regimeFrames({ history: [...regimeDoc.history.slice(0, 5), { m: '2020-06', growth: null, inflation: 0, regime: 'reflation' }, ...regimeDoc.history.slice(5)] }, { months: 200 }); assert.equal(bad.total, 80);
  const c = regimeCaption(r.frames, 35); assert.match(c, /Aug 2026 \(data to Jul 2026\): (Goldilocks|Reflation|Stagflation|Slowdown): growth (above|below) its 12 month average .*inflation pressure (up|down) on 3 months before/); assert.match(c, /It has lasted/);
  assert.match(regimeCaption(r.frames, 0), /at least \d+ months? \(the window starts there\)/); assert.doesNotMatch(c, /will |forecast|buy|sell/i);
  assert.equal(regimeFrames({}).ok, false); assert.equal(regimeCaption([], 0), ''); assert.ok(regimeBound(r.frames) >= 0.2); assert.equal(monthLabel('2026-10'), 'Oct 2026'); assert.equal(REGIME_NAME.deflation, 'Slowdown');
});
