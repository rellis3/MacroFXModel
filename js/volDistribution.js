/**
 * Vol distribution (layer 3): C.OG's "where is vol in its own distribution" state at every 5-minute mark, live.
 * Owner, 2026-12-10. A pure port of the research chain (plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md sections 11-14):
 *   a2_seasonal.deseasonalise (A2 run 3, N = 60)   r~ = r / sqrt(shape(clock minute) x weekday factor [x release factor])
 *   a3_state_vars Inputs / trailing_pct / slot_rel  y_h = log mean r~^2 over the trailing h grid minutes;
 *                                                   L|h = percentile of y_h vs the previous 252 valid sessions every 30 min
 *   c1_calibration.features                        L|5m (slot-relative 5m), G|pair = percentile of the gap S_pair
 * js/volDistribution.test.mjs rebuilds the research values from raw minute returns (be3_distribution_fixture.py).
 *
 * Grid: London minutes 0-1319 (00:00-22:00), weekday sessions with >= 50% of minutes (the research session list;
 * a session that ends under 50% is not a session: do not push it). Mark b = 0..263 is the window ending at minute 5b+4
 * (mark b is known once bar 5b+4 has closed).
 * Release factor: the research has no calendar after 2026-07-02 and applies none (and masks no minutes) after it, so the
 * live chain is r / sqrt(shape x W). Sessions before that carry the research r~ and weekday means in the seed.
 *
 * ROLLING STATE (per instrument; all seeded once from the research by be3_distribution_fixture.py, then rolled live):
 *   sessions  last 60 sessions: minute returns r (shape pool), cap, clock offset, release mask (pre-July only), and
 *             for the last 20 the prefix sums of r~^2 (4-week window)          ~60 x 1320 + 20 x 1321 floats  = 0.85 MB
 *   dmean     last 300 sessions' weekday means (weekday factor: 260 all / 52 same weekday)              300 floats
 *   relHist   per clock key (276 keys), the last 60 (v5, v2h) raw-vol values (slot-relative 5m / 2h)  33k floats = 0.26 MB
 *   pool      last 252 valid sessions x 44 half-hour marks x 11 series (6 y_h, log rel5, 4 gaps)    122k floats = 0.98 MB
 *   speed     per base series (9), the last max-lag x values (up to 10560 for 4w) + 3 EMA values      ~15k floats
 *   spdPool   last 252 valid sessions x 44 marks x 27 speed series                                  300k floats = 2.4 MB
 *   about 2.2 MB of Float64 per instrument for the strip and gaps, 4.6 MB with the speed terms. begin() (once per session) builds the shape, weekday factor, slot-relative
 *   references and the 11 sorted pools; mark() is O(window sessions + log pool) per call.
 * Pure: no I/O, no clock, no Intl (the London / New York clock offset is computed from the DST rules).
 */
export const VD = {
  NMIN: 1320, NKEY: 1380, STEP: 5, PER: 264, POOL_EVERY: 6, YEAR: 252, N_SHAPE: 60, N_ALL: 260, N_WD: 52, MIN_ALL: 60,
  MIN_WD: 20, MIN_KEY: 20, REL_N: 60, REL_MIN: 20, MIN_POOL: 500, CAP: 8, TINY: 1e-300, RT_KEEP: 20, DMEAN_KEEP: 300,
};
export const HZ = { '30m': 30, '2h': 120, '1d': 1320, '1w': 6600, '2w': 13200, '4w': 26400 };
export const LEVELS = ['5m', '30m', '2h', '1d', '1w', '2w', '4w'];
export const GAPS = ['5m-2h', '30m-1d', '2h-1w', '1d-4w'];
const SERIES = [...LEVELS, ...GAPS];                 // pool series: L|5m pools log rel5, L|h pools y_h, G pools S
const NPOOLMARK = VD.PER / VD.POOL_EVERY;            // 44
/** Speed (c1 FAM speed, the U1 'speed' layer): V = EMA_span(x(t) - x(t - lag)) on the 5-minute grid, lag = lm x h,
 *  span = 5 x h (grid steps, a3 steps()), lm in 0.5 / 1 / 2; x = y_h (h = 30m, 2h, 1d, 1w, 4w) or the gap S_pair (h = its
 *  short leg). c1 reads x from the float32 A3 store, so x is rounded to float32 here too (Math.fround) for parity.
 *  Percentile vs the same 252-session pool rule. Keys: V|<h>|<lm>, VG|<pair>|<lm>. */
