/**
 * CORE BRAIN, layer 3: the Multiverse live cloud (plans/MULTIVERSE_ENGINE.md, forge/MULTIVERSE_ENGINE_PREREG.md).
 *
 * The rest of today's London session (to 22:00) for one market, drawn from every library day (a real past session, in
 * sigma_pt units) weighted by what is known now: vol momentum, the calendar tag, the weekday, recency and, once the
 * session has started, the range already used and the realised variance so far. Every day enters twice, as itself and
 * mirrored, so the cloud is symmetric about the current price: it says how far, never which way (direction from
 * analogues is banked null). No random draws: the same inputs always give the same cloud.
 * Reference implementation: scripts/multiverse-engine/common.py; js/core/multiverse.test.mjs holds the two to the same
 * numbers on js/core/multiverse.fixture.json.
 *
 * Pure. I/O lives in js/multiverseRoutes.js.
 */

export const VERSION = 'multiverse-1';
export const SLOT_MIN = 15;
export const SLOTS = 88;                 // 00:00-22:00 London
export const SIGMA_LOOKBACK = 10;
export const VOLMOM_LOOKBACK = 3;
export const KERNEL = { bwVolmom: 0.35, bwRange: 0.5, bwRv: 0.5, tagMiss: 0.35, wdMiss: 0.8, halfLifeYears: 4, rvEps: 1e-4 };
export const TAGS = { none: 0, high: 1, us_t1: 2 };
export const QS = [0.05, 0.25, 0.5, 0.75, 0.95];
export const NOTE = 'The spread of the rest of today, drawn from past London sessions like this one (vol, calendar, weekday, the range used so far). ' +
  'Symmetric by design: it says how far a market can still travel, never which way. A description, not a forecast of direction or advice.';

// ── decoding the library ───────────────────────────────────────────────────────────────────────────────────────

function b64bytes(s) {
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(s, 'base64'));
  const bin = atob(s), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function i16(s, scale) {
  const b = b64bytes(s), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = b.byteLength / 2, out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = dv.getInt16(i * 2, true) / scale;
  return out;
}
export const dayNumber = d => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000);

/** The R2 export (scripts/multiverse-engine/common.py live_export) -> arrays. */
export function decodeLibrary(j) {
  if (!j || j.v !== 1 || j.slots !== SLOTS || j.slotMin !== SLOT_MIN) throw new Error('multiverse: library version or shape not supported');
  return {
    inst: j.inst, dev: !!j.dev, source: j.source, n: j.n, slots: j.slots, dates: j.dates,
    dnum: Int32Array.from(j.dates, dayNumber), sigma: Float64Array.from(j.sigma), volmom: Float64Array.from(j.volmom),
    tag: Int8Array.from(j.tag), wd: Int8Array.from(j.wd), C: i16(j.c, j.scale), H: i16(j.h, j.scale), L: i16(j.l, j.scale),
  };
}

function b64of(bytes) {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function encI16(rows, sig, scale) {
  const out = new Uint8Array(rows.length * SLOTS * 2), dv = new DataView(out.buffer);
  rows.forEach((r, i) => { for (let s = 0; s < SLOTS; s++) dv.setInt16((i * SLOTS + s) * 2, Math.max(-32767, Math.min(32767, Math.round(r[s] / sig[i] * scale))), true); });
  return b64of(out);
}
const SCALE = 1000;

/**
 * A library built from 15-minute bars, in the R2 export format (common.py sessions_from_bars + build_library + live_export):
 * every complete past London session, sigma_pt and vol momentum from the 10 and 3 sessions before it, the weekday, and a
 * calendar tag from tagOf(date) (0 when no history of the calendar is held). Sessions on or after `before` are left out.
 */
export function libraryFromBars(inst, bars, { before, nowMs = Date.now(), source = 'oanda-m15-server', dev = false, tagOf = () => TAGS.none } = {}) {
  const sess = sessionsFromBars(bars, nowMs).filter(s => s.done === SLOTS && (!before || s.date < before));
  const rv = sess.map(s => sessionRv(s.C)), keep = [], sigma = [], volmom = [];
  for (let i = SIGMA_LOOKBACK; i < sess.length; i++) {
    let m10 = 0, m3 = 0;
    for (let j = i - SIGMA_LOOKBACK; j < i; j++) m10 += rv[j];
    for (let j = i - VOLMOM_LOOKBACK; j < i; j++) m3 += rv[j];
    m10 /= SIGMA_LOOKBACK; m3 /= VOLMOM_LOOKBACK;
    if (m10 > 0) { keep.push(sess[i]); sigma.push(Math.sqrt(m10)); volmom.push(m3 / m10); }
  }
  const dates = keep.map(s => s.date);
  return { v: 1, inst, source, dev, slotMin: SLOT_MIN, slots: SLOTS, scale: SCALE, sigmaLookback: SIGMA_LOOKBACK, n: keep.length, dates, sigma, volmom,
    tag: dates.map(d => tagOf(d) | 0), wd: dates.map(d => (new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))).getUTCDay() + 6) % 7),
    c: encI16(keep.map(s => s.C), sigma, SCALE), h: encI16(keep.map(s => s.H), sigma, SCALE), l: encI16(keep.map(s => s.L), sigma, SCALE) };
}

