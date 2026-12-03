// js/terminal/macroOverlayCore.js: the PURE half of the Chart tab's macro overlays ("price against its drivers", Bloomberg style). No DOM, no fetch.
// The view (js/terminal/kchartView.js) fetches the series and hands them here; this file decides what is on offer for a market, lines daily series up
// with intraday bars WITHOUT look-ahead, builds yield spreads, rebases a compared instrument to 100, measures a rolling correlation and turns the
// desk's saved books into a background band.
//
//   overlaysFor(inst)   what the Overlay menu offers for a market: the 2y and 10y yield spread of the pair's two countries (where both are among US, DE,
//                       UK, JP, CA, AU), the US 2y, 10y and real 10y, COT net positioning, and "compare with" another market or a daily macro series.
//   availableAt         when a value dated D became public (PUB rules below). alignStep shows a value on a bar only from that moment, so a 1h chart never
//                       shows Tuesday's Treasury yield on Tuesday's bars when the Fed's H.15 printed it on Wednesday afternoon.
//   spreadOf            date-joined A minus B in basis points (both legs must print that date; the later leg's publication rule wins).
//   rebase              a series divided by its first value at or after the view's left edge, times 100 (compare mode).
//   corrLatest          correlation of daily CHANGES (log returns for prices, differences for yields, spreads and positioning) over the last 20 or 60
//                       observations; levels of two trending series correlate by accident, changes do not.
//   biasBands           the desk's bias for a pair (base currency's bias minus the quote's) from each saved morning book, from the moment the run
//                       finished until the next one. The desk's view, NOT a tested signal (the label says so on the chart).
//   choice store        what the Overlay menu was set to, per market, in this browser (deskKchartOverlay); anything invalid is dropped on read.
import { COT_ROW_FOR } from '../cotState.js';

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const DAY = 86_400_000;

/** Publication rules. days = business days after the value's date, hour = UTC hour it is shown from. Conservative: later rather than early. */
export const PUB = {
  close: { days: 0, hour: 22, text: 'dated by its trading day and shown from that day\'s close (17:00 New York, taken as 22:00 UTC)' },
  fred: { days: 1, hour: 21, text: 'published late: FRED posts the day\'s value the next business day, so it is shown from 21:00 UTC that next business day' },
  nextDay: { days: 1, hour: 18, text: 'published late: the central bank or ministry posts the day\'s yield the next business day, so it is shown from 18:00 UTC that day' },
  cot: { days: 3, hour: 21, text: 'positions as of Tuesday, published by the CFTC on Friday (15:30 New York), so each week is shown from Friday 21:00 UTC' },
};
/** The later of two rules (a spread is public only once both legs are). */
export const laterPub = (a, b) => [a, b].filter(k => PUB[k]).sort((x, y) => (PUB[x].days - PUB[y].days) || (PUB[x].hour - PUB[y].hour)).at(-1) ?? 'close';
const isWeekend = ms => { const d = new Date(ms).getUTCDay(); return d === 0 || d === 6; };
/** The moment (ms) a value dated `date` (YYYY-MM-DD) becomes public under rule `pub`. NaN for a bad date. */
export function availableAt(date, pub = PUB.close) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date ?? '')); if (!m) return NaN;
  let t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  for (let k = 0; k < (pub?.days ?? 0);) { t += DAY; if (!isWeekend(t)) k++; }
  return t + (pub?.hour ?? 0) * 3_600_000;
}
const cleanObs = obs => (Array.isArray(obs) ? obs : []).filter(o => o && /^\d{4}-\d{2}-\d{2}/.test(String(o.date)) && fin(o.value)).map(o => ({ date: String(o.date).slice(0, 10), value: +o.value })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

/**
 * Daily (or weekly) observations onto bar times as steps, no look-ahead: bar i (opening at times[i], ms) shows the newest value already public at its OPEN.
 * Returns { values, dates } (dates = the observation date each bar shows, for the tooltip). Bars before the first public value get null.
 */
export function alignStep(obs, times, pub = PUB.close) {
  const xs = cleanObs(obs), avail = xs.map(o => availableAt(o.date, pub)), values = [], dates = [];
  const order = (times ?? []).map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]);
  let j = 0, cur = null;
  for (const [t, i] of order) {
    while (j < xs.length && avail[j] <= t) { cur = xs[j]; j++; }
    values[i] = cur ? cur.value : null; dates[i] = cur ? cur.date : null;
  }
  return { values, dates };
}
/** Another market's bars onto ours by bar open time (same timeframe): the bar with the same open, else the last one before it, carried at most maxGapMs. */
export function alignBars(other, times, maxGapMs = 3 * DAY) {
  const xs = (Array.isArray(other) ? other : []).filter(b => b && fin(b.timestamp) && fin(b.close)).sort((a, b) => a.timestamp - b.timestamp);
  const order = (times ?? []).map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]), out = [];
  let j = 0, cur = null;
  for (const [t, i] of order) {
    while (j < xs.length && xs[j].timestamp <= t) { cur = xs[j]; j++; }
    out[i] = cur && t - cur.timestamp <= maxGapMs ? cur.close : null;
  }
  return out;
}