export const SPEED_BASE = { '30m': 30, '2h': 120, '1d': 1320, '1w': 6600, '4w': 26400, '5m-2h': 5, '30m-1d': 30, '2h-1w': 120, '1d-4w': 1320 };
export const SPEED_LAGS = [0.5, 1.0, 2.0];
export const SPEED_SPAN = 5;
export const steps = minutes => Math.max(1, Math.round(minutes / VD.STEP));    // a3 steps(); the one .5 case (0.5 x 5m) ends at 1 either way
const isGap = bn => bn.includes('-');
export const SPEED_KEYS = Object.keys(SPEED_BASE).flatMap(bn => SPEED_LAGS.map(lm => `${isGap(bn) ? 'VG' : 'V'}|${bn}|${lm.toFixed(1)}`));
/** pandas ewm(span, adjust=False, ignore_na=True).mean() one step, bit for bit (w = null before the first value). */
export function emaStep(w, x, span) {
  const a = 1 / (1 + (span - 1) / 2), old = 1 - a;
  if (w == null || Number.isNaN(w)) return Number.isNaN(x) ? w : x;
  if (Number.isNaN(x) || w === x) return w;
  return (old * w + a * x) / (old + a);
}
const fin = Number.isFinite;

// ------------------------------------------------------------------ calendar
const ymd = s => s.split('-').map(Number);
const dayNum = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;
const sundayOnOrAfter = (y, m, d) => { const t = dayNum(y, m, d); return t + ((7 - new Date(t * 864e5).getUTCDay()) % 7); };
const lastSunday = (y, m) => { const t = dayNum(y, m + 1, 0); return t - new Date(t * 864e5).getUTCDay(); };

/** common.london_minutes_to_key: minutes to add to London minutes >= 12:00 so the afternoon keys on New York time
 *  (0 normally, +60 in the March mismatch weeks, -60 in the late-October one). */
export function clockOffset(date) {
  const [y, m, d] = ymd(date), t = dayNum(y, m, d);
  const bst = t >= lastSunday(y, 3) && t < lastSunday(y, 10);
  const edt = t >= sundayOnOrAfter(y, 3, 8) && t < sundayOnOrAfter(y, 11, 1);
  return Math.round((5 - ((bst ? 1 : 0) - (edt ? -4 : -5))) * 60);
}
/** Monday = 0 (pandas weekday). */
export function weekday(date) { const [y, m, d] = ymd(date); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; }

// ------------------------------------------------------------------ A2: deseasonalise
/** 8 robust sd of the session's non-zero |r| (median x 1.4826); Infinity when the session has no move. */
export function sessionCap(r) {
  const a = [];
  for (const x of r) if (x !== 0) a.push(Math.abs(x));
  if (!a.length) return Infinity;
  return VD.CAP * median(a) * 1.4826;
}

const seg = k => (k >= 1260 ? 3 : k >= 870 ? 2 : k >= 480 ? 1 : 0);   // step edges: 08:00 London, 14:30 / 21:00 NY
const hkey = (m, off) => (m < 720 ? m : m + off);

function pooled(val, cnt) {
  const pv = new Float64Array(VD.NKEY), pc = new Float64Array(VD.NKEY);
  for (let k = 0; k < VD.NKEY; k++) {
    for (let d = -2; d <= 2; d++) {
      const s = k - d;
      if (s < 0 || s >= VD.NKEY || seg(s) !== seg(k)) continue;
      pv[k] += val[s]; pc[k] += cnt[s];
    }
  }
  return { prof: Array.from(pv, (v, k) => v / pc[k]), n: Array.from(pc, c => c / 5) };
}

/**
 * The minute-of-day shape for a session (a2 shape_profile + deseasonalise): the previous <= 60 sessions' capped r^2 by
 * clock key (London before 12:00, New York after), pooled +-2 keys within a step segment, release minutes left out,
 * London-clock fallback where a key was seen in < 20 sessions, normalised to mean 1. pool: [{ r, off, cap, mask }],
 * oldest first (mask: truthy per minute = release window, null = none). Returns Float64Array(1320) or null.
 */