// ── live sessions from 15-minute bars ──────────────────────────────────────────────────────────────────────────

const _fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' });
export function londonParts(ms) {
  const p = Object.fromEntries(_fmt.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, mins: +p.hour * 60 + +p.minute, weekday: p.weekday };
}

/**
 * Bars ({ t: open epoch seconds, o, h, l, c }, any timeframe dividing 15 min) -> London sessions in 15-minute slots, as
 * common.py sessions_from_bars: cumulative log returns of each slot's close/high/low from the session open; a missing
 * slot carries the last close. `done` = slots completed by `nowMs` (88 for a past session).
 */
export function sessionsFromBars(bars, nowMs = Date.now(), minFill = 0.6) {
  const by = new Map();
  for (const b of bars ?? []) {
    if (![b.o, b.h, b.l, b.c].every(Number.isFinite)) continue;
    const lp = londonParts(b.t * 1000);
    if (lp.mins >= SLOTS * SLOT_MIN || lp.weekday === 'Sat' || lp.weekday === 'Sun') continue;
    if (!by.has(lp.date)) by.set(lp.date, []);
    by.get(lp.date).push({ ...b, slot: Math.floor(lp.mins / SLOT_MIN) });
  }
  const now = londonParts(nowMs), out = [];
  for (const [date, bs] of [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    bs.sort((a, b) => a.t - b.t);
    const isToday = date === now.date;
    const done = isToday ? Math.min(SLOTS, Math.floor(now.mins / SLOT_MIN)) : SLOTS;
    const filled = new Set(bs.map(b => b.slot)).size;
    if (!isToday && filled < minFill * SLOTS) continue;
    const open = bs[0].o, c = new Array(SLOTS).fill(null), h = new Array(SLOTS).fill(null), l = new Array(SLOTS).fill(null);
    for (const b of bs) {
      if (b.slot >= done) continue;                         // a forming slot is not used
      c[b.slot] = b.c; h[b.slot] = h[b.slot] == null ? b.h : Math.max(h[b.slot], b.h); l[b.slot] = l[b.slot] == null ? b.l : Math.min(l[b.slot], b.l);
    }
    let last = open;
    const C = [], H = [], L = [];
    for (let s = 0; s < done; s++) {
      if (c[s] == null) { c[s] = last; h[s] = last; l[s] = last; }
      last = c[s];
      C.push(Math.log(c[s] / open)); H.push(Math.log(Math.max(h[s], c[s]) / open)); L.push(Math.log(Math.min(l[s], c[s]) / open));
    }
    out.push({ date, open, done, C, H, L, last, lastT: bs[bs.length - 1].t });
  }
  return out;
}

export function sessionRv(C) { let s = 0, p = 0; for (const x of C) { s += (x - p) ** 2; p = x; } return s; }

/** sigma_pt and vol momentum for `date` from the complete sessions before it (common.py sigma_and_volmom). */
export function sigmaFor(sessions, date) {
  const prev = sessions.filter(s => s.date < date && s.done === SLOTS).map(s => sessionRv(s.C));
  if (prev.length < SIGMA_LOOKBACK) return null;
  const m10 = prev.slice(-SIGMA_LOOKBACK).reduce((a, b) => a + b, 0) / SIGMA_LOOKBACK;
  const m3 = prev.slice(-VOLMOM_LOOKBACK).reduce((a, b) => a + b, 0) / VOLMOM_LOOKBACK;
  return m10 > 0 ? { sigma: Math.sqrt(m10), volmom: m3 / m10, sessions: prev.length } : null;
}

/** Calendar tag of a date for an instrument's currencies (common.py tags_for): live events { country, event, impact, time }. */
const CCY_COUNTRY = { USD: ['US', 'USD'], EUR: ['EU', 'EUR', 'DE', 'FR', 'IT'], GBP: ['GB', 'UK', 'GBP'], JPY: ['JP', 'JPY'], AUD: ['AU', 'AUD'], NZD: ['NZ', 'NZD'], CAD: ['CA', 'CAD'], CHF: ['CH', 'CHF'] };
const US_T1 = /payroll|nonfarm|non farm|inflation rate|consumer price|\bcpi\b|producer price|\bppi\b|fed interest rate decision|fomc statement|fomc economic projections|fed press conference|federal funds rate/i;
const US_T1_EX = /revision|weekly|adp|expectations|speech|minutes/i;
export function instCcys(inst) {
  const i = String(inst).toUpperCase();
  if (/^[A-Z]{6}$/.test(i) && CCY_COUNTRY[i.slice(0, 3)] && CCY_COUNTRY[i.slice(3)]) return [i.slice(0, 3), i.slice(3)];
  return { DE30: ['EUR'], UK100: ['GBP'] }[i] ?? ['USD'];
}
export function tagFor(inst, date, events) {
  const ccys = instCcys(inst), countries = new Set(ccys.flatMap(c => CCY_COUNTRY[c] ?? []));
  let tag = TAGS.none;
  for (const e of events ?? []) {
    const d = londonParts(Number.isFinite(e.time) ? e.time : Date.parse(e.time ?? e.date)).date;
    if (d !== date || String(e.impact).toLowerCase() !== 'high') continue;
    const c = String(e.country ?? '').toUpperCase();
    if (ccys.includes('USD') && CCY_COUNTRY.USD.includes(c) && US_T1.test(e.event ?? '') && !US_T1_EX.test(e.event ?? '')) return TAGS.us_t1;
    if (countries.has(c)) tag = TAGS.high;
  }
  return tag;
}

// ── the cloud ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Range used and realised variance over the first k completed slots, in sigma units (common.py so_far). */
export function soFar(C, H, L, k, off = 0) {
  if (k <= 0) return { range: 0, rv: 0 };
  let hi = 0, lo = 0, rv = 0, p = 0;
  for (let s = 0; s < k; s++) { hi = Math.max(hi, H[off + s]); lo = Math.min(lo, L[off + s]); rv += (C[off + s] - p) ** 2; p = C[off + s]; }
  return { range: hi - lo, rv };
}

/** One weight per library day (its mirror shares it). today: { volmom, tag, wd, date, range, rv }. */
export function weights(lib, upto, today, k, clock = false) {
  const K = KERNEL, w = new Float64Array(upto);
  if (clock) return w.fill(1);
  const t = dayNumber(today.date), S = lib.slots;
  for (let j = 0; j < upto; j++) {
    let x = Math.exp(-0.5 * (Math.log(today.volmom / lib.volmom[j]) / K.bwVolmom) ** 2);
    if (k > 0) {
      const f = soFar(lib.C, lib.H, lib.L, k, j * S);
      x *= Math.exp(-0.5 * ((today.range - f.range) / K.bwRange) ** 2);
      x *= Math.exp(-0.5 * (Math.log((today.rv + K.rvEps) / (f.rv + K.rvEps)) / K.bwRv) ** 2);
    }
    x *= lib.tag[j] === today.tag ? 1 : K.tagMiss;
    x *= lib.wd[j] === today.wd ? 1 : K.wdMiss;
    x *= 0.5 ** (Math.max(t - lib.dnum[j], 0) / 365.25 / K.halfLifeYears);
    w[j] = x;
  }
  return w;
}

/** Rest-of-session outcomes from slot k, sigma units; index j = the day, j + upto = its mirror (common.py futures). */
export function futures(lib, upto, k) {
  const S = lib.slots, n2 = 2 * upto, close = new Float64Array(n2), up = new Float64Array(n2), dn = new Float64Array(n2), range = new Float64Array(n2);
  for (let j = 0; j < upto; j++) {
    const o = j * S, base = k > 0 ? lib.C[o + k - 1] : 0, c = lib.C[o + S - 1] - base;
    let hi = -Infinity, lo = Infinity;
    for (let s = k; s < S; s++) { hi = Math.max(hi, lib.H[o + s]); lo = Math.min(lo, lib.L[o + s]); }
    let u = Math.max(hi - base, c, 0), d = Math.min(lo - base, c, 0);
    close[j] = c; up[j] = u; dn[j] = d; range[j] = u - d;
    close[j + upto] = -c; up[j + upto] = -d; dn[j + upto] = -u; range[j + upto] = u - d;
  }
  return { close, up, dn, range };
}

/** Indices sorted by value, ties by index (matches numpy's stable argsort on the same concatenated order). */
function order(x) { return Array.from(x.keys()).sort((a, b) => x[a] - x[b] || a - b); }

/** Inverted-CDF weighted quantile: the smallest x whose cumulative weight share reaches q (common.py wquantile). */
export function wquantile(x, w, q, ord = order(x)) {
  let tot = 0; for (const i of ord) tot += w[i];
  let cum = 0;
  for (const i of ord) { cum += w[i]; if (cum / tot >= q - 1e-12) return x[i]; }
  return x[ord[ord.length - 1]];
}
export function wquantiles(x, w, qs = QS) { const o = order(x); return qs.map(q => wquantile(x, w, q, o)); }

/** CRPS of the weighted sample at y: sum w|x - y| - 0.5 sum sum w_i w_j |x_i - x_j| (common.py wcrps). */
export function wcrps(x, w, y) {
  const o = order(x); let tot = 0; for (const i of o) tot += w[i];
  let before = 0, a = 0, b = 0;
  for (const i of o) { const wi = w[i] / tot, after = 1 - before - wi; a += wi * Math.abs(x[i] - y); b += wi * x[i] * (before - after); before += wi; }
  return a - b;
}

/** CRPS from equally spaced quantiles (q = 1..99 %): 2 x mean pinball loss. Used to score stored snapshots. */
export function crpsFromQuantiles(qv, y) {
  let s = 0; const n = qv.length;
  for (let i = 0; i < n; i++) { const q = (i + 1) / (n + 1), d = y - qv[i]; s += d >= 0 ? q * d : (q - 1) * d; }
  return 2 * s / n;
}

/** Deterministic systematic resampling: n indices drawn in proportion to w, offset from a string seed. */
export function systematic(w, n, seed = '') {
  let h = 2166136261; for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const u0 = (h % 100000) / 100000 / n;
  let tot = 0; for (const x of w) tot += x;
  const out = []; let cum = w[0] / tot, i = 0;
  for (let m = 0; m < n; m++) { const u = u0 + m / n; while (cum < u && i < w.length - 1) { i++; cum += w[i] / tot; } out.push(i); }
  return out;
}

/**
 * The cloud for a market now.
 *   lib     decodeLibrary output; upto = how many library days may be used (point in time: days before today)
 *   today   { date, volmom, tag, wd, range, rv } (range/rv in sigma units over the k completed slots)
 *   k       completed slots today (0 before 00:15 London)
 *   price   the price now; sigma = today's sigma_pt (log units); levels = prices to give touch odds for
 * Returns prices: per future slot the 5/25/50/75/95 % band, the 22:00 close and remaining-range quantiles, touch odds,
 * sample paths for drawing, the effective sample size, and the q01..q99 close/range quantiles in sigma units (snapshots).
 */
export function cloud(lib, { upto = lib.n, today, k, price, sigma, levels = [], nPaths = 160, clock = false, seed = '', fine = false }) {
  const S = lib.slots, w1 = weights(lib, upto, today, k, clock), n2 = 2 * upto, w = new Float64Array(n2);
  w.set(w1, 0); w.set(w1, upto);
  let sw = 0, sw2 = 0; for (const x of w) { sw += x; sw2 += x * x; }
  const f = futures(lib, upto, k), px = z => price * Math.exp(sigma * z);
  const bands = [];
  const col = new Float64Array(n2);
  for (let s = k; s < S; s++) {
    for (let j = 0; j < upto; j++) { const o = j * S, base = k > 0 ? lib.C[o + k - 1] : 0, v = lib.C[o + s] - base; col[j] = v; col[j + upto] = -v; }
    bands.push({ slot: s + 1, q: wquantiles(col, w).map(px) });       // price at the END of slot s
  }
  const touch = levels.filter(Number.isFinite).map(level => {
    const z = Math.log(level / price) / sigma;
    let hit = 0; for (let i = 0; i < n2; i++) if (z >= 0 ? f.up[i] >= z : f.dn[i] <= z) hit += w[i];
    return { level, z, p: hit / sw };
  });
  const picks = systematic(w, nPaths, `${lib.inst}|${today.date}|${k}`);
  // Each drawn path carries the six numbers the kernel judged its day on, so a reader can be shown WHY that future is
  // in the picture and how heavily it counts (js/terminal/riverTree.js explainPath). They are the kernel's own inputs,
  // not a retelling: weights() above multiplies exactly these together.
  const tnum = dayNumber(today.date), p6 = x => +x.toPrecision(6);
  const paths = picks.map(i => {
    const j = i % upto, sg = i < upto ? 1 : -1, o = j * S, base = k > 0 ? lib.C[o + k - 1] : 0, pts = [];
    for (let s = k; s < S; s++) pts.push(+px(sg * (lib.C[o + s] - base)).toPrecision(8));
    const sf = soFar(lib.C, lib.H, lib.L, k, o);
    return { pts, j, date: lib.dates[j], mirror: sg < 0, w: p6(w1[j]), volmom: p6(lib.volmom[j]), range: p6(sf.range), rv: p6(sf.rv),
      tag: lib.tag[j], wd: lib.wd[j], ageYears: +(Math.max(tnum - lib.dnum[j], 0) / 365.25).toPrecision(4) };
  });
  const out = {
    k, ess: sw * sw / sw2, upto, clock, bands,
    close: wquantiles(f.close, w).map(px), closeZ: wquantiles(f.close, w),
    range: wquantiles(f.range, w).map(z => price * (Math.exp(sigma * z) - 1)), rangeZ: wquantiles(f.range, w),
    touch, paths, kernel: KERNEL, todayK: { date: today.date, volmom: today.volmom, range: today.range, rv: today.rv, tag: today.tag, wd: today.wd },
  };
  if (fine) { const qs = Array.from({ length: 99 }, (_, i) => (i + 1) / 100); out.fineClose = wquantiles(f.close, w, qs); out.fineRange = wquantiles(f.range, w, qs); }
  return out;
}

/**
 * THE STATE A BUNDLE OF FUTURES WILL STAND IN at slot `s`: the session high, low and price its member paths average, in
 * price, taking in the day already run.
 *
 * WHY IT IS NOT READ OFF THE DRAWN PATHS. A drawn path carries one price per slot, its CLOSE, and a junction's state is
 * the session RANGE, which needs the highs and lows. Measured on production on 2026-12-14 (EURUSD, forks at 04:00, 08:00
 * and 12:00): a close-only range runs 0.79 to 0.96 of the true high-low range, about 0.87 at the median and worse later
 * in the session. The used-ADR buckets a base rate is cut on are 0.2 wide, so a 13% understatement moves a day a whole
 * bucket down and would annotate the junction with the wrong row. The library keeps H and L per slot, so the true
 * extremes are taken from there instead, and nothing is approximated.
 *
 * A mirrored path's high is its day's low negated, which is why H and L swap with the sign.
 */
export function bundleState(lib, paths, ids, { k, s, price, sigma, dayHi = null, dayLo = null } = {}) {
  const S = lib.slots, mine = (ids ?? []).map(i => paths?.[i]).filter(p => p && Number.isInteger(p.j));
  if (!mine.length || !(s >= k) || !(sigma > 0) || !(price > 0)) return null;
  let tHi = 0, tLo = 0, tPx = 0, n = 0;
  for (const p of mine) {
    const j = p.j, sg = p.mirror ? -1 : 1, o = j * S, base = k > 0 ? lib.C[o + k - 1] : 0;
    let hz = -Infinity, lz = Infinity;
    for (let t = k; t <= s && t < S; t++) {
      const h = sg > 0 ? lib.H[o + t] - base : -(lib.L[o + t] - base);
      const l = sg > 0 ? lib.L[o + t] - base : -(lib.H[o + t] - base);
      if (h > hz) hz = h;
      if (l < lz) lz = l;
    }
    if (!Number.isFinite(hz) || !Number.isFinite(lz)) continue;
    tHi += price * Math.exp(sigma * hz);
    tLo += price * Math.exp(sigma * lz);
    tPx += price * Math.exp(sigma * sg * (lib.C[o + Math.min(s, S - 1)] - base));
    n++;
  }
  if (!n) return null;
  // the day already run is part of the session range, and it is a real measurement, not a path
  const hi = Math.max(tHi / n, Number.isFinite(dayHi) ? dayHi : -Infinity);
  const lo = Math.min(tLo / n, Number.isFinite(dayLo) ? dayLo : Infinity);
  const px = tPx / n;
  return { n, hi, lo, px, range: hi - lo, posFrac: hi > lo ? (px - lo) / (hi - lo) : 0.5 };
}

// ── the book: every open trade on the same past dates (phase 2, plans/MULTIVERSE_ENGINE.md "The book river") ─────────────

const quantileEq = (x, q) => { const a = Float64Array.from(x).sort(); return a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))]; };
/** Deterministic shuffle (mulberry32 from a string seed), for the independent comparison. */
function shuffled(a, seed) {
  let h = 1779033703; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353) >>> 0;
  const r = () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = a.slice(); for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/**
 * One trade's rest of today on each library day and its mirror, in R (multiples of the trade's stop distance from entry,
 * times its size). A path that reaches the stop is closed at the stop, as the book would close it.
 *   leg { inst, lib, upto, today, k, price, sigma, side: +1 long / -1 short, size, stopPct, stop (price) }
 */