/** A minus B on the dates both printed, in basis points (yields in %). */
export function spreadOf(a, b) {
  const bm = new Map(cleanObs(b).map(o => [o.date, o.value]));
  return cleanObs(a).filter(o => bm.has(o.date)).map(o => ({ date: o.date, value: Math.round((o.value - bm.get(o.date)) * 10000) / 100 }));
}
/** Rebased to 100 at the first finite value at or after index `from` (the view's left edge). Values before it are rebased the same way (they show where it was). */
export function rebase(values, from = 0) {
  const xs = Array.isArray(values) ? values : [];
  let base = null; for (let i = Math.max(0, from | 0); i < xs.length; i++) if (fin(xs[i]) && +xs[i] !== 0) { base = +xs[i]; break; }
  return xs.map(v => (base != null && fin(v) ? (+v / base) * 100 : null));
}
/** Daily closes from intraday bars ({ timestamp ms, close }), by London date of the bar's open: the fallback when the market has no daily series. */
export function dailyFromBars(bars) {
  const by = new Map(), fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
  for (const b of (bars ?? []).filter(x => x && fin(x.timestamp) && fin(x.close)).sort((p, q) => p.timestamp - q.timestamp)) by.set(fmt.format(new Date(b.timestamp)), +b.close);
  return [...by].map(([date, value]) => ({ date, value }));
}
/** Drill-bundle shape ({ dates:[], series:{ k:[] } }) -> observations for key k. */
export const obsFromBundle = (bundle, k) => (bundle?.dates ?? []).map((date, i) => ({ date, value: bundle?.series?.[k]?.[i] })).filter(o => fin(o.value)).map(o => ({ date: o.date, value: +o.value }));

export function pearson(x, y) {
  const n = Math.min(x?.length ?? 0, y?.length ?? 0); if (n < 3) return null;
  let sx = 0, sy = 0; for (let i = 0; i < n; i++) { sx += x[i]; sy += y[i]; }
  const mx = sx / n, my = sy / n; let cxy = 0, cxx = 0, cyy = 0;
  for (let i = 0; i < n; i++) { const a = x[i] - mx, b = y[i] - my; cxy += a * b; cxx += a * a; cyy += b * b; }
  return cxx > 0 && cyy > 0 ? cxy / Math.sqrt(cxx * cyy) : null;
}
const change = (a, b, mode) => (mode === 'log' ? (a > 0 && b > 0 ? Math.log(b / a) : null) : b - a);
/**
 * Correlation of price changes with overlay changes over the last `win` observations of the overlay's own calendar.
 * price, overlay = [{ date, value }]; each overlay date takes the price's last close on or before it (so a weekly COT report is paired with that Tuesday's close).
 * Changes are taken between consecutive paired dates. Returns { r, n, from, to } or null when fewer than max(8, 3/4 of win) pairs exist.
 */
