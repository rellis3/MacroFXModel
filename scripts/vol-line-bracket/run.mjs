/**
 * vol-line-bracket: the CFD/futures stand-in for C.OG's long straddle (owner go 2026-12-20). EXPLORATORY, not
 * pre-registered: this file and its register row are committed BEFORE the run, so the rule below cannot move.
 *
 *   node scripts/vol-line-bracket/run.mjs            all 40 markets
 *   node scripts/vol-line-bracket/run.mjs --selftest
 *
 * THE IDEA. A long straddle pays when the next move is bigger than the market priced. A CFD cannot buy that curve, but a
 * two-sided stop bracket comes closest: whichever side breaks first is the trade, the other side is the stop. The vol
 * line engine's validated part is SIZE (the big-move-next-hour odds, `big`, base + vol-distribution layers, walk-forward
 * via c4_replay.oos). The question: does a bracket armed only when `big` is high make money after costs?
 *
 * THE RULE (one market, one bracket at a time):
 *   - at a touch of a vol line (replay event kind 'level') whose big-move odds are >= 0.50 (the HIGH arm), take the
 *     reference price = close of the 5-minute bar containing the touch;
 *   - place a buy stop at ref + D and a sell stop at ref - D, D = 0.10 x the day's forecast high-low width (hl_p50);
 *   - the bracket lives for the next 12 bars (60 min, the horizon of the big-move label). If neither side fills: no
 *     trade, no cost. The first fill cancels the other and the opposite bracket level becomes the stop (risk 2D);
 *   - exit at the close of bar touch+12, or at the stop. Touches while a bracket is live are ignored.
 * FILLS (bars are real 5-minute highs/lows, cumulative from the open, 0.001% units; built by u1_levels.py):
 *   - an entry stop fills at its level; a bar reaching BOTH bracket levels before any fill = filled and stopped in the
 *     same bar (-2D, the worse order); after a fill, the fill bar itself reaching the stop = stopped (worse order);
 *   - a stop exit fills at the stop level.
 * COST: js/perLineStrategy.js PAIR_COST_PCT (round trip, % of price), once per trade, PLUS stop slippage of half that
 *   cost for every stop order that fills (the entry always; the exit when stopped). x2 cost shown as the stress.
 * UNITS: return per trade in day-range units (hl_p50) and % of the open.
 *
 * ARMS AND BENCHMARKS (same book, same costs):
 *   high        big >= 0.50                               <- the claim
 *   low         big <  0.20                               the same bracket when the engine expects quiet
 *   all         every touch
 *   base_high   big0 >= 0.50 (base model only, no vol layers)
 *   clock       hour-matched placebo: each HIGH bracket re-run at the same bar on a random other day of the market,
 *               20 draws (no touch, no odds - "a bracket at that time of day")
 *   ceiling     touches whose next hour WAS a big move (bigout = 1) - foresight, not a rule: if this cannot pay, a
 *               bracket cannot monetise the size read on CFD at all
 * VARIANTS (descriptive, 6 tries counting the primary): D = 0.05 / 0.10 / 0.20, stop = opposite level / the reference.
 *
 * WHAT "IT WORKED" AND "IT DIDN'T" MEAN (high arm, primary config, decided before the run):
 *   WORKED  = pooled net per trade > 0 with its date-block 95% range clear of 0, AND net > 0 in >= 28 of 40 markets,
 *             AND the same sign in both halves (split 2023-11-01), AND high - low > 0 with its range clear of 0, AND
 *             high above the clock placebo. Even then exploratory: next step a prereg on the forward record.
 *   DIDN'T  = pooled net range entirely below 0, OR high - low range covering 0 (the odds add nothing to a bracket).
 *   Otherwise undecided; the smallest detectable effect (2.8 x SE) is printed.
 * FIX 2026-12-20 after the first run (rule unchanged): the replay stores odds in thousandths, so run 1 compared 331 with
 *   0.50 - every touch was 'high', 9 were 'low'. Odds are now divided by 1000. Run 1's ceiling arm (bigout) was unaffected.
 * OI: not used. The OI history we hold starts in August 2026 and the banked strike cross-section was NULL; it could be
 *   a later split if this base shows anything, not before.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAIR_COST_PCT, DEFAULT_COST_PCT } from '../../js/perLineStrategy.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* recorder first */ }

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SURF = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface');
const SLIM_DIR = process.env.VTS_SLIM_DIR
  || (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'MacroFXModel', 'replay_levels_slim') : path.join(SURF, 'replay_levels_slim'));