export function legOutcomes(leg, clock = false) {
  const { lib, upto, today, k, price, sigma, side, size, stopPct, stop } = leg;
  const w = weights(lib, upto, today, k, clock), f = futures(lib, upto, k), n2 = 2 * upto, R = new Float64Array(n2), hit = new Uint8Array(n2);
  const zs = Number.isFinite(stop) && stop > 0 ? Math.log(stop / price) / sigma : null;
  const already = zs != null && (side > 0 ? zs >= 0 : zs <= 0);
  const rOf = z => side * size * (Math.exp(sigma * z) - 1) * 100 / stopPct;
  for (let i = 0; i < n2; i++) {
    const h = !already && zs != null && (side > 0 ? f.dn[i] <= zs : f.up[i] >= zs);
    hit[i] = h ? 1 : 0; R[i] = already ? 0 : h ? rOf(zs) : rOf(f.close[i]);
  }
  return { inst: leg.inst, dates: lib.dates.slice(0, upto), w, R, hit, already, upto };
}

/**
 * The book's rest of today: every leg on the SAME past date (and the same mirror, all legs flipped together), so the
 * markets' real co-movement on that day is kept. The weight of a date is the geometric mean of the legs' own weights.
 * Beside it, the same legs drawn independently (each from its own weights, dates shuffled apart): the gap between the two
 * is what the legs' co-movement does to the book. Description: symmetric by design, it says how wide, never which way.
 */
