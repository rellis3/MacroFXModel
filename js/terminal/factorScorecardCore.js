// js/terminal/factorScorecardCore.js: the PURE core of the G10 FX factor scorecard (the standard screen on a bank FX desk): one row per
// currency (USD EUR GBP JPY AUD NZD CAD CHF), one column per factor as a z-score, an equal-weight composite with its coverage, and the
// evidence the desk holds on each factor. No DOM, no fetch, no clock: the server route /api/fx-factors passes in the data it already holds
// (policy rates, the global-yields series, BIS REER, OANDA daily closes, the COT state, the surprise index, the OANDA retail book) and
// the Currencies tab draws what comes out (factorScorecardView.js). Tested in factorScorecardCore.test.mjs.
//
// THE RULES
//   Every factor is DESCRIPTIVE. None is claimed to predict: the only claims are the Evidence Book verdicts cited per column (EVIDENCE_FOR),
//   and every one of those is null or underpowered at the time of writing.
//   Sign: + always means "this factor reads in favour of the currency" in the factor's conventional sense (high carry, rising 2y yields,
//   cheap on REER, has risen, data beating consensus). Positioning is shown as "specs long the currency" (+ = long) and enters the composite
//   CONTRARIAN (crowded long counts against). Risk beta is a characteristic (risk-on vs haven), not a direction, so it is shown and kept out
//   of the composite.
//   z is CROSS-SECTIONAL (across the currencies that have the input today: (x - mean) / sample sd, at least 4 needed) except Value (the BIS
//   REER's own 20-year z, from /api/fair-value), Terms of trade (the export-weighted commodity index's own 3-year z, from /api/tot-board,
//   js/termsOfTradeCore.js; AUD, NZD and CAD only: the others are not commodity currencies, and NOK is not in this G10 set) and Positioning (the COT percentile against its own history, mapped to a z as (pct-50)/28.87,
//   the sd of a uniform percentile). Every z is clipped at +-3 for display.
//   Point in time: each input is its latest published value (the payload gives each one's as-of date); nothing here looks past its as-of.
//   Windows on daily data are calendar windows ("the last value on or before the same date 1, 3 or 12 months earlier"), so series on
//   different holiday calendars line up.

import { pctToCcyTerms } from '../cotState.js';

export const G10 = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
/** The OANDA USD leg of each currency, and whether USD is the base (price of the currency in USD = 1 / close). */
export const USD_LEG = { EUR: ['EUR_USD', false], GBP: ['GBP_USD', false], AUD: ['AUD_USD', false], NZD: ['NZD_USD', false], JPY: ['USD_JPY', true], CAD: ['USD_CAD', true], CHF: ['USD_CHF', true] };
/** COT state instrument for each non-USD currency (js/cotState.js COT_ROW_FOR): the row's sym is what pctToCcyTerms needs. */
export const COT_INST = { EUR: 'EURUSD', GBP: 'GBPUSD', AUD: 'AUDUSD', NZD: 'NZDUSD', JPY: 'USDJPY', CAD: 'USDCAD', CHF: 'USDCHF' };

/** Evidence Book ids per column (js/deskEvidence.js). Each is shown as a small tag with its verdict; an empty list reads "untested". */
export const EVIDENCE_FOR = {
  carry: ['fx-factor-carry'],
  ratesMom: ['g10-2y-gap-l20h5', 'rate-diff-xsmom'],
  value: ['fx-factor-value'],
  priceMom: ['fx-factor-momentum'],
  positioning: ['cot-crowding-p9', 'cot-crowding-p10'],   // cot-positioning-factor is reopened by the code audit (js/evidenceAudit.js): not cited as settled
  surprise: ['fx-factor-surprise'],
  risk: [],
  tot: [],
  composite: ['fx-factor-stack'],
};