export function corrLatest(price, overlay, win = 20, { priceMode = 'log', overlayMode = 'diff' } = {}) {
  const px = cleanObs(price), ov = cleanObs(overlay); if (!px.length || !ov.length) return null;
  const pairs = []; let j = -1;
  for (const o of ov) { while (j + 1 < px.length && px[j + 1].date <= o.date) j++; if (j >= 0 && (Date.parse(o.date) - Date.parse(px[j].date)) <= 4 * DAY) pairs.push({ date: o.date, p: px[j].value, v: o.value }); }
  const dx = [], dy = [], ds = [];
  for (let i = 1; i < pairs.length; i++) { const a = change(pairs[i - 1].p, pairs[i].p, priceMode), b = change(pairs[i - 1].v, pairs[i].v, overlayMode); if (fin(a) && fin(b)) { dx.push(a); dy.push(b); ds.push(pairs[i].date); } }
  const n = Math.min(win, dx.length); if (n < Math.max(8, Math.ceil(win * 0.75))) return null;
  const r = pearson(dx.slice(-n), dy.slice(-n));
  return r == null ? null : { r: Math.round(r * 100) / 100, n, from: ds.at(-n), to: ds.at(-1) };
}

// ── what is on offer ──
/** The six yield countries the global-yields board carries. Every 2y leg is the core 2y store's since 2026-12-03 (GBP: BoE GLC 2y, was the 5y par; EUR: euro AAA). */
export const YIELD_CCYS = {
  USD: { short: 'US', t2: '2y', src: 'FRED DGS2 / DGS10 (US Treasury constant maturity, the Fed\'s H.15)', pub: 'fred' },
  EUR: { short: 'DE', t2: '2y', src: 'ECB euro-area AAA 2y (core 2y store), Bundesbank Bund 10y', pub: 'nextDay' },
  GBP: { short: 'UK', t2: '2y', src: 'Bank of England gilt yields (GLC nominal 2y from the core 2y store, 10y par)', pub: 'nextDay' },
  JPY: { short: 'JP', t2: '2y', src: 'Japan Ministry of Finance JGB yields', pub: 'nextDay' },
  CAD: { short: 'CA', t2: '2y', src: 'Bank of Canada benchmark bond yields', pub: 'nextDay' },
  AUD: { short: 'AU', t2: '2y', src: 'Reserve Bank of Australia (table F2)', pub: 'nextDay' },
};
/** Daily macro series in the drill bundle (/api/drill-series): label, unit, how its change is measured, publication rule, source. */
export const MACRO = {
  us2y: { label: 'US 2y yield', unit: '%', mode: 'diff', pub: 'fred', src: 'FRED DGS2 (US Treasury 2y constant maturity)' },
  us10y: { label: 'US 10y yield', unit: '%', mode: 'diff', pub: 'fred', src: 'FRED DGS10 (US Treasury 10y constant maturity)' },
  tips: { label: 'US 10y real yield (TIPS)', unit: '%', mode: 'diff', pub: 'fred', src: 'FRED DFII10 (10y TIPS constant maturity)' },
  bei: { label: 'US 10y breakeven inflation', unit: '%', mode: 'diff', pub: 'fred', src: 'FRED T10YIE' },
  vix: { label: 'VIX', unit: '', mode: 'diff', pub: 'fred', src: 'FRED VIXCLS (Cboe VIX close)' },
};
/** Desk market -> its daily close in the drill bundle (OANDA daily mid closes, 17:00 New York). Markets not listed fall back to the chart's own bars. */
export const DAILY_KEY = {
  EURUSD: 'eurusd', GBPUSD: 'gbpusd', USDJPY: 'usdjpy', AUDUSD: 'audusd', NZDUSD: 'nzdusd', USDCAD: 'usdcad', USDCHF: 'usdchf', EURJPY: 'eurjpy', AUDJPY: 'audjpy', EURGBP: 'eurgbp',
  GOLD: 'gold', SILVER: 'silver', COPPER: 'copper', PLATINUM: 'platinum', WTI: 'oil', BRENT: 'brent', NQ: 'nq', SPX500: 'spx', US2000: 'r2k', DE30: 'de30', UK100: 'uk100', BTCUSD: 'btc',
};
/** The currencies the desk's morning book gives a bias for. */
export const BIAS_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
/** EURUSD -> ['EUR','USD']; anything that is not a six-letter currency pair -> null. */
export function pairCcys(inst) {
  const w = String(inst ?? '').toUpperCase();
  return /^[A-Z]{6}$/.test(w) && !/^(BTC|XAU|XAG)/.test(w) ? [w.slice(0, 3), w.slice(3)] : null;
}
export const spreadLabel = (a, b, tenor) => { const A = YIELD_CCYS[a], B = YIELD_CCYS[b]; return tenor === '10y' ? `${A.short} 10y − ${B.short} 10y` : `${A.short} ${A.t2} − ${B.short} ${B.t2}`; };
/** The Overlay menu for one market: [{ id, label, group }]. 'none' first; 'cmp' (compare with) last. */
export function overlaysFor(inst) {
  const out = [{ id: 'none', label: 'None', group: '' }], p = pairCcys(inst);
  if (p && YIELD_CCYS[p[0]] && YIELD_CCYS[p[1]]) out.push({ id: 'sp2', label: `${spreadLabel(p[0], p[1], '2y')} spread (bp)`, group: 'Yield spread' }, { id: 'sp10', label: `${spreadLabel(p[0], p[1], '10y')} spread (bp)`, group: 'Yield spread' });
  for (const k of ['us2y', 'us10y', 'tips']) out.push({ id: k, label: MACRO[k].label, group: 'US rates' });
  if (COT_ROW_FOR[inst]) out.push({ id: 'cot', label: 'COT: speculators\' net position', group: 'Positioning' });
  out.push({ id: 'cmp', label: 'Compare with another market…', group: 'Compare' });
  return out;
}
/** Compare targets: 'm:<macro key>' (daily, stepped) or 'i:<desk market>' (same-timeframe bars). known = the desk's market list. */
export function compareTargets(inst, known = []) {
  return [...Object.keys(MACRO).map(k => ({ id: `m:${k}`, label: MACRO[k].label, group: 'Macro (daily)' })),
    ...known.filter(k => k !== inst).map(k => ({ id: `i:${k}`, label: k, group: 'Markets' }))];
}
export const biasAvailable = inst => { const p = pairCcys(inst); return !!(p && BIAS_CCYS.includes(p[0]) && BIAS_CCYS.includes(p[1])); };