export function bookCloud(outs, { seed = '', nInd = 4000, minDates = 50 } = {}) {
  const maps = outs.map(o => new Map(o.dates.map((d, j) => [d, j])));
  const common = outs[0].dates.filter(d => maps.every(m => m.has(d)));
  const N = common.length, n2 = 2 * N, L = outs.length;
  if (N < minDates) return { ok: false, error: `only ${N} past dates shared by every leg` };
  const w = new Float64Array(n2), tot = new Float64Array(n2), nHit = new Uint8Array(n2), legHit = outs.map(() => 0);
  let sw = 0, sw2 = 0;
  for (let c = 0; c < N; c++) {
    let lw = 0;
    for (let l = 0; l < L; l++) lw += Math.log(Math.max(outs[l].w[maps[l].get(common[c])], 1e-300));
    const x = Math.exp(lw / L); w[c] = x; w[c + N] = x; sw += 2 * x; sw2 += 2 * x * x;
    for (const m of [0, 1]) {
      const i = c + m * N;
      for (let l = 0; l < L; l++) { const ii = maps[l].get(common[c]) + m * outs[l].upto; tot[i] += outs[l].R[ii]; if (outs[l].hit[ii]) { nHit[i]++; legHit[l] += x; } }
    }
  }
  const pOf = f => { let a = 0; for (let i = 0; i < n2; i++) if (f(i)) a += w[i]; return a / sw; };
  const fineQs = Array.from({ length: 99 }, (_, i) => (i + 1) / 100);
  const fine = wquantiles(tot, w, fineQs), q = wquantiles(tot, w);
  let es = 0, esw = 0; for (let i = 0; i < n2; i++) if (tot[i] <= fine[4]) { es += w[i] * tot[i]; esw += w[i]; }
  // independent: each leg drawn from its own weights, the draws shuffled apart
  const ind = new Float64Array(nInd), indHit = new Uint8Array(nInd);
  outs.forEach((o, l) => {
    const w2 = new Float64Array(2 * o.upto); w2.set(o.w, 0); w2.set(o.w, o.upto);
    const picks = shuffled(systematic(w2, nInd, `${seed}|${o.inst}|ind`), `${seed}|${o.inst}|perm`);
    for (let m = 0; m < nInd; m++) { ind[m] += o.R[picks[m]]; indHit[m] += o.hit[picks[m]]; }
  });
  const eq = new Float64Array(nInd).fill(1), qi = wquantiles(ind, eq), qiFine = wquantiles(ind, eq, fineQs);
  let indAny = 0, indTwo = 0; for (let m = 0; m < nInd; m++) { if (indHit[m] >= 1) indAny++; if (indHit[m] >= 2) indTwo++; }
  const width = qv => qv[4] - qv[0];
  // a histogram of both, from every weighted outcome (for drawing): 0.5% to 99.5% of the wider of the two, 48 bins
  const HB = 48, hlo = Math.min(wquantile(tot, w, 0.005), quantileEq(ind, 0.005)), hhi = Math.max(wquantile(tot, w, 0.995), quantileEq(ind, 0.995));
  const span = hhi - hlo || 1, hj = new Array(HB).fill(0), hi2 = new Array(HB).fill(0), bin = x => Math.max(0, Math.min(HB - 1, Math.floor((x - hlo) / span * HB)));
  for (let i = 0; i < n2; i++) hj[bin(tot[i])] += w[i] / sw;
  for (let m = 0; m < nInd; m++) hi2[bin(ind[m])] += 1 / nInd;
  return {
    hist: { lo: hlo, hi: hhi, joint: hj, independent: hi2 },
    ok: true, n: N, ess: sw * sw / sw2, legsN: L, first: common[0], last: common[N - 1],
    q, fine, es5: esw ? es / esw : null, pLoss1R: pOf(i => tot[i] <= -1), pLoss2R: pOf(i => tot[i] <= -2),
    pAnyStop: pOf(i => nHit[i] >= 1), pTwoStops: pOf(i => nHit[i] >= 2), expStops: legHit.reduce((a, b) => a + b, 0) / sw,
    legs: outs.map((o, l) => ({ inst: o.inst, pStop: legHit[l] / sw, already: o.already })),
    independent: { q: qi, fine: qiFine, pAnyStop: indAny / nInd, pTwoStops: indTwo / nInd },
    comovement: width(qi) > 0 ? width(q) / width(qi) : null,
  };
}

