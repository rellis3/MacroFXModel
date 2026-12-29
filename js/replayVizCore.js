/**
 * Replay on one visualisation (Desk Terminal, preview): the pure core. No DOM, no fetch, no clock (`now` is passed in).
 *
 *   SPEEDS, DEFAULT_SPEED         the three playback speeds (frames per second)
 *   initState(n, opts)            the player's state for n frames
 *   advance(state, dtMs)          move the clock by dtMs of real time (play only); loops or stops at the end
 *   step(state, dir) / seek(state, i) / toggle(state) / setSpeed(state, x) / setLoop(state, on)
 *   keyAction(key)                a key name -> an action name (Space, arrows, Home/End, +/-, L)
 *   coverageOf(frames, wanted)    the honest "what history exists" line: first date, last date, how many frames, and whether it fell short
 *   curveFrames(S, opts)          the US Treasury curve, one frame per day, from the daily series the curve board already holds
 *
 * The player never invents a frame. A visual supplies frames [{ t, data }] from a series we already hold; when the history is shorter than what was
 * asked for, coverageOf says so with the start date and the frame count. A frame is dated by its own print: the Treasury H.15 curve for day D is
 * published on the next business day, so a frame says "dated D", and the replay is a description of history, not a record of what was on a screen at D.
 * It says nothing about what any market will do next (the structure of the curve as a predictor is a tested null: Evidence Book rate-curve-structure).
 */

import { londonDate, prevDate, INSTRUMENTS, oneSided } from './replayCore.js';
import { corrMatrix, lastFull, CORR_BASKET, WIN_SHORT, WIN_LONG } from './terminal/matrixCore.js';

/** Frames per second at each speed. x1 is slow enough to read a curve change; x16 runs 90 days in under 2 seconds. */
export const SPEEDS = { 1: 3, 4: 12, 16: 48 };
export const DEFAULT_SPEED = 1;

