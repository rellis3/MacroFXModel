// swing-geometry-test (forge/SWING_GEOMETRY_TEST_PREREG.md): re-walks the swing book's replayed calls under each geometry arm.
// node scripts/swing-geometry-test/geometry.mjs <dataDir> <trades2010.json> <trades2023.json>     (run with FXHL=1, as the replay)
// Calls are taken as given (side, day, entry price, sigma, stop, hold); only entry, exit and size change. Costs: 0.03 sigma a round trip
// (0.06 shown) + financing 1.09 pp a year per calendar day held. Honest bar order is the headline (stop first; on the E fill bar a stop
// touch in the same bar counts); the optimistic order is shown.
import fs from 'node:fs';
import { load } from '../swing-book-replay/load.mjs';
import { boot, rng } from '../swing-noise-stop/noise.mjs';

const SEED = 20270101, B = 2000, FIN = 0.0109, COSTS = [0.03, 0.06];
const [DIR, T1, T2] = process.argv.slice(2);
const OUTDIR = 'analysis/output/swing-geometry-test';
const { bars } = load(DIR);
const idx = {}; for (const [k, v] of Object.entries(bars)) { const s = [...v].filter(b => b.complete !== false).sort((a, b) => (a.date < b.date ? -1 : 1)); idx[k] = { s, at: new Map(s.map((b, i) => [b.date, i])) }; }
const NIGHTS = idx.EUR_USD.s.map(b => b.date), NIGHT = new Map(NIGHTS.map((d, i) => [d, i]));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const dayCount = (d0, d1) => (Date.parse(d1 + 'T12:00:00Z') - Date.parse(d0 + 'T12:00:00Z')) / 864e5 + 1;
const cls = t => ({ FX: 'fx', METAL: 'metals', ENERGY: 'energy', IDX: 'indices' }[t.cls] ?? String(t.cls).toLowerCase());

/**
 * Walk one call under one geometry. side = +1 / -1 (may be the coin-flip side). Returns { filled, fillPx, exitPx, exitDate, why } or null (no bars).
 * g: { limit (sigma), target (true), trail (true), holdMult, kill: { date } , optimistic }
 */