/** Where a realised value sits inside a set of quantiles (q01..q99 or the 5 band): its percentile, 0-100. */
export function percentileOf(qv, y, qs = null) {
  const q = qs ?? Array.from({ length: qv.length }, (_, i) => (i + 1) / (qv.length + 1));
  if (y <= qv[0]) return q[0] * 100;
  for (let i = 1; i < qv.length; i++) if (y <= qv[i]) return (q[i - 1] + (q[i] - q[i - 1]) * (y - qv[i - 1]) / ((qv[i] - qv[i - 1]) || 1)) * 100;
  return q[q.length - 1] * 100;
}

// ── the chosen path (phase 3, plans/MULTIVERSE_ENGINE.md "The chosen path"; prereg A5 / Q7) ─────────────────────────────────
// A million paths, then one line through them. The layers above the Multiverse (the macro outlook: the 1-day bias engine and the
// validated 5- and 20-day rules, each at its TESTED hit rate) set how likely the rest of today is to close up; the cloud is
// tilted to that probability (exponential tilting: the least change to the weights that hits it); the line is the most typical
// real past session in the tilted cloud (its weighted medoid: the path closest, slot by slot, to all the others).
// With no tested lean (p = 0.5) the cloud stays symmetric and the line is simply the most typical shape of the day.

