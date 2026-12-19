/**
 * vol-line-ride: the owner's theory trade (2026-12-19), run as an EXPLORATORY look. Not pre-registered.
 *
 *   node scripts/vol-line-ride/run.mjs            all 40 markets
 *   node scripts/vol-line-ride/run.mjs GOLD NQ    just these
 *
 * THE RULE, as the owner drew it on the US30 chart of 2026-12-15 and confirmed in chat:
 *   - one position at a time. When flat, the next touch of a vol line opens a trade in the ARROW's direction;
 *   - hold it through later touches for as long as their arrows agree. No take-profit at the next line;
 *   - the first touch whose arrow points the other way closes it. That touch does not open the reverse trade:
 *     stand aside until the touch after it;
 *   - anything still open is closed at the session's last bar.
 * THE ARROW is the live page's: through or rejected, whichever has the higher base-rate odds. Through points the way
 * price was travelling into the line (thr > lv = up), rejected points back. Odds = the replay's `p0` (the walk-forward
 * BASE model: line type, side, forecast, range so far, hour) - the closest stored thing to the live arrow, and out of
 * sample. `p` (base + touch + vol layers) is run as a second arm. Equal odds = no arrow: no entry, no exit.
 *
 * EVERYTHING BELOW WAS FIXED BEFORE ANY NUMBER WAS SEEN (this file and its register row are committed before the run).
 *
 * PRIMARY CONFIG: p0 arrows, any opposite arrow closes, no stop, HONEST fill.
 * FILLS. Honest (the headline): in and out at the CLOSE of the 5-minute bar that contains the touch - a price at or
 *   after the touch, so nothing is assumed about being filled at the line. Optimistic (shown beside it, never the
 *   headline): in and out exactly at the line.
 * BARS. h/l/c are 5-minute cumulative moves from the session open in 0.001% units, built from OANDA minute bars by
 *   scripts/vol-term-structure/u1_levels.py. Highs and lows are real bar extremes (the touch bar brackets the level on
 *   99.8% of touches, vol-line-payoff). A missing bar is skipped, never read as zero.
 * COST. js/perLineStrategy.js PAIR_COST_PCT, which that file documents as the ROUND-TRIP cost in % of price; charged
 *   once a ride. Markets not in the table take that file's asset-class default (flagged in the output: it is too kind
 *   to the thin metals and crosses). A x2 cost line is printed as the stress.
 * UNITS. Return per ride in % of the open, and in DAY-RANGE units (the day's forecast high-low width, hl_p50).
 *
 * VARIANTS (descriptive; 9 tries, so the best of them is not a result):
 *   exit lean  - an opposite arrow closes the trade only if it leans by >= 0, 3 or 10 points
 *   stop       - none; or a fixed adverse distance in day-range units = the p75 / p90 of the no-stop rides' worst
 *                adverse move in the FIRST half (before SPLIT), then judged on the SECOND half only (owner: "an MAE
 *                analysis for the stop"). A stop is checked on bar highs/lows after the entry bar and fills at the stop.
 *
 * BENCHMARKS, each through the identical book:
 *   random     - every touch's arrow replaced by a fair coin, DRAWS books a market. The no-information band.
 *   matched    - ADDED AFTER THE BUG AUDIT (2026-12-19, results seen; it can only demote). The coin-per-touch books
 *                flip direction far more often than the real arrows, so their rides are shorter (GOLD 75 min against
 *                135) and their band 0.59-0.95 the proper width, which pushed per-market percentiles to both extremes.
 *                The matched band keeps the primary's own rides - same entries, exits, holds - and gives each a
 *                coin-flip sign, MATCHED draws. real_pctile_matched and above_matched_p95 are the ones to read.
 *   through    - always the travel direction ("follow the move into the line"), the dumb rule the arrow mostly is.
 *   rejected   - always back.
 *   drift      - long from the first ride's entry to the session's last bar, one a day (index and gold drift).
 *   planted    - a positive control: 15% of arrows replaced by the true sign of the next hour's move. The book must
 *                show this as clearly positive, or it cannot see direction information at all.
 *
 * WHAT "IT WORKED" AND "IT DIDN'T" MEAN, primary config:
 *   WORKED  = pooled net return per ride > 0 with a date-block 95% range clear of 0, AND net > 0 in at least 28 of
 *             40 markets, AND above the 95th percentile of the random books and above always-through, AND the same
 *             sign in both halves. Even then: exploratory, the next step is a prereg, not a system.
 *   DIDN'T  = pooled net range entirely below 0, or the gross inside the random band.
 *   Otherwise it is undecided, and the smallest effect this could have seen (2.8 x SE) is printed.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAIR_COST_PCT, DEFAULT_COST_PCT } from '../../js/perLineStrategy.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* the recorder comes first; best effort */ }

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SURF = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface');
const SLIM_DIR = process.env.VTS_SLIM_DIR
  || (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'MacroFXModel', 'replay_levels_slim') : path.join(SURF, 'replay_levels_slim'));