export function shapeFor(pool, off) {
  const vh = new Float64Array(VD.NKEY), ch = new Float64Array(VD.NKEY), vl = new Float64Array(VD.NKEY), cl = new Float64Array(VD.NKEY);
  for (const P of pool) {
    for (let m = 0; m < VD.NMIN; m++) {
      if (P.mask && P.mask[m]) continue;
      const a = Math.min(Math.abs(P.r[m]), P.cap), v = a * a, k = hkey(m, P.off);
      vh[k] += v; ch[k]++; vl[m] += v; cl[m]++;
    }
  }
  const H = pooled(vh, ch), L = pooled(vl, cl);
  const p = new Float64Array(VD.NMIN);
  let pmin = Infinity;
  for (let m = 0; m < VD.NMIN; m++) {
    const k = hkey(m, off);
    let x = H.n[k] >= VD.MIN_KEY ? H.prof[k] : L.prof[m];
    if (!(fin(x) && x > 0)) x = NaN;
    p[m] = x;
    if (x < pmin) pmin = x;
  }
  if (pmin === Infinity) return null;
  let s = 0;
  for (let m = 0; m < VD.NMIN; m++) { if (!fin(p[m])) p[m] = pmin; s += p[m]; }
  const mean = s / VD.NMIN;
  for (let m = 0; m < VD.NMIN; m++) p[m] /= mean;
  return p;
}

/** The session's mean shape-adjusted capped r^2 outside release windows (feeds the weekday factor). */
export function dayMean(r, cap, shape, mask) {
  let s = 0, n = 0;
  for (let m = 0; m < VD.NMIN; m++) {
    if (mask && mask[m]) continue;
    const a = Math.min(Math.abs(r[m]), cap), v = a * a / shape[m];
    if (fin(v)) { s += v; n++; }
  }
  return n ? s / n : NaN;
}

/** Weekday factor: mean dmean of the last 52 same-weekday sessions (>= 20) / the last 260 sessions (>= 60), else 1.
 *  hist: [{ wd, dmean }] for every session before this one, oldest first. */
export function weekdayFactor(hist, wd) {
  const avg = (arr, min) => { let s = 0, n = 0; for (const x of arr) if (fin(x)) { s += x; n++; } return n >= min ? s / n : NaN; };
  const all = avg(hist.slice(-VD.N_ALL).map(h => h.dmean), VD.MIN_ALL);
  const same = avg(hist.filter(h => h.wd === wd).slice(-VD.N_WD).map(h => h.dmean), VD.MIN_WD);
  return fin(all) && fin(same) ? same / all : 1;
}

/** r~ = r / sqrt(shape x W) (no release factor after the calendar end); NaN / inf -> 0 as the research. */
export function rtilde(r, shape, W) {
  const out = new Float64Array(r.length);
  for (let m = 0; m < r.length; m++) { const v = r[m] / Math.sqrt(shape[m] * W); out[m] = fin(v) ? v : 0; }
  return out;
}

// ------------------------------------------------------------------ A3 / C1 building blocks
export function median(a) {
  const s = Float64Array.from(a).sort(), n = s.length;
  return n % 2 ? s[(n - 1) >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
}
/** a3 trailing_pct: share of the pool <= x (pool sorted ascending, finite); NaN when x is not finite or pool < 500. */
export function pct(sorted, x) {
  if (!sorted || !fin(x)) return NaN;
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] <= x) lo = mid + 1; else hi = mid; }
  return lo / sorted.length;
}
export function sortedPool(values) {
  const a = Float64Array.from(values.filter(fin)).sort();
  return a.length >= VD.MIN_POOL ? a : null;
}
export function prefixSq(x) {
  const c = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) c[i + 1] = c[i] + x[i] * x[i];
  return c;
}
/** Sum of the squared series over the k grid minutes ending at minute m of the current session (prefix cur), reaching
 *  back through prev (prefix sums, newest LAST; null = unavailable). NaN when the window needs a missing session. */
export function windowSum(cur, prev, m, k) {
  let need = k;
  const take = Math.min(m + 1, need);
  let s = cur[m + 1] - cur[m + 1 - take];
  need -= take;
  for (let j = prev.length - 1; need > 0; j--) {
    const P = prev[j];
    if (j < 0 || !P) return NaN;
    if (need >= VD.NMIN) { s += P[VD.NMIN]; need -= VD.NMIN; } else { s += P[VD.NMIN] - P[VD.NMIN - need]; need = 0; }
  }
  return s;
}
const lg = x => Math.log(Math.max(x, VD.TINY));   // np.log(np.maximum(x, TINY)): NaN stays NaN