/**
 * The desk's bias for a pair over time, as bands. rows = /api/desk-history rows ({ date, biases:{ CCY: -2..2 } }); runs = /api/desk-run/index days ({ date, finishedAt }).
 * Each band starts when that morning's run FINISHED (the book did not exist before), or 23:59 UTC of its date when the index has no time, and ends at the next band.
 * value = bias(base) − bias(quote): positive = the desk preferred the base currency that morning. Returns [{ date, from, to, value, base, quote }].
 */
export function biasBands(rows, runs, inst) {
  const p = pairCcys(inst); if (!p) return [];
  const fin2 = new Map((runs ?? []).filter(r => r?.date && r.finishedAt).map(r => [r.date, Date.parse(r.finishedAt)]));
  const xs = (rows ?? []).filter(r => r?.date && r.biases && fin(r.biases[p[0]]) && fin(r.biases[p[1]]))
    .map(r => ({ date: r.date, from: fin(fin2.get(r.date)) ? fin2.get(r.date) : availableAt(r.date, { days: 0, hour: 23.99 }), base: +r.biases[p[0]], quote: +r.biases[p[1]] }))
    .sort((a, b) => a.from - b.from);
  return xs.map((x, i) => ({ ...x, value: x.base - x.quote, to: xs[i + 1]?.from ?? null }));
}
/** The band (or null) covering time t. */
export const bandAt = (bands, t) => { let hit = null; for (const b of bands ?? []) { if (b.from <= t && (b.to == null || t < b.to)) hit = b; } return hit; };
/** Plain words for a band: "Desk's view 27 Nov: EUR −1, USD +2 (prefers USD). The desk's view, not a signal." */
export function biasWords(b, inst) {
  const p = pairCcys(inst); if (!b || !p) return '';
  const sg = v => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
  const lean = b.value > 0 ? `prefers ${p[0]}` : b.value < 0 ? `prefers ${p[1]}` : 'no preference between the two';
  return `Desk's view ${b.date}: ${p[0]} ${sg(b.base)}, ${p[1]} ${sg(b.quote)} (${lean}). The desk's view, not a signal.`;
}

