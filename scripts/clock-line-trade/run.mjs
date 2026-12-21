/**
 * clock-line-trade: the fixed-clock trade at the Close+/Close- lines. Prereg: forge/CLOCK_LINE_TRADE_PREREG.md.
 *
 *   node scripts/clock-line-trade/run.mjs                 EURUSD GBPUSD GOLD NQ (the bars in the repo)
 *   node scripts/clock-line-trade/run.mjs EURUSD USDJPY   any markets present in replay_levels/ or the slim store
 *
 * Everything here is fixed by the prereg: the grid, the exits, the split, the gates, the seed. Read it first.
 * BARS: c/h/l of 5-minute bar i (minutes 5i..5i+5 after 00:00 London), cumulative move from the open in 0.001% of the
 * open; highs and lows are real bar extremes from minute bars (scripts/vol-term-structure/u1_levels.py). Null = missing.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAIR_COST_PCT, DEFAULT_COST_PCT } from '../../js/perLineStrategy.js';
import { holm, benjaminiHochberg } from '../../js/preregStats.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* best effort */ }

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SURF = path.join(ROOT, 'analysis', 'output', 'vol-term-structure-surface');
const SLIM = process.env.VTS_SLIM_DIR
  || (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'MacroFXModel', 'replay_levels_slim') : path.join(SURF, 'replay_levels_slim'));
const SRCS = [path.join(SURF, 'replay_levels'), SLIM];
const OUT = path.join(ROOT, 'analysis', 'output', 'clock-line-trade');
const MARKETS = process.argv.slice(2).length ? process.argv.slice(2).map(s => s.toUpperCase()) : ['EURUSD', 'GBPUSD', 'GOLD', 'NQ'];
const SEED = 20261220, B = 2000, BLOCK = 20, DRAWS = 2000, SEL_RUNS = 500, PLANT = 0.15, PLANT_DRAWS = 200;
const FROM = '2020-10-01', TO = '2026-08-21', SPLIT = '2023-01-01', MIN_DISC = 60, BAR_PASS = 0.10;
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], QS = ['p50', 'p75'], DIRS = ['fade', 'follow'];
const LAST = 250, STOP_F = 0.5, TP_R = 1.5;
const CLASS = m => ['NQ', 'SPX500', 'DE30', 'UK100', 'DOW', 'US2000'].includes(m) ? 'index'
  : ['GOLD', 'SILVER', 'COPPER', 'WTI', 'BRENT', 'PLATINUM', 'PALLADIUM'].includes(m) ? 'commodity' : 'fx';
const costOf = m => PAIR_COST_PCT[m.toLowerCase()] ?? DEFAULT_COST_PCT[CLASS(m)];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function loadMarket(m) {
  const days = [];
  for (let y = 2020; y <= 2026; y++) {
    const f = SRCS.map(d => path.join(d, `${m}_${y}.json`)).find(p => fs.existsSync(p));
    if (!f) continue;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const [date, s] of Object.entries(j.days)) if (date >= FROM && date <= TO) days.push({ date, c: s.c, h: s.h, l: s.l, lines: s.lines });
  }
  days.sort((a, b) => (a.date < b.date ? -1 : 1));
  return days;
}

/** One bracket trade from the close of bar e. sign +1 long, -1 short. S = stop distance in bar units. */
function bracket(day, e, sign, S) {
  const p0 = day.c[e], stop = p0 - sign * S, tgt = p0 + sign * TP_R * S;
  let lastC = p0, amb = false;
  for (let i = e + 1; i <= LAST && i < day.c.length; i++) {
    const h = day.h[i], l = day.l[i], c = day.c[i];
    if (h == null || l == null || c == null) continue;
    const hitS = sign > 0 ? l <= stop : h >= stop, hitT = sign > 0 ? h >= tgt : l <= tgt;
    if (hitS && hitT) amb = true;
    if (hitS) return { r: -1, rOpt: hitT ? TP_R : -1, out: 'stop', amb };
    if (hitT) return { r: TP_R, rOpt: TP_R, out: 'target', amb };
    lastC = c;
  }
  const r = sign * (lastC - p0) / S;
  return { r, rOpt: r, out: 'time', amb };
}