const SRCS = [path.join(SURF, 'replay_levels'), SLIM_DIR];
const OUT = path.join(ROOT, 'analysis', 'output', 'vol-line-bracket');
const ALL = ['EURUSD', 'GBPUSD', 'GOLD', 'NQ', 'USDJPY', 'AUDUSD', 'USDCAD', 'EURGBP', 'GBPJPY', 'SPX500', 'DE30',
  'UK100', 'DOW', 'US2000', 'AUDCAD', 'AUDCHF', 'AUDJPY', 'AUDNZD', 'CADCHF', 'CADJPY', 'CHFJPY', 'EURAUD', 'EURCAD',
  'EURCHF', 'EURJPY', 'EURNZD', 'GBPAUD', 'GBPCAD', 'GBPCHF', 'GBPNZD', 'NZDCAD', 'NZDJPY', 'NZDUSD', 'USDCHF',
  'SILVER', 'COPPER', 'WTI', 'BRENT', 'PLATINUM', 'PALLADIUM'];
const CLASS = m => ['NQ', 'SPX500', 'DE30', 'UK100', 'DOW', 'US2000'].includes(m) ? 'index'
  : ['GOLD', 'SILVER', 'COPPER', 'WTI', 'BRENT', 'PLATINUM', 'PALLADIUM'].includes(m) ? 'commodity' : 'fx';
const costOf = m => PAIR_COST_PCT[m.toLowerCase()] != null ? { pct: PAIR_COST_PCT[m.toLowerCase()], assumed: false }
  : { pct: DEFAULT_COST_PCT[CLASS(m)], assumed: true };
const BAR = 5, WIN = 12, SEED = 20261220, SPLIT = '2023-11-01', BOOT = 2000, CLOCK_DRAWS = 20;
const HI = 0.50, LO = 0.20, D0 = 0.10, SLIP = 0.5;

function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const r = (v, d = 4) => v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d;

function files(MK) {
  const re = new RegExp('^' + MK + '_20\\d\\d\\.json$'), seen = new Map();
  for (const dir of SRCS) { if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(x => re.test(x))) if (!seen.has(f)) seen.set(f, path.join(dir, f)); }
  return [...seen.values()].sort();
}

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
        if (e.kind !== 'level' || e.big == null) continue;
        let fb = Math.floor(e.t / BAR); while (fb <= last && d.c[fb] == null) fb++;
        if (fb >= last) continue;
        // the replay stores odds in thousandths (od() in u1_levels.py): 331 = 0.331
        ev.push({ t: e.t, bar: fb, big: e.big / 1000, big0: e.big0 == null ? null : e.big0 / 1000, bigout: e.bigout });
      }
      ev.sort((a, b) => a.t - b.t);
      days.push({ date, unit, h: d.h, l: d.l, c: d.c, last, ev });
    }
  }
  return days.sort((a, b) => a.date < b.date ? -1 : 1);
}

/** one bracket from reference bar b. D in % of open. stopAt: 'opp' | 'ref'. Returns null (no fill) or a trade. */
function bracket(day, b, D, stopAt) {
  const ref = day.c[b] / 1000, up = ref + D, dn = ref - D, end = Math.min(b + WIN, day.last);
  let pos = null;
  for (let i = b + 1; i <= end; i++) {
    const H = day.h[i] == null ? null : day.h[i] / 1000, L = day.l[i] == null ? null : day.l[i] / 1000;
    if (H == null || L == null) continue;
    if (!pos) {
      const hu = H >= up, hd = L <= dn;
      if (hu && hd) return { ret: -2 * D, stops: 2, why: 'both' };
      if (!hu && !hd) continue;
      const dir = hu ? 1 : -1, px = hu ? up : dn, stop = stopAt === 'opp' ? (hu ? dn : up) : ref;
      pos = { dir, px, stop };
      if (dir > 0 ? L <= stop : H >= stop) return { ret: dir * (stop - px), stops: 2, why: 'stop' };
      continue;
    }
    if (pos.dir > 0 ? L <= pos.stop : H >= pos.stop) return { ret: pos.dir * (pos.stop - pos.px), stops: 2, why: 'stop' };
  }
  if (!pos) return null;
  let e = end; while (e > b && day.c[e] == null) e--;
  return { ret: pos.dir * (day.c[e] / 1000 - pos.px), stops: 1, why: 'time' };
}

