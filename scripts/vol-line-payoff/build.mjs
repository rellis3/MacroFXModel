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
 * DATA. analysis/output/vol-term-structure-surface/replay_levels/<MKT>_<YEAR>.json. Per day: open, h/l/c as 5-minute
 * cumulative moves from the session open in 0.001% units (verified: at that scale the touch bar brackets lv on 99.8%
 * of touches, against 39-61% at any other scale or offset), lines, and ev[] - each a touch with lv / thr / rej in
 * PERCENT from the open, p = [through, rejected, neither] x1000, touch number n, side, London minute t, and a stored
 * outcome label `out` produced elsewhere from 1-minute data.
 *
 * THE RACE IS RECONSTRUCTED, NOT TAKEN ON TRUST, because the stored `out` carries no resolution time and sequencing a
 * book needs one. It is checked against `out` and the agreement is reported per market.
 *
 * R. Entry at the line, the arrow's own target as the take-profit and the other as the stop:
 *   risk = |stop - lv|, reward = |target - lv|, win = +reward/risk, loss = -1, unresolved = marked to the 4-hour close.
 * GROSS unless a line says otherwise. Net charges the repo's own per-pair cost (js/perLineStrategy.js), in and out, as
 * a fraction of the risk - so a tight stop pays proportionally more, which is the point.
 *
 * TRADE MANAGEMENT IS NOT AN EDGE (method lesson 27). Every book config is run for real and against PLACEBO_DRAWS
 * independent coin-flip arms on the same entries, timing and management. Read real minus placebo, never the raw R.
 *
 * FIVE FAULTS FOUND BY THE BUG AUDIT OF THE FIRST VERSION (2026-12-17) AND FIXED HERE. The first version's numbers
 * were wrong and are superseded:
 *   1. `startsWith(MK + '_')` also matched the futures twin, so GOLD/EURUSD/NQ were a 50/50 pool of a CFD and its
 *      futures sibling on the same dates, charged the cash spread and counted as independent days. Now cash only.
 *   2. The book booked a position's full race R at entry AND the early-exit P&L as a second trade, and a reversal's
 *      own outcome was never booked at all. Now every position is booked exactly once, at whichever exit happens.
 *   3. h/l/c carry null for missing bars (about 1%); `null >= x` coerces to `0 >= x`, which reads a missing bar as
 *      "price at the open" and fires a spurious rejection, because rej sits between the level and the open. Missing
 *      bars are now skipped, and a mark-to-close walks back to the last real close.
 *   4. The placebo seed was SEED + day.length + c.id.length, and day.length is always 10 - so every day replayed one
 *      fixed flip sequence and two pairs of configs shared it. Now each day and arm is seeded from a hash of the date.
 *   5. risk > 1e-9 let touches whose stop sits on top of the entry through: a handful paying +30R or more moved the
 *      headline by more than the headline. There is now a minimum risk, and both figures are reported.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SRC = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface', 'replay_levels');
const OUT = path.join(ROOT, 'analysis', 'output', 'vol-line-payoff');
const MARKETS = ['GOLD', 'EURUSD', 'GBPUSD', 'NQ'];
const COST_PCT = { GOLD: 0.02, EURUSD: 0.008, GBPUSD: 0.01, NQ: 0.008 };   // js/perLineStrategy.js PAIR_COST_PCT
const WIN4 = 240, BAR = 5, SEED = 20261217, PLACEBO_DRAWS = 20;
const MIN_RISK = 0.05;        // percent of the open. Below this the stop is on top of the entry and R is arithmetic.