export function walk(t, side, g = {}) {
  const P = idx[t.sym]; if (!P) return null;
  const i0 = P.at.get(t.entryDate); if (i0 === undefined) return null;
  const sig = t.sigmaPct / 100, hold = Math.round(t.hold * (g.holdMult ?? 1));
  // hold h = h NIGHTS (swingBook.updateBook counts snapshots; the replay's nights are the EUR_USD bar dates): the trade closes on the
  // night nights[n0 + h] at the last completed bar dated before it. A futures holiday inside the hold is one bar fewer, as in the book.
  const n0 = NIGHT.get(t.entryDate), endNight = n0 === undefined ? undefined : NIGHTS[n0 + hold];
  let last = i0 + hold - 1;
  if (endNight) { last = i0; while (last + 1 < P.s.length && P.s[last + 1].date < endNight) last++; }
  last = Math.min(P.s.length - 1, last);
  if (last < i0) return null;
  let fill = t.entry, j = i0;
  const killI = g.kill?.date ? P.at.get(g.kill.date) : undefined;
  if (g.limit) {                                                        // E: limit live for the first 3 sessions
    const lim = t.entry * (1 - side * g.limit * sig); let got = null;
    for (let k = i0; k <= Math.min(last, i0 + 2); k++) { const b = P.s[k];
      if (!g.keepLimit && killI !== undefined && k > killI) break;      // A2: the thesis is gone before the fill -> the order is cancelled
      if (side > 0 ? b.l <= lim : b.h >= lim) { got = k; fill = side > 0 ? Math.min(b.o, lim) : Math.max(b.o, lim); break; } }
    if (got === null) return { filled: false };
    j = got;
  }
  const stopPx0 = t.entry * (1 - side * t.stopPct / 100);              // the book's stop price, kept for E (same stop price)
  let stopPx = stopPx0, best = fill;
  const tgt = g.target ? t.entry * (1 + side * sig * Math.sqrt(t.hold)) : null;
  for (let k = j; k <= last; k++) {
    const b = P.s[k];
    const stopHit = side > 0 ? b.l <= stopPx : b.h >= stopPx;
    const fillBar = g.limit && k === j;
    // A2 (audit): honest order = a target cannot be taken on the limit's fill bar (the touch may have come before the fill)
    const tgtHit = tgt !== null && (side > 0 ? b.h >= tgt : b.l <= tgt) && !(fillBar && !g.optimistic);
    // a stop on the fill bar: honest = it counts (filled and stopped); optimistic = it does not
    const stopCounts = stopHit && !(fillBar && g.optimistic);
    if (stopCounts && tgtHit) return g.optimistic ? { filled: true, fillPx: fill, exitPx: tgt, exitDate: b.date, why: 'target' }
                                                  : { filled: true, fillPx: fill, exitPx: stopGap(b, side, stopPx), exitDate: b.date, why: 'stop' };
    if (stopCounts) return { filled: true, fillPx: fill, exitPx: stopGap(b, side, stopPx), exitDate: b.date, why: 'stop' };
    if (tgtHit) return { filled: true, fillPx: fill, exitPx: tgt, exitDate: b.date, why: 'target' };
    if (killI !== undefined && k === killI) return { filled: true, fillPx: fill, exitPx: b.c, exitDate: b.date, why: 'kill' };
    if (g.trail) { best = side > 0 ? Math.max(best, b.c) : Math.min(best, b.c); const tr = best * (1 - side * t.stopPct / 100); stopPx = side > 0 ? Math.max(stopPx, tr) : Math.min(stopPx, tr); }
  }
  const b = P.s[last];
  return { filled: true, fillPx: fill, exitPx: b.c, exitDate: b.date, why: 'hold' };
}
// stops fill at the stop price and targets at the target price, as swingBook.updateBook does for stops (prereg: R0 = the book's trade).
// A gap through either is not modelled, the same for every arm; stated in RESULTS.
function stopGap(b, side, stopPx) { return stopPx; }

/** Net P&L in entry sigma (before the per-trade spread, which is charged per cost level). null = no bars; 0 = unfilled. */
function net(t, side, r) {
  if (!r) return null; if (!r.filled) return { g: 0, fin: 0, filled: false };
  const pct = side * (r.exitPx / r.fillPx - 1) * 100;
  const fin = FIN * 100 * dayCount(t.entryDate, r.exitDate) / 365 / t.sigmaPct;
  return { g: pct / t.sigmaPct - fin, fin, filled: true, why: r.why };
}

const ARMS = {
  R0: () => ({}),
  E: () => ({ limit: 0.5 }),
  T: () => ({ target: true }),
  M: () => ({ trail: true, holdMult: 2 }),
  K: t => ({ kill: t.thesis?.exit ? { date: t.thesis.exit.date } : null }),
  G: t => ({ limit: 0.5, target: true, kill: t.thesis?.exit ? { date: t.thesis.exit.date } : null }),
  Gk: t => ({ limit: 0.5, target: true, keepLimit: true, kill: t.thesis?.exit ? { date: t.thesis.exit.date } : null }),   // shown: A2's other reading
};
const FRESH = ['E', 'T', 'M', 'G'];

function rowsFor(trades, optimistic) {
  const rows = [];
  for (const t of trades) {
    if (!(t.sigmaPct > 0) || !Number.isFinite(t.entry)) continue;
    const s = t.side === 'LONG' ? 1 : -1, r = { date: t.entryDate, cls: cls(t), watch: !!t.watch, conf: t.confidence, sigmaPct: t.sigmaPct, sym: t.sym, arms: {} };
    let ok = true;
    for (const [a, gf] of Object.entries(ARMS)) {
      const g = { ...gf(t), optimistic };
      const mine = net(t, s, walk(t, s, g)), flip = net(t, -s, walk(t, -s, g));
      if (!mine || !flip) { ok = false; break; }
      r.arms[a] = { mine, flip };
    }
    if (ok) { r.r0Gross = s * (walk(t, s, {}).exitPx / t.entry - 1) * 100 / t.sigmaPct; r.bookSigma = t.pnlSigma; rows.push(r); }
  }
  return rows;
}
const v = (r, a, cost, which = 'mine') => { const x = r.arms[a][which]; return x.filled ? x.g - cost : 0; };
const f3 = x => (Number.isFinite(x) ? +x.toFixed(3) : null);
const ci = x => ({ est: f3(x.est), lo: f3(x.lo), hi: f3(x.hi), pLE0: f3(x.pLE0) });