/** The columns, in order. zVs says what the z is measured against; inComposite and orient say how it enters the composite. */
export const FACTORS = [
  { key: 'carry', label: 'Carry', zVs: 'the 8 today', inComposite: true, orient: 1,
    def: 'Policy rate minus the G10 average (Fed: the midpoint of the target range). + = pays more than the average.' },
  { key: 'ratesMom', label: 'Rates mom.', zVs: 'the others today', inComposite: true, orient: 1,
    def: '2-year government yield change over 1 and 3 months against the others (mean of the two z). + = yields rose more. The euro area reads the ECB AAA curve; NZ and CH have no daily 2y in the feed.' },
  { key: 'value', label: 'Value', zVs: 'own 20y history', inComposite: true, orient: 1,
    def: 'BIS real effective exchange rate (broad, CPI-based, monthly) against its own 20-year average, sign turned: + = cheap.' },
  { key: 'priceMom', label: 'Price mom.', zVs: 'the 8 today', inComposite: true, orient: 1,
    def: 'Return against an equal-weight basket of the other seven over 1, 3 and 12 months (mean of the three z). + = has risen.' },
  { key: 'positioning', label: 'Positioning', zVs: 'own history (COT pct)', inComposite: true, orient: -1,
    def: 'CFTC speculators\' percentile in "long the currency" terms (JPY, CAD, CHF turned back from the USD-pair rows). + = specs long. USD is derived: 100 minus the mean of the other seven. Enters the composite contrarian.' },
  { key: 'surprise', label: 'Data surprise', zVs: 'the 8 today', inComposite: true, orient: 1,
    def: 'The economic surprise index (decayed mean of standardised actual minus consensus). + = data beating.' },
  { key: 'risk', label: 'Risk beta', zVs: 'the 8 today', inComposite: false, orient: 0,
    def: '60-day beta of the currency\'s daily move against the basket to the S&P 500\'s daily move. + = moves with risk, - = haven. A characteristic, not a direction: not in the composite.' },
  { key: 'tot', label: 'Terms of trade', zVs: 'own 3y history', inComposite: true, orient: 1, only: ['AUD', 'NZD', 'CAD'],
    def: 'The export-weighted commodity price index (the terms-of-trade board, /api/tot-board) against its own trailing three years. + = the basket is high, read as in favour of the currency. AUD, NZD and CAD only; the others are not commodity currencies (NOK is on the board but not in this G10 set). Untested as a forecast.' },
];
/** The currencies a factor applies to (every G10 currency unless the factor names its own). */
export const appliesTo = f => f.only ?? G10;
export const COMPOSITE_KEYS = FACTORS.filter(f => f.inComposite).map(f => f.key);
export const Z_CLIP = 3;
/** |composite| below this reads as no lean (for the agrees / disagrees chip). */
export const DEADBAND = 0.25;
/** A surprise index this large is a broken series (a near-zero dispersion blowing up a z), not a reading. */
export const SURPRISE_SANE = 10;

