// EXPLORATORY, NOT PRE-REGISTERED (register row swing-book-replay). Replays js/core/swingBook.js night by night on downloaded history to check that the
// engine's calls and forward book behave as the banked studies said (wiring check, not a new test).
// node scripts/swing-book-replay/replay.mjs <dataDir> [from] [to]   (dataDir from scripts/swing-monitor-test3/fetch.sh + build_y2.py + fx_USDSEK/USDCHF.json)
// Prices: Yahoo daily opens = the London-midnight / 23:00 futures open; bar dated D carries close = open of the next session. FRED series cut at D-2
// (published the day after), 2y issuer files at obs dated before D. DE40/UK100 have no history here (flat). FX only the 15 pairs in prices.json.
import fs from 'node:fs';
import { updateBook, bookStats, RULES } from '../../js/core/swingBook.js';
import { load, night } from './load.mjs';
// NOSTOP=1: no stop (the noise-stop study reads unstopped paths). The thesis exit follows RULES.thesisExit (shadow: recorded beside the hold).
if (process.env.NOSTOP) RULES.stopK = 1e6;
const [DIR, FROM = '2023-01-02', TO = '2026-08-21'] = process.argv.slice(2);
const D = load(DIR), { bars } = D;
const nights = [...new Set(bars.EUR_USD.map(b => b.date))].filter(d => d >= FROM && d <= TO);
let trades = [], prev = null; const hits = { V: {}, calls: { HIGH: 0, MEDIUM: 0, LOW: 0 } };
for (const today of nights) {
  const { env, bars: b } = night(D, today, prev);
  for (const a of Object.values(env.data.assets)) { if (a.confidence) hits.calls[a.confidence]++; for (const i of a.inputs) if (i.firing) hits.V[i.key] = (hits.V[i.key] ?? 0) + 1; }
  // the book closes on bars up to D-1; bars dated before today are complete
  trades = updateBook(trades, env.data, b);
  prev = env.data;
  if (process.env.DUMP && today === nights.at(-1)) fs.writeFileSync(process.env.DUMP, JSON.stringify(env));   // the last night's envelope (page check)
}
const closed = trades.filter(t => t.status === 'closed');
const by = (k) => { const g = {}; for (const t of closed) { const key = k(t); (g[key] ??= []).push(t.pnlSigma); }
  return Object.fromEntries(Object.entries(g).map(([kk, v]) => [kk, { n: v.length, meanSigma: +(v.reduce((a, x) => a + x, 0) / v.length).toFixed(3), hit: +(v.filter(x => x > 0).length / v.length).toFixed(2) }])); };
// the book in % of equity: each trade's P&L = risk x (move / stop). v2 = the engine's grouped risk; v1 = the old flat 0.5% x size per call, no grouping.
const eq = (f) => { const byDay = new Map(); for (const t of closed) { if (t.watch) continue; const r = f(t) * t.pnlPct / t.stopPct; byDay.set(t.exitDate, (byDay.get(t.exitDate) ?? 0) + r); }
  const d = [...byDay.keys()].sort(); let c = 0, pk = 0, dd = 0; for (const k of d) { c += byDay.get(k); pk = Math.max(pk, c); dd = Math.min(dd, c - pk); }
  const years = nights.length / 252; return { totalPct: +c.toFixed(2), perYearPct: +(c / years).toFixed(2), maxDrawdownPct: +dd.toFixed(2), retOverDD: dd < 0 ? +(c / -dd).toFixed(2) : null }; };
const out = { window: [FROM, TO], nights: nights.length, firingDays: hits.V, assetCalls: hits.calls, trades: closed.length, stats: bookStats(trades),
  byClassConf: by(t => `${t.cls} ${t.confidence}${t.watch ? ' (watch)' : ''}`), byExit: by(t => t.exitWhy),
  bookV2: eq(t => t.riskPct ?? 0), bookV1Flat: eq(t => 0.5 * (t.size ?? 1)),
  note: 'exploratory replay, prices = Yahoo opens, cost not deducted (sigma units per trade); 2y yields same-day (live nowcasts the publication lag)' };
fs.mkdirSync('analysis/output/swing-book-replay', { recursive: true });
fs.writeFileSync(process.env.OUT ?? 'analysis/output/swing-book-replay/results.json', JSON.stringify(out, null, 1));
if (process.env.TRADES) fs.writeFileSync(process.env.TRADES, JSON.stringify(closed));   // per-trade list (scoring scripts)
console.log(JSON.stringify(out, null, 1));
