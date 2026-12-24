// js/core/swings.js: CORE BRAIN, shared. THE ONE SWING FUNCTION: swing highs and lows at several sizes, from bars, one bar at a time.
//
// WHY THIS FILE EXISTS (owner, 2026-12-24, plans/TECHNICAL_ENGINE_PLAN.md phase 2). The coming technical engine (state-structure) needs the same swings live
// as the fib study used, so research and the site agree. This is scripts/swing-retrace-m1/lib.py episodes(..., strict=True) (the corrected version: it always
// ends a leg on its true extreme), rewritten to need only the newest bar and a small saved state, so a restart never reloads months of bars.
// Proof: scripts/swing-retrace-m1/js_parity.py runs both on every market and size over the full history.
//
// THE RULE. size x sigma x the previous close = the reversal needed. A swing high is the highest high of an up leg; it is KNOWN only at the bar whose low is that far
// below it (or passes the leg's start). Each swing carries both times: `at` (when it happened) and `knownAt`. A backtest may use only knownAt.
//   - a bar that makes a new extreme is read as that only: the order of its high and low is unknown;
//   - sigma = sd of the last 20 completed 17:00-New-York day returns before the bar's day (dailySigmas).
// SIZES are a setting. The smallest was set from 109 swings the owner drew by eye (2026-12-24; the plan, section 3).
// DESCRIPTION ONLY: a swing says what price did. Fib depths of these swings showed no reaction (swing-retrace-m1-*, NULL).
//
// Pure: no fetch, no clock. State is plain JSON. Tested in js/core/swings.test.mjs. Nothing reads this file yet.

export const VERSION = 'core-swings-1';
export const SIZES = [0.3, 0.5, 1, 2, 4];
const DAY = 86400;

/** Seconds New York is behind UTC at a UTC second (US rule since 2007; arithmetic, because one Intl formatter per bar is what filled the server's memory). */
export function nyOffset(t) {
  const y = new Date(t * 1000).getUTCFullYear(), sunday = (m, n) => 1 + (7 - new Date(Date.UTC(y, m, 1)).getUTCDay()) % 7 + 7 * (n - 1);
  const on = Date.UTC(y, 2, sunday(2, 2), 7) / 1000, off = Date.UTC(y, 10, sunday(10, 1), 6) / 1000;
  return t >= on && t < off ? 4 * 3600 : 5 * 3600;
}
/** The trading day a bar belongs to, as a day number: the New York day that ends at 17:00. */
export const tradingDay = t => Math.floor((t - nyOffset(t) + 7 * 3600) / DAY);
const isWeekday = d => { const w = (d + 4) % 7; return w >= 1 && w <= 5; };      // day 0 was a Thursday

/**
 * Map of trading day -> sigma known before that day starts. days = [{ day, n, close }] in order (n = bars held that day). A weekend stub or a day with fewer
 * than minBars bars is not a day: it adds no return and takes the sigma of the last real day.
 */
export function dailySigmas(days, { minBars = 60, window = 20 } = {}) {
  const out = new Map(), rets = []; let prev = null, last = null;
  for (const d of days) {
    if (d.n >= minBars && isWeekday(d.day)) {
      if (rets.length >= window) { const w = rets.slice(-window), m = w.reduce((a, x) => a + x, 0) / window; last = Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / (window - 1)); }
      if (prev != null) { rets.push(Math.log(d.close / prev)); if (rets.length > window) rets.shift(); }
      prev = d.close;
    }
    out.set(d.day, last);
  }
  return out;
}

export const newState = size => ({ v: VERSION, size, dir: 0, start: null, chain: [], hi: null, lo: null, prevClose: null });

/**
 * One closed bar { t, h, l, c } into the state (changed in place). Returns the swing this bar confirmed, or null.
 * chain[0] is the leg's extreme so far; chain[1] the furthest price has come back since; chain[2] the furthest forward since that, and so on. When a leg is confirmed late,
 * its true extreme is already chain[1], and what followed it is the rest of the chain.
 */
export function step(s, bar, sigma) {
  const { t, h, l, c } = bar;
  if (!(sigma > 0)) { s.prevClose = c; return null; }
  if (!s.hi && s.dir === 0) { s.hi = { p: h, t }; s.lo = { p: l, t }; s.prevClose = c; return null; }
  const need = s.size * sigma * s.prevClose; s.prevClose = c;
  if (s.dir === 0) {
    if (h > s.hi.p) s.hi = { p: h, t };
    if (l < s.lo.p) s.lo = { p: l, t };
    if (s.lo.t < t && h - s.lo.p >= need) { s.dir = 1; s.start = s.lo; s.chain = [{ p: h, t }]; s.hi = s.lo = null; }
    else if (s.hi.t < t && s.hi.p - l >= need) { s.dir = -1; s.start = s.hi; s.chain = [{ p: l, t }]; s.hi = s.lo = null; }
    return null;
  }
  const d = s.dir, ch = s.chain, side = i => (i % 2 ? -d : d), px = k => (k > 0 ? h : l);      // the side of price chain[i] tracks
  const B = ch[0], back = px(-d), flips = !((px(d) - B.p) * d > 0) && ((B.p - back) * d >= need || (s.start.p - back) * d > 0);
  if (flips && (ch.length < 2 || (ch[1].p - back) * d >= 0)) ch.splice(1, ch.length, { p: back, t });      // this bar is itself the new leg's extreme
  else {
    let i = 0; while (i < ch.length && !((px(side(i)) - ch[i].p) * side(i) > 0)) i++;
    ch.splice(i, ch.length, { p: px(side(i)), t });
  }
  if (!flips) return null;
  const swing = { side: d > 0 ? 'high' : 'low', price: B.p, at: B.t, knownAt: t, size: s.size };
  s.start = B; ch.shift(); s.dir = -d;
  return swing;
}

/** The leg still running: not a swing yet, because its end can move. givenBack = share of the leg handed back at `price`. */
export function openLeg(s, price = s.prevClose) {
  if (!s.dir) return null; const a = s.start, b = s.chain[0];
  return { size: s.size, dir: s.dir > 0 ? 'up' : 'down', from: a.p, fromAt: a.t, to: b.p, toAt: b.t, confirmed: false, givenBack: b.p === a.p ? null : (b.p - price) / (b.p - a.p) };
}

/** Every confirmed swing in a run of bars, per size. sigmaOf(t) gives the sigma known for that bar's day. */
export function swingsOf(bars, sigmaOf, sizes = SIZES) {
  const states = sizes.map(newState), swings = sizes.map(() => []);
  for (const b of bars) { const sg = sigmaOf(b.t); states.forEach((s, i) => { const w = step(s, b, sg); if (w) swings[i].push(w); }); }
  return { states, swings };
}