const fin = v => typeof v === 'number' && Number.isFinite(v);
const num = v => (v == null || v === '' ? null : Number.isFinite(+v) ? +v : null);
const r = (v, dp = 2) => (fin(v) ? +v.toFixed(dp) : null);
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const clip = z => Math.max(-Z_CLIP, Math.min(Z_CLIP, z));
const ordN = n => `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

/** Cross-sectional z over the finite values of a { ccy: x } map (sample sd). null for every currency when fewer than `min` have a value or sd is 0. */
export function zScores(map, { min = 4 } = {}) {
  const ks = Object.keys(map ?? {}).filter(k => fin(map[k]));
  const out = Object.fromEntries(Object.keys(map ?? {}).map(k => [k, null]));
  if (ks.length < min) return out;
  const xs = ks.map(k => map[k]), m = mean(xs), sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
  if (!(sd > 1e-12)) return out;
  for (const k of ks) out[k] = r(clip((map[k] - m) / sd), 2);
  return out;
}
/** Mean of the finite values; null when there are none. */
const meanOf = vals => { const f = vals.filter(fin); return f.length ? mean(f) : null; };

/** The last { date, value } on or before isoDate in an ascending series; null when there is none. */
export function valueOnOrBefore(series, isoDate) {
  let lo = 0, hi = series.length - 1, ans = null;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (series[mid].date <= isoDate) { ans = series[mid]; lo = mid + 1; } else hi = mid - 1; }
  return ans;
}
/** isoDate minus n months, clamped to the month's last day (2026-03-31 minus 1 month = 2026-02-28). */
export function monthsBack(isoDate, n) {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number), t = new Date(Date.UTC(y, m - 1 - n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10);
}
const clean = s => (Array.isArray(s) ? s : []).map(x => ({ date: String(x.date ?? '').slice(0, 10), value: num(x.value ?? x.close) })).filter(x => x.date && fin(x.value) && x.value > -1e9).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

// ── Carry ──
/** policyRates = /api/policy-rates .rates ({ CCY: { rate, asOf } }; the Fed's rate there is already the range midpoint). */
export function carryFactor(policyRates) {
  const raw = {}, asOf = {};
  for (const c of G10) { const v = num(policyRates?.[c]?.rate); raw[c] = v; asOf[c] = policyRates?.[c]?.asOf ?? null; }
  const have = G10.filter(c => fin(raw[c])), avg = have.length ? mean(have.map(c => raw[c])) : null;
  const value = Object.fromEntries(G10.map(c => [c, fin(raw[c]) && fin(avg) ? r((raw[c] - avg) * 100, 0) : null]));   // bp over the G10 average
  return { value, z: zScores(value), asOf, detail: Object.fromEntries(G10.map(c => [c, fin(raw[c]) ? `policy ${raw[c].toFixed(2)}% vs G10 avg ${avg.toFixed(2)}%: ${value[c] > 0 ? '+' : ''}${value[c]} bp` : 'no policy rate'])), g10Avg: r(avg, 3) };
}

// ── Rates momentum ──
/** y2 = { CCY: [{ date, value }] } (the global-yields raw 2y series). A series whose last point is more than staleDays behind the newest is left out. */
export function ratesMomentum(y2, { staleDays = 10 } = {}) {
  const S = Object.fromEntries(G10.map(c => [c, clean(y2?.[c])]));
  const newest = G10.map(c => S[c].at(-1)?.date).filter(Boolean).sort().at(-1) ?? null;
  const ch1 = {}, ch3 = {}, asOf = {}, why = {};
  for (const c of G10) {
    const s = S[c], last = s.at(-1); ch1[c] = ch3[c] = null; asOf[c] = last?.date ?? null;
    if (!last) { why[c] = 'no daily 2y in the feed'; continue; }
    if (newest && (Date.parse(newest) - Date.parse(last.date)) / 864e5 > staleDays) { why[c] = `stale (last ${last.date})`; continue; }
    const a1 = valueOnOrBefore(s, monthsBack(last.date, 1)), a3 = valueOnOrBefore(s, monthsBack(last.date, 3));
    if (a1) ch1[c] = r((last.value - a1.value) * 100, 1);
    if (a3) ch3[c] = r((last.value - a3.value) * 100, 1);
  }
  const rel = m => { const f = G10.filter(c => fin(m[c])); const avg = f.length ? mean(f.map(c => m[c])) : null; return Object.fromEntries(G10.map(c => [c, fin(m[c]) && fin(avg) ? r(m[c] - avg, 1) : null])); };
  const rel1 = rel(ch1), rel3 = rel(ch3), z1 = zScores(ch1), z3 = zScores(ch3);
  const z = Object.fromEntries(G10.map(c => { const v = meanOf([z1[c], z3[c]]); return [c, v == null ? null : r(v, 2)]; }));
  const detail = Object.fromEntries(G10.map(c => [c, why[c] ?? `2y ${fin(ch1[c]) ? `${ch1[c] > 0 ? '+' : ''}${ch1[c]}` : '?'} bp 1m (${fin(rel1[c]) ? `${rel1[c] > 0 ? '+' : ''}${rel1[c]}` : '?'} vs others), ${fin(ch3[c]) ? `${ch3[c] > 0 ? '+' : ''}${ch3[c]}` : '?'} bp 3m (${fin(rel3[c]) ? `${rel3[c] > 0 ? '+' : ''}${rel3[c]}` : '?'} vs others)`]));
  return { value: rel3, ch1, ch3, rel1, rel3, z, asOf, detail };
}

// ── Value ──
/** rows = /api/fair-value .rows ({ ccy, z, devPct, period }); z is the REER's own 20-year z, + = dear. The factor turns it: + = cheap. */
export function valueFactor(rows) {
  const by = Object.fromEntries((rows ?? []).filter(x => G10.includes(x?.ccy)).map(x => [x.ccy, x]));
  const z = {}, value = {}, asOf = {}, detail = {};
  for (const c of G10) {
    const x = by[c], zz = num(x?.z), dev = num(x?.devPct);
    z[c] = fin(zz) ? r(clip(-zz), 2) : null; value[c] = fin(dev) ? r(-dev, 1) : null; asOf[c] = x?.period ?? null;
    detail[c] = x ? `REER ${dev > 0 ? '+' : ''}${dev}% vs its ${x.years ?? 20}-year average (${x.label ?? ''}, ${x.period})` : 'no BIS REER';
  }
  return { value, z, asOf, detail };
}

// ── Price momentum (and the basket the risk beta uses) ──
/** bars = { 'EUR_USD': [{ date, close }] ...}. The price of each currency in USD by date (USD = 1), on the dates every leg has. */
export function ccyLevels(bars) {
  const legs = Object.fromEntries(Object.entries(USD_LEG).map(([c, [sym, inv]]) => [c, new Map(clean(bars?.[sym]).map(b => [b.date, inv ? 1 / b.value : b.value]))]));
  const have = Object.keys(legs).filter(c => legs[c].size);
  if (!have.length) return { dates: [], levels: {}, ccys: [] };
  const dates = [...legs[have[0]].keys()].filter(d => have.every(c => legs[c].has(d))).sort();
  const levels = { USD: dates.map(() => 1) };
  for (const c of have) levels[c] = dates.map(d => legs[c].get(d));
  return { dates, levels, ccys: ['USD', ...have] };
}
/** Log return of each currency against an equal-weight basket of the others, from index i0 to i1: r_c - mean(r_j, j != c). */
export function basketReturns(L, i0, i1) {
  const lr = Object.fromEntries(L.ccys.map(c => [c, Math.log(L.levels[c][i1] / L.levels[c][i0])]));
  return Object.fromEntries(L.ccys.map(c => [c, lr[c] - mean(L.ccys.filter(j => j !== c).map(j => lr[j]))]));
}
const idxOnOrBefore = (dates, iso) => { let lo = 0, hi = dates.length - 1, ans = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (dates[m] <= iso) { ans = m; lo = m + 1; } else hi = m - 1; } return ans; };
export function priceMomentum(L) {
  const W = { m1: 1, m3: 3, m12: 12 }, ret = {}, zs = {};
  const last = L.dates.length - 1, asOf = last >= 0 ? L.dates[last] : null;
  for (const [k, n] of Object.entries(W)) {
    const i0 = asOf ? idxOnOrBefore(L.dates, monthsBack(asOf, n)) : -1;
    const br = i0 >= 0 && i0 < last && L.ccys.length >= 4 ? basketReturns(L, i0, last) : {};
    ret[k] = Object.fromEntries(G10.map(c => [c, fin(br[c]) ? r(br[c] * 100, 2) : null]));
    zs[k] = zScores(ret[k]);
  }
  const z = Object.fromEntries(G10.map(c => { const v = meanOf([zs.m1[c], zs.m3[c], zs.m12[c]]); return [c, v == null ? null : r(v, 2)]; }));
  const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v.toFixed(1)}%` : '?');
  const detail = Object.fromEntries(G10.map(c => [c, `vs basket: 1m ${pc(ret.m1[c])}, 3m ${pc(ret.m3[c])}, 12m ${pc(ret.m12[c])}`]));
  return { value: ret.m3, ret, z, asOf: Object.fromEntries(G10.map(c => [c, z[c] == null ? null : asOf])), detail };
}

