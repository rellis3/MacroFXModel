/**
 * Payoff (R) behind the vol-line touch odds, and a one-trade-at-a-time book over them.
 *
 *   node scripts/vol-line-payoff/build.mjs
 *
 * WHY. vol-line-conditions.html shows HIT RATES. A hit rate cannot be read as a trade, because the two targets sit at
 * different distances: the through target is often the nearer one, so a situation that resolves "through" 40% of the
 * time can still lose. This builds the payoff version - realised R per touch - sliced the same way, plus the book the
 * owner asked for: one trade at a time, and what happens if a later touch disagrees with the open one.
 *
 * DATA. analysis/output/vol-term-structure-surface/replay_levels/<MKT>_<YEAR>.json (the set vol-line-odds.html reads).
 * Per day: open, h/l/c as 5-minute cumulative moves from the open in 0.001% units (verified against the stored touch
 * minutes), lines, and ev[] - each a touch with lv / thr / rej in PERCENT from the open, p = [through, rejected,
 * neither] x1000, the touch number n, side, minute t and the stored outcome `out`.
 *
 * THE RACE IS RECONSTRUCTED, NOT TAKEN ON TRUST. The stored `out` has no resolution time, and sequencing a book needs
 * one, so the 4-hour race is replayed from the bars and the reconstruction is CHECKED against `out` (agreement is
 * reported per market). Reconstruction is at 5-minute granularity where `out` came from 1-minute data, so a small
 * disagreement is expected; it is reported rather than hidden.
 *
 * R. Entry at the line, the arrow's own target as the take-profit and the other target as the stop:
 *   risk = |stop - lv|, reward = |target - lv|, win = +reward/risk, loss = -1, unresolved = marked to the 4-hour close.
 * GROSS unless a line says otherwise. Net uses the repo's own per-pair cost table (js/perLineStrategy.js), charged
 * once in and once out, as a fraction of the risk - so a tight stop pays proportionally more cost, which is the point.
 *
 * TRADE MANAGEMENT IS NOT AN EDGE (method lesson 27). Every book config is run twice: once for real, and once with the
 * arrow replaced by a coin flip on the same entries, timing and management. Read the config's effect as real minus
 * placebo, never as its raw R.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SRC = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface', 'replay_levels');
const OUT = path.join(ROOT, 'analysis', 'output', 'vol-line-payoff');
const MARKETS = ['GOLD', 'EURUSD', 'GBPUSD', 'NQ'];
const COST_PCT = { GOLD: 0.02, EURUSD: 0.008, GBPUSD: 0.01, NQ: 0.008 };   // js/perLineStrategy.js PAIR_COST_PCT
const WIN4 = 240, BAR = 5, SEED = 20261217;

/** deterministic RNG so the placebo is reproducible */
function rng(seed){ let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/** Replay the 4-hour race from the 5-minute bars. Returns { out, exitBar } with out in {through, rejected, neither}. */
function race(d, e){
  const b0 = Math.floor(e.t / BAR) + 1, b1 = Math.min(Math.floor((e.t + WIN4) / BAR), d.c.length - 1);
  const thr = e.thr * 1000, rej = e.rej * 1000;
  const upThr = e.thr > e.lv;                       // is the through target above the level?
  for (let i = b0; i <= b1; i++) {
    const hi = d.h[i], lo = d.l[i];
    const hitThr = upThr ? hi >= thr : lo <= thr;
    const hitRej = upThr ? lo <= rej : hi >= rej;   // the other target is always on the other side
    if (hitThr && hitRej) return { out: 'neither', exitBar: i };   // both on one bar: no call, as the engine does
    if (hitThr) return { out: 'through', exitBar: i };
    if (hitRej) return { out: 'rejected', exitBar: i };
  }
  return { out: 'neither', exitBar: b1 };
}

/** One touch as a trade in the arrow's direction. null when it cannot be priced. */
function trade(d, e, forceK = null){
  if (!Array.isArray(e.p) || e.p.length < 3) return null;
  const k = forceK != null ? forceK : (e.p[0] >= e.p[1] ? 0 : 1);
  const target = k === 0 ? e.thr : e.rej, stop = k === 0 ? e.rej : e.thr;
  const risk = Math.abs(stop - e.lv), reward = Math.abs(target - e.lv);
  if (!(risk > 1e-9)) return null;
  const dir = (k === 0 ? 1 : -1) * e.side;
  const r = race(d, e);
  let R;
  if (r.out === 'neither') R = dir * (d.c[r.exitBar] / 1000 - e.lv) / risk;
  else R = (r.out === (k === 0 ? 'through' : 'rejected')) ? reward / risk : -1;
  return { k, dir, risk, reward, R, out: r.out, exitBar: r.exitBar,
    entryBar: Math.floor(e.t / BAR), conf: Math.max(e.p[0], e.p[1]) / 1000, pk: e.p[k] / 1000 };
}

const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const r3 = v => v == null ? null : Math.round(v * 1000) / 1000;

/** date-block bootstrap of a mean, blocking on the session */
function boot(byDay, B = 2000, seed = SEED){
  const days = Object.keys(byDay), f = rng(seed), out = [];
  if (!days.length) return null;
  for (let i = 0; i < B; i++) {
    let s = 0, n = 0;
    for (let j = 0; j < days.length; j++) { const a = byDay[days[(f() * days.length) | 0]]; for (const v of a) { s += v; n++; } }
    if (n) out.push(s / n);
  }
  out.sort((a, b) => a - b);
  return [r3(out[Math.floor(B * 0.025)]), r3(out[Math.floor(B * 0.975)])];
}

const cell = () => ({ n: 0, sum: 0, sumNet: 0, byDay: {} });
function add(c, day, R, Rnet){ c.n++; c.sum += R; c.sumNet += Rnet; (c.byDay[day] ??= []).push(R); }
function fin(c){ return c.n ? { n: c.n, R: r3(c.sum / c.n), Rnet: r3(c.sumNet / c.n), ci: boot(c.byDay) } : { n: 0 }; }

/** the book: walk a day's touches in time order under one config */
function book(d, evs, cfg, costR, forceFlip){
  let open = null, R = 0, n = 0, closedEarly = 0;
  for (const e of evs) {
    const t = trade(d, e, forceFlip ? (forceFlip() < 0.5 ? 0 : 1) : null);
    if (!t) continue;
    if (t.conf < cfg.minConf) continue;
    if (open) {
      if (t.entryBar >= open.exitBar) open = null;                       // the open trade finished before this touch
      else if (cfg.onDisagree !== 'ignore' && t.dir !== open.dir) {      // a later touch points the other way
        const px = e.lv;                                                  // price is at this line, by definition
        R += open.dir * (px - open.lv) / open.risk - costR(open.risk); n++; closedEarly++;
        open = null;
        if (cfg.onDisagree === 'reverse') { open = { ...t, lv: e.lv }; R -= costR(t.risk); n++; }
        continue;
      } else if (cfg.oneAtATime) continue;                               // already in one, and this agrees
    }
    if (!open || !cfg.oneAtATime) {
      if (open && cfg.oneAtATime) continue;
      open = { ...t, lv: e.lv };
      R += t.R - costR(t.risk); n++;
      if (!cfg.oneAtATime) open = null;                                  // unlimited: book it and move on
    }
  }
  return { R, n, closedEarly };
}

const CONFIGS = [
  { id: 'every',            label: 'Every touch, run to its own finish',        oneAtATime: false, onDisagree: 'ignore',  minConf: 0 },
  { id: 'one',              label: 'One trade at a time',                       oneAtATime: true,  onDisagree: 'ignore',  minConf: 0 },
  { id: 'one_close',        label: 'One at a time, close if a touch disagrees', oneAtATime: true,  onDisagree: 'close',   minConf: 0 },
  { id: 'one_reverse',      label: 'One at a time, reverse if a touch disagrees',oneAtATime: true, onDisagree: 'reverse', minConf: 0 },
  { id: 'one_close_c40',    label: 'One at a time, close on disagree, only >= 40%', oneAtATime: true, onDisagree: 'close', minConf: 0.40 },
  { id: 'one_close_c50',    label: 'One at a time, close on disagree, only >= 50%', oneAtATime: true, onDisagree: 'close', minConf: 0.50 },
  { id: 'every_c50',        label: 'Every touch, only >= 50%',                  oneAtATime: false, onDisagree: 'ignore',  minConf: 0.50 },
];

const BANDS = [[0, 0.3], [0.3, 0.4], [0.4, 0.5], [0.5, 0.6], [0.6, 1.01]];
const res = { built: new Date().toISOString(), seed: SEED, win_min: WIN4, bar_min: BAR,
  note: 'R at vol-line touches: entry at the line in the arrow direction, the arrow target as TP and the other as SL, '
      + 'unresolved marked to the 4-hour close. Net uses js/perLineStrategy.js PAIR_COST_PCT, in and out, over the risk. '
      + 'Every book config has a coin-flip placebo twin on the same entries: read real minus placebo.',
  cost_pct: COST_PCT, markets: {} };

for (const MK of MARKETS) {
  const years = fs.readdirSync(SRC).filter(f => f.startsWith(MK + '_')).sort();
  const bands = BANDS.map(cell), lines = {}, touches = {}, all = cell();
  let evN = 0, agree = 0, priced = 0;
  const bookAcc = {}; for (const c of CONFIGS) bookAcc[c.id] = { real: [], plac: [], n: 0, early: 0 };
  const costR = risk => 2 * (COST_PCT[MK] / risk);        // in and out, as a fraction of the risk

  for (const yf of years) {
    const J = JSON.parse(fs.readFileSync(path.join(SRC, yf), 'utf8'));
    for (const [day, d] of Object.entries(J.days)) {
      const evs = (d.ev || []).filter(e => e.kind === 'level' && Number.isFinite(e.lv) && Number.isFinite(e.thr) && Number.isFinite(e.rej))
        .sort((a, b) => a.t - b.t);
      for (const e of evs) {
        evN++;
        const t = trade(d, e);
        if (!t) continue;
        priced++;
        if (e.out && t.out === e.out) agree++;
        const Rn = t.R - costR(t.risk);
        add(all, day, t.R, Rn);
        const bi = BANDS.findIndex(([a, b]) => t.conf >= a && t.conf < b);
        if (bi >= 0) add(bands[bi], day, t.R, Rn);
        add(lines[e.line] ??= cell(), day, t.R, Rn);
        add(touches[Math.min(e.n, 4)] ??= cell(), day, t.R, Rn);
      }
      for (const c of CONFIGS) {
        const real = book(d, evs, c, costR, null);
        const f = rng(SEED + day.length + c.id.length);
        const plac = book(d, evs, c, costR, f);
        const A = bookAcc[c.id];
        if (real.n) { A.real.push(real.R / real.n); A.n += real.n; A.early += real.closedEarly; }
        if (plac.n) A.plac.push(plac.R / plac.n);
      }
    }
  }
  res.markets[MK] = {
    events: evN, priced, race_agrees_with_stored_pct: priced ? Math.round(1000 * agree / priced) / 10 : null,
    all: fin(all),
    by_band: BANDS.map(([a, b], i) => ({ from: a, to: Math.min(b, 1), ...fin(bands[i]) })),
    by_line: Object.fromEntries(Object.entries(lines).map(([k, v]) => [k, fin(v)])),
    by_touch: Object.fromEntries(Object.entries(touches).map(([k, v]) => [k, fin(v)])),
    book: CONFIGS.map(c => { const A = bookAcc[c.id]; return {
      id: c.id, label: c.label, oneAtATime: c.oneAtATime, onDisagree: c.onDisagree, minConf: c.minConf,
      trades: A.n, closed_early: A.early, days: A.real.length,
      R_net: r3(mean(A.real)), placebo_R_net: r3(mean(A.plac)),
      real_minus_placebo: r3(mean(A.real) - mean(A.plac)) }; }),
  };
  console.log(MK, 'events', evN, 'priced', priced, 'race agrees', res.markets[MK].race_agrees_with_stored_pct + '%',
    '| all R', res.markets[MK].all.R, 'net', res.markets[MK].all.Rnet);
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'payoff.json'), JSON.stringify(res, null, 1));
console.log('\nwrote', path.join(OUT, 'payoff.json'));