/** run one arm over the days: pick(e) decides which touches arm a bracket; one live bracket at a time */
function arm(days, pick, cost, Dk = D0, stopAt = 'opp') {
  const rows = []; let armed = 0;
  for (const day of days) {
    let busy = -1;
    for (const e of day.ev) {
      if (e.bar <= busy || !pick(e)) continue;
      busy = e.bar + WIN; armed++;
      const x = bracket(day, e.bar, Dk * day.unit, stopAt);
      if (!x) continue;
      const c = cost * (1 + SLIP * x.stops);
      rows.push({ date: day.date, bar: e.bar, gross: x.ret, net: x.ret - c, gdr: x.ret / day.unit, dr: (x.ret - c) / day.unit, why: x.why });
    }
  }
  return { rows, armed };
}

function boot(rowsA, rowsB, key) {
  const byA = {}, byB = {};
  for (const x of rowsA) (byA[x.date] ??= []).push(x.dr);
  if (rowsB) for (const x of rowsB) (byB[x.date] ??= []).push(x.dr);
  const dates = [...new Set([...Object.keys(byA), ...Object.keys(byB)])], f = rng(hash(key) ^ SEED), bs = [];
  for (let k = 0; k < BOOT; k++) { let sa = 0, na = 0, sb = 0, nb = 0;
    for (let j = 0; j < dates.length; j++) { const d = dates[(f() * dates.length) | 0];
      for (const v of byA[d] || []) { sa += v; na++; } for (const v of byB[d] || []) { sb += v; nb++; } }
    if (na && (!rowsB || nb)) bs.push(sa / na - (rowsB ? sb / nb : 0)); }
  bs.sort((a, b) => a - b);
  const m = mean(bs), se = Math.sqrt(mean(bs.map(v => (v - m) ** 2)));
  return { ci: [r(bs[Math.floor(bs.length * .025)]), r(bs[Math.floor(bs.length * .975)])], se: r(se), mde: r(2.8 * se) };
}
function summary(A, key) {
  const rows = A.rows;
  if (!rows.length) return { n: 0, armed: A.armed };
  const b = boot(rows, null, key);
  return { n: rows.length, armed: A.armed, fill_pct: r(100 * rows.length / A.armed, 1), days: new Set(rows.map(x => x.date)).size,
    net_dr: r(mean(rows.map(x => x.dr))), gross_dr: r(mean(rows.map(x => x.gdr))), net_dr_ci: b.ci, mde_dr: b.mde,
    net_pct: r(mean(rows.map(x => x.net)), 5), win_pct: r(100 * rows.filter(x => x.net > 0).length / rows.length, 1),
    exits: Object.fromEntries(['time', 'stop', 'both'].map(w => [w, rows.filter(x => x.why === w).length])) };
}