// ── Positioning ──
/** The COT percentile in "long the currency" terms. The cot-state rows are in instrument terms: USDJPY at the 26th percentile = specs at the
 *  26th percentile LONG USDJPY = the 74th percentile long the yen. pctToCcyTerms (js/cotState.js) turns JPY / CAD / CHF back; EUR, GBP, AUD,
 *  NZD (EURUSD etc., already long the currency) pass through. */
export function cotLongPct(cotInstruments, ccy) {
  const row = cotInstruments?.[COT_INST[ccy]]; if (!row) return null;
  return pctToCcyTerms(row.sym ?? ccy, num(row.pct));
}
/** cot = /api/cot-state ({ reportDate, instruments }); retail = { 'EUR_USD': longPct, ... } (OANDA book, % of retail accounts long the pair). */
export function positioningFactor(cot, retail = {}) {
  const pct = {}, asOf = {}, detail = {}, retailLong = {};
  for (const c of G10.filter(c => c !== 'USD')) { pct[c] = cotLongPct(cot?.instruments, c); asOf[c] = cot?.instruments?.[COT_INST[c]]?.reportDate ?? cot?.reportDate ?? null; }
  const others = G10.filter(c => c !== 'USD' && fin(pct[c]));
  pct.USD = others.length >= 5 ? r(100 - mean(others.map(c => pct[c])), 0) : null; asOf.USD = pct.USD == null ? null : cot?.reportDate ?? null;
  // retail, where the book is held: % of retail accounts long the currency (USD-base pairs turned the same way)
  for (const c of G10.filter(c => c !== 'USD')) { const [sym, inv] = USD_LEG[c], v = num(retail?.[sym]); retailLong[c] = fin(v) ? r(inv ? 100 - v : v, 1) : null; }
  const rl = G10.filter(c => c !== 'USD' && fin(retailLong[c])); retailLong.USD = rl.length >= 5 ? r(100 - mean(rl.map(c => retailLong[c])), 1) : null;
  const z = Object.fromEntries(G10.map(c => [c, fin(pct[c]) ? r(clip((pct[c] - 50) / 28.87), 2) : null]));
  for (const c of G10) detail[c] = `${fin(pct[c]) ? `specs ${ordN(Math.round(pct[c]))} percentile long ${c}${c === 'USD' ? ' (derived: 100 minus the mean of the other seven)' : ''}` : 'no COT row'}${fin(retailLong[c]) ? `; retail ${Math.round(retailLong[c])}% long${c === 'USD' ? ' (derived)' : ''}` : ''}`;
  return { value: pct, z, asOf, detail, retailLong };
}

