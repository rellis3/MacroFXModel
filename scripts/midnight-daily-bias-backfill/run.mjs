// node scripts/midnight-daily-bias-backfill/run.mjs <dataDir>   (dataDir holds prices.json from fetch.mjs and y2.json, the 2y yields)
// EXPLORATORY, NOT PRE-REGISTERED (register row midnight-daily-bias-backfill). Every rule, window and constant below was fixed
// before the first run and is reported in full; nothing was tuned on the outcome.
//
// Question: at each London midnight D, using only data known before D, does a slow side (3-month change in the 2y yield gap)
// filtered by a fast daily trigger (yesterday's change in the 2y gap, yesterday's data surprises) call the D -> D+1
// midnight-to-midnight move? Outcome = next-day return in trailing 20-day sigma units, signed by the call.
//
// Timing (no lookahead): price o[D] is the London-midnight price (Yahoo daily open, bars start 00:00 Europe/London).
// The return for D is o[next] / o[D] - 1. Yields: the last observation DATED BEFORE D (US 2y closes 22:00 London, Asian and
// European closes earlier). Surprises: releases with a London timestamp on D-1. Sigma: last 20 daily returns that ended by D.
// Lockbox: no D after 2026-08-21. Surprise z: (actual - consensus) / sd of that event's past surprises (trailing, >= 6 prior).
import fs from 'node:fs';
import path from 'node:path';

const DIR = process.argv[2] || '.';
const OUT = 'analysis/output/midnight-daily-bias-backfill';
const SEED = 20261206, LOCK = process.env.LOCK || '2026-08-21', SIGN = 20, SLOW = 63, SDWIN = 250, COST_SIDE = 0.015, BOOT = 2000, PLAC = 500, BLOCK = 10;
const PAIRS = ['EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD','EURGBP','EURJPY','EURAUD','EURCAD','GBPJPY','GBPAUD','GBPCAD','AUDJPY','CADJPY','AUDCAD'];
const CCYS = ['USD','EUR','GBP','JPY','AUD','CAD'];

// ── seeded RNG (mulberry32) ──
let st = SEED >>> 0; const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fin = Number.isFinite, mean = a => a.reduce((s, v) => s + v, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)); };
const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);

// ── data ──
const px = JSON.parse(fs.readFileSync(path.join(DIR, 'prices.json')));
const y2 = JSON.parse(fs.readFileSync(path.join(DIR, 'y2.json')));
const ylist = Object.fromEntries(CCYS.map(c => [c, (y2[c] || []).filter(p => fin(p.value)).sort((a, b) => (a.date < b.date ? -1 : 1))]));
// last yield obs dated before D, and the one SLOW obs before that: binary search on dates
const before = (arr, d) => { let lo = 0, hi = arr.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].date < d) { k = m; lo = m + 1; } else hi = m - 1; } return k; };

// price sanity: EURGBP vs EURUSD / GBPUSD at the same London midnight (all three should be the same snapshot)
const pm = Object.fromEntries(PAIRS.map(p => [p, new Map(px[p].map(x => [x.d, x.o]))]));
const tri = []; for (const [d, eg] of pm.EURGBP) { const eu = pm.EURUSD.get(d), gu = pm.GBPUSD.get(d); if (eu && gu) tri.push(Math.abs(eg / (eu / gu) - 1) * 1e4); }
tri.sort((a, b) => a - b);
const triangle = { n: tri.length, medianBp: +tri[tri.length >> 1].toFixed(2), p95Bp: +tri[Math.floor(tri.length * 0.95)].toFixed(2), maxBp: +tri.at(-1).toFixed(2) };