const SRCS = [path.join(SURF, 'replay_levels'), SLIM_DIR];
const OUT = path.join(ROOT, 'analysis', 'output', 'vol-line-ride');
const ALL = ['EURUSD', 'GBPUSD', 'GOLD', 'NQ', 'USDJPY', 'AUDUSD', 'USDCAD', 'EURGBP', 'GBPJPY', 'SPX500', 'DE30',
  'UK100', 'DOW', 'US2000', 'AUDCAD', 'AUDCHF', 'AUDJPY', 'AUDNZD', 'CADCHF', 'CADJPY', 'CHFJPY', 'EURAUD', 'EURCAD',
  'EURCHF', 'EURJPY', 'EURNZD', 'GBPAUD', 'GBPCAD', 'GBPCHF', 'GBPNZD', 'NZDCAD', 'NZDJPY', 'NZDUSD', 'USDCHF',
  'SILVER', 'COPPER', 'WTI', 'BRENT', 'PLATINUM', 'PALLADIUM'];
const CLASS = m => ['NQ', 'SPX500', 'DE30', 'UK100', 'DOW', 'US2000'].includes(m) ? 'index'
  : ['GOLD', 'SILVER', 'COPPER', 'WTI', 'BRENT', 'PLATINUM', 'PALLADIUM'].includes(m) ? 'commodity' : 'fx';
const costOf = m => PAIR_COST_PCT[m.toLowerCase()] != null ? { pct: PAIR_COST_PCT[m.toLowerCase()], assumed: false }
  : { pct: DEFAULT_COST_PCT[CLASS(m)], assumed: true };
const BAR = 5, SEED = 20261219, SPLIT = '2023-11-01', DRAWS = 100, MATCHED = 400, BOOT = 2000, PLANT = 0.15;
const LEANS = [0, 3, 10];

function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const r = (v, d = 4) => v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;
function binomP(k, n) {
  if (!n) return null;
  const lg = x => { let s = 0; for (let i = 2; i < x; i++) s += Math.log(i); return s; };
  const pmf = i => Math.exp(lg(n + 1) - lg(i + 1) - lg(n - i + 1) - n * Math.LN2);
  const t = pmf(k) * 1.0000001; let p = 0;
  for (let i = 0; i <= n; i++) if (pmf(i) <= t) p += pmf(i);
  return r(Math.min(1, p), 4);
}

function files(MK) {
  const re = new RegExp('^' + MK + '_20\\d\\d\\.json$'), seen = new Map();
  for (const dir of SRCS) { if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(x => re.test(x))) if (!seen.has(f)) seen.set(f, path.join(dir, f)); }
  return [...seen.values()].sort();
}