// ── what this browser remembers, per market ──
export const CHOICE_KEY = 'deskKchartOverlay';
export const WINDOWS = [20, 60];
export const DEFAULT_CHOICE = { ov: 'none', cmp: 'i:COPPER', bias: false, win: 60 };
/** One market's remembered choice, checked against what that market offers. */
export function cleanChoice(c, inst, known = []) {
  const ids = overlaysFor(inst).map(o => o.id), cmps = compareTargets(inst, known).map(o => o.id);
  return {
    ov: ids.includes(c?.ov) ? c.ov : 'none',
    cmp: cmps.includes(c?.cmp) ? c.cmp : cmps.includes(DEFAULT_CHOICE.cmp) ? DEFAULT_CHOICE.cmp : cmps[0] ?? null,
    bias: !!c?.bias && biasAvailable(inst),
    win: WINDOWS.includes(+c?.win) ? +c.win : DEFAULT_CHOICE.win,
  };
}
export function loadChoice(store, inst, known = []) {
  let o = null; try { o = JSON.parse(store?.getItem(CHOICE_KEY) ?? 'null'); } catch { o = null; }
  return cleanChoice(o && typeof o === 'object' ? o[inst] : null, inst, known);
}
export function saveChoice(store, inst, choice, known = []) {
  try {
    let o = null; try { o = JSON.parse(store?.getItem(CHOICE_KEY) ?? 'null'); } catch { o = null; }
    const all = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    all[inst] = cleanChoice(choice, inst, known);
    store?.setItem(CHOICE_KEY, JSON.stringify(all)); return true;
  } catch { return false; }
}

// ── one overlay, described ──
/** The words under the chart for an overlay: source, as-of and the publication rule. s = { label, src, asOf, pub } (pub = a PUB key). */
export function sourceLine(s) {
  if (!s) return '';
  const rule = PUB[s.pub]?.text ?? '';
  return `${s.label}: ${s.src}${s.asOf ? `, as of ${s.asOf}` : ''}. ${s.pub === 'cot' ? 'Weekly' : 'Daily'} values are drawn as steps, ${rule}.`;
}
/** The pane's corner text for a correlation result. */
export function corrWords(c, win, weekly = false, short = false) {
  const unit = weekly ? 'weeks' : 'days', sg = r => `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toFixed(2)}`;
  if (short) return `corr ${win}${weekly ? 'w' : 'd'} ${c ? sg(c.r) : 'n/a'}`;
  if (!c) return `corr ${win} ${unit}: not enough history`;
  return `corr ${win} ${unit} ${c.r > 0 ? '+' : c.r < 0 ? '−' : ''}${Math.abs(c.r).toFixed(2)} (${weekly ? 'weekly' : 'daily'} changes to ${c.to})`;
}
/** COT history (/api/cot-extremes?history=SYM: { dates, specNet }) -> observations. Already in the desk instrument's terms (USDJPY rows = long USD). */
export const cotObs = h => (h?.dates ?? []).map((date, i) => ({ date, value: h?.specNet?.[i] })).filter(o => fin(o.value)).map(o => ({ date: o.date, value: +o.value }));
/** /api/global-yields/series ({ series: { CCY: { y2:[{date,value}], y10 } } }) -> one leg. */
export const yieldObs = (gy, ccy, tenor) => cleanObs(gy?.series?.[ccy]?.[tenor === '10y' ? 'y10' : 'y2']);
export const lastDate = obs => cleanObs(obs).at(-1)?.date ?? null;