/** Standard normal CDF (Abramowitz-Stegun 7.1.26 via erf) and its inverse (Acklam). */
export function normCdf(z) { if (z === 0) return 0.5; const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2); return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y); }
export function normInv(p) {
  p = Math.min(1 - 1e-9, Math.max(1e-9, p));
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
    c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - lo) return -normInv(1 - p);
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/**
 * The lean on the rest of today from the macro outlook's views for one asset (js/core/macroOutlook.js assets[X].horizons).
 * Each horizon's view says LONG/SHORT at prob = its tested hit rate (NEUTRAL = 0.5). A view over h days is turned into the
 * rest-of-today equivalent by assuming a steady drift: z_today = Phi^-1(P(up over h)) * sqrt(frac / h) (h = the rule's tested hold when given), frac = the share of the
 * session left. The horizons are added in z (treated as independent; the macro outlook never blends them, this only lays them
 * on one day). Returns { pUp, z, layers: [{ h, view, prob, pUpH, zDay, basis }] }.
 */
export function leanFromOutlook(asset, frac = 1) {
  const layers = [];
  let z = 0;
  for (const [key, h0] of [['h1', 1], ['h5', 5], ['h20', 20]]) {
    const v = asset?.horizons?.[key];
    if (!v || !Number.isFinite(v.prob)) continue;
    const h = Number.isFinite(v.hold) && v.hold > 0 ? v.hold : h0;          // a rule's tested hold, when it has one (the 5-day FX rule holds 3)
    const view = String(v.view ?? ''), pUpH = /LONG/.test(view) ? v.prob : /SHORT/.test(view) ? 1 - v.prob : 0.5;   // LEAN views carry 0.5: untested
    const zDay = normInv(pUpH) * Math.sqrt(Math.max(0, Math.min(1, frac)) / h);
    z += zDay;
    layers.push({ h, view: v.view ?? 'NEUTRAL', prob: v.prob, pUpH, zDay, basis: v.basis ?? null, evidence: v.evidence ?? null });
  }
  return { pUp: normCdf(z), z, layers };
}