function scoreClass(R, cost) {
  const out = { n: R.length, arms: {} };
  out.R0 = ci(boot(R, ix => mean(ix.map(i => v(R[i], 'R0', cost))), { B, seed: SEED }));
  for (const a of Object.keys(ARMS).filter(k => k !== 'R0')) {
    const arm = ci(boot(R, ix => mean(ix.map(i => v(R[i], a, cost))), { B, seed: SEED }));
    const d = ci(boot(R, ix => mean(ix.map(i => v(R[i], a, cost) - v(R[i], 'R0', cost))), { B, seed: SEED }));
    // random-side twin: coin per call; statistic = mean over calls of (arm - R0) on the coin side
    const u = rng(SEED); let ge = 0; const dr = [];
    for (let b = 0; b < B; b++) { let s = 0; for (const r of R) { const w = u() < 0.5 ? 'mine' : 'flip'; s += v(r, a, cost, w) - v(r, 'R0', cost, w); } const m = s / R.length; dr.push(m); if (m >= d.est) ge++; }
    dr.sort((x, y) => x - y);
    const filled = R.filter(r => r.arms[a].mine.filled).length;
    const why = {}; for (const r of R) { const w = r.arms[a].mine.why ?? 'unfilled'; why[w] = (why[w] ?? 0) + 1; }
    const hit = R.filter(r => r.arms[a].mine.filled && v(r, a, cost) > 0).length / Math.max(1, filled);
    const half = (d.hi - d.lo) / 2;
    out.arms[a] = { net: arm, d, mdeD: f3(2.8 * half / 1.96), fillRate: f3(filled / R.length), hit: f3(hit), exits: why,
      twin: { meanD: f3(mean(dr)), p95: f3(dr[Math.floor(0.95 * dr.length)]), p: f3(ge / B) } };
  }
  out.R0hit = f3(R.filter(r => v(r, 'R0', cost) > 0).length / R.length);
  return out;
}

// S: daily book return, equal notional (S0) vs equal risk (S1, the vol sizing) vs S1 x confidence (S2). Returns from R0 (the plain trade), cost 0.03.
function sizing(R, cost) {
  const CONF = { HIGH: 1, MEDIUM: 0.75, LOW: 0.5 };
  const med = [...R.map(r => r.sigmaPct)].sort((a, b) => a - b)[Math.floor(R.length / 2)];
  const mk = w => { const byDay = new Map(); for (const r of R) { const p = v(r, 'R0', cost) * w(r); byDay.set(r.date, (byDay.get(r.date) ?? 0) + p); } return byDay; };
  // P&L in % of equity per call: sigma units x sigmaPct = % move; S0 = % move x 1 (same notional), S1 = sigma units x median sigma (same risk)
  const S = { S0: mk(r => r.sigmaPct / med), S1: mk(() => 1), S2: mk(r => CONF[r.conf] ?? 0.5) };
  const dates = [...new Set(R.map(r => r.date))].sort();
  const sharpe = (m, ix) => { const xs = ix.map(i => m.get(dates[i]) ?? 0); const mu = mean(xs), sd = Math.sqrt(mean(xs.map(x => (x - mu) ** 2))); return sd > 0 ? (mu / sd) * Math.sqrt(252) : NaN; };
  const rowsD = dates.map(d => ({ date: d }));
  const one = k => ci(boot(rowsD, ix => sharpe(S[k], ix), { B, seed: SEED }));
  const diff = (a, b) => ci(boot(rowsD, ix => sharpe(S[a], ix) - sharpe(S[b], ix), { B, seed: SEED }));
  return { note: 'Sharpe of summed daily P&L over entry days (entry-day attribution), R0 trades, cost 0.03', S0: one('S0'), S1: one('S1'), S2: one('S2'), 'S1-S0': diff('S1', 'S0'), 'S2-S1': diff('S2', 'S1') };
}