/** One market's days: per day the bars, the range unit, and the touches with both arrows and both fills. */
function load(MK) {
  const days = [];
  for (const f of files(MK)) {
    const J = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const [date, d] of Object.entries(J.days)) {
      const unit = d.lines?.hl_p50;
      if (!(unit > 0) || !Array.isArray(d.c)) continue;
      let last = d.c.length - 1; while (last >= 0 && d.c[last] == null) last--;
      if (last < 1) continue;
      const ev = [];
      for (const e of (d.ev || [])) {
        if (e.kind !== 'level' || !Array.isArray(e.p0) || !Array.isArray(e.p)) continue;
        const bar = Math.floor(e.t / BAR);
        let fb = bar; while (fb <= last && d.c[fb] == null) fb++;      // first real close at or after the touch
        if (fb >= last) continue;                                       // nothing left of the session to trade
        const up = e.thr > e.lv ? 1 : -1;
        const arrow = P => { const a = P[0] - P[1]; return { dir: a === 0 ? 0 : (a > 0 ? up : -up), lean: Math.abs(a) / 10 }; };
        // the true sign of the next hour, for the planted control only
        let hb = Math.min(fb + 12, last); while (hb > fb && d.c[hb] == null) hb--;
        ev.push({ t: e.t, bar: fb, up, a0: arrow(e.p0), a1: arrow(e.p), px: d.c[fb] / 1000, line: e.lv, truth: Math.sign(d.c[hb] - d.c[fb]) || up });
      }
      ev.sort((a, b) => a.t - b.t);
      if (ev.length) days.push({ date, unit, h: d.h, l: d.l, c: d.c, last, ev });
    }
  }
  return days.sort((a, b) => a.date < b.date ? -1 : 1);
}

/**
 * The book for one day. arrowOf(e, i) -> { dir, lean }. opts: lean (points an opposite arrow needs to close),
 * stop (adverse distance in % of the open, or null), fill ('close' | 'line'). Returns the rides.
 */
function book(day, arrowOf, opts) {
  const rides = [];
  let pos = null, blockedUntil = -1;
  const px = e => opts.fill === 'line' ? e.line : e.px;
  const close = (exitPx, bar, why) => { rides.push({ ret: pos.dir * (exitPx - pos.px), mae: pos.mae, bars: bar - pos.bar, why, t: pos.t }); pos = null; };
  /** walk the bars (from, to] for the open position: track the worst adverse move, and the stop if there is one */
  const walk = (from, to) => {
    for (let i = from + 1; i <= to; i++) {
      const H = day.h[i], L = day.l[i];
      if (H == null || L == null) continue;
      const adv = pos.dir > 0 ? pos.px - L / 1000 : H / 1000 - pos.px;
      if (adv > pos.mae) pos.mae = adv;
      if (opts.stop != null && adv >= opts.stop) { const sp = pos.px - pos.dir * opts.stop; close(sp, i, 'stop'); return i; }
    }
    return null;
  };
  for (let i = 0; i < day.ev.length; i++) {
    const e = day.ev[i], a = arrowOf(e, i);
    if (pos) {
      const stopped = walk(pos.walked, e.bar);
      if (stopped != null) { blockedUntil = stopped; }
      else {
        pos.walked = e.bar;
        if (a.dir === -pos.dir && a.lean >= opts.lean) { close(px(e), e.bar, 'arrow'); continue; }   // this touch stands aside
        continue;
      }
    }
    if (!pos && a.dir !== 0 && e.bar > blockedUntil) pos = { dir: a.dir, px: px(e), bar: e.bar, walked: e.bar, mae: 0, t: e.t };
  }
  if (pos) { const stopped = walk(pos.walked, day.last); if (stopped == null) close(day.c[day.last] / 1000, day.last, 'end'); }
  return rides;
}

/** per-ride rows over a list of days: net return %, in day-range units, with the date kept for the block bootstrap */
function runBook(days, arrowOf, opts, cost) {
  const rows = [];
  for (const day of days) for (const x of book(day, arrowOf, opts)) rows.push({ date: day.date, gross: x.ret, net: x.ret - cost, dr: (x.ret - cost) / day.unit, gdr: x.ret / day.unit, mae: x.mae / day.unit, bars: x.bars, why: x.why });
  return rows;
}
function summary(rows, seedKey) {
  if (!rows.length) return { n: 0 };
  const byDay = {}; for (const x of rows) (byDay[x.date] ??= []).push(x);
  const dates = Object.keys(byDay), f = rng(hash(seedKey)), bs = [];
  for (let b = 0; b < BOOT; b++) { let s = 0, n = 0;
    for (let j = 0; j < dates.length; j++) for (const x of byDay[dates[(f() * dates.length) | 0]]) { s += x.dr; n++; }
    if (n) bs.push(s / n); }
  bs.sort((a, b) => a - b);
  const m = mean(bs), se = Math.sqrt(mean(bs.map(v => (v - m) ** 2)));
  return { n: rows.length, days: dates.length, rides_per_day: r(rows.length / dates.length, 2),
    net_pct: r(mean(rows.map(x => x.net)), 5), gross_pct: r(mean(rows.map(x => x.gross)), 5),
    net_dr: r(mean(rows.map(x => x.dr))), gross_dr: r(mean(rows.map(x => x.gdr))),
    net_dr_ci: [r(bs[Math.floor(BOOT * .025)]), r(bs[Math.floor(BOOT * .975)])], se_dr: r(se), mde_dr: r(2.8 * se),
    win_pct: r(100 * rows.filter(x => x.net > 0).length / rows.length, 1),
    hold_min_median: q(rows.map(x => x.bars), .5) * BAR, hold_min_p90: q(rows.map(x => x.bars), .9) * BAR,
    mae_dr: { p50: r(q(rows.map(x => x.mae), .5)), p75: r(q(rows.map(x => x.mae), .75)), p90: r(q(rows.map(x => x.mae), .9)) },
    exits: { arrow: rows.filter(x => x.why === 'arrow').length, end: rows.filter(x => x.why === 'end').length, stop: rows.filter(x => x.why === 'stop').length },
    net_dr_per_day: r(rows.reduce((s, x) => s + x.dr, 0) / dates.length) };
}