/** theta such that sum w e^(theta c) [c > 0] / sum w e^(theta c) = pUp (ties at 0 count half). Bisection; theta = 0 when pUp = 0.5. */
export function tiltTheta(c, w, pUp) {
  if (!(pUp > 0 && pUp < 1) || Math.abs(pUp - 0.5) < 1e-9) return 0;
  const sc = Math.max(1e-9, ...Array.from(c, Math.abs));
  const share = th => { let up = 0, tot = 0; for (let i = 0; i < c.length; i++) { const x = w[i] * Math.exp(th * c[i] / sc); tot += x; up += c[i] > 0 ? x : c[i] === 0 ? x / 2 : 0; } return up / tot; };
  let lo = -40, hi = 40;
  for (let it = 0; it < 80; it++) { const m = (lo + hi) / 2; if (share(m) < pUp) lo = m; else hi = m; }
  return (lo + hi) / 2 / sc;
}

/**
 * The chosen path for a market now. Same inputs as cloud() plus pUp (the lean). Returns
 *   { theta, pUp, pUpCloud (the tilted cloud's share closing up), z: the line in sigma units from the price now (slots k..87),
 *     pts: the line in prices, date / mirror (which past session it is), runners: the next most typical paths (prices),
 *     closeTilted: q05..q95 of the tilted close in prices, fineTilted (q01..q99, sigma units, when fine) }.
 */