// ------------------------------------------------------------------ rolling state
export class VolDistState {
  constructor() {
    this.sessions = [];          // { date, off, wd, r, cap, mask, rtcs (prefix r~^2 | null), r2cs (prefix r^2) }
    this.dmean = [];             // { wd, dmean }
    this.relHist = new Map();    // clock key -> { v5: [], v2h: [] } (oldest first, <= 60)
    this.pool = [];              // Float64Array(11 x 44) per valid session, oldest first, <= 252
    this.spd = null;             // { base: { buf: [x history, <= max lag], ema: [w per lag] } } once seeded
    this.spdPool = [];           // Float64Array(27 x 44) per valid session
  }

  /** Seed the speed state: { base: { buf: [...last max-lag x values], ema: [w | null per lag] } } at a session boundary. */
  seedSpeed(obj) {
    this.spd = {};
    for (const [bn, v] of Object.entries(obj)) this.spd[bn] = { buf: v.buf.map(x => (x == null ? NaN : x)), ema: v.ema.slice() };
  }

  /** Speeds at marks 0..marks.length-1 of the running session from the state at the session start; commit rolls it. */
  _speed(marks, commit) {
    const out = marks.map(() => ({}));
    if (!this.spd) return out;
    for (const [bn, hmin] of Object.entries(SPEED_BASE)) {
      const st = this.spd[bn], buf = st.buf, gap = isGap(bn);
      const cur = marks.map(v => Math.fround(gap ? v.S[bn] : v.y[bn]));
      const get = t => (t >= 0 ? cur[t] : buf.length + t >= 0 ? buf[buf.length + t] : NaN);
      SPEED_LAGS.forEach((lm, li) => {
        const lag = steps(lm * hmin), span = steps(SPEED_SPAN * hmin), key = SPEED_KEYS[Object.keys(SPEED_BASE).indexOf(bn) * 3 + li];
        let w = st.ema[li];
        for (let t = 0; t < cur.length; t++) {
          w = emaStep(w, get(t) - get(t - lag), span);
          out[t][key] = w == null ? NaN : w;
        }
        if (commit) st.ema[li] = w;
      });
      if (commit) {
        const keep = steps(SPEED_LAGS[SPEED_LAGS.length - 1] * hmin);
        st.buf = buf.concat(cur).slice(-keep);
      }
    }
    return out;
  }

  /** Seed the slot-relative history: { key: [[v5...], [v2h...]] } (oldest first). */
  seedRel(obj) {
    for (const [k, [a, b]] of Object.entries(obj)) this.relHist.set(Number(k), { v5: a.slice(-VD.REL_N), v2h: b.slice(-VD.REL_N) });
  }

  /** Start a session: shape, weekday factor, slot-relative references and sorted percentile pools. */
  begin(date) {
    const off = clockOffset(date), wd = weekday(date);
    const shape = this.sessions.length ? shapeFor(this.sessions.slice(-VD.N_SHAPE), off) : null;
    const W = weekdayFactor(this.dmean, wd);
    const keys = [], ref5 = [], ref2h = [];
    for (let b = 0; b < VD.PER; b++) {
      const k = hkey(b * VD.STEP, off), h = this.relHist.get(k);
      keys.push(k);
      const ok = h && h.v5.length >= VD.REL_MIN;
      ref5.push(ok ? median(h.v5) : NaN);
      ref2h.push(ok ? median(h.v2h) : NaN);
    }
    let pools = null;
    if (this.pool.length >= VD.YEAR) {
      pools = {};
      SERIES.forEach((nm, si) => {
        const vals = [];
        for (const row of this.pool) for (let q = 0; q < NPOOLMARK; q++) vals.push(row[si * NPOOLMARK + q]);
        pools[nm] = sortedPool(vals);
      });
    }
    let spdPools = null;
    if (this.spdPool.length >= VD.YEAR) {
      spdPools = {};
      SPEED_KEYS.forEach((k, si) => {
        const vals = [];
        for (const row of this.spdPool) for (let q = 0; q < NPOOLMARK; q++) vals.push(row[si * NPOOLMARK + q]);
        spdPools[k] = sortedPool(vals);
      });
    }
    return { date, off, wd, shape, W, keys, ref5, ref2h, pools, spdPools };
  }

  /** r~ for the session (null when there is no shape yet). */
  rtilde(ctx, r) { return ctx.shape ? rtilde(r, ctx.shape, ctx.W) : null; }