const fin = v => v != null && Number.isFinite(+v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function initState(n, { speed = DEFAULT_SPEED, loop = false, playing = false, i = null } = {}) {
  const N = Math.max(0, Math.floor(n) || 0);
  return { n: N, i: N ? clamp(i == null ? N - 1 : i, 0, N - 1) : 0, playing: !!playing && N > 1, speed: SPEEDS[speed] ? speed : DEFAULT_SPEED, loop: !!loop, acc: 0 };
}

/** Move by dtMs of real time. Returns a NEW state. At the last frame it loops (back to 0) or stops. */
export function advance(s, dtMs) {
  if (!s.playing || s.n < 2 || !(dtMs > 0)) return s;
  let acc = s.acc + (dtMs / 1000) * SPEEDS[s.speed], i = s.i, playing = true;
  while (acc >= 1) {
    acc -= 1;
    if (i < s.n - 1) i++;
    else if (s.loop) i = 0;
    else { playing = false; acc = 0; break; }
  }
  return { ...s, i, acc, playing };
}
export const step = (s, dir) => ({ ...s, i: clamp(s.i + (dir < 0 ? -1 : 1), 0, Math.max(0, s.n - 1)), playing: false, acc: 0 });
export const seek = (s, i) => ({ ...s, i: clamp(Math.round(+i) || 0, 0, Math.max(0, s.n - 1)), acc: 0 });
/** Play / pause. Pressing play on the last frame starts again from the first. */
export function toggle(s) {
  if (s.n < 2) return s;
  if (s.playing) return { ...s, playing: false, acc: 0 };
  return { ...s, playing: true, i: s.i >= s.n - 1 ? 0 : s.i, acc: 0 };
}
export const setSpeed = (s, x) => (SPEEDS[x] ? { ...s, speed: +x, acc: 0 } : s);
export const setLoop = (s, on) => ({ ...s, loop: !!on });

const KEYS = { ' ': 'toggle', Spacebar: 'toggle', ArrowRight: 'next', ArrowLeft: 'prev', Home: 'first', End: 'last', '+': 'faster', '=': 'faster', '-': 'slower', _: 'slower', l: 'loop', L: 'loop', Escape: 'close' };
export const keyAction = key => KEYS[key] ?? null;
/** Apply a named action to a state (the DOM layer calls this for keys and for buttons alike). */
export function act(s, action) {
  switch (action) {
    case 'toggle': return toggle(s);
    case 'next': return step(s, 1);
    case 'prev': return step(s, -1);
    case 'first': return { ...seek(s, 0), playing: false };
    case 'last': return { ...seek(s, s.n - 1), playing: false };
    case 'faster': { const k = Object.keys(SPEEDS).map(Number); return setSpeed(s, k[Math.min(k.length - 1, k.indexOf(s.speed) + 1)]); }
    case 'slower': { const k = Object.keys(SPEEDS).map(Number); return setSpeed(s, k[Math.max(0, k.indexOf(s.speed) - 1)]); }
    case 'loop': return setLoop(s, !s.loop);
    default: return s;
  }
}

const DAY = 864e5, ts = d => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`), iso = t => new Date(t).toISOString().slice(0, 10);
const NICE = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ts(d)));
export const niceDate = d => (d ? NICE(d) : '');

/**
 * The honest coverage line. frames = [{ t }] ascending (t = ISO date or ms). wanted = { from, to } the window the owner asked for (ISO dates), or null.
 * Returns { n, first, last, short, text }: `short` is true when the first frame is more than a week after what was asked for.
 */
export function coverageOf(frames, wanted = null) {
  const n = frames?.length ?? 0;
  if (!n) return { n: 0, first: null, last: null, short: true, text: 'No history is held for this view yet, so there is nothing to replay.' };
  const d = t => (typeof t === 'number' ? iso(t) : String(t).slice(0, 10));
  const first = d(frames[0].t), last = d(frames[n - 1].t);
  const short = !!(wanted?.from && ts(first) - ts(wanted.from) > 7 * DAY);
  const text = `${n} frame${n === 1 ? '' : 's'}, ${NICE(first)} to ${NICE(last)}.${short ? ` No history before ${NICE(first)}: asked for back to ${NICE(wanted.from)}, shown from where we hold it.` : ''}`;
  return { n, first, last, short, text };
}

// ── the yield curve ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const TENORS = [['FF', 'effr'], ['2y', 'us2y'], ['5y', 'us5y'], ['10y', 'us10y'], ['30y', 'us30y']];
const onOrBefore = (a, date) => {
  let lo = 0, hi = a.length - 1, ans = null;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m].date <= date) { ans = a[m]; lo = m + 1; } else hi = m - 1; }
  return ans;
};

/**
 * One frame per day for the last `days` calendar days, from S = { effr, us2y, us5y, us10y, us30y } (ascending [{ date, value }] in percent, the same daily
 * series the curve board holds). A frame is { t: ISO date, data: { pts: [{ k, v }], s2s10, s2s30, shape } }. A day is kept only when every tenor has a print
 * within 6 days (the same rule the curve board uses), so a frame is never a half-curve. Dates come from the 10y series (the days that exist).
 */
export function curveFrames(S, { days = 90, now = Date.now() } = {}) {
  const base = S?.us10y;
  if (!Array.isArray(base) || !base.length) return { ok: false, error: 'the Treasury series are not loaded yet', frames: [] };
  const lastDate = base[base.length - 1].date, from = iso(ts(lastDate) - days * DAY);
  const frames = [];
  for (const p of base) {
    if (p.date < from) continue;
    const pts = [];
    let ok = true;
    for (const [k, key] of TENORS) {
      const o = Array.isArray(S[key]) ? onOrBefore(S[key], p.date) : null;
      if (!o || !fin(o.value) || (ts(p.date) - ts(o.date)) / DAY > 6) { ok = false; break; }
      pts.push({ k, v: +o.value });
    }
    if (!ok) continue;
    const v = k => pts.find(q => q.k === k)?.v;
    frames.push({ t: p.date, data: { pts, s2s10: Math.round((v('10y') - v('2y')) * 100), s2s30: Math.round((v('30y') - v('2y')) * 100) } });
  }
  return { ok: frames.length > 0, asOf: lastDate, days, builtAt: new Date(now).toISOString(), tenors: TENORS.map(t => t[0]), frames, note: 'Each frame is the official daily print dated that day (H.15 is published the next business day). A description of history, not what a screen showed at the time.' };
}

/** Fixed y-axis for a whole replay so the picture does not jump: min and max yield over every frame, padded. */
export function curveBounds(frames) {
  let lo = Infinity, hi = -Infinity;
  for (const f of frames ?? []) for (const p of f.data?.pts ?? []) { if (p.v < lo) lo = p.v; if (p.v > hi) hi = p.v; }
  if (!Number.isFinite(lo)) return null;
  const pad = Math.max(0.1, (hi - lo) * 0.08);
  return { lo: Math.floor((lo - pad) * 10) / 10, hi: Math.ceil((hi + pad) * 10) / 10 };
}

/** The plain-words caption for one frame: the shape and how the 2s10s moved since the first frame. Description only. */
export function curveCaption(frames, i) {
  const f = frames?.[i], f0 = frames?.[0]; if (!f) return '';
  const s = f.data.s2s10, d = f0 ? s - f0.data.s2s10 : 0;
  const shape = s < 0 ? 'inverted' : s < 50 ? 'flat' : 'upward-sloping';
  const mv = i === 0 ? 'the first day of this window' : d === 0 ? 'unchanged since the first day' : `${d > 0 ? 'steeper' : 'flatter'} by ${Math.abs(d)}bp since the first day`;
  return `${niceDate(f.t)}: the curve is ${shape}, 2y to 10y at ${s > 0 ? '+' : s < 0 ? '−' : ''}${Math.abs(s)}bp, ${mv}.`;
}

// ── which visuals can be replayed (the command line, the Replay buttons and the tests all read this one list) ────────────────────
/** id, the words that name it on the command line, what it is called, and the registry surface of the board whose card gets the Replay button. */
export const VISUALS = [
  { id: 'curve', name: 'Yield curve', words: ['curve', 'yields', 'yield', 'treasury', 'curvethroughtime'], what: 'the Treasury curve morphing one trading day at a time over the last 90 calendar days, with ghosts of earlier shapes and the 2y to 10y slope', surface: 'panel.macro.curve', cardLabel: 'The curve through time', route: '/api/replay/curve?days=90' },
  { id: 'strength', name: 'Currency strength', words: ['strength', 'ccy', 'currencies', 'currency'], what: 'the eight currencies racing through one London session (15-minute steps), ranked by how far each moved in units of its own normal move, on the 1H, 4H or 1D window', surface: 'panel.ov.ccystrength', cardRe: ' window$', route: '/api/replay/strength?date=' },
  { id: 'fedpath', name: 'Fed path odds', words: ['fed', 'fedpath', 'path', 'atlanta', 'policy'], what: 'the odds of a rate above (and below) the current range for each of the next four 3-month windows, day by day over the months we hold, with the history of each window drawn under it', surface: 'panel.macro.fedyields', cardRe: '^Atlanta Fed window odds', route: '/api/fed-path' },
  { id: 'corr', name: 'Correlation matrix', words: ['corr', 'correlation', 'correlations', 'matrix', 'together'], what: 'how the 14 markets have been moving together (the 20 session correlation of daily moves), session by session over the last 90 sessions, with the pairs that moved further than noise explains ringed', surface: 'panel.insight.matrix', headSel: 'h3.in-h', headRe: '^How markets have been moving together', route: '/api/drill-series' },
  { id: 'regime', name: 'Growth and inflation regime', words: ['regime', 'quadrant', 'growth', 'inflation', 'cycle'], what: 'the growth and inflation quadrant month by month with a trail behind the current month, over the last 3, 5 or 10 years', surface: 'panel.macro.regime', cardLabel: 'Growth × inflation', route: '/api/regime' },
  { id: 'range', name: 'Range used', words: ['range', 'volclock', 'vol', 'clock', 'used'], what: 'how far a market travelled from its London open, up and down, through one session in 15-minute steps, against the forecast median and 75th percentile (a replay of the vol clock)', surface: 'panel.asset.volclock', headSel: '.vc-bar .lbl', headRe: '^Vol clock$', route: '/api/replay/day?inst=' },
];
export const vizByWord = w => { const k = String(w ?? '').toLowerCase(); return VISUALS.find(v => v.id === k || v.words.includes(k)) ?? null; };

// ── currency strength ───────────────────────────────────────────────────────────────────────────────────────────────────────
const LHM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
const LDAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' });
/** "Thu 12 Nov 09:15 London" for a millisecond time. */
export const londonStamp = ms => `${LDAY.format(ms)} ${LHM.format(ms)} London`;
export const londonDay = d => LDAY.format(Date.parse(`${d}T12:00:00Z`));
export const STRENGTH_WINDOWS = ['1H', '4H', '1D'];

/** The last n weekday London dates before today, newest first (the sessions a strength replay can be asked for). */
export function recentSessions(now, n = 5) {
  const out = []; let d = prevDate(londonDate(now));
  for (let guard = 0; out.length < n && guard < 20; guard++) { const dow = new Date(`${d}T12:00:00Z`).getUTCDay(); if (dow !== 0 && dow !== 6) out.push(d); d = prevDate(d); }
  return out;
}

/** /api/replay/strength -> frames. A step the engine could not build (ok:false, no `h`) is dropped and counted, never filled. */
export function strengthFrames(series) {
  const ccys = series?.ccys ?? [], steps = Array.isArray(series?.steps) ? series.steps : [];
  const frames = steps.filter(x => x && x.h && typeof x.t === 'number').map(x => ({ t: x.t, data: { h: x.h, closed: !!x.closed } }));
  return { frames, ccys, dropped: steps.length - frames.length, stepMs: series?.stepMs ?? 15 * 60e3 };
}
/** One scale for the whole replay of a window: the biggest absolute score seen, at least 1 sigma, rounded up to a half. */
export function strengthBound(frames, hz) {
  let m = 0; for (const f of frames ?? []) for (const v of f.data?.h?.[hz] ?? []) if (fin(v) && Math.abs(v) > m) m = Math.abs(v);
  return Math.max(1, Math.ceil(m * 2) / 2);
}
/** The eight rows for one frame and window, strongest first: [{ ccy, score, rank (1 = strongest) }], or null when that window has no reading then. */
export function strengthRows(frame, hz, ccys) {
  const v = frame?.data?.h?.[hz]; if (!Array.isArray(v) || v.length !== ccys.length) return null;
  return ccys.map((ccy, k) => ({ ccy, score: v[k] })).filter(r => fin(r.score)).sort((a, b) => b.score - a.score).map((r, k) => ({ ...r, rank: k + 1 }));
}
const sgn1 = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}`;
/** Plain words for one step: who leads and trails, and who has climbed furthest since the first step. Description only. */
export function strengthCaption(frames, i, hz, ccys) {
  const f = frames?.[i], rows = strengthRows(f, hz, ccys), first = strengthRows(frames?.[0], hz, ccys);
  if (!f) return '';
  if (!rows) return `${londonStamp(f.t)}: no ${hz} reading at this step (the window needs more finished bars).`;
  const top = rows[0], bot = rows[rows.length - 1];
  let move = '';
  if (first && i > 0) {
    const climb = rows.map(r => ({ ccy: r.ccy, d: first.find(x => x.ccy === r.ccy).rank - r.rank })).sort((a, b) => b.d - a.d)[0];
    if (climb && climb.d >= 2) move = ` ${climb.ccy} has climbed ${climb.d} places since the session began.`;
  }
  return `${londonStamp(f.t)}: on the ${hz} window ${top.ccy} is strongest (${sgn1(top.score)}σ) and ${bot.ccy} weakest (${sgn1(bot.score)}σ).${move}${f.data.closed ? ' The market is shut, so the windows end at the last price.' : ''}`;
}

// ── the Fed path (Atlanta Fed window odds) ─────────────────────────────────────────────────────────────────────────────────
const MONTH = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' });
export const windowLabel = ref => MONTH.format(Date.parse(`${String(ref).slice(0, 10)}T00:00:00Z`));

/**
 * /api/fed-path -> frames, one per tracker date. `series` is { [window start]: [[date, hike %, cut %], ...] } (the store keeps the last 180 observations of
 * four windows, written daily). Odds are for the 3-month AVERAGE rate over a forward window, not for a meeting: a window is never labelled as one.
 * A date a window lacks is null for that window, never filled. The per-meeting ZQ strip is not replayed here: only a handful of lookback strips exist.
 *
 * The odds are against the range in force that day, so they do not compare across a Fed move. `policy` = { upper, lower }, the target range's own daily history from /api/rates
 * ([[date, %], ...], FRED DFEDTARU and DFEDTARL): each frame then carries `range` and `changed` (its first day on a new range). Without it `ranged` is false and nothing is compared.
 */
export function fedFrames(fp, policy = null) {
  const series = fp?.series; if (!series || typeof series !== 'object') return { ok: false, error: 'the Fed path store has no daily series yet', frames: [], windows: [] };
  const refs = Object.keys(series).sort(), by = {};
  const dates = new Set();
  for (const r of refs) { by[r] = new Map(); for (const row of Array.isArray(series[r]) ? series[r] : []) { if (!row?.[0] || !fin(row[1])) continue; by[r].set(row[0], { hike: +row[1], cut: fin(row[2]) ? +row[2] : null }); dates.add(row[0]); } }
  const frames = [...dates].sort().map(d => ({ t: d, data: { w: refs.map(r => ({ ref: r, ...(by[r].get(d) ?? { hike: null, cut: null }) })) } }));
  const at = (s, d) => { let v = null; for (const [t, x] of s ?? []) { if (t > d) break; if (fin(x)) v = x; } return v; };
  const ranged = Array.isArray(policy?.upper) && policy.upper.length > 0;
  if (ranged) frames.forEach((f, k) => {
    const hi = at(policy.upper, f.t), lo = at(policy.lower, f.t); f.data.upper = hi;
    f.data.range = hi == null ? null : `${lo != null ? `${lo.toFixed(2)} to ` : 'up to '}${hi.toFixed(2)}%`;
    f.data.changed = k > 0 && hi != null && frames[k - 1].data.upper != null && hi !== frames[k - 1].data.upper;
  });
  return { ok: frames.length > 0, ranged, asOf: fp.asOf ?? null, windows: refs.map(r => ({ ref: r, label: windowLabel(r) })), frames, note: 'Odds for the 3-month average rate over a forward window (Atlanta Fed Market Probability Tracker, CME 3-month SOFR options), not for a meeting.' };
}
const pc = v => (fin(v) ? `${Math.round(v)}%` : 'n/a');
/** Plain words for one date: the nearest window's hike and cut odds, and which window's hike odds moved most on the present range (a Fed move resets what "above" means). */
export function fedCaption(frames, i) {
  const f = frames?.[i]; if (!f) return '';
  const w = f.data.w[0], rg = f.data.range ? ` (${f.data.range})` : ''; let move = '', k0 = 0;
  for (let k = i; k > 0; k--) if (frames[k].data.changed) { k0 = k + 1; break; }   // the day after the change: the change day itself mixes the two ranges
  const f0 = frames[k0];
  if (f.data.changed) move = ` The Fed's range changed on this date, from ${frames[i - 1].data.range}: the odds before it are against the old range, so a jump here is not by itself a change of view.`;
  else if (f.data.range && i > k0 && f0) {
    const d = f.data.w.map((x, k) => ({ ref: x.ref, d: fin(x.hike) && fin(f0.data.w[k]?.hike) ? x.hike - f0.data.w[k].hike : null })).filter(x => x.d != null).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
    if (d && Math.abs(d.d) >= 5) move = ` Since ${k0 ? niceDate(f0.t) + ', the first full day on this range,' : 'the first day'} the ${windowLabel(d.ref)} window's hike odds are ${d.d > 0 ? 'up' : 'down'} ${Math.abs(Math.round(d.d))} points.`;
  }
  return `${niceDate(f.t)}: for the 3-month window starting ${windowLabel(w.ref)}, the odds of a rate above the range on that day${rg} are ${pc(w.hike)} and below it ${pc(w.cut)}.${move}`;
}

// ── the correlation matrix (Insight, cross-asset) ──────────────────────────────────────────────────────────────────────────
/**
 * The cross-asset correlation matrix as it stood on each of the last `sessions` sessions, from the daily market bundle ({ dates, series }). Each frame is
 * the SAME corrMatrix the board draws, run on the bundle cut at that session, so a frame uses only rows up to its own day (20 and 120 session windows):
 * nothing later leaks in. Cells are rounded to 3 places; `stale` names
 * the markets with no value for the last two rows or more, whose correlations are really as of an earlier day; `moved` marks a 20 session value further from its 120 session one than noise explains.
 */
export function corrFrames(bundle, { sessions = 90, keys = CORR_BASKET } = {}) {
  const dates = bundle?.dates ?? [], series = bundle?.series ?? {};
  if (dates.length < WIN_LONG + 12) return { ok: false, error: 'the daily market bundle is too short for a 120 session correlation', frames: [], keys: [] };
  const have = keys.filter(k => Array.isArray(series[k]));
  if (have.length < 4) return { ok: false, error: 'the daily market bundle lacks the basket', frames: [], keys: [] };
  const frames = []; let noise = null;
  // the last frame is the last day most of the basket has printed, the day the board itself ends on
  const stop = lastFull({ dates, series }, have) + 1;
  for (let e = Math.max(WIN_LONG + 8, stop - sessions); e < stop; e++) {
    const cut = { dates: dates.slice(0, e + 1), series: Object.fromEntries(have.map(k => [k, series[k].slice(0, e + 1)])) };
    const m = corrMatrix(cut, have); noise = m.noise;
    const r = x => (x ? Math.round(x.r20 * 1000) / 1000 : null);
    const stale = have.map(k => { let j = e; while (j >= 0 && !fin(series[k][j])) j--; return { k, to: dates[j] ?? null, behind: e - j }; }).filter(x => x.behind >= 2).map(({ k, to }) => ({ k, to }));
    const top = m.flagged[0] ? { a: m.flagged[0].a, b: m.flagged[0].b, r20: Math.round(m.flagged[0].r20 * 100) / 100, r120: Math.round(m.flagged[0].r120 * 100) / 100 } : null;
    frames.push({ t: dates[e], data: { r: m.cells.map(row => row.map(r)), moved: m.cells.map(row => row.map(c => !!c?.moved)), nMoved: m.flagged.length, nPairs: m.pairs.length, top, stale } });
  }
  return { ok: frames.length > 1, keys: have, frames, noise, short: WIN_SHORT, long: WIN_LONG, asOf: dates[stop - 1] };
}
/** The middle count of ringed pairs over the sessions shown: what a day's count is read against (the pairs overlap, so "5% by chance" is the wrong yardstick). */
export const usualCount = frames => { const a = frames.map(x => x.data.nMoved).sort((x, y) => x - y); return a[Math.floor((a.length - 1) / 2)]; };
export function corrCaption(frames, i, labelOf = k => k) {
  const f = frames?.[i]; if (!f) return '';
  const d = f.data, t = d.top;
  return `${niceDate(f.t)}: ${d.nMoved} of ${d.nPairs} pairs have a ${WIN_SHORT} session correlation further from their ${WIN_LONG} session one than one correlation's own noise. The usual count over these ${frames.length} sessions was ${usualCount(frames)} (the board's own usual count looks back over about three years, so it can differ).${t ? ` Biggest change: ${labelOf(t.a)} and ${labelOf(t.b)}, ${t.r20.toFixed(2)} over ${WIN_SHORT} sessions against ${t.r120.toFixed(2)} over ${WIN_LONG}.` : ''}${d.stale?.length ? ` Behind this date, so read from their last value: ${d.stale.map(x => `${labelOf(x.k)} (${x.to ? niceDate(x.to) : 'none'})`).join(', ')}.` : ''}`;
}

// ── the growth and inflation regime ────────────────────────────────────────────────────────────────────────────────────────
export const REGIME_NAME = { goldilocks: 'Goldilocks', reflation: 'Reflation', stagflation: 'Stagflation', deflation: 'Slowdown' };
export const REGIME_SPANS = [{ v: '36', label: '3 years' }, { v: '60', label: '5 years' }, { v: '120', label: '10 years' }];
const MON = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' });
export const monthLabel = m => MON.format(Date.parse(`${String(m).slice(0, 7)}-01T00:00:00Z`));
/** js/regimeCore.js reads one month behind (lagMonths 1): the row for December is built on data to November. The last data month of a row. */
export const regimeDataMonth = m => { const [y, mo] = String(m).split('-').map(Number); return new Date(Date.UTC(y, mo - 2, 1)).toISOString().slice(0, 7); };

/**
 * /api/regime `history` ([{ m: 'YYYY-MM', growth, inflation, regime }], monthly) -> the last `months` frames. A frame is dated the first of its month.
 * Each month's regime is as COMPUTED TODAY from the macro series as they now stand (revised), one month behind, so a replay shows the
 * history of the regime, not what was known on the day; the note says so. A month with a missing score is dropped, never filled.
 */
export function regimeFrames(doc, { months = 60 } = {}) {
  const h = Array.isArray(doc?.history) ? doc.history : [];
  const good = h.filter(x => x && /^\d{4}-\d{2}$/.test(String(x.m)) && fin(x.growth) && fin(x.inflation) && REGIME_NAME[x.regime]);
  const frames = good.slice(-Math.max(2, months)).map(x => ({ t: `${x.m}-01`, data: { m: x.m, growth: +x.growth, inflation: +x.inflation, regime: x.regime } }));
  return { ok: frames.length > 1, frames, total: good.length, from: good[0]?.m ?? null, error: frames.length > 1 ? null : 'the regime history is not loaded yet' };
}
/** The largest absolute score in the window, for one fixed scale (at least 0.2). */
export const regimeBound = frames => Math.max(0.2, ...(frames ?? []).flatMap(f => [Math.abs(f.data.growth), Math.abs(f.data.inflation)]));
/** Plain words for one month: the regime, the two scores in words, and how long it has lasted. Description only. */
export function regimeCaption(frames, i) {
  const f = frames?.[i]; if (!f) return '';
  const d = f.data; let n = 1; while (i - n >= 0 && frames[i - n].data.regime === d.regime) n++;
  const before = i - n >= 0 ? frames[i - n].data.regime : null;
  const g = d.growth >= 0 ? 'growth above its 12 month average' : 'growth below its 12 month average', p = d.inflation >= 0 ? 'inflation pressure up on 3 months before' : 'inflation pressure down on 3 months before';
  const lasted = i - n < 0 ? `at least ${n} month${n === 1 ? '' : 's'} (the window starts there)` : `${n} month${n === 1 ? '' : 's'}`;
  return `${monthLabel(d.m)} (data to ${monthLabel(regimeDataMonth(d.m))}): ${REGIME_NAME[d.regime]}: ${g} (${d.growth >= 0 ? '+' : '−'}${Math.abs(d.growth).toFixed(2)}), ${p} (${d.inflation >= 0 ? '+' : '−'}${Math.abs(d.inflation).toFixed(2)}). It has lasted ${lasted}${before ? `, after ${REGIME_NAME[before]}` : ''}.`;
}

// ── range used through the London day (the vol clock) ───────────────────────────────────────────────────────────────────────
export const RANGE_MARKETS = ['NQ', 'SPX500', 'GOLD', 'EURUSD', 'GBPUSD', 'USDJPY'];
const PCT = v => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(2) : Math.abs(v).toFixed(1)}%`;

/**
 * /api/replay/day (one market, one London session: one-minute bars [[t ms, o, h, l, c]], the session window and the archived forecast) -> one frame per
 * `stepMs`. A frame at ts uses only bars that had FINISHED by ts (open + 1 minute <= ts): the high and low so far, as a percent of the session open, up and
 * down. `known` is false until the archived forecast existed (computedAt), so a frame never shows a forecast that had not been made yet.
 */
export function rangeFrames(day, { stepMs = 15 * 60e3 } = {}) {
  const win = day?.win;
  // the store's file can start before the session (a Monday carries Sunday evening's bars): the session, and its open, begin at 00:00 London, so the earlier
  // bars are left out (review 2026-12-29: Monday's replay started Sunday 23:15 and measured from Sunday's first price)
  const bars = (Array.isArray(day?.bars) ? day.bars : []).filter(b => !fin(win?.start) || b[0] >= win.start);
  if (!bars.length || !win) return { ok: false, error: 'no price bars are held for that session', frames: [] };
  const open = { price: bars[0][1], t: bars[0][0] };
  if (!(open.price > 0)) return { ok: false, error: 'the session has no usable open', frames: [] };
  const fc = day.forecast && oneSided(day.forecast) ? day.forecast : null;
  const frames = [], path = [];
  let i = 0, hi = -Infinity, lo = Infinity, last = null, nextPath = open.t;
  const lastT = bars[bars.length - 1][0] + 60e3, end = Math.min(win.end, lastT);
  for (let ts = Math.ceil((open.t + 60e3) / stepMs) * stepMs; ts <= end; ts += stepMs) {
    while (i < bars.length && bars[i][0] + 60e3 <= ts) { const b = bars[i++]; if (b[2] > hi) hi = b[2]; if (b[3] < lo) lo = b[3]; last = b; if (b[0] >= nextPath) { path.push([b[0], b[4]]); nextPath = b[0] + 5 * 60e3; } }
    if (!last) continue;
    frames.push({ t: ts, data: { price: last[4], hi, lo, up: (hi - open.price) / open.price * 100, dn: (open.price - lo) / open.price * 100, known: !!fc && (!fin(fc.knownFrom) || ts >= fc.knownFrom) } });
  }
  return { ok: frames.length > 1, error: frames.length > 1 ? null : 'too few finished bars to replay', frames, open, path, fc, win, inst: day.inst ?? null, label: day.label ?? day.inst ?? '', dp: day.dp ?? 2, date: day.date ?? null,
    note: 'Each step uses only bars that had finished by then; the forecast appears from the time it was computed.' };
}
/** The largest share of the forecast median used (up or down) over every frame, and the p75 / median ratio of each side: for one fixed scale. */
export function rangeScale(frames, fc) {
  const s = oneSided(fc); if (!s) return { max: 1.6, p75: { up: null, dn: null } };
  let m = 0; for (const f of frames ?? []) m = Math.max(m, f.data.up / s.up.med, f.data.dn / s.dn.med);
  const r = x => (fin(x.p75) && x.p75 > x.med ? x.p75 / x.med : null), p75 = { up: r(s.up), dn: r(s.dn) };
  return { max: Math.max(1.6, Math.max(p75.up ?? 1.6, p75.dn ?? 1.6) * 1.15, Math.ceil(m * 5) / 5), p75 };
}
/** Plain words for one step: the excursions from the open against the forecast. Description only. */
export function rangeCaption(frames, i, extra) {
  const f = frames?.[i]; if (!f || !extra) return '';
  const d = f.data, fc = extra.fc, who = extra.label;
  const base = `${londonStamp(f.t)}: ${who} has travelled ${PCT(d.up)} above its London open and ${PCT(d.dn)} below it.`;
  if (!fc) return `${base} No forecast was archived for this day.`;
  if (!d.known) return `${base} The day's forecast had not been computed yet (it was made at ${londonStamp(fc.knownFrom)}).`;
  const s = oneSided(fc), u = d.up / s.up.med, w = d.dn / s.dn.med, one = s.up.med === s.dn.med;
  return `${base} On each side of the open a day usually gets ${one ? PCT(s.up.med) : `${PCT(s.up.med)} up and ${PCT(s.dn.med)} down`} (the forecast median)${fin(s.up.p75) && one ? `, with 75% of days inside ${PCT(s.up.p75)}` : ''}: the upside has used ${Math.round(u * 100)}% of the median and the downside ${Math.round(w * 100)}%.`;
}
export const rangeInstLabel = k => INSTRUMENTS[k]?.label ?? k;
