/**
 * Terms of trade per commodity currency (Desk Terminal, Macro tab > Markets & FX). Pure: no fetch, no DOM, no clock except `today` passed in.
 *
 * For AUD, NZD, CAD and NOK: a commodity-price index weighted by the country's export basket, the currency against it.
 *   - The weights are FIXED and ROUNDED (to whole percent) approximate shares of each country's commodity exports, after the published
 *     index each one names (`source`). They are not the official index weights; they are stated so the reader can see and change them.
 *   - Only the commodities we hold are priced. The weights are renormalised over the held ones, and `coverage` is the share of the
 *     basket (by the fixed weights) that is priced. A commodity we do not hold is listed with `series: null` ("no series"), never filled in.
 *   - Daily prices (OANDA daily closes) are used as they are. A MONTHLY price (IMF primary commodity prices on FRED) for month M is used
 *     from the 15th of month M+2 (FRED carries the IMF table about two months behind), or from today if we already hold it: no look-ahead.
 *   - Index = 100 × exp(Σ w·ln(P/P₀)) over the held parts, P₀ = each part's price on the first common day. The z of the level is against
 *     its own trailing three years (756 sessions; fewer if the history is shorter, at least 250). Correlations are of daily log changes.
 *   - The gap is the currency's z less the index's z over the same window: positive = the currency is rich against its basket.
 *
 * Description, not a signal: nothing here has been tested as a forecast of the currency (Evidence Book: UNTESTED).
 */

/** The price series the baskets use. src: 'oanda' (daily close) or 'fred' (IMF monthly average, FRED id). */
export const TOT_SERIES = {
  ironore:  { src: 'fred', id: 'PIORECRUSDM', freq: 'M', label: 'Iron ore', detail: 'IMF, China import iron ore fines CFR, US$/t, monthly' },
  coal:     { src: 'fred', id: 'PCOALAUUSDM', freq: 'M', label: 'Coal', detail: 'IMF, Australian thermal coal, US$/t, monthly (coking coal not held: thermal stands in)' },
  lng:      { src: 'fred', id: 'PNGASJPUSDM', freq: 'M', label: 'LNG', detail: 'IMF, Asian LNG (Japan import price), US$/MMBtu, monthly' },
  eugas:    { src: 'fred', id: 'PNGASEUUSDM', freq: 'M', label: 'Natural gas (Europe)', detail: 'IMF, European natural gas (TTF), US$/MMBtu, monthly' },
  beef:     { src: 'fred', id: 'PBEEFUSDM', freq: 'M', label: 'Beef', detail: 'IMF, beef, US cents/lb, monthly' },
  lamb:     { src: 'fred', id: 'PLAMBUSDM', freq: 'M', label: 'Lamb', detail: 'IMF, lamb, US cents/lb, monthly' },
  logs:     { src: 'fred', id: 'PLOGSKUSDM', freq: 'M', label: 'Logs', detail: 'IMF, soft logs, US$/m³, monthly' },
  wool:     { src: 'fred', id: 'PWOOLCUSDM', freq: 'M', label: 'Wool', detail: 'IMF, coarse wool, US cents/kg, monthly' },
  aluminium:{ src: 'fred', id: 'PALUMUSDM', freq: 'M', label: 'Aluminium', detail: 'IMF, aluminium, US$/t, monthly' },
  nickel:   { src: 'fred', id: 'PNICKUSDM', freq: 'M', label: 'Nickel', detail: 'IMF, nickel, US$/t, monthly' },
  salmon:   { src: 'fred', id: 'PSALMUSDM', freq: 'M', label: 'Salmon', detail: 'IMF, fresh Norwegian salmon, US$/kg, monthly' },
  gold:     { src: 'oanda', id: 'XAU_USD', freq: 'D', label: 'Gold', detail: 'OANDA XAU/USD daily close' },
  copper:   { src: 'oanda', id: 'XCU_USD', freq: 'D', label: 'Copper', detail: 'OANDA copper daily close' },
  wti:      { src: 'oanda', id: 'WTICO_USD', freq: 'D', label: 'Crude oil (WTI)', detail: 'OANDA WTI daily close (Western Canadian Select not held: WTI stands in)' },
  brent:    { src: 'oanda', id: 'BCO_USD', freq: 'D', label: 'Crude oil (Brent)', detail: 'OANDA Brent daily close' },
  natgas:   { src: 'oanda', id: 'NATGAS_USD', freq: 'D', label: 'Natural gas (US)', detail: 'OANDA Henry Hub natural gas daily close' },
  wheat:    { src: 'oanda', id: 'WHEAT_USD', freq: 'D', label: 'Wheat', detail: 'OANDA wheat daily close' },
};