// ---- self-test of the book on a made-up day (node run.mjs --selftest). Touches no market data.
if (process.argv.includes('--selftest')) {
  const n = 21, c = Array.from({ length: n }, (_, i) => i * 10), day = { date: 'x', unit: 1, c, h: c.map(v => v + 2), l: c.map(v => v - 2), last: n - 1,
    ev: [[2, 1], [6, 1], [10, -1], [12, -1]].map(([bar, dir]) => ({ t: bar * 5, bar, up: 1, a0: { dir, lean: 5 }, px: c[bar] / 1000, line: c[bar] / 1000 })) };
  const near = (a, b) => Math.abs(a - b) < 1e-9, A = e => e.a0;
  const r1 = book(day, A, { lean: 0, stop: null, fill: 'close' });
  console.assert(r1.length === 2 && near(r1[0].ret, 0.08) && r1[0].why === 'arrow' && near(r1[1].ret, -0.08) && r1[1].why === 'end', 'ride + stand-aside + session end', r1);
  console.assert(near(r1[0].mae, 0) && near(r1[1].mae, 0.082), 'worst adverse move', r1.map(x => x.mae));
  const r2 = book(day, A, { lean: 0, stop: 0.03, fill: 'close' });
  console.assert(r2.length === 2 && near(r2[1].ret, -0.03) && r2[1].why === 'stop' && r2[1].bars === 3, 'stop fills at the stop', r2);
  const r3 = book(day, A, { lean: 10, stop: null, fill: 'close' });
  console.assert(r3.length === 1 && near(r3[0].ret, 0.18) && r3[0].why === 'end', 'a 5-point lean does not close a lean-10 book', r3);
  const r4 = book(day, e => ({ dir: 0, lean: 0 }), { lean: 0, stop: null, fill: 'close' });
  console.assert(r4.length === 0, 'no arrow, no trade');
  console.log('selftest done (silent above = all passed)');
  process.exit(0);
}

const want = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
fs.mkdirSync(OUT, { recursive: true });
const res = { built: new Date().toISOString(), seed: SEED, split: SPLIT, draws: DRAWS, boot: BOOT, bar_min: BAR,
  note: 'EXPLORATORY, not pre-registered. Returns per ride; dr = day-range units (the day\'s forecast high-low width). '
      + 'Honest fill = close of the 5-minute bar containing the touch. Cost = round trip, charged once a ride.',
  markets: {} };
const POOL = {};                                    // config -> rows across markets (date-block pooled bootstrap)
const pool = (k, MK, rows) => { const a = (POOL[k] ??= []); for (const x of rows) a.push(x); };