// ── Data surprises ──
/** byCcy = /api/econ-surprise .byCcy ({ CCY: { score, lastAsOf, n } }). A score beyond +-SURPRISE_SANE is a broken series and is left out, named. */
export function surpriseFactor(byCcy) {
  const value = {}, asOf = {}, detail = {}, faulted = [];
  for (const c of G10) {
    const x = byCcy?.[c], s = num(x?.score);
    asOf[c] = x?.lastAsOf ? String(x.lastAsOf).slice(0, 10) : null;
    if (fin(s) && Math.abs(s) > SURPRISE_SANE) { value[c] = null; faulted.push(c); detail[c] = 'index unusable (a degenerate series blew up the z); left out'; continue; }
    value[c] = fin(s) ? s : null;
    detail[c] = fin(s) ? `surprise index ${s > 0 ? '+' : ''}${s} sigma (${x.nRecent ?? '?'} prints in ${x.recencyDays ?? 120}d)` : 'no surprise index';
  }
  return { value, z: zScores(value), asOf, detail, faulted };
}

// ── Risk sensitivity ──
const beta = (y, x) => { const mx = mean(x), my = mean(y); let c = 0, v = 0; for (let i = 0; i < x.length; i++) { c += (x[i] - mx) * (y[i] - my); v += (x[i] - mx) ** 2; } return v > 0 ? c / v : null; };
/** 60-day OLS beta of each currency's daily basket log return to the S&P 500's daily log return (spx = [{ date, close }]); vix (optional,
 *  [{ date, value }]) adds the beta to the daily VIX change (% per VIX point) for the tooltip. Both on the dates the FX legs and the index share. */
