// scripts/swing-noise-stop/run.mjs: the pre-registered noise-threshold stop study for the swing book (forge/SWING_NOISE_STOP_PREREG.md). Run on the laptop
// at below-normal priority (root CLAUDE.md):  node scripts/swing-noise-stop/run.mjs <dataDir>
// dataDir = the swing-book replay data (scripts/swing-monitor-test3/fetch.sh + build_y2.py + fx_USDSEK/USDCHF.json) + fxhl/ (fetch_fx_hl.mjs).
// Entries: the engine's own validated calls (HIGH/MEDIUM: FX 2y-gap shock h3, metals dollar 20d h20, energy 3-month 2y h20), replayed night by night
// with no stop (NOSTOP) and the thesis exit as a shadow, so every trade runs its tested hold. Writes analysis/output/swing-noise-stop/results.json.
import fs from 'node:fs'; import path from 'node:path';
import { updateBook, RULES } from '../../js/core/swingBook.js';
import { load, night } from '../swing-book-replay/load.mjs';
import { excursion, stopped, row, noiseThreshold, boot, rng, GRID, LOOKBACKS } from './noise.mjs';

const [DIR] = process.argv.slice(2); if (!DIR) { console.error('usage: run.mjs <dataDir>'); process.exit(1); }
const SEED = 20261211, B = Number(process.env.B ?? 2000), COST = 0.03, BAR = 0.02, LOCKBOX = '2026-08-21';
const FIT = ['2010-01-01', '2019-12-31'], CONFIRM = [['2005-01-01', '2009-12-31'], ['2020-01-01', LOCKBOX]];
RULES.stopK = 1e6; RULES.thesisExit = 'shadow';
const inP = (d, [a, b]) => d >= a && d <= b, period = d => (inP(d, FIT) ? 'fit' : CONFIRM.some(p => inP(d, p)) ? 'confirm' : null);

// 1. replay: the engine's calls and tested holds, no stop
const D = load(DIR), nights = [...new Set(D.bars.EUR_USD.map(b => b.date))].filter(d => d >= '2005-01-03' && d <= LOCKBOX);
let trades = [], prev = null;
for (const today of nights) { const { env, bars } = night(D, today, prev); trades = updateBook(trades, env.data, bars); prev = env.data; }
const calls = trades.filter(t => ['HIGH', 'MEDIUM'].includes(t.confidence) && ['FX', 'METAL', 'ENERGY'].includes(t.cls) && !t.watch);

// 2. excursions on each trade's unstopped hold path; FX from OANDA mid H/L (fxhl/), the rest from the replay's futures bars. Nothing past the lockbox.
const fxhl = {}, notes = [];
const barsFor = t => { if (t.cls !== 'FX') return D.bars[t.sym]; const p = t.sym.replace('_', ''), f = path.join(DIR, 'fxhl', `${p}.json`);
  if (!(p in fxhl)) fxhl[p] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; return fxhl[p]; };
const X = [];
for (const t of calls) {
  const bars = barsFor(t); if (!bars) { if (!notes.includes(`no fxhl for ${t.sym}`)) notes.push(`no fxhl for ${t.sym}`); continue; }
  const x = excursion(bars.filter(b => b.date <= LOCKBOX), t); if (!x || !(x.sigma[20] > 0) || !period(t.entryDate)) continue;
  if (x.path.some(b => b.l <= 0) || Math.abs(x.finPct) / x.sigma[20] > 8 * Math.sqrt(t.hold)) continue;   // bad-print screen
  X.push({ t, x, per: period(t.entryDate), cls: t.cls });
}