for (const MK of want) {
  const days = load(MK);
  if (!days.length) { console.log(MK.padEnd(10), 'no replay levels - skipped'); continue; }
  const { pct: cost, assumed } = costOf(MK);
  const h1 = days.filter(d => d.date < SPLIT), h2 = days.filter(d => d.date >= SPLIT);
  const A0 = e => e.a0, A1 = e => e.a1;
  const P = { lean: 0, stop: null, fill: 'close' };
  const M = { cost_pct: cost, cost_assumed: assumed, days: days.length, touches: days.reduce((s, d) => s + d.ev.length, 0) };

  // ---- the primary config, whole sample and both halves, both fills, x2 cost, and the p arm
  const prim = runBook(days, A0, P, cost);
  M.primary = summary(prim, MK + '|prim');
  M.primary_h1 = summary(prim.filter(x => x.date < SPLIT), MK + '|prim1');
  M.primary_h2 = summary(prim.filter(x => x.date >= SPLIT), MK + '|prim2');
  M.primary_cost_x2 = summary(runBook(days, A0, P, 2 * cost), MK + '|x2');
  M.primary_line_fill = summary(runBook(days, A0, { ...P, fill: 'line' }, cost), MK + '|line');
  M.full_odds_arm = summary(runBook(days, A1, P, cost), MK + '|p');
  pool('primary', MK, prim); pool('primary_h1', MK, prim.filter(x => x.date < SPLIT)); pool('primary_h2', MK, prim.filter(x => x.date >= SPLIT));
  pool('full_odds_arm', MK, runBook(days, A1, P, cost)); pool('primary_line_fill', MK, runBook(days, A0, { ...P, fill: 'line' }, cost));

  // ---- benchmarks through the same book
  const thr = runBook(days, e => ({ dir: e.up, lean: 99 }), P, cost), rej = runBook(days, e => ({ dir: -e.up, lean: 99 }), P, cost);
  M.always_through = summary(thr, MK + '|thr'); M.always_rejected = summary(rej, MK + '|rej');
  pool('always_through', MK, thr); pool('always_rejected', MK, rej);
  const drift = [];
  for (const d of days) { const e = d.ev.find(x => x.a0.dir !== 0); if (!e) continue;
    const ret = d.c[d.last] / 1000 - e.px; drift.push({ date: d.date, gross: ret, net: ret - cost, dr: (ret - cost) / d.unit, gdr: ret / d.unit, mae: 0, bars: d.last - e.bar, why: 'end' }); }
  M.drift_long = summary(drift, MK + '|drift'); pool('drift_long', MK, drift);
  const rand = [], randG = [];
  for (let k = 0; k < DRAWS; k++) {
    const f = rng(hash(MK + '|rand|' + k) ^ SEED);
    const rows = runBook(days, () => ({ dir: f() < 0.5 ? 1 : -1, lean: 99 }), P, cost);
    rand.push(mean(rows.map(x => x.dr))); randG.push(mean(rows.map(x => x.gdr)));
    if (k === 0) M.random_example = { n: rows.length, hold_min_median: q(rows.map(x => x.bars), .5) * BAR };
  }
  M.random = { net_dr_mean: r(mean(rand)), net_dr_p05: r(q(rand, .05)), net_dr_p95: r(q(rand, .95)),
    gross_dr_p05: r(q(randG, .05)), gross_dr_p95: r(q(randG, .95)),
    real_pctile: r(100 * rand.filter(v => v < M.primary.net_dr).length / DRAWS, 0) };
  // the like-for-like band: the primary's own rides, each given a coin-flip sign (cost still paid)
  const mN = [], mG = [], fm = rng(hash(MK + '|matched') ^ SEED);
  for (let k = 0; k < MATCHED; k++) { let sn = 0, sg = 0;
    for (const x of prim) { const g = fm() < 0.5 ? x.gdr : -x.gdr; sg += g; sn += g - (x.gdr - x.dr); }
    mN.push(sn / prim.length); mG.push(sg / prim.length); }
  M.matched = { net_dr_p05: r(q(mN, .05)), net_dr_p95: r(q(mN, .95)), gross_dr_p05: r(q(mG, .05)), gross_dr_p95: r(q(mG, .95)),
    real_pctile: r(100 * mN.filter(v => v < M.primary.net_dr).length / MATCHED, 0) };
  const fp = rng(hash(MK + '|plant') ^ SEED);
  M.planted_control = summary(runBook(days, e => fp() < PLANT ? { dir: e.truth, lean: 99 } : { dir: fp() < 0.5 ? 1 : -1, lean: 99 }, P, cost), MK + '|plant');

  // ---- variants: exit lean x stop. The stop distance comes from the first half's no-stop rides, judged on the second.
  M.variants = {};
  for (const lean of LEANS) {
    const o = { lean, stop: null, fill: 'close' };
    const base1 = runBook(h1, A0, o, cost), base2 = runBook(h2, A0, o, cost);
    M.variants['lean' + lean + '_nostop'] = { all: summary([...base1, ...base2], MK + '|v' + lean), h2: summary(base2, MK + '|v2' + lean) };
    pool('lean' + lean + '_nostop', MK, [...base1, ...base2]); pool('lean' + lean + '_nostop_h2', MK, base2);
    for (const pq of [75, 90]) {
      const k = q(base1.map(x => x.mae), pq / 100);                  // day-range units, from the FIRST half only
      if (k == null) continue;
      const rows = [];
      for (const day of h2) for (const x of book(day, A0, { ...o, stop: k * day.unit })) rows.push({ date: day.date, gross: x.ret, net: x.ret - cost, dr: (x.ret - cost) / day.unit, gdr: x.ret / day.unit, mae: x.mae / day.unit, bars: x.bars, why: x.why });
      M.variants['lean' + lean + '_stop_p' + pq] = { stop_dr: r(k), h2: summary(rows, MK + '|s' + lean + pq) };
      pool('lean' + lean + '_stop_p' + pq + '_h2', MK, rows);
    }
  }
  res.markets[MK] = M;
  const p = M.primary;
  console.log(MK.padEnd(10), 'rides', String(p.n).padStart(6), '| net', String(p.net_dr).padStart(8), 'dr', JSON.stringify(p.net_dr_ci).padEnd(20),
    '| gross', String(p.gross_dr).padStart(8), '| win', p.win_pct + '%', '| hold', p.hold_min_median + 'm', '| matched pct', M.matched.real_pctile,
    '| thr', M.always_through.net_dr, '| planted', M.planted_control.net_dr, assumed ? '(cost assumed)' : '');
}