export function chosenPath(lib, { upto = lib.n, today, k, price, sigma, pUp = 0.5, clock = false, nCand = 300, nRunners = 12, fine = false, skip = null }) {
  const S = lib.slots, w1 = weights(lib, upto, today, k, clock), n2 = 2 * upto, w = new Float64Array(n2);
  w.set(w1, 0); w.set(w1, upto);
  const f = futures(lib, upto, k), theta = tiltTheta(f.close, w, pUp), wt = new Float64Array(n2);
  for (let i = 0; i < n2; i++) wt[i] = w[i] * Math.exp(theta * f.close[i]);
  let up = 0, tot = 0; for (let i = 0; i < n2; i++) { tot += wt[i]; up += f.close[i] > 0 ? wt[i] : f.close[i] === 0 ? wt[i] / 2 : 0; }
  // candidates: a systematic draw from the tilted weights (repeats = more weight)
  const cnt = new Map(); for (const i of systematic(wt, nCand, `${lib.inst}|${today.date}|${k}|chosen`)) cnt.set(i, (cnt.get(i) ?? 0) + 1);
  const ids = [...cnt.keys()], L = S - k, Z = ids.map(i => {
    const j = i % upto, sg = i < upto ? 1 : -1, o = j * S, base = k > 0 ? lib.C[o + k - 1] : 0, z = new Float64Array(L);
    for (let s = k; s < S; s++) z[s - k] = sg * (lib.C[o + s] - base);
    return z;
  });
  const cost = ids.map((_, a) => { let tot2 = 0; for (let b = 0; b < ids.length; b++) { if (a === b) continue; let d = 0; const za = Z[a], zb = Z[b]; for (let s = 0; s < L; s++) d += (za[s] - zb[s]) ** 2; tot2 += cnt.get(ids[b]) * d; } return tot2; });
  const ord = ids.map((_, a) => a).sort((a, b) => cost[a] - cost[b] || ids[a] - ids[b]);
  // DISPLAY ONLY (2026-12-30): skip(date) passes over a day that cannot stand for a usual one (a US market holiday was shown as "the most typical" path). The scored snapshot never passes
  // it, so what is stored and marked every evening is unchanged; passed = the date the plain pick would have been.
  const kept = skip ? ord.filter(a => !skip(lib.dates[ids[a] % upto])) : ord, line = kept.length ? kept : ord;
  const px = z => +(price * Math.exp(sigma * z)).toPrecision(8), pick = line[0], i0 = ids[pick];
  const out = {
    theta, pUp, pUpCloud: up / tot, z: Array.from(Z[pick], v => +v.toFixed(5)), pts: Array.from(Z[pick], px),
    date: lib.dates[i0 % upto], mirror: i0 >= upto, ...(pick !== ord[0] ? { passed: lib.dates[ids[ord[0]] % upto] } : {}), runners: line.slice(1, 1 + nRunners).map(a => ({ pts: Array.from(Z[a], px), date: lib.dates[ids[a] % upto], mirror: ids[a] >= upto })),
    closeTilted: wquantiles(f.close, wt).map(z => px(z)),
  };
  if (fine) out.fineTilted = wquantiles(f.close, wt, Array.from({ length: 99 }, (_, i) => (i + 1) / 100));
  return out;
}