/** Every setup of (market, hour, q): price beyond the q line at T. Both directions' outcomes are stored. f scales the line (shifted-line control). */
function setups(m, days, T, q, f = 1) {
  const e = T * 12 - 1, cost = costOf(m) * 1000, out = [];
  let dropped = 0;
  for (const d of days) {
    const c = d.c[e];
    if (c == null) { dropped++; continue; }
    const up = d.lines['cup_' + q] * 1000 * f, dn = d.lines['cdn_' + q] * 1000 * f;
    const side = c > up ? 1 : c < -dn ? -1 : 0;
    if (!side) continue;
    const S = STOP_F * (side > 0 ? d.lines.cup_p50 : d.lines.cdn_p50) * 1000;
    if (!(S > 0)) { dropped++; continue; }
    let lastC = c; for (let i = Math.min(LAST, d.c.length - 1); i > e; i--) if (d.c[i] != null) { lastC = d.c[i]; break; }
    out.push({ m, date: d.date, side, S, costR: cost / S, L: bracket(d, e, 1, S), Sh: bracket(d, e, -1, S), move: lastC - c });
  }
  return { list: out, dropped };
}
const dirSign = (s, dir) => (dir === 'fade' ? -s.side : s.side);
const res = (s, sign) => (sign > 0 ? s.L : s.Sh);

// ---- statistics ----
function summarise(trades, dateIdx, nDates, seed, nb = B) {
  // trades: [{date, r (net)}]. Date-clustered moving-block bootstrap of the mean.
  const n = trades.length;
  if (!n) return { n: 0, est: null };
  const sum = new Float64Array(nDates), cnt = new Float64Array(nDates);
  let tot = 0;
  for (const t of trades) { const i = dateIdx.get(t.date); sum[i] += t.r; cnt[i] += 1; tot += t.r; }
  const est = tot / n, rnd = rng(seed), nBlocks = Math.ceil(nDates / BLOCK), means = new Float64Array(nb);
  for (let b = 0; b < nb; b++) {
    let s = 0, k = 0;
    for (let j = 0; j < nBlocks; j++) { const st = Math.floor(rnd() * nDates); for (let i = 0; i < BLOCK; i++) { const x = (st + i) % nDates; s += sum[x]; k += cnt[x]; } }
    means[b] = k ? s / k : 0;
  }
  const srt = Array.from(means).sort((a, b) => a - b), mu = srt.reduce((a, b) => a + b, 0) / nb;
  const se = Math.sqrt(srt.reduce((a, b) => a + (b - mu) ** 2, 0) / (nb - 1));
  const p = Math.max(srt.filter(x => x <= 0).length, 1) / nb;
  return { n, est, lo: srt[Math.floor(0.025 * nb)], hi: srt[Math.floor(0.975 * nb)], se, mde: 2.8 * se, p };
}
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const r4 = x => (x == null ? null : +x.toFixed(4));

// ---- load ----
const data = {}, allDates = new Set();
for (const m of MARKETS) { data[m] = loadMarket(m); if (!data[m].length) { console.error('no bars for', m); process.exit(1); } data[m].forEach(d => allDates.add(d.date)); }
const dates = [...allDates].sort(), dateIdx = new Map(dates.map((d, i) => [d, i]));
const SET = {}; // SET[m][T][q] = { list, dropped }
for (const m of MARKETS) { SET[m] = {}; for (const T of HOURS) { SET[m][T] = {}; for (const q of QS) SET[m][T][q] = setups(m, data[m], T, q); } }

const tradesOf = (list, dir, { from = FROM, to = TO, costMult = 1, opt = false } = {}) => list.filter(s => s.date >= from && s.date <= to)
  .map(s => { const x = res(s, dirSign(s, dir)); const g = opt ? x.rOpt : x.r; return { date: s.date, m: s.m, side: s.side, g, r: g - costMult * s.costR, out: x.out, amb: x.amb }; });
const netMean = (list, dir, o) => mean(tradesOf(list, dir, o).map(t => t.r));

/** Coin-flip placebo over a set of setups: distribution of the pooled net (and gross) mean. */
function placebo(list, seed, plant = 0, draws = DRAWS) {
  const rnd = rng(seed), net = [], gross = [], tp = [];
  for (let d = 0; d < draws; d++) {
    let sn = 0, sg = 0, k = 0;
    for (const s of list) {
      let sign = rnd() < 0.5 ? 1 : -1;
      if (plant && rnd() < plant && s.move !== 0) sign = Math.sign(s.move);
      const x = res(s, sign); sg += x.r; sn += x.r - s.costR; if (x.out === 'target') k++;
    }
    net.push(sn / list.length); gross.push(sg / list.length); tp.push(k / list.length);
  }
  return { netMean: mean(net), grossMean: mean(gross), net95: pct(net, 0.95), net05: pct(net, 0.05), tpShare: mean(tp) };
}