if (process.argv.includes('--selftest')) {
  const mk = (cl, hi, lo) => ({ date: 'x', unit: 1, c: cl, h: hi, l: lo, last: cl.length - 1, ev: [] });
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const n = 16, flat = Array(n).fill(0);
  // runs up 20 units a bar from bar 1: long fills at +100 (0.1%), exits at bar 12 close
  const c1 = flat.map((_, i) => i * 20), d1 = mk(c1, c1.map(v => v + 5), c1.map(v => v - 5));
  const t1 = bracket(d1, 0, 0.1, 'opp');
  console.assert(t1 && t1.why === 'time' && near(t1.ret, 0.24 - 0.1), 'long breakout held to 60 min', t1);
  const d2 = mk(flat, flat.map(() => 150), flat.map(() => -150));
  console.assert(bracket(d2, 0, 0.1, 'opp').why === 'both' && near(bracket(d2, 0, 0.1, 'opp').ret, -0.2), 'both sides in one bar = -2D');
  const d3 = mk(flat, flat.map(() => 50), flat.map(() => -50));
  console.assert(bracket(d3, 0, 0.1, 'opp') === null, 'no fill, no trade');
  const c4 = [0, 120, 60, -20, -20, -20, -20, -20, -20, -20, -20, -20, -20, -20], d4 = mk(c4, c4.map(v => v + 5), c4.map(v => v - 5));
  const t4 = bracket(d4, 0, 0.1, 'ref');
  console.assert(t4.why === 'stop' && near(t4.ret, -0.1), 'reference stop', t4);
  const t4b = bracket(d4, 0, 0.1, 'opp');
  console.assert(t4b.why === 'time' && near(t4b.ret, -0.02 - 0.1), 'opposite stop not reached', t4b);
  console.log('selftest done (silent above = all passed)');
  process.exit(0);
}

const want = process.argv.slice(2).filter(x => !x.startsWith('--')).length ? process.argv.slice(2).filter(x => !x.startsWith('--')) : ALL;
fs.mkdirSync(OUT, { recursive: true });
const res = { built: new Date().toISOString(), seed: SEED, split: SPLIT, boot: BOOT, hi: HI, lo: LO, d: D0, win_min: WIN * BAR,
  note: 'EXPLORATORY, not pre-registered (rule committed before the run). dr = day-range units (hl_p50). Cost = round trip once + half a round trip per stop fill.',
  markets: {} };
const POOL = {};
const pool = (k, rows) => { const a = (POOL[k] ??= []); for (const x of rows) a.push(x); };
const VARS = [];
for (const Dk of [0.05, 0.10, 0.20]) for (const st of ['opp', 'ref']) VARS.push([Dk, st]);

for (const MK of want) {
  const days = load(MK);
  if (!days.some(d => d.ev.length)) { console.log(MK.padEnd(10), 'no replay levels - skipped'); continue; }
  const { pct: cost, assumed } = costOf(MK);
  const M = { cost_pct: cost, cost_assumed: assumed, days: days.length, touches: days.reduce((s, d) => s + d.ev.length, 0) };
  const hiA = arm(days, e => e.big >= HI, cost), loA = arm(days, e => e.big < LO, cost);
  const sets = {
    high: hiA, low: loA, all: arm(days, () => true, cost), base_high: arm(days, e => e.big0 != null && e.big0 >= HI, cost),
    ceiling: arm(days, e => e.bigout === 1, cost), high_cost_x2: arm(days, e => e.big >= HI, 2 * cost),
  };
  for (const [k, A] of Object.entries(sets)) { M[k] = summary(A, MK + '|' + k); pool(k, A.rows); }
  for (const half of ['h1', 'h2']) {
    const sel = x => half === 'h1' ? x.date < SPLIT : x.date >= SPLIT;
    const A = { rows: hiA.rows.filter(sel), armed: hiA.armed }; M['high_' + half] = summary(A, MK + '|' + half); pool('high_' + half, A.rows);
  }
  M.high_minus_low = boot(hiA.rows, loA.rows, MK + '|diff');
  M.high_minus_low.diff = r(M.high.net_dr - M.low.net_dr);
  // hour-matched clock placebo: each high bracket at the same bar on random other days
  const f = rng(hash(MK + '|clock') ^ SEED), clock = [], clockMeans = [];
  const hiArmed = [];
  for (const day of days) { let busy = -1; for (const e of day.ev) { if (e.bar <= busy || !(e.big >= HI)) continue; busy = e.bar + WIN; hiArmed.push(e.bar); } }
  for (let k = 0; k < CLOCK_DRAWS; k++) { const rows = [];
    for (const b of hiArmed) { let tries = 0, day;
      do { day = days[(f() * days.length) | 0]; tries++; } while (tries < 20 && (b >= day.last || day.c[b] == null));
      if (b >= day.last || day.c[b] == null) continue;
      const x = bracket(day, b, D0 * day.unit, 'opp'); if (!x) continue;
      const c = cost * (1 + SLIP * x.stops);
      rows.push({ date: day.date, bar: b, gross: x.ret, net: x.ret - c, gdr: x.ret / day.unit, dr: (x.ret - c) / day.unit, why: x.why }); }
    clockMeans.push(mean(rows.map(x => x.dr))); if (k === 0) { clock.push(...rows); } }
  M.clock = { ...summary({ rows: clock, armed: hiArmed.length }, MK + '|clock'), draws_net_dr_p05: r(q(clockMeans, .05)), draws_net_dr_p95: r(q(clockMeans, .95)), draws_net_dr_mean: r(mean(clockMeans)) };
  pool('clock', clock);
  M.variants = {};
  for (const [Dk, st] of VARS) { const A = arm(days, e => e.big >= HI, cost, Dk, st), k = 'd' + Dk + '_' + st;
    M.variants[k] = summary(A, MK + '|' + k); pool('var_' + k, A.rows); }
  res.markets[MK] = M;
  console.log(MK.padEnd(10), 'high n', String(M.high.n).padStart(5), 'fill', M.high.fill_pct + '%', '| net', String(M.high.net_dr).padStart(8), JSON.stringify(M.high.net_dr_ci).padEnd(20),
    '| gross', String(M.high.gross_dr).padStart(8), '| low', M.low.net_dr, '| clock', M.clock.draws_net_dr_mean, '| ceiling', M.ceiling.net_dr, assumed ? '(cost assumed)' : '');
}