function rng(seed){ let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Replay the 4-hour race from the 5-minute bars, skipping missing ones. */
function race(d, e){
  const b0 = Math.floor(e.t / BAR) + 1, b1 = Math.min(Math.floor((e.t + WIN4) / BAR), d.c.length - 1);
  const thr = e.thr * 1000, rej = e.rej * 1000, upThr = e.thr > e.lv;
  for (let i = b0; i <= b1; i++) {
    const hi = d.h[i], lo = d.l[i];
    if (hi == null || lo == null) continue;                  // missing bar carries no information (fault 3)
    const hitThr = upThr ? hi >= thr : lo <= thr;
    const hitRej = upThr ? lo <= rej : hi >= rej;
    if (hitThr && hitRej) return { out: 'neither', exitBar: i };   // both on one bar: no call, as the producer does
    if (hitThr) return { out: 'through', exitBar: i };
    if (hitRej) return { out: 'rejected', exitBar: i };
  }
  return { out: 'neither', exitBar: b1 };
}

/** The last real close at or before bar i (fault 3). */
function closeAt(d, i){ for (let j = i; j >= 0; j--) if (d.c[j] != null) return d.c[j] / 1000; return null; }

/** One touch as a trade in the arrow's direction. null when it cannot be priced. */
function trade(d, e, forceK = null){
  if (!Array.isArray(e.p) || e.p.length < 3) return null;
  const k = forceK != null ? forceK : (e.p[0] >= e.p[1] ? 0 : 1);
  const target = k === 0 ? e.thr : e.rej, stop = k === 0 ? e.rej : e.thr;
  const risk = Math.abs(stop - e.lv), reward = Math.abs(target - e.lv);
  if (!(risk > 0)) return null;
  const dir = (k === 0 ? 1 : -1) * e.side;
  const r = race(d, e);
  let R;
  if (r.out === 'neither') { const px = closeAt(d, r.exitBar); if (px == null) return null; R = dir * (px - e.lv) / risk; }
  else R = (r.out === (k === 0 ? 'through' : 'rejected')) ? reward / risk : -1;
  return { k, dir, risk, reward, R, out: r.out, exitBar: r.exitBar, lv: e.lv,
    entryBar: Math.floor(e.t / BAR), conf: Math.max(e.p[0], e.p[1]) / 1000, thin: risk < MIN_RISK };
}

const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const r3 = v => v == null || !Number.isFinite(v) ? null : Math.round(v * 1000) / 1000;

function boot(byDay, pick, B = 2000, seed = SEED){
  const days = Object.keys(byDay); if (!days.length) return null;
  const f = rng(seed), out = [];
  for (let i = 0; i < B; i++) {
    let s = 0, n = 0;
    for (let j = 0; j < days.length; j++) for (const v of byDay[days[(f() * days.length) | 0]]) { s += pick(v); n++; }
    if (n) out.push(s / n);
  }
  out.sort((a, b) => a - b);
  return [r3(out[Math.floor(B * 0.025)]), r3(out[Math.floor(B * 0.975)])];
}

const cell = () => ({ n: 0, sum: 0, sumNet: 0, byDay: {} });
function add(c, day, R, Rn){ c.n++; c.sum += R; c.sumNet += Rn; (c.byDay[day] ??= []).push([R, Rn]); }
function fin(c){ return c.n ? { n: c.n, R: r3(c.sum / c.n), Rnet: r3(c.sumNet / c.n),
  ci: boot(c.byDay, v => v[0]), ci_net: boot(c.byDay, v => v[1]) } : { n: 0 }; }

/**
 * Walk one day's touches in time order. A position is booked EXACTLY ONCE (fault 2): at its own 4-hour finish, or at
 * the touch that cut it short, or at the end of the day. minConf filters ENTRIES; a disagreeing touch is read whatever
 * its confidence, because the question is "price came back and the read changed", not "a read I would have traded".
 */
function book(d, evs, cfg, costR, flip){
  let open = null, R = 0, n = 0, early = 0;
  const settle = (Rv, risk) => { R += Rv - costR(risk); n++; };
  for (const e of evs) {
    const t = trade(d, e, flip ? (flip() < 0.5 ? 0 : 1) : null);
    if (!t || t.thin) continue;
    if (open && t.entryBar >= open.exitBar) { settle(open.R, open.risk); open = null; }   // it finished first
    if (open) {
      if (cfg.onDisagree !== 'ignore' && t.dir !== open.dir) {
        settle(open.dir * (e.lv - open.lv) / open.risk, open.risk); early++;              // cut short at this line
        open = cfg.onDisagree === 'reverse' && t.conf >= cfg.minConf ? t : null;
      }
      continue;
    }
    if (t.conf < cfg.minConf) continue;
    if (cfg.oneAtATime) open = t; else settle(t.R, t.risk);
  }
  if (open) settle(open.R, open.risk);
  return { R, n, early };
}

const CONFIGS = [
  { id: 'every',         label: 'Every touch, run to its own finish',             oneAtATime: false, onDisagree: 'ignore',  minConf: 0 },
  { id: 'one',           label: 'One trade at a time',                            oneAtATime: true,  onDisagree: 'ignore',  minConf: 0 },
  { id: 'one_close',     label: 'One at a time, close if a touch disagrees',      oneAtATime: true,  onDisagree: 'close',   minConf: 0 },
  { id: 'one_reverse',   label: 'One at a time, reverse if a touch disagrees',    oneAtATime: true,  onDisagree: 'reverse', minConf: 0 },
  { id: 'one_close_c40', label: 'One at a time, close on disagree, enter only >= 40%', oneAtATime: true, onDisagree: 'close', minConf: 0.40 },
  { id: 'one_close_c50', label: 'One at a time, close on disagree, enter only >= 50%', oneAtATime: true, onDisagree: 'close', minConf: 0.50 },
  { id: 'every_c50',     label: 'Every touch, only >= 50%',                       oneAtATime: false, onDisagree: 'ignore',  minConf: 0.50 },
];

const BANDS = [[0, 0.3], [0.3, 0.4], [0.4, 0.5], [0.5, 0.6], [0.6, 1.01]];
const res = { built: new Date().toISOString(), seed: SEED, win_min: WIN4, bar_min: BAR, min_risk_pct: MIN_RISK,
  placebo_draws: PLACEBO_DRAWS, cost_pct: COST_PCT,
  note: 'R at vol-line touches, CASH CFD only. Entry at the line in the arrow direction, the arrow target as TP and the '
      + 'other as SL, unresolved marked to the last real close at 4 h. Net uses js/perLineStrategy.js PAIR_COST_PCT, in '
      + 'and out, over the risk. Touches whose stop sits within ' + MIN_RISK + '% of the entry are excluded as arithmetic. '
      + 'Each book config is run against ' + PLACEBO_DRAWS + ' coin-flip arms on the same entries: read real minus placebo.',
  markets: {} };

for (const MK of MARKETS) {
  const re = new RegExp('^' + MK + '_20\\d\\d\\.json$');                 // cash only (fault 1)
  const years = fs.readdirSync(SRC).filter(f => re.test(f)).sort();
  const bands = BANDS.map(cell), lines = {}, touches = {}, all = cell(), allThin = cell();
  let evN = 0, priced = 0, agree = 0, thin = 0;
  const acc = {}; for (const c of CONFIGS) acc[c.id] = { real: [], plac: [], n: 0, early: 0 };
  const costR = risk => 2 * (COST_PCT[MK] / risk);

  for (const yf of years) {
    const J = JSON.parse(fs.readFileSync(path.join(SRC, yf), 'utf8'));
    for (const [day, d] of Object.entries(J.days)) {
      const evs = (d.ev || []).filter(e => e.kind === 'level' && Number.isFinite(e.lv) && Number.isFinite(e.thr) && Number.isFinite(e.rej))
        .sort((a, b) => a.t - b.t);
      for (const e of evs) {
        evN++;
        const t = trade(d, e);
        if (!t) continue;
        const Rn = t.R - costR(t.risk);
        if (t.thin) { thin++; add(allThin, day, t.R, Rn); continue; }      // reported apart (fault 5)
        priced++;
        if (e.out && t.out === e.out) agree++;
        add(all, day, t.R, Rn);
        const bi = BANDS.findIndex(([a, b]) => t.conf >= a && t.conf < b);
        if (bi >= 0) add(bands[bi], day, t.R, Rn);
        add(lines[e.line] ??= cell(), day, t.R, Rn);
        add(touches[Math.min(e.n, 4)] ??= cell(), day, t.R, Rn);
      }
      for (const c of CONFIGS) {
        const real = book(d, evs, c, costR, null);
        if (real.n) { acc[c.id].real.push(real.R / real.n); acc[c.id].n += real.n; acc[c.id].early += real.early; }
        for (let k = 0; k < PLACEBO_DRAWS; k++) {                          // proper per-day randomisation (fault 4)
          const p = book(d, evs, c, costR, rng(hash(day + '|' + c.id + '|' + k)));
          if (p.n) (acc[c.id].plac[k] ??= []).push(p.R / p.n);
        }
      }
    }
  }
  const pl = id => acc[id].plac.map(a => mean(a)).filter(v => v != null);
  res.markets[MK] = {
    files: years.length, events: evN, priced, excluded_thin_risk: thin,
    thin_mean_R: allThin.n ? r3(allThin.sum / allThin.n) : null,
    race_agrees_with_stored_pct: priced ? Math.round(1000 * agree / priced) / 10 : null,
    all: fin(all),
    by_band: BANDS.map(([a, b], i) => ({ from: a, to: Math.min(b, 1), ...fin(bands[i]) })),
    by_line: Object.fromEntries(Object.entries(lines).map(([k, v]) => [k, fin(v)])),
    by_touch: Object.fromEntries(Object.entries(touches).map(([k, v]) => [k === '4' ? '4+' : k, fin(v)])),
    book: CONFIGS.map(c => { const A = acc[c.id], P = pl(c.id), real = mean(A.real); return {
      id: c.id, label: c.label, oneAtATime: c.oneAtATime, onDisagree: c.onDisagree, minConf: c.minConf,
      trades: A.n, closed_early: A.early, days: A.real.length,
      R_net: r3(real), placebo_R_net: r3(mean(P)),
      placebo_lo: r3(Math.min(...P)), placebo_hi: r3(Math.max(...P)),
      real_minus_placebo: r3(real - mean(P)),
      beats_placebo: P.length ? (real > Math.max(...P)) : null }; }),
  };
  const m = res.markets[MK];
  console.log(MK.padEnd(7), 'files', m.files, 'priced', String(m.priced).padStart(6), 'thin dropped', String(thin).padStart(3),
    'agree', m.race_agrees_with_stored_pct + '%', '| gross', String(m.all.R).padStart(7), 'net', String(m.all.Rnet).padStart(7),
    'ci', JSON.stringify(m.all.ci));
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'payoff.json'), JSON.stringify(res, null, 1));
console.log('\nwrote', path.join(OUT, 'payoff.json'));