/** The baskets. w = fixed weight (percent of the commodity basket); series: a TOT_SERIES key, or null = we hold no price for it. */
export const TOT_BASKETS = {
  AUD: { name: 'Australia', fx: { sym: 'AUD_USD', inverted: false },
    source: 'approximate shares of Australia\'s commodity exports, rounded, after the RBA Index of Commodity Prices weights',
    parts: [
      { label: 'Iron ore', w: 35, series: 'ironore' }, { label: 'Coal', w: 20, series: 'coal' }, { label: 'LNG', w: 20, series: 'lng' },
      { label: 'Gold', w: 10, series: 'gold' }, { label: 'Copper', w: 5, series: 'copper' }, { label: 'Beef', w: 5, series: 'beef' }, { label: 'Wheat', w: 5, series: 'wheat' },
    ] },
  NZD: { name: 'New Zealand', fx: { sym: 'NZD_USD', inverted: false },
    source: 'approximate shares of New Zealand\'s commodity exports, rounded, after the ANZ Commodity Price Index weights',
    parts: [
      { label: 'Dairy', w: 35, series: null, why: 'no dairy price series held (Global Dairy Trade has no keyless feed)' },
      { label: 'Beef', w: 10, series: 'beef' }, { label: 'Lamb', w: 12, series: 'lamb' }, { label: 'Logs and forestry', w: 15, series: 'logs' },
      { label: 'Fruit (kiwifruit, apples)', w: 10, series: null, why: 'no horticulture price series held' },
      { label: 'Aluminium', w: 5, series: 'aluminium' }, { label: 'Wool', w: 3, series: 'wool' },
      { label: 'Seafood', w: 5, series: null, why: 'no New Zealand seafood price series held' }, { label: 'Crude oil', w: 5, series: 'brent' },
    ] },
  CAD: { name: 'Canada', fx: { sym: 'USD_CAD', inverted: true },
    source: 'approximate shares of Canada\'s commodity exports, rounded, after the Bank of Canada commodity price index (BCPI) weights',
    parts: [
      { label: 'Crude oil', w: 40, series: 'wti' }, { label: 'Natural gas', w: 10, series: 'natgas' }, { label: 'Gold', w: 10, series: 'gold' },
      { label: 'Lumber and forestry', w: 10, series: null, why: 'no lumber price series held' },
      { label: 'Aluminium', w: 5, series: 'aluminium' }, { label: 'Copper', w: 5, series: 'copper' },
      { label: 'Potash and fertiliser', w: 5, series: null, why: 'no potash price series held' },
      { label: 'Wheat', w: 5, series: 'wheat' }, { label: 'Beef and cattle', w: 5, series: 'beef' }, { label: 'Nickel', w: 5, series: 'nickel' },
    ] },
  NOK: { name: 'Norway', fx: { sym: 'USD_NOK', inverted: true },
    source: 'approximate shares of Norway\'s commodity exports, rounded, after Statistics Norway\'s goods-export composition',
    parts: [
      { label: 'Crude oil', w: 40, series: 'brent' }, { label: 'Natural gas', w: 45, series: 'eugas' }, { label: 'Salmon and seafood', w: 15, series: 'salmon' },
    ] },
};
export const TOT_CCYS = Object.keys(TOT_BASKETS);

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r2 = (v, d = 2) => (fin(v) ? Math.round(v * 10 ** d) / 10 ** d : null);
export const Z_WINDOW = 756, Z_MIN = 250;

/** When a monthly print for month M (dated YYYY-MM-01) is taken as known: the 15th of month M+2, or `today` if that is later than today. */
export function monthlyEffective(date, today) {
  const m = /^(\d{4})-(\d{2})/.exec(String(date)); if (!m) return null;
  let y = +m[1], mo = +m[2] + 2; if (mo > 12) { y += 1; mo -= 12; }
  const eff = `${y}-${String(mo).padStart(2, '0')}-15`;
  return today && eff > today ? today : eff;
}

/** Renormalise the fixed weights over the parts that have a price. -> { parts: [{...part, held, wNorm}], coverage (0-1) } */
export function renormalise(parts, isHeld) {
  const tot = parts.reduce((s, p) => s + p.w, 0), held = parts.filter(p => isHeld(p)), hw = held.reduce((s, p) => s + p.w, 0);
  return {
    parts: parts.map(p => ({ ...p, held: isHeld(p), wNorm: isHeld(p) && hw > 0 ? p.w / hw : 0 })),
    coverage: tot > 0 ? hw / tot : 0,
  };
}