// ── surprises per currency per London date ──
const INVERT = /unemploy|jobless|claims|claimant/i;   // higher = worse for the currency
const cal = []; const seen = new Set();
for (const l of fs.readFileSync('calendar_events.csv', 'latin1').split(/\r?\n/).slice(1)) {
  if (!l || seen.has(l)) continue; seen.add(l);                         // the file holds exact duplicates (faults-log #11)
  const m = l.match(/^(\d{4}-\d\d-\d\d),(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d),([^,]*),([A-Z]{3}),(Major|Moderate|Standard),(.*),([^,]*),([^,]*),([^,]*)$/);
  if (!m || m[5] === 'Standard' || !CCYS.includes(m[4])) continue;
  const a = Number(m[7]), c = Number(m[9].trim()); if (m[7].trim() === '' || m[9].trim() === '' || !fin(a) || !fin(c)) continue;
  cal.push({ t: m[2], d: m[2].slice(0, 10), ccy: m[4], ev: m[6].replace(/"/g, '').trim(), s: (a - c) * (INVERT.test(m[6]) ? -1 : 1) });
}
cal.sort((a, b) => (a.t < b.t ? -1 : 1));
const hist = new Map(), Uday = new Map();   // Uday: `${date}|${ccy}` -> summed z (clipped per release at +-3)
let nRel = 0;
for (const e of cal) {
  const k = `${e.ccy}|${e.ev}`, h = hist.get(k) ?? [];
  if (h.length >= 6) { const s = sd(h); if (s > 0) { const z = Math.max(-3, Math.min(3, e.s / s)); const u = `${e.d}|${e.ccy}`; Uday.set(u, (Uday.get(u) ?? 0) + z); nRel++; } }
  h.push(e.s); hist.set(k, h);
}
const calFirst = cal.find(e => true)?.d, calLast = cal.at(-1)?.d;
const SURPRISE_FROM = '2018-01-01';   // consensus is missing for Major releases before 2018 (counted before the run)

// ── the panel: one row per pair per London midnight D ──
const rows = [];
for (const p of PAIRS) {
  const b = p.slice(0, 3), q = p.slice(3), s = px[p];
  for (let i = SIGN + 1; i < s.length - 1; i++) {
    const D = s[i].d; if (D > LOCK) break;
    const wd = new Date(D + 'T12:00:00Z').getUTCDay(); if (wd === 0 || wd === 6) continue;
    const rets = []; for (let j = i - SIGN; j < i; j++) rets.push(Math.log(s[j + 1].o / s[j].o));
    const sig = sd(rets); if (!(sig > 0)) continue;
    const ret = Math.log(s[i + 1].o / s[i].o) / sig;                     // next midnight-to-midnight move, in sigma
    const g = (c, back) => { const a = ylist[c], k = before(a, D); return k - back >= 0 ? a[k - back].value : NaN; };
    const gap0 = g(b, 0) - g(q, 0), gap1 = g(b, 1) - g(q, 1), gap5 = g(b, 5) - g(q, 5), gapS = g(b, SLOW) - g(q, SLOW);
    const prev = new Date(Date.parse(D + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
    // D-1 London date; on a Monday, Friday's (and the weekend's) releases count
    const pd = []; for (let k = 1; k <= (wd === 1 ? 3 : 1); k++) pd.push(new Date(Date.parse(D + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10));
    const U = D >= SURPRISE_FROM ? pd.reduce((t, d) => t + (Uday.get(`${d}|${b}`) ?? 0) - (Uday.get(`${d}|${q}`) ?? 0), 0) : NaN;
    rows.push({ p, D, ret, F: gap0 - gap1, F5: gap0 - gap5, S: gap0 - gapS, L: gap0, U, prev, sig, i });
  }
}
// trailing scale for the fast score (per pair, last SDWIN rows, >= 60), then fast = F/sdF + U/sdU
const byPair = Object.fromEntries(PAIRS.map(p => [p, rows.filter(r => r.p === p)]));
for (const p of PAIRS) { const a = byPair[p];
  for (let i = 0; i < a.length; i++) { const w = a.slice(Math.max(0, i - SDWIN), i);
    const fs_ = w.map(r => r.F).filter(fin), us = w.map(r => r.U).filter(fin);
    const sF = fs_.length >= 60 ? sd(fs_) : NaN, sU = us.length >= 60 ? sd(us) : NaN;
    a[i].fast = fin(a[i].F) && sF > 0 ? a[i].F / sF + (fin(a[i].U) && sU > 0 ? a[i].U / sU : 0) : NaN; } }

if (process.env.DUMP_ROWS) fs.writeFileSync(process.env.DUMP_ROWS, JSON.stringify(rows.map(({ p, D, ret, F, F5, S, L, U, fast, sig, i }) => ({ p, D, ret, F, F5, S, L, U, fast, sig, i }))));
// ── rules: position per pair per day (+1 long base, -1 short, 0 flat); NaN = no data that day ──
const RULES = {
  R1_rates_fast: r => (fin(r.F) ? sgn(r.F) : NaN),
  R2_slow_side: r => (fin(r.S) ? sgn(r.S) : NaN),
  R3_surprise: r => (fin(r.U) ? sgn(r.U) : NaN),
  R4_fast_combo: r => (fin(r.fast) ? sgn(r.fast) : NaN),
  R5_slow_if_fast_agrees: r => (fin(r.S) && fin(r.fast) ? (sgn(r.S) === sgn(r.fast) ? sgn(r.S) : 0) : NaN),
};
// R6: the owner's exit rule. Enter the slow side at midnight when fast agrees; hold while fast does not oppose and the slow side
// has not flipped; exit at the first midnight where fast opposes or the slow side flips.
function r6(a) { let pos = 0; return a.map(r => { if (!fin(r.S) || !fin(r.fast)) { pos = 0; return NaN; }
  const s = sgn(r.S), f = sgn(r.fast);
  if (pos !== 0 && (s !== pos || f === -pos)) pos = 0;
  if (pos === 0 && s !== 0 && f === s) pos = s;
  return pos; }); }

function positions(name) { const out = {}; for (const p of PAIRS) out[p] = name === 'R6_hold_until_flip' ? r6(byPair[p]) : byPair[p].map(RULES[name]); return out; }

// per-day portfolio: mean over active pairs of pos*ret, minus turnover cost; one number per day (pairs share USD etc.)
function daily(pos, from, to) {
  const day = new Map();
  for (const p of PAIRS) { const a = byPair[p], ps = pos[p]; let last = 0;
    for (let i = 0; i < a.length; i++) { const x = ps[i]; if (!fin(x)) { last = 0; continue; }
      const r = a[i]; const cost = COST_SIDE * Math.abs(x - last); last = x;
      if (r.D < from || r.D > to) continue;
      const e = day.get(r.D) ?? { g: 0, c: 0, n: 0, act: 0, hit: 0 }; e.n++;
      if (x !== 0) { e.g += x * r.ret; e.act++; e.hit += x * r.ret > 0 ? 1 : 0; }
      e.c += cost; day.set(r.D, e); } }
  return [...day.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, e]) => ({ d, gross: e.g / e.n, net: (e.g - e.c) / e.n, act: e.act, n: e.n, hit: e.hit }));
}
function boot(xs) { const n = xs.length, m = []; for (let k = 0; k < BOOT; k++) { let s = 0, c = 0; while (c < n) { const st0 = Math.floor(rnd() * n); for (let j = 0; j < BLOCK && c < n; j++, c++) s += xs[(st0 + j) % n]; } m.push(s / n); } m.sort((a, b) => a - b); return [m[Math.floor(BOOT * 0.025)], m[Math.floor(BOOT * 0.975)]]; }
// placebo: the same active pair-days with random sides (keeps how often and when the rule trades; costs as the rule's)
function placebo(pos, from, to, real) { let beat = 0; for (let k = 0; k < PAC(); k++) { const rp = {}; for (const p of PAIRS) rp[p] = pos[p].map(x => (fin(x) && x !== 0 ? (rnd() < 0.5 ? 1 : -1) : x)); const d = daily(rp, from, to); if (mean(d.map(x => x.gross)) >= real) beat++; } return beat / PAC(); }
function PAC() { return PLAC; }

function score(name, from, to) {
  const pos = positions(name), d = daily(pos, from, to).filter(x => x.n > 0);
  if (d.length < 100) return { name, from, to, days: d.length, note: 'too few days' };
  const act = d.reduce((s, x) => s + x.act, 0), hits = d.reduce((s, x) => s + x.hit, 0);
  const g = d.map(x => x.gross), nt = d.map(x => x.net), avgAct = d.reduce((s, x) => s + x.act / x.n, 0) / d.length;
  // per ACTIVE pair-day (what one trade earns), from the per-day means
  const perTradeG = mean(g) / avgAct, perTradeN = mean(nt) / avgAct;
  const ci = boot(g), ciN = boot(nt);
  return { name, from, to, days: d.length, tradesPairDays: act, hitRate: +(hits / act).toFixed(4),
    grossPerDaySigma: +mean(g).toFixed(4), grossCI: ci.map(v => +v.toFixed(4)), netPerDaySigma: +mean(nt).toFixed(4), netCI: ciN.map(v => +v.toFixed(4)),
    grossPerTradeSigma: +perTradeG.toFixed(4), netPerTradeSigma: +perTradeN.toFixed(4), placeboP: +placebo(pos, from, to, mean(g)).toFixed(3) };
}

const WIN = { full: ['2016-01-01', LOCK], h1: ['2016-01-01', '2020-12-31'], h2: ['2021-01-01', LOCK] };
const SWIN = { full: ['2018-01-01', '2026-07-01'], h1: ['2018-01-01', '2021-12-31'], h2: ['2022-01-01', '2026-07-01'] };
const res = [];
for (const name of [...Object.keys(RULES), 'R6_hold_until_flip']) {
  const W = /R3|R4|R5|R6/.test(name) ? SWIN : WIN;
  for (const [k, [f, t]] of Object.entries(W)) { const s = score(name, f, t); s.window = k; res.push(s); console.log(JSON.stringify(s)); }
}
// R6 holding stats
const holds = []; for (const p of PAIRS) { const ps = r6(byPair[p]); let run = 0; for (const x of ps) { if (fin(x) && x !== 0) run++; else if (run) { holds.push(run); run = 0; } } }
holds.sort((a, b) => a - b);
const hold = { trades: holds.length, medianDays: holds[holds.length >> 1], p75Days: holds[Math.floor(holds.length * 0.75)], meanDays: +mean(holds).toFixed(2) };
console.log('triangle', JSON.stringify(triangle), 'hold', JSON.stringify(hold), 'releases', nRel, calFirst, calLast);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ study: 'midnight-daily-bias-backfill', exploratory: true, seed: SEED, lockbox: LOCK,
  constants: { SIGN, SLOW, SDWIN, COST_SIDE, BOOT, PLAC, BLOCK, SURPRISE_FROM }, pairs: PAIRS, ccys: CCYS, triangle, hold, releasesScored: nRel,
  yields: Object.fromEntries(CCYS.map(c => [c, { n: ylist[c].length, from: ylist[c][0]?.date, to: ylist[c].at(-1)?.date }])), results: res }, null, 1));