// 3. per class: noise threshold per look-back on fit, pick the look-back whose stop earns most on fit, confirm against the live 2.5-sigma stop
const sig20 = (x, pct) => pct / x.sigma[20];
const outcome = (e, stopPct) => sig20(e.x, stopped(e.x, e.t.side, stopPct)) - COST;
const bench = e => outcome(e, 2.5 * e.x.sigma[20]);
const cand = (e, L, k) => outcome(e, Math.min(k * e.x.sigma[L], 2.5 * e.x.sigma[20]));
const mean = v => v.reduce((s, x) => s + x, 0) / v.length;
const res = { prereg: 'forge/SWING_NOISE_STOP_PREREG.md', seed: SEED, B, cost: COST, bar: BAR, fit: FIT, confirm: CONFIRM, trades: X.length, notes, classes: {} };
const u = rng(SEED);
for (const cls of ['FX', 'METAL', 'ENERGY']) {
  const all = X.filter(e => e.cls === cls), fit = all.filter(e => e.per === 'fit'), conf = all.filter(e => e.per === 'confirm');
  const C = { n: { fit: fit.length, confirm: conf.length }, lookbacks: {}, placebo: {} };
  for (const L of LOOKBACKS) {
    const rows = fit.map(e => row(e.x, e.t.side, L, e.t.entryDate)).filter(Boolean), nt = noiseThreshold(rows, { B, seed: SEED });
    const fitMean = nt.stopK != null ? mean(fit.map(e => cand(e, L, nt.stopK))) : null;
    C.lookbacks[L] = { kStar: nt.kStar, stopK: nt.stopK, fitMeanSigma: fitMean, table: nt.table };
    // placebo: the same entries with a random side; no threshold expected
    const pr = all.map(e => { const side = u() < 0.5 ? 'LONG' : 'SHORT', x = excursion(barsFor(e.t).filter(b => b.date <= LOCKBOX), { ...e.t, side }); return x ? row(x, side, L, e.t.entryDate) : null; }).filter(Boolean);
    C.placebo[L] = noiseThreshold(pr, { B: Math.min(B, 500), seed: SEED }).kStar;
  }
  C.fitBenchMeanSigma = fit.length ? mean(fit.map(bench)) : null;
  const picks = Object.entries(C.lookbacks).filter(([, v]) => v.fitMeanSigma != null).sort((a, b) => b[1].fitMeanSigma - a[1].fitMeanSigma || Number(b[0]) - Number(a[0]));
  if (!picks.length) { C.verdict = 'NULL'; C.why = 'no noise threshold inside 0.5-4 sigma on the fit period at any look-back: the 2.5-sigma stop stays'; res.classes[cls] = C; continue; }
  const [Ls, pick] = picks[0], L = Number(Ls), k = pick.stopK; C.pick = { lookback: L, k };
  const d = e => cand(e, L, k) - bench(e), half = (a, b) => { const v = conf.filter(e => inP(e.t.entryDate, [a, b])).map(d); return v.length ? mean(v) : null; };
  const bt = boot(conf.map(e => ({ date: e.t.entryDate, e })), ix => mean(ix.map(i => d(conf[i]))), { B, seed: SEED });
  C.confirm = { deltaSigma: bt.est, lo: bt.lo, hi: bt.hi, p: bt.pLE0, n: conf.length, halves: { '2005-09': half(...CONFIRM[0]), '2020-26': half(...CONFIRM[1]) },
    fitDeltaSigma: mean(fit.map(d)), mde: 1.43 * (bt.hi - bt.lo) / 2 };
  res.classes[cls] = C;
}
// 4. Holm over the classes with a pick, then the verdicts (prereg section 4)
const ps = Object.entries(res.classes).filter(([, c]) => c.confirm).sort((a, b) => a[1].confirm.p - b[1].confirm.p);
ps.forEach(([cls, c], i) => { c.confirm.holmPass = ps.slice(0, i + 1).every(([, cc], j) => cc.confirm.p <= 0.05 / (ps.length - j)); });
for (const c of Object.values(res.classes)) { if (!c.confirm) continue; const k = c.confirm, both = Object.values(k.halves).every(v => v != null && v > 0);
  const bothNeg = Object.values(k.halves).every(v => v != null && v < 0);
  c.verdict = k.lo > 0 && k.deltaSigma >= BAR && both && k.fitDeltaSigma > 0 && k.holmPass ? 'VALIDATED' : k.lo > 0 && both ? 'CONTEXT'
    : k.hi < 0 && bothNeg ? 'CONTEXT (2.5-sigma stop better)' : k.mde > BAR ? 'UNDERPOWERED' : 'NULL'; }
const OUTF = process.env.OUT ?? 'analysis/output/swing-noise-stop/results.json';
fs.mkdirSync(path.dirname(OUTF), { recursive: true }); fs.writeFileSync(OUTF, JSON.stringify(res, null, 1));
for (const [cls, c] of Object.entries(res.classes)) console.log(cls, c.verdict, JSON.stringify({ n: c.n, pick: c.pick, confirm: c.confirm, placebo: c.placebo }));