function scoreCell(name, parts, win, seedBase) {
  // parts: [{m, T, q, dir}] one rule a market; win {from,to}
  const lists = parts.map(p => ({ ...p, list: SET[p.m][p.T][p.q].list.filter(s => s.date >= win.from && s.date <= win.to) }));
  const trades = lists.flatMap(p => tradesOf(p.list, p.dir));
  const pooled = summarise(trades, dateIdx, dates.length, seedBase);
  const sorted = trades.map(t => t.date).sort(), mid = sorted[Math.floor(sorted.length / 2)];
  const h1 = mean(trades.filter(t => t.date < mid).map(t => t.r)), h2 = mean(trades.filter(t => t.date >= mid).map(t => t.r));
  const x2 = mean(lists.flatMap(p => tradesOf(p.list, p.dir, { costMult: 2 })).map(t => t.r));
  const optm = mean(lists.flatMap(p => tradesOf(p.list, p.dir, { opt: true })).map(t => t.r));
  const flat = lists.flatMap(p => p.list);
  const pl = placebo(flat, seedBase + 1), planted = placebo(flat, seedBase + 2, PLANT, PLANT_DRAWS);
  const perMarket = lists.map((p, i) => {
    const tr = tradesOf(p.list, p.dir), s = summarise(tr, dateIdx, dates.length, seedBase + 10 + i);
    const mir = mean(tradesOf(p.list, p.dir === 'fade' ? 'follow' : 'fade').map(t => t.r));
    const shifted = Object.fromEntries([0.6, 1.4].map(f => { const l = setups(p.m, data[p.m], p.T, p.q, f).list.filter(s2 => s2.date >= win.from && s2.date <= win.to); return [f, { n: l.length, net: r4(netMean(l, p.dir)) }]; }));
    const byYear = {}; for (const t of tr) { const y = t.date.slice(0, 4); (byYear[y] ||= []).push(t.r); }
    const bySide = { sellAbove: tr.filter(t => t.side > 0 === (p.dir === 'fade')), buyBelow: tr.filter(t => t.side > 0 !== (p.dir === 'fade')) };
    return { m: p.m, rule: `${String(p.T).padStart(2, '0')}:00 ${p.q} ${p.dir}`, n: s.n, net: r4(s.est), lo: r4(s.lo), hi: r4(s.hi), p: s.p, mde: r4(s.mde),
      gross: r4(mean(tr.map(t => t.g))), win: r4(tr.filter(t => t.out === 'target').length / tr.length), stop: r4(tr.filter(t => t.out === 'stop').length / tr.length),
      timeOut: r4(tr.filter(t => t.out === 'time').length / tr.length), ambiguous: tr.filter(t => t.amb).length, mirrorNet: r4(mir), shifted,
      short: { n: bySide.sellAbove.length, net: r4(mean(bySide.sellAbove.map(t => t.r))) }, long: { n: bySide.buyBelow.length, net: r4(mean(bySide.buyBelow.map(t => t.r))) },
      byYear: Object.fromEntries(Object.entries(byYear).map(([y, a]) => [y, { n: a.length, net: r4(mean(a)) }])), dropped: SET[p.m][p.T][p.q].dropped };
  });
  const mirrorTrades = lists.flatMap(p => tradesOf(p.list, p.dir === 'fade' ? 'follow' : 'fade'));
  const mirror = summarise(mirrorTrades, dateIdx, dates.length, seedBase + 3);
  return { name, n: pooled.n, est: r4(pooled.est), lo: r4(pooled.lo), hi: r4(pooled.hi), se: r4(pooled.se), mde: r4(pooled.mde), pRaw: pooled.p,
    gross: r4(mean(trades.map(t => t.g))), sdR: r4(Math.sqrt(mean(trades.map(t => (t.r - pooled.est) ** 2)))),
    win: r4(trades.filter(t => t.out === 'target').length / trades.length), placeboWin: r4(pl.tpShare),
    half1: r4(h1), half2: r4(h2), splitAt: mid, netX2: r4(x2), netTargetFirst: r4(optm), ambiguous: trades.filter(t => t.amb).length,
    placebo: { grossMean: r4(pl.grossMean), netMean: r4(pl.netMean), net95: r4(pl.net95) }, plantedNet: r4(planted.netMean),
    mirror: { n: mirror.n, net: r4(mirror.est), lo: r4(mirror.lo), hi: r4(mirror.hi) }, marketsPositive: perMarket.filter(x => x.net > 0).length, perMarket };
}

// ---- Q1: C.OG's rule, whole window ----
const q1 = scoreCell('clock-line-trade-cog', MARKETS.map(m => ({ m, T: 15, q: 'p50', dir: 'fade' })), { from: FROM, to: TO }, SEED);