  /** Values at mark b from prefix sums (internal). */
  _at(ctx, rtcs, r2cs, b) {
    const m = b * VD.STEP + VD.STEP - 1, prevRt = this.sessions.slice(-VD.RT_KEEP).map(s => s.rtcs);
    const last = this.sessions[this.sessions.length - 1];
    const y = {};
    for (const [h, k] of Object.entries(HZ)) y[h] = rtcs ? lg(windowSum(rtcs, prevRt, m, k) / k) : NaN;
    const v5 = windowSum(r2cs, [], m, 5) / 5;
    const v2h = windowSum(r2cs, last ? [last.r2cs] : [null], m, 120) / 120;
    const rel5 = ctx.ref5[b] > 0 ? v5 / ctx.ref5[b] : NaN, rel2h = ctx.ref2h[b] > 0 ? v2h / ctx.ref2h[b] : NaN;
    const S = { '5m-2h': lg(rel5) - lg(rel2h), '30m-1d': y['30m'] - y['1d'], '2h-1w': y['2h'] - y['1w'], '1d-4w': y['1d'] - y['4w'] };
    const raw = { '5m': Math.log(Math.max(rel5, 1e-300)), ...y, ...S };
    const L = {}, G = {};
    for (const h of LEVELS) L[h] = pct(ctx.pools?.[h], raw[h]);
    for (const p of GAPS) G[p] = pct(ctx.pools?.[p], S[p]);
    return { b, y, v5, v2h, rel5, rel2h, S, raw, L, G };
  }

  /** The state at mark b of the running session. r: the session's minute returns so far (at least to minute 5b+4). */
  mark(ctx, r, b) {
    const rr = Float64Array.from({ length: VD.NMIN }, (_, i) => (fin(r[i]) ? r[i] : 0));
    const rt = this.rtilde(ctx, rr), rtcs = rt ? prefixSq(rt) : null, r2cs = prefixSq(rr);
    if (!this.spd) return this._at(ctx, rtcs, r2cs, b);
    return this.marksTo(ctx, r, b)[b];
  }

  /** Every mark 0..b of the running session (same values as mark(ctx, r, q) for each q). */
  marksTo(ctx, r, b) {
    const rr = Float64Array.from({ length: VD.NMIN }, (_, i) => (fin(r[i]) ? r[i] : 0));
    const rt = this.rtilde(ctx, rr), rtcs = rt ? prefixSq(rt) : null, r2cs = prefixSq(rr);
    const marks = [];
    for (let q = 0; q <= b; q++) marks.push(this._at(ctx, rtcs, r2cs, q));
    if (!this.spd) return marks;
    const V = this._speed(marks, false);
    marks.forEach((v, q) => { v.V = V[q]; v.VP = {}; for (const k of SPEED_KEYS) v.VP[k] = pct(ctx.spdPools?.[k], V[q][k]); });
    return marks;
  }

  /**
   * Close the session and roll the state. opts: { r (1320 minute returns), valid (bool: >= 50% bars and in the stats
   * window), mask (release minutes; only pre-July seed sessions), rt (seed: the research r~ instead of computing it),
   * dmean (seed: the research weekday mean), skipRel / skipPool (the seed already holds this session) }.
   * Returns the values at all 264 marks.
   */
  end(ctx, opts) {
    const r = Float64Array.from(opts.r, x => (fin(x) ? x : 0));
    const cap = sessionCap(r);
    const rt = opts.rt ? Float64Array.from(opts.rt) : this.rtilde(ctx, r);
    const rtcs = rt ? prefixSq(rt) : null, r2cs = prefixSq(r);
    const marks = [];
    for (let b = 0; b < VD.PER; b++) marks.push(this._at(ctx, rtcs, r2cs, b));
    if (this.spd && !opts.skipPool) {
      const V = this._speed(marks, true);
      marks.forEach((v, b) => { v.V = V[b]; v.VP = {}; for (const k of SPEED_KEYS) v.VP[k] = pct(ctx.spdPools?.[k], V[b][k]); });
      if (opts.valid) {
        const row = new Float64Array(SPEED_KEYS.length * NPOOLMARK);
        SPEED_KEYS.forEach((k, si) => { for (let q = 0; q < NPOOLMARK; q++) row[si * NPOOLMARK + q] = V[q * VD.POOL_EVERY][k]; });
        this.spdPool.push(row);
        if (this.spdPool.length > VD.YEAR) this.spdPool.shift();
      }
    }
    if (!opts.skipRel) {
      marks.forEach((v, b) => {
        const k = ctx.keys[b];
        if (!this.relHist.has(k)) this.relHist.set(k, { v5: [], v2h: [] });
        const h = this.relHist.get(k);
        h.v5.push(v.v5); h.v2h.push(v.v2h);
        if (h.v5.length > VD.REL_N) { h.v5.shift(); h.v2h.shift(); }
      });
    }
    if (opts.valid && !opts.skipPool) {
      const row = new Float64Array(SERIES.length * NPOOLMARK);
      SERIES.forEach((nm, si) => { for (let q = 0; q < NPOOLMARK; q++) row[si * NPOOLMARK + q] = marks[q * VD.POOL_EVERY].raw[nm]; });
      this.pool.push(row);
      if (this.pool.length > VD.YEAR) this.pool.shift();
    }
    const dm = opts.dmean != null ? opts.dmean : ctx.shape ? dayMean(r, cap, ctx.shape, opts.mask) : NaN;
    this.dmean.push({ wd: ctx.wd, dmean: dm });
    if (this.dmean.length > VD.DMEAN_KEEP) this.dmean.shift();
    this.sessions.push({ date: ctx.date, off: ctx.off, wd: ctx.wd, r, cap, mask: opts.mask || null, rtcs, r2cs });
    if (this.sessions.length > VD.N_SHAPE) this.sessions.shift();
    for (let j = 0; j < this.sessions.length - VD.RT_KEEP; j++) this.sessions[j].rtcs = null;   // only 20 needed
    return { marks, rt, dmean: dm, cap };
  }
}