/** Step series: [{date, value}] -> a function date -> the last value whose effective date is <= date (or null). */
function stepper(points) {
  const p = points.filter(x => fin(x.value) && x.eff).sort((a, b) => (a.eff < b.eff ? -1 : a.eff > b.eff ? 1 : 0));
  let i = -1, last = '';
  return d => {
    if (d < last) i = -1;   // only walked forward in practice; reset if not
    last = d;
    while (i + 1 < p.length && p[i + 1].eff <= d) i++;
    return i >= 0 ? p[i].value : null;
  };
}

const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, a.length - 1)); };
export function zLast(values, window = Z_WINDOW, min = Z_MIN) {
  const w = values.filter(fin).slice(-window); if (w.length < min) return { z: null, n: w.length };
  const s = sd(w); return { z: s > 0 ? (w.at(-1) - mean(w)) / s : 0, n: w.length };
}
export function corr(a, b) {
  const n = Math.min(a.length, b.length); if (n < 10) return null;
  const x = a.slice(-n), y = b.slice(-n), mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}
const pct = (a, b) => (fin(a) && fin(b) && b !== 0 ? (a / b - 1) * 100 : null);

/**
 * One currency's board row.
 * prices: { seriesKey: [{date, value}] } (daily for oanda, monthly dated YYYY-MM-01 for fred); fx: [{date, close}] (the pair as quoted).
 * today: 'YYYY-MM-DD' (the board's date; monthly prints are effective from monthlyEffective(), capped at today).
 */