// ---- Q2: pick on discovery, confirm once ----
const DISC = { from: FROM, to: '2022-12-31' }, CONF = { from: SPLIT, to: TO };
function pick(m, netFn) {
  let best = null;
  for (const T of HOURS) for (const q of QS) for (const dir of DIRS) { // order = the tie-break: earlier T, p50, fade
    const l = SET[m][T][q].list.filter(s => s.date >= DISC.from && s.date <= DISC.to);
    if (l.length < MIN_DISC) continue;
    const v = netFn(l, dir);
    if (!best || v > best.v) best = { m, T, q, dir, v, nDisc: l.length };
  }
  return best;
}
const picks = MARKETS.map(m => pick(m, (l, dir) => netMean(l, dir)));
const q2 = scoreCell('clock-line-trade-pick', picks, CONF, SEED + 100);
q2.picks = picks.map(p => ({ m: p.m, rule: `${String(p.T).padStart(2, '0')}:00 ${p.q} ${p.dir}`, discoveryNet: r4(p.v), discoveryN: p.nDisc }));

// selection-aware placebo: coin-flip directions inside the grid, same select-then-confirm
{
  const rnd = rng(SEED + 200), confNets = [];
  for (let run = 0; run < SEL_RUNS; run++) {
    let sn = 0, k = 0;
    for (const m of MARKETS) {
      let best = null;
      for (const T of HOURS) for (const q of QS) {
        const all = SET[m][T][q].list, coins = all.map(() => (rnd() < 0.5 ? 1 : -1));
        const dN = all.filter(s => s.date <= DISC.to).length;
        if (dN < MIN_DISC) continue;
        for (const flip of [1, -1]) {
          let ds = 0, cs = 0, cn = 0;
          all.forEach((s, i) => { const x = res(s, coins[i] * flip).r - s.costR; if (s.date <= DISC.to) ds += x; else { cs += x; cn++; } });
          const v = ds / dN; if (!best || v > best.v) best = { v, cs, cn };
        }
      }
      if (best) { sn += best.cs; k += best.cn; }
    }
    confNets.push(sn / k);
  }
  q2.selectionPlacebo = { runs: SEL_RUNS, mean: r4(mean(confNets)), p95: r4(pct(confNets, 0.95)) };
}

// ---- verdicts ----
const adj = holm([q1.pRaw, q2.pRaw], 0.05);
const holmP = adj.adjusted ?? adj.padj ?? adj.p ?? (Array.isArray(adj) ? adj : null);
[q1, q2].forEach((c, i) => {
  c.p = holmP ? (typeof holmP[i] === 'object' ? holmP[i].adjusted ?? holmP[i].p : holmP[i]) : Math.min(1, c.pRaw * 2);
  c.gates = {
    G1_net_gt0_holm: c.est > 0 && c.p < 0.05,
    G2_both_halves: c.half1 > 0 && c.half2 > 0,
    G3_above_placebo95: c.est > c.placebo.net95 && (c.selectionPlacebo ? c.est > c.selectionPlacebo.p95 : true),
    G4_net_at_2x_cost: c.netX2 > 0,
    G5_markets_positive: c.marketsPositive >= Math.ceil(0.75 * MARKETS.length),
    G6_planted_seen: c.plantedNet > c.placebo.net95,
  };
  const all = Object.values(c.gates).every(Boolean);
  c.verdict = !c.gates.G6_planted_seen ? 'no-verdict (planted control not seen)' : all ? 'validated' : c.mde <= BAR_PASS ? 'null' : 'underpowered';
  c.bar = BAR_PASS;
  const ps = c.perMarket.map(x => x.p), bh = benjaminiHochberg(ps, 0.10);
  c.perMarketBH = bh;
});

// ---- decomposition 1: the clock map ----
const clockMap = [];
for (const m of MARKETS) for (const T of HOURS) for (const q of QS) for (const dir of DIRS) for (const [wn, w] of [['discovery', DISC], ['confirm', CONF]]) {
  const l = SET[m][T][q].list.filter(s => s.date >= w.from && s.date <= w.to), tr = tradesOf(l, dir);
  if (tr.length < 20) { clockMap.push({ m, T, q, dir, window: wn, n: tr.length }); continue; }
  const s = summarise(tr, dateIdx, dates.length, SEED + 1000 + clockMap.length, 1000);
  clockMap.push({ m, T, q, dir, window: wn, n: s.n, net: r4(s.est), lo: r4(s.lo), hi: r4(s.hi), p: s.p, gross: r4(mean(tr.map(t => t.g))), win: r4(tr.filter(t => t.out === 'target').length / tr.length) });
}
for (const wn of ['discovery', 'confirm']) {
  const rows = clockMap.filter(r => r.window === wn && r.p != null), bh = benjaminiHochberg(rows.map(r => r.p), 0.10);
  const flags = bh.rejected ?? bh.reject ?? bh.passes ?? (Array.isArray(bh) ? bh : []);
  rows.forEach((r, i) => { r.bh = !!(typeof flags[i] === 'object' ? flags[i].reject ?? flags[i].rejected : flags[i]); });
}