export function riskBeta(L, spx, vix = null, { days = 60 } = {}) {
  const sp = new Map(clean(spx).map(b => [b.date, b.value])), vx = vix ? new Map(clean(vix).map(b => [b.date, b.value])) : null;
  const idx = L.dates.map((d, i) => i).filter(i => i > 0 && sp.has(L.dates[i]) && sp.has(L.dates[i - 1]));
  const use = idx.slice(-days);
  const value = Object.fromEntries(G10.map(c => [c, null])), vixB = Object.fromEntries(G10.map(c => [c, null]));
  if (use.length >= 40 && L.ccys.length >= 4) {
    const rows = use.map(i => basketReturns(L, i - 1, i)), xs = use.map(i => Math.log(sp.get(L.dates[i]) / sp.get(L.dates[i - 1])));
    for (const c of L.ccys) value[c] = r(beta(rows.map(o => o[c]), xs), 3);
    if (vx) {
      const vu = use.map((i, k) => [i, k]).filter(([i]) => vx.has(L.dates[i]) && vx.has(L.dates[i - 1]));
      if (vu.length >= 40) { const dv = vu.map(([i]) => vx.get(L.dates[i]) - vx.get(L.dates[i - 1])); for (const c of L.ccys) { const b = beta(vu.map(([, k]) => rows[k][c] * 100), dv); vixB[c] = b == null ? null : r(b, 3); } }
    }
  }
  const asOfD = use.length ? L.dates[use.at(-1)] : null;
  const detail = Object.fromEntries(G10.map(c => [c, fin(value[c]) ? `beta ${value[c] > 0 ? '+' : ''}${value[c]} to the S&P 500 over ${use.length} days${fin(vixB[c]) ? `; ${vixB[c] > 0 ? '+' : ''}${vixB[c]}% per VIX point` : ''}` : 'too few shared days']));
  return { value, vixBeta: vixB, z: zScores(value), n: use.length, asOf: Object.fromEntries(G10.map(c => [c, fin(value[c]) ? asOfD : null])), detail };
}

// ── Terms of trade ──
/** rows = /api/tot-board .rows ({ ccy, ok, z, index, chg3m, asOf, coverage }); z is the index level's own 3-year z (+ = the commodity basket
 *  is high). Only AUD, NZD and CAD take a value; every other currency reads "not a commodity currency". */
export function totFactor(rows) {
  const only = FACTORS.find(f => f.key === 'tot').only, by = Object.fromEntries((rows ?? []).filter(x => only.includes(x?.ccy)).map(x => [x.ccy, x]));
  const z = {}, value = {}, asOf = {}, detail = {};
  for (const c of G10) {
    z[c] = value[c] = asOf[c] = null;
    if (!only.includes(c)) { detail[c] = 'not a commodity currency'; continue; }
    const x = by[c], zz = num(x?.z);
    if (!x || !x.ok || !fin(zz)) { detail[c] = x?.error ? `no terms-of-trade read (${x.error})` : 'no terms-of-trade read'; continue; }
    z[c] = r(clip(zz), 2); value[c] = num(x.index); asOf[c] = x.asOf ?? null;
    const ch = num(x.chg3m), cov = num(x.coverage);
    detail[c] = `commodity index ${fin(value[c]) ? value[c].toFixed(1) : '?'}${fin(ch) ? `, ${ch > 0 ? '+' : ''}${ch.toFixed(1)}% over 3 months` : ''}; z ${zz > 0 ? '+' : ''}${zz.toFixed(2)} vs its own ${x.zWindow ?? 756} sessions${fin(cov) ? ` (${Math.round(cov * 100)}% of the basket priced)` : ''}`;
  }
  return { value, z, asOf, detail };
}