const mk = Object.keys(res.markets);
res.pooled = {};
for (const [k, rows] of Object.entries(POOL)) res.pooled[k] = summary({ rows, armed: rows.length }, 'pool|' + k);
res.pooled.high_minus_low = { ...boot(POOL.high, POOL.low, 'pool|diff'), diff: r(res.pooled.high.net_dr - res.pooled.low.net_dr) };
res.pooled.high_minus_clock = { ...boot(POOL.high, POOL.clock, 'pool|clockdiff'), diff: r(res.pooled.high.net_dr - res.pooled.clock.net_dr) };
const cnt = pick => { const v = mk.map(m => pick(res.markets[m])).filter(x => x != null); return { positive: v.filter(x => x > 0).length, of: v.length, median: r(q(v, .5)) }; };
res.counts = {
  high_net_positive: cnt(M => M.high.net_dr), high_gross_positive: cnt(M => M.high.gross_dr),
  high_net_positive_h1: cnt(M => M.high_h1.net_dr), high_net_positive_h2: cnt(M => M.high_h2.net_dr),
  high_minus_low_positive: cnt(M => M.high_minus_low.diff), high_above_clock_p95: mk.filter(m => res.markets[m].high.net_dr > res.markets[m].clock.draws_net_dr_p95).length,
  ceiling_net_positive: cnt(M => M.ceiling.net_dr), ceiling_gross_positive: cnt(M => M.ceiling.gross_dr),
  cost_assumed: mk.filter(m => res.markets[m].cost_assumed),
};
const P = res.pooled, C = res.counts;
const worked = P.high.net_dr_ci[0] > 0 && C.high_net_positive.positive >= 28 && P.high_h1.net_dr > 0 && P.high_h2.net_dr > 0
  && P.high_minus_low.ci[0] > 0 && P.high_minus_clock.diff > 0;
const didnt = P.high.net_dr_ci[1] < 0 || (P.high_minus_low.ci[0] <= 0 && P.high_minus_low.ci[1] >= 0);
res.outcome = worked ? 'WORKED (exploratory)' : didnt ? "DIDN'T" : 'UNDECIDED';
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(res, null, 1));
console.log('\npooled high:', JSON.stringify(P.high), '\nlow:', JSON.stringify(P.low), '\nclock:', JSON.stringify(P.clock), '\nceiling:', JSON.stringify(P.ceiling));
console.log('high-low:', JSON.stringify(P.high_minus_low), 'high-clock:', JSON.stringify(P.high_minus_clock));
console.log('counts:', JSON.stringify(C), '\noutcome:', res.outcome);