// ---- decomposition 2: drift from T to 20:55 by state, in OC50 distances ----
const drift = [];
for (const m of MARKETS) for (const T of HOURS) {
  const e = T * 12 - 1, b = { above_p75: [], above_p50: [], inside: [], below_p50: [], below_p75: [] };
  for (const d of data[m]) {
    const c = d.c[e]; if (c == null) continue;
    let lastC = null; for (let i = Math.min(LAST, d.c.length - 1); i > e; i--) if (d.c[i] != null) { lastC = d.c[i]; break; }
    if (lastC == null) continue;
    const L = d.lines, unit = (L.cup_p50 + L.cdn_p50) / 2 * 1000, mv = (lastC - c) / unit;
    const k = c > L.cup_p75 * 1000 ? 'above_p75' : c > L.cup_p50 * 1000 ? 'above_p50' : c < -L.cdn_p75 * 1000 ? 'below_p75' : c < -L.cdn_p50 * 1000 ? 'below_p50' : 'inside';
    b[k].push(mv);
  }
  for (const [state, a] of Object.entries(b)) { const mu = mean(a), sd = a.length > 1 ? Math.sqrt(mean(a.map(x => (x - mu) ** 2))) : null; drift.push({ m, T, state, n: a.length, mean: r4(mu), t: sd ? r4(mu / (sd / Math.sqrt(a.length))) : null }); }
}

const out = { id: 'clock-line-trade', verdict: q1.verdict, verdictNote: 'top-level word is Q1 (clock-line-trade-cog); each cell carries its own', verdicts: { 'clock-line-trade-cog': q1.verdict, 'clock-line-trade-pick': q2.verdict }, ranAt: new Date().toISOString(), seed: SEED, B,
  prereg: 'forge/CLOCK_LINE_TRADE_PREREG.md', branch: 'claude/gracious-franklin-rtg5ib', markets: MARKETS, window: { from: FROM, to: TO, split: SPLIT },
  sessions: Object.fromEntries(MARKETS.map(m => [m, data[m].length])), costPct: Object.fromEntries(MARKETS.map(m => [m, costOf(m)])),
  cells: [q1, q2].map(c => ({ name: c.name, n: c.n, est: c.est, lo: c.lo, hi: c.hi, mde: c.mde, bar: c.bar, p: c.p, verdict: c.verdict })),
  q1, q2, clockMap, drift };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(out, null, 1));

const show = c => { console.log(`\n== ${c.name}: ${c.verdict.toUpperCase()}`); console.log(` n ${c.n}  net ${c.est} [${c.lo}, ${c.hi}]  gross ${c.gross}  SE ${c.se}  MDE ${c.mde}  p(raw) ${c.pRaw}  p(Holm) ${c.p}  SD ${c.sdR}`);
  console.log(` halves ${c.half1} / ${c.half2} (split ${c.splitAt})  2x cost ${c.netX2}  target-first fills ${c.netTargetFirst} (${c.ambiguous} ambiguous bars)`);
  console.log(` win ${c.win} vs placebo ${c.placeboWin}  placebo gross ${c.placebo.grossMean} net ${c.placebo.netMean} p95 ${c.placebo.net95}  planted ${c.plantedNet}  mirror ${c.mirror.net} [${c.mirror.lo}, ${c.mirror.hi}]`);
  if (c.selectionPlacebo) console.log(` selection placebo mean ${c.selectionPlacebo.mean} p95 ${c.selectionPlacebo.p95}`);
  console.log(' gates', JSON.stringify(c.gates));
  for (const x of c.perMarket) console.log(`  ${x.m.padEnd(7)} ${x.rule.padEnd(18)} n ${String(x.n).padStart(4)} net ${x.net} [${x.lo}, ${x.hi}] p ${x.p} gross ${x.gross} win ${x.win} stop ${x.stop} time ${x.timeOut} mirror ${x.mirrorNet} short ${x.short.net} (${x.short.n}) long ${x.long.net} (${x.long.n}) shifted ${JSON.stringify(x.shifted)} years ${JSON.stringify(x.byYear)}`); };
show(q1); console.log('\npicks', JSON.stringify(q2.picks)); show(q2);
console.log('\nholm raw', JSON.stringify(adj).slice(0, 300));