// ---- across markets: date-block pooled bootstrap (a date carries every market's rides, so correlated days stay together)
const mk = Object.keys(res.markets);
res.pooled = {};
for (const [k, rows] of Object.entries(POOL)) res.pooled[k] = summary(rows, 'pool|' + k);
const cnt = (pick) => { const v = mk.map(m => pick(res.markets[m])).filter(x => x != null); const pos = v.filter(x => x > 0).length; return { positive: pos, of: v.length, p: binomP(pos, v.length), median: r(q(v, .5)) }; };
res.counts = {
  net_positive: cnt(M => M.primary.net_dr), gross_positive: cnt(M => M.primary.gross_dr),
  net_positive_h1: cnt(M => M.primary_h1.net_dr), net_positive_h2: cnt(M => M.primary_h2.net_dr),
  above_random_p95: { n: mk.filter(m => res.markets[m].primary.net_dr > res.markets[m].random.net_dr_p95).length, of: mk.length, note: 'band too narrow (bug audit): read the matched one' },
  above_matched_p95: { n: mk.filter(m => res.markets[m].primary.net_dr > res.markets[m].matched.net_dr_p95).length, of: mk.length },
  below_matched_p05: { n: mk.filter(m => res.markets[m].primary.net_dr < res.markets[m].matched.net_dr_p05).length, of: mk.length },
  above_always_through: { n: mk.filter(m => res.markets[m].primary.net_dr > res.markets[m].always_through.net_dr).length, of: mk.length },
  ci_clear_above_0: mk.filter(m => res.markets[m].primary.net_dr_ci[0] > 0).length,
  ci_clear_below_0: mk.filter(m => res.markets[m].primary.net_dr_ci[1] < 0).length,
  // the positive control is read on GROSS (bug audit): on net, 14 markets fail only because cost exceeds the planted edge
  planted_gross_above_matched_p95: mk.filter(m => res.markets[m].planted_control.gross_dr > res.markets[m].matched.gross_dr_p95).length,
  planted_gross_min: r(Math.min(...mk.map(m => res.markets[m].planted_control.gross_dr))),
  cost_assumed: mk.filter(m => res.markets[m].cost_assumed),
};
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(res, null, 1));
console.log('\npooled primary:', JSON.stringify(res.pooled.primary));
console.log('counts:', JSON.stringify(res.counts));
console.log('wrote', path.join(OUT, 'results.json'));
