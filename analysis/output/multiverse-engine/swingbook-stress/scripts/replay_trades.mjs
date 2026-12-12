// EXPLORATORY, NOT PRE-REGISTERED (register row swing-book-replay). Replays js/core/swingBook.js night by night on downloaded history to check that the
// engine's calls and forward book behave as the banked studies said (wiring check, not a new test).
// node scripts/swing-book-replay/replay.mjs <dataDir> [from] [to]   (dataDir from scripts/swing-monitor-test3/fetch.sh + build_y2.py + fx_USDSEK/USDCHF.json)
// Prices: Yahoo daily opens = the London-midnight / 23:00 futures open; bar dated D carries close = open of the next session. FRED series cut at D-2
// (published the day after), 2y issuer files at obs dated before D. DE40/UK100 have no history here (flat). FX only the 15 pairs in prices.json.
import fs from 'node:fs'; import path from 'node:path';
import { coreStore, updateBook, bookStats, ASSETS } from '../../../../../js/core/swingBook.js';
const [DIR, FROM = '2023-01-02', TO = '2026-08-21'] = process.argv.slice(2);
const J = f => JSON.parse(fs.readFileSync(path.join(DIR, f)));
const yahoo = f => { const r = J(f).chart.result[0], tz = r.meta.exchangeTimezoneName, q = r.indicators.quote[0];
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz }); const m = new Map();
  r.timestamp.forEach((t, i) => { const o = q.open[i]; if (o > 0) m.set(fmt.format(new Date(t * 1e3)), { o, h: q.high[i] ?? o, l: q.low[i] ?? o }); });
  return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, v]) => ({ date, ...v })); };
// bar dated D: close = next session's open (the midnight price that ends D); high/low of D
const toBars = rows => rows.slice(0, -1).map((r, i) => ({ date: r.date, o: r.o, h: Math.max(r.h, r.o), l: Math.min(r.l, r.o), c: rows[i + 1].o, complete: true }));
const px = J('prices.json'), bars = {};
for (const [p, s] of Object.entries(px)) bars[`${p.slice(0, 3)}_${p.slice(3)}`] = toBars(s.filter(x => [1, 2, 3, 4, 5].includes(new Date(x.d + 'T12:00:00Z').getUTCDay())).map(x => ({ date: x.d, o: x.o, h: x.o, l: x.o })));
bars.USD_SEK = toBars(yahoo('fx_USDSEK.json')); bars.USD_CHF = toBars(yahoo('fx_USDCHF.json'));
const FUT = { SPX500_USD: 'ES', NAS100_USD: 'NQ', US30_USD: 'YM', US2000_USD: 'RTY', JP225_USD: 'NIY', XAU_USD: 'GC', XAG_USD: 'SI', XPT_USD: 'PL', WTICO_USD: 'CL', BCO_USD: 'BZ', NATGAS_USD: 'NG', XCU_USD: 'HG' };
for (const [s, f] of Object.entries(FUT)) bars[s] = toBars(yahoo(`fut/${f}.json`));
const y2 = J('y2.json');
const fred = id => fs.readFileSync(path.join(DIR, 'drv', `${id}.csv`), 'utf8').trim().split('\n').slice(1).map(l => l.split(',')).filter(([, v]) => v && v !== '.').map(([date, v]) => ({ date, value: +v }));
const vix = yahoo('drv/y_VIX.json').map(r => ({ date: r.date, value: r.o }));
const has = id => fs.existsSync(path.join(DIR, 'drv', `${id}.csv`));
const series = { us2y: y2.USD, bei: fred('T10YIE'), tips: fred('DFII10'), hy: has('BAMLH0A0HYM2') ? fred('BAMLH0A0HYM2') : [], vix,
  vix3m: has('VXVCLS') ? fred('VXVCLS') : [], vxn: has('VXNCLS') ? fred('VXNCLS') : [] };   // v2 inputs (COT, surprises, calendar: no history here, so absent)
const minus = (d, k) => new Date(Date.parse(d + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
const tail = (arr, d, n = 420) => { const a = arr.filter(x => x.date < d); return a.slice(-n); };
const nights = [...new Set(bars.EUR_USD.map(b => b.date))].filter(d => d >= FROM && d <= TO);
let trades = [], prev = null; const hits = { V: {}, calls: { HIGH: 0, MEDIUM: 0, LOW: 0 } };
for (const today of nights) {
  const cut = minus(today, 1);   // FRED: dated <= D-2 means < D-1
  const b = Object.fromEntries(Object.entries(bars).map(([k, v]) => [k, tail(v, today, 340)]));
  const s = Object.fromEntries(Object.entries(series).map(([k, v]) => [k, k === 'us2y' ? tail(v, cut) : tail(v, cut)]));
  const y = Object.fromEntries(Object.entries(y2).map(([k, v]) => [k, tail(v, today)]));
  const env = coreStore({ swingBias: null, y2: y, bars: b, series: s, prev }, { now: Date.parse(today + 'T00:10:00Z'), today, version: 'core-swingbook-2' });   // the v2 book this stress replayed (pinned once v3/v4 came)
  for (const a of Object.values(env.data.assets)) { if (a.confidence) hits.calls[a.confidence]++; for (const i of a.inputs) if (i.firing) hits.V[i.key] = (hits.V[i.key] ?? 0) + 1; }
  // the book closes on bars up to D-1; bars dated before today are complete
  trades = updateBook(trades, env.data, b, { firstSessionStop: false });   // v2's book (stops from entryDate + 1), as run 2026-12-12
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
if (process.env.TRADES) fs.writeFileSync(process.env.TRADES, JSON.stringify(closed.map(t => ({ asset: t.asset, cls: t.cls, side: t.side, confidence: t.confidence, size: t.size, riskPct: t.riskPct, watch: t.watch, group: t.group, entryDate: t.entryDate, exitDate: t.exitDate, exitWhy: t.exitWhy, pnlSigma: t.pnlSigma, pnlPct: t.pnlPct, stopPct: t.stopPct, sigmaPct: t.sigmaPct })), null, 0));
console.log(JSON.stringify({trades: out.trades, byClassConf: out.byClassConf, bookV2: out.bookV2}, null, 1));