export function totRow(ccy, { prices = {}, fx = [], today = null, basket = TOT_BASKETS[ccy] } = {}) {
  if (!basket) return { ccy, ok: false, error: 'no basket defined' };
  const meta = k => TOT_SERIES[k];
  const has = p => !!(p.series && (prices[p.series] ?? []).filter(x => fin(x.value)).length >= 2);
  const rn = renormalise(basket.parts, has);
  const fxS = (fx ?? []).filter(b => fin(b.close) && b.close > 0).map(b => ({ date: b.date, v: basket.fx.inverted ? 1 / b.close : b.close })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const partsOut = rn.parts.map(p => {
    const s = p.series ? (prices[p.series] ?? []).filter(x => fin(x.value)) : [];
    const last = s.length ? s.reduce((a, b) => (a.date > b.date ? a : b)) : null;
    return { label: p.label, w: p.w, wNorm: r2(p.wNorm, 4), held: p.held, series: p.series, seriesLabel: p.series ? meta(p.series)?.detail ?? null : null,
      freq: p.series ? meta(p.series)?.freq ?? null : null, lastDate: last?.date ?? null, why: p.held ? null : (p.why ?? (p.series ? 'series did not load' : 'no series')) };
  });
  const base = { ccy, name: basket.name, source: basket.source, coverage: r2(rn.coverage, 4), parts: partsOut,
    monthlyShare: r2(rn.parts.filter(p => p.held && meta(p.series)?.freq === 'M').reduce((s, p) => s + p.wNorm, 0), 4) };
  const held = rn.parts.filter(p => p.held);
  if (!held.length) return { ...base, ok: false, error: 'no commodity in the basket is priced' };
  if (fxS.length < Z_MIN) return { ...base, ok: false, error: `${basket.fx.sym} history too short (${fxS.length} sessions)` };

  // the calendar is the currency's own sessions; each part is stepped forward to each session (monthly parts from their effective date)
  const steps = held.map(p => {
    const raw = prices[p.series].filter(x => fin(x.value) && x.value > 0);
    const pts = meta(p.series).freq === 'M' ? raw.map(x => ({ eff: monthlyEffective(x.date, today), value: x.value })) : raw.map(x => ({ eff: x.date, value: x.value }));
    return { p, at: stepper(pts), first: pts.reduce((m, x) => (x.eff && (!m || x.eff < m) ? x.eff : m), null) };
  });
  const start = steps.reduce((m, s) => (s.first > m ? s.first : m), '');
  const days = fxS.filter(b => b.date >= start && (!today || b.date <= today));
  if (days.length < Z_MIN) return { ...base, ok: false, error: `the priced parts overlap only ${days.length} sessions` };
  const p0 = steps.map(s => s.at(days[0].date));
  const idx = [], ccyV = [], dates = [], stepped = [];   // stepped[i]: a monthly part changed value on session i
  let prevM = null;
  for (const d of days) {
    let lg = 0, okDay = true;
    steps.forEach((s, i) => { const v = s.at(d.date); if (!fin(v) || !fin(p0[i])) okDay = false; else lg += s.p.wNorm * Math.log(v / p0[i]); });
    if (!okDay) continue;
    const mv = steps.filter(s => meta(s.p.series).freq === 'M').map(s => s.at(d.date)).join('|');
    stepped.push(prevM != null && mv !== prevM); prevM = mv;
    idx.push(100 * Math.exp(lg)); ccyV.push(d.v); dates.push(d.date);
  }
  const n = idx.length, at = k => (n - 1 - k >= 0 ? idx[n - 1 - k] : null);
  const zi = zLast(idx), zc = zLast(ccyV.map(Math.log)), zi_log = zLast(idx.map(Math.log));
  // correlations on the sessions where no monthly part stepped: a month's step lands on one day and is not that day's news, so it would only add noise
  const ri = [], rc = []; for (let i = 1; i < n; i++) if (!stepped[i]) { ri.push(Math.log(idx[i] / idx[i - 1])); rc.push(Math.log(ccyV[i] / ccyV[i - 1])); }
  const dailyShare = held.filter(p => meta(p.series).freq === 'D').reduce((t, p) => t + p.wNorm, 0);
  const gapZ = fin(zc.z) && fin(zi_log.z) ? zc.z - zi_log.z : null;
  // the two normalised series over the z window, about weekly, for the drawing
  const w = Math.min(Z_WINDOW, n), li = idx.slice(-w).map(Math.log), lc = ccyV.slice(-w).map(Math.log), mi = mean(li), si = sd(li), mc = mean(lc), sc = sd(lc);
  const spark = [];
  for (let i = 0; i < w; i += 5) spark.push({ d: dates[n - w + i], tot: r2(si > 0 ? (li[i] - mi) / si : 0), fx: r2(sc > 0 ? (lc[i] - mc) / sc : 0) });
  if ((w - 1) % 5) spark.push({ d: dates.at(-1), tot: r2(si > 0 ? (li.at(-1) - mi) / si : 0), fx: r2(sc > 0 ? (lc.at(-1) - mc) / sc : 0) });
  return { ...base, ok: true, asOf: dates.at(-1), from: dates[0], sessions: n, fxSym: basket.fx.sym, fxInverted: basket.fx.inverted,
    index: r2(idx.at(-1)), chg1m: r2(pct(idx.at(-1), at(21))), chg3m: r2(pct(idx.at(-1), at(63))), chg12m: r2(pct(idx.at(-1), at(252))),
    z: r2(zi.z), zWindow: zi.n,
    fx: { last: ccyV.at(-1), chg3m: r2(pct(ccyV.at(-1), ccyV.length > 63 ? ccyV.at(-64) : null)), chg12m: r2(pct(ccyV.at(-1), ccyV.length > 252 ? ccyV.at(-253) : null)), z: r2(zc.z) },
    corr60: dailyShare > 0 ? r2(corr(ri.slice(-60), rc.slice(-60))) : null, corr250: dailyShare > 0 ? r2(corr(ri.slice(-250), rc.slice(-250))) : null, gapZ: r2(gapZ), spark };
}

/** The whole board. series: { seriesKey: [...] }, fx: { 'AUD_USD': [{date, close}] }, errors: { name: message }. */
export function totBoard({ series = {}, fx = {}, today = null, errors = {} } = {}) {
  const rows = TOT_CCYS.map(c => totRow(c, { prices: series, fx: fx[TOT_BASKETS[c].fx.sym] ?? [], today }));
  return { rows, today, errors,
    method: 'Index = the weighted average price change of the commodities we price, 100 at the start, with the fixed export weights scaled up to make 100% of them; coverage = the share of the basket that is priced. Monthly IMF prices count from the 15th of the second month after (no look-ahead). z against the trailing three years. corr = daily log changes of the index and the currency (in US$) over the last 60 and 250 sessions on which no monthly price stepped, so it reads the daily-priced part of the basket (oil, gas, metals, wheat); a basket that is mostly monthly prices has a correlation that says little. Gap = currency z less index z over the same window: positive = the currency is rich against its basket.',
    caveat: 'Rule-of-thumb weights, not the official index weights. Description, not a signal: untested as a forecast of the currency.' };
}