// ------------------------------------------------------------------ snapshot (server store: R2 JSON, exact Float64)
const enc = rows => Buffer.from(Float64Array.from(rows.flatMap(a => Array.from(a))).buffer).toString('base64');
const dec = (s, n) => {
  const b = Buffer.from(s, 'base64'), a = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return n ? Array.from({ length: a.length / n }, (_, i) => a.slice(i * n, (i + 1) * n)) : a;
};
const nn = a => a.map(x => (fin(x) ? x : null));
const un = a => a.map(x => (x == null ? NaN : x));
const NPR = SERIES.length * NPOOLMARK, NSP = SPEED_KEYS.length * NPOOLMARK;

/** The whole rolling state as plain JSON (Float64 blocks in base64, so a reload is bit-exact). */
export function dumpState(st, meta = {}) {
  const S = st.sessions, rtIdx = S.map((s, i) => (s.rtcs ? i : -1)).filter(i => i >= 0);
  return {
    v: 1, ...meta,
    sessions: S.map(s => ({ date: s.date, off: s.off, wd: s.wd, cap: s.cap, mask: s.mask ? Array.from(s.mask.keys()).filter(i => s.mask[i]) : null })),
    r: enc(S.map(s => s.r)), rtIdx, rtcs: enc(rtIdx.map(i => S[i].rtcs)),
    dmean: st.dmean.map(d => [d.wd, fin(d.dmean) ? d.dmean : null]),
    relHist: Object.fromEntries([...st.relHist].map(([k, h]) => [k, [nn(h.v5), nn(h.v2h)]])),
    pool: enc(st.pool), spdPool: enc(st.spdPool),
    spd: st.spd ? Object.fromEntries(Object.entries(st.spd).map(([bn, v]) => [bn, { buf: enc([v.buf]), ema: v.ema.map(x => (x == null || !fin(x) ? null : x)) }])) : null,
  };
}

/** Rebuild a VolDistState from dumpState output. */
export function loadState(j) {
  const st = new VolDistState(), R = dec(j.r, VD.NMIN), RT = j.rtIdx.length ? dec(j.rtcs, VD.NMIN + 1) : [];
  st.sessions = j.sessions.map((s, i) => {
    let mask = null;
    if (s.mask) { mask = new Uint8Array(VD.NMIN); for (const m of s.mask) mask[m] = 1; }
    return { date: s.date, off: s.off, wd: s.wd, cap: s.cap, mask, r: R[i], r2cs: prefixSq(R[i]), rtcs: null };
  });
  j.rtIdx.forEach((i, k) => { st.sessions[i].rtcs = RT[k]; });
  st.dmean = j.dmean.map(([wd, d]) => ({ wd, dmean: d == null ? NaN : d }));
  for (const [k, [a, b]] of Object.entries(j.relHist)) st.relHist.set(Number(k), { v5: un(a), v2h: un(b) });
  st.pool = j.pool ? dec(j.pool, NPR) : [];
  st.spdPool = j.spdPool ? dec(j.spdPool, NSP) : [];
  if (j.spd) { st.spd = {}; for (const [bn, v] of Object.entries(j.spd)) st.spd[bn] = { buf: Array.from(dec(v.buf)), ema: v.ema.slice() }; }
  return st;
}