// ── The board ──
/** Composite: equal-weight mean of the oriented z of the composite factors a currency has; null below minN. `of` counts only the composite
 *  factors that apply to the currency (terms of trade applies to AUD, NZD, CAD only: 7 for those, 6 for the rest), so n/of stays honest. */
export function composite(zByFactor, { minN = 3 } = {}) {
  const out = {};
  for (const c of G10) {
    const fs = FACTORS.filter(f => f.inComposite && appliesTo(f).includes(c));
    const parts = fs.map(f => [f, zByFactor[f.key]?.[c]]).filter(([, z]) => fin(z)).map(([f, z]) => z * f.orient);
    out[c] = { z: parts.length >= minN ? r(mean(parts), 2) : null, n: parts.length, of: fs.length };
  }
  return out;
}
/** +1 / 0 / -1 from a composite z, with DEADBAND as no lean; null without one. */
export const compositeDir = z => (fin(z) ? (Math.abs(z) < DEADBAND ? 0 : z > 0 ? 1 : -1) : null);
/** The factors against the book's bias (the same five words as js/terminal/callOfRecord.js relation). */
export function factorRelation(compZ, bookBias) {
  const e = compositeDir(compZ), b = fin(bookBias) ? Math.sign(bookBias) : null;
  if (e == null || b == null) return 'no read';
  if (b === 0) return e === 0 ? 'agrees' : 'leans';
  if (e === 0) return 'stands aside';
  return e === b ? 'agrees' : 'disagrees';
}
/** The evidence tags per column from the Evidence Book entries ([{ id, verdict, date, claim, use }]). */
export function evidenceTags(evidence) {
  const by = new Map((evidence ?? []).map(e => [e.id, e]));
  return Object.fromEntries(Object.entries(EVIDENCE_FOR).map(([k, ids]) => [k, ids.map(id => by.get(id)).filter(Boolean).map(e => ({ id: e.id, verdict: e.verdict, date: e.date, claim: e.claim, use: e.use }))]));
}
const minDate = xs => xs.filter(Boolean).sort()[0] ?? null, maxDate = xs => xs.filter(Boolean).sort().at(-1) ?? null;

/**
 * inputs = { policyRates, y2, fairValueRows, fxBars, spx, vix, cot, retail, surprise, totRows (/api/tot-board .rows) }; opts = { evidence, now (ISO, for the payload only) }.
 * Returns { ok, rows: [{ ccy, factors: { key: { z, value, asOf, detail } }, composite: { z, n, of } }], columns, composite, evidence, asOf, missing, notes }.
 */