function holm(ps) { const o = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p), m = ps.length, adj = Array(m); let run = 0;
  o.forEach((x, k) => { run = Math.max(run, Math.min(1, (m - k) * x.p)); adj[x.i] = run; }); return adj; }

const result = { bar: 0.03, barNote: 'useful improvement: +0.03 sigma a call (prereg §5)', prereg: 'forge/SWING_GEOMETRY_TEST_PREREG.md', seed: SEED, B, financing: FIN, windows: {} };
for (const [label, file] of [['2010-19', T1], ['2023-26', T2]]) {
  const trades = JSON.parse(fs.readFileSync(file));
  result.windows[label] = {};
  for (const order of ['honest', 'optimistic']) {
    const rows = rowsFor(trades, order === 'optimistic');
    const mism = rows.filter(r => Number.isFinite(r.bookSigma) && Math.abs(r.r0Gross - r.bookSigma) > 0.011).length;
    const W = result.windows[label][order] = { callsIn: trades.length, callsScored: rows.length, r0MatchesBook: { checked: rows.filter(r => Number.isFinite(r.bookSigma)).length, mismatched: mism }, classes: {} };
    for (const c of ['fx', 'metals', 'energy', 'indices']) {
      const R = rows.filter(r => r.cls === c); if (!R.length) continue;
      W.classes[c] = { costs: {} };
      for (const cost of COSTS) W.classes[c].costs[cost] = scoreClass(R, cost);
      if (order === 'honest') W.classes[c].sizing = sizing(R, 0.03);
    }
  }
}

// THE GATE (prereg §4): FX, 2023-26, 0.03, honest, fresh arms E T M G, Holm 0.05 on pLE0 of d
const H = result.windows['2023-26'].honest.classes.fx, O = result.windows['2010-19'].honest.classes.fx;
const adj = holm(FRESH.map(a => H.costs[0.03].arms[a].d.pLE0));
result.verdicts = {};
FRESH.forEach((a, k) => {
  const c3 = H.costs[0.03].arms[a], c6 = H.costs[0.06].arms[a], old = O.costs[0.03].arms[a];
  const g = { dCIlo: c3.d.lo > 0, holm: adj[k] < 0.05, netCIlo: c3.net.lo > 0, twinP: c3.twin.p < 0.05, sameSign2010: old.d.est > 0, at006: c6.d.lo > 0 };
  let verdict;
  if (Object.values(g).every(Boolean)) verdict = 'VALIDATED';
  else if (g.dCIlo && g.holm) verdict = 'CONTEXT';                    // improves the book but fails the twin or the absolute gate: described, never promoted
  else if (c3.mdeD > 0.03) verdict = 'UNDERPOWERED';
  else if (c3.d.hi < 0.03) verdict = 'NULL';
  else verdict = 'UNDERPOWERED';
  result.verdicts[a] = { verdict, gates: g, holmP: f3(adj[k]), d: c3.d, mdeD: c3.mdeD, net: c3.net, twin: c3.twin,
    note: g.dCIlo && g.holm && !g.netCIlo ? 'improves the book; the book still does not pay (comparative only)' : undefined };
});
result.verdicts.K = { verdict: 'CONTEXT', why: 'the thesis-exit shadow was already visible in the replay (prereg §2)', d: H.costs[0.03].arms.K.d };
// overall word for the ledger: the best of the fresh FX cells (VALIDATED > CONTEXT > UNDERPOWERED > NULL)
const RANK = ['VALIDATED', 'CONTEXT', 'UNDERPOWERED', 'NULL'];
result.verdict = RANK.find(w => FRESH.some(a => result.verdicts[a].verdict === w));
fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(`${OUTDIR}/results.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result.verdicts, null, 1));