export function buildScorecard(inputs = {}, { evidence = [], now = null } = {}) {
  const L = ccyLevels(inputs.fxBars ?? {});
  const F = {
    carry: carryFactor(inputs.policyRates),
    ratesMom: ratesMomentum(inputs.y2),
    value: valueFactor(inputs.fairValueRows),
    priceMom: priceMomentum(L),
    positioning: positioningFactor(inputs.cot, inputs.retail),
    surprise: surpriseFactor(inputs.surprise),
    risk: riskBeta(L, inputs.spx, inputs.vix),
    tot: totFactor(inputs.totRows),
  };
  const zBy = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, f.z]));
  const comp = composite(zBy), tags = evidenceTags(evidence);
  const rows = G10.map(c => ({
    ccy: c,
    factors: Object.fromEntries(FACTORS.map(f => [f.key, { z: F[f.key].z[c] ?? null, value: F[f.key].value?.[c] ?? null, asOf: F[f.key].asOf?.[c] ?? null, detail: F[f.key].detail?.[c] ?? '' }])),
    composite: comp[c],
    ...(fin(F.positioning.retailLong[c]) ? { retailLong: F.positioning.retailLong[c] } : {}),
    ...(fin(F.risk.vixBeta[c]) ? { vixBeta: F.risk.vixBeta[c] } : {}),
  }));
  const columns = FACTORS.map(f => {
    const ap = appliesTo(f), have = ap.filter(c => F[f.key].z[c] != null), dates = G10.map(c => F[f.key].asOf?.[c]);
    return { key: f.key, label: f.label, zVs: f.zVs, def: f.def, inComposite: f.inComposite, orient: f.orient, appliesTo: ap, coverage: have.length, of: ap.length, missing: ap.filter(c => !have.includes(c)), asOfFrom: minDate(dates), asOfTo: maxDate(dates), evidence: tags[f.key] };
  });
  const notes = [];
  if (F.surprise.faulted.length) notes.push(`Data surprise: ${F.surprise.faulted.join(', ')} left out (their index reads beyond +-${SURPRISE_SANE} sigma, a broken series, not a reading).`);
  const yMiss = columns.find(c => c.key === 'ratesMom').missing; if (yMiss.length) notes.push(`Rates momentum is blank for ${yMiss.map(c => { const s = /stale \(last (\d{4}-\d{2}-\d{2})\)/.exec(F.ratesMom.detail?.[c] ?? ''); return s ? `${c} (its 2-year stops at ${s[1]})` : `${c} (no 2-year series held)`; }).join(', ')}.`);
  // The composite is the registered desk-anchor arm (forge/DESK_ANCHOR_COMPOSITE_PREREG.md), so its members are not changed here; what the
  // evidence says about each member is stated with it, from the Evidence Book tags (validation 2026-12-12: it ranked on factors whose own evidence says not to).
  const compositeCaveats = columns.filter(c => c.inComposite).map(c => {
    const vs = (c.evidence ?? []).map(e => e.verdict);
    const why = !vs.length ? 'untested' : vs.includes('null') ? `tested: null (${c.evidence.filter(e => e.verdict === 'null').map(e => e.id).join(', ')})` : null;
    return why ? { key: c.key, label: c.label, why: c.orient < 0 ? `${why}; enters contrarian, a sign no test supports` : why } : null;
  }).filter(Boolean);
  if (compositeCaveats.length) notes.push(`Composite: ${compositeCaveats.map(x => `${x.label} is ${x.why}`).join('; ')}. The composite is kept as registered (desk-anchor prereg); it is a description, not a ranking signal.`);
  // a currency whose composite rests on fewer factors than the others is marked, not ranked beside full ones silently
  for (const c of G10) if (comp[c] && comp[c].z != null && comp[c].n < comp[c].of) comp[c].partial = true;
  return {
    ok: columns.some(c => c.coverage >= 4), at: now, g10: G10, columns, rows,
    composite: Object.fromEntries(G10.map(c => [c, comp[c]])),
    compositeEvidence: tags.composite, compositeCaveats,
    deadband: DEADBAND, zClip: Z_CLIP,
    asOf: Object.fromEntries(FACTORS.map(f => [f.key, Object.fromEntries(G10.map(c => [c, F[f.key].asOf?.[c] ?? null]))])),
    carryG10Avg: F.carry.g10Avg, riskDays: F.risk.n,
    notes,
    label: 'Factor z-scores, descriptive only: + reads in favour of the currency in the factor\'s usual sense (positioning: + = specs long, counted contrarian in the composite; risk beta: + = risk-on, not in the composite; terms of trade: AUD, NZD and CAD only). No factor is claimed to predict; each column carries the Evidence Book verdict on it.',
  };
}
