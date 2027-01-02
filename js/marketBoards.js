/**
 * The world-impact boards (plans/DESK_ANALYST_PIPELINE.md §9ag): the global yield board, the credit board, the
 * liquidity board, the cross-currency basis, the term premium and the World stress strip. Each is built from series
 * the server fetches ([{ date, value }] ascending) and goes two ways: the Desk Terminal and the Desk Pack.
 *
 * Pure. Tested in js/marketBoards.test.mjs.
 */
import { netLiquidityBn } from './netLiquidity.js';
import { creditWords } from './creditWords.js';
// "20d" for a yield = 20 trading sessions (prints) to the last print, the core rates read's d20 and the one definition the rates board, the curve card and
// /api/rates use since 2026-12-29 (ratesBoardCore changeObs); a series that does not print daily falls back to 28 calendar days there.
import { changeBpSess, changeFromSess, changeObs } from './terminal/ratesBoardCore.js';
const r1 = x => (Number.isFinite(x) ? +x.toFixed(1) : null), r2 = x => (Number.isFinite(x) ? +x.toFixed(2) : null);
const last = s => (s?.length ? s.at(-1) : null);
/** The value n observations before the last (or null). */
const ago = (s, n) => (s?.length > n ? s.at(-1 - n).value : null);
/** Value on or before a date. */
export const asOf = (s, date) => { let v = null; for (const p of s ?? []) { if (p.date <= date) v = p.value; else break; } return v; };
/** Where the last value sits in the last `n` observations (0-100). */
export const pctile = (s, n = 252) => { const w = (s ?? []).slice(-n).map(p => p.value), v = w.at(-1); if (w.length < 20) return null; return Math.round((w.filter(x => x <= v).length / w.length) * 100); };
const z = (s, n = 252) => { const w = (s ?? []).slice(-n).map(p => p.value); if (w.length < 20) return null; const m = w.reduce((a, b) => a + b, 0) / w.length, sd = Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / (w.length - 1)); return sd > 0 ? r2((w.at(-1) - m) / sd) : null; };
const spark = (s, n = 60) => (s ?? []).slice(-n).map(p => p.value);

// ── 1. The global yield board ────────────────────────────────────────────────────────────────────────────────────
export const YIELD_COUNTRIES = [
  { ccy: 'USD', name: 'United States', short: 'US', y2: 'Treasury 2Y', y10: 'Treasury 10Y' },
  { ccy: 'EUR', name: 'Germany', short: 'DE', y2: 'Euro AAA 2Y', y10: 'Bund 10Y', note: 'the 2y is the core 2y store\'s euro-area AAA curve (ECB), the 10y the Bund (Bundesbank)' },
  { ccy: 'GBP', name: 'United Kingdom', short: 'UK', y2: 'Gilt 2Y', y10: 'Gilt 10Y', note: 'the 2y is the core 2y store\'s BoE fitted nominal curve at 2 years (until 2026-12-03 this board showed the 5-year par yield)' },
  { ccy: 'JPY', name: 'Japan', short: 'JP', y2: 'JGB 2Y', y10: 'JGB 10Y' },
  { ccy: 'CAD', name: 'Canada', short: 'CA', y2: 'Canada 2Y', y10: 'Canada 10Y' },
  { ccy: 'AUD', name: 'Australia', short: 'AU', y2: 'ACGB 2Y', y10: 'ACGB 10Y' },
];
/** Correlation of daily changes of two date-keyed series over their last `n` common dates. */
export function changeCorr(a, b, n = 60) {
  const mb = new Map((b ?? []).map(p => [p.date, p.value])), common = (a ?? []).filter(p => mb.has(p.date));
  const da = [], db = []; for (let i = 1; i < common.length; i++) { da.push(common[i].value - common[i - 1].value); db.push(mb.get(common[i].date) - mb.get(common[i - 1].date)); }
  const x = da.slice(-n), y = db.slice(-n); if (x.length < 20) return null;
  const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length;
  let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; }
  return sx > 0 && sy > 0 ? r2(sxy / Math.sqrt(sx * sy)) : null;
}
/**
 * series: { USD: { y2, y10 }, EUR: {...}, ... } each [{date, value}] in %; fx: { EUR: [{date, value}] } the currency's
 * value in dollars (EURUSD, 1/USDJPY ...) so up = the currency stronger. Per country: the 2y and 10y, the slope, the
 * 20-day changes in bp, the 2y gap to the US and its 20-day change, the currency's 20-day move, and how the 2y gap and
 * the currency have moved together over 60 days (correlation of daily changes).
 */
/**
 * The direction words, computed so no reader has to infer them (validation 2026-12-12: with the 2y +32bp and the 10y +4bp
 * over 20 days the desk wrote 'steepening', and with every gap moving in the dollar's favour it wrote 'every non-US 2y
 * gap narrowed'). chgSlope20d = the 2s10s slope on the shared latest date minus the slope 20 observations of the 2y
 * earlier (bp); curve20d names it. gapMove20d words gapChg20d by who it favours, never 'narrowed' or 'widened' (a gap
 * near zero can cross it, and 'narrow' reads as the opposite of the sign for a negative gap).
 */
function curveWords(ccy, s, both, gap) {
  const out = {};
  const y2 = s.y2 ?? [], i0 = both ? y2.findLastIndex(p => p.date <= both) : -1;
  if (i0 >= 20) {
    const d0 = y2[i0].date, d20 = y2[i0 - 20].date, a = asOf(s.y10, d0), b = asOf(s.y10, d20);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const chg = r1(((a - y2[i0].value) - (b - y2[i0 - 20].value)) * 100);
      out.chgSlope20d = chg;
      out.curve20d = Math.abs(chg) < 2 ? `2s10s little changed (${chg >= 0 ? '+' : ''}${chg}bp) from ${d20} to ${d0}` : `2s10s ${chg > 0 ? 'steepened' : 'flattened'} ${Math.abs(chg)}bp from ${d20} to ${d0}`;
    }
  }
  if (gap?.length > 20) {
    const g = r1((gap.at(-1).value - gap.at(-21).value) * 100);
    out.gapMove20d = Math.abs(g) < 1 ? `2y gap to the US little changed over 20 days (${g}bp)` : `2y gap to the US moved ${Math.abs(g)}bp in ${g < 0 ? 'USD' : ccy}'s favour over 20 days (${ccy} 2y ${g < 0 ? 'fell' : 'rose'} relative to the US 2y; gapChg20d ${g > 0 ? '+' : ''}${g})`;
  }
  return out;
}
/** A currency's change in percent between two dates (the last close on or before each, no more than five days old), so a move can be set beside a gap over the gap's OWN days. null when not held. */
export function fxOver(series, from, to) {
  if (!series?.length || !/^\d{4}-\d{2}-\d{2}$/.test(String(from)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(to)) || from >= to) return null;
  const at = d => { const p = series.filter(x => x.date <= d).at(-1); return p && Date.parse(d) - Date.parse(p.date) <= 5 * 864e5 ? p.value : null; }, a = at(from), b = at(to);
  return a && b ? r2((b / a - 1) * 100) : null;
}
export function yieldBoard(series, fx = {}) {
  const us2 = series.USD?.y2 ?? [];
  const rows = YIELD_COUNTRIES.map(c => {
    const s = series[c.ccy] ?? {}, y2 = last(s.y2), y10 = last(s.y10);
    const gap = c.ccy === 'USD' ? null : (s.y2 ?? []).map(p => ({ date: p.date, value: p.value - (asOf(us2, p.date) ?? NaN) })).filter(p => Number.isFinite(p.value));
    // the 10y gap on each issuer's own dates (2026-12-25: Australia's 16 Dec print was set against the 22 Dec Treasury, -35bp where the same day gives about -23)
    // ... and only on days BOTH sides published (2026-12-29: a 29 Dec Bund stood against a 28 Dec Treasury), the 2-year gap's own rule (js/core/ratesRead.js gapSeries)
    const us10 = new Map((series.USD?.y10 ?? []).map(p => [p.date, p.value]));
    const gap10 = c.ccy === 'USD' ? null : (s.y10 ?? []).filter(p => us10.has(p.date)).map(p => ({ date: p.date, value: p.value - us10.get(p.date), own: p.value, us: us10.get(p.date) }));
    const f = fx[c.ccy] ?? [];
    // Slope on the latest date both legs have (2026-12-11: the US 2y came from an 8 Dec store and the 10y from 9 Dec,
    // so the board showed 9bp when FRED gave 18bp on 8 Dec and 14bp on 9 Dec).
    const both = [y2?.date, y10?.date].filter(Boolean).sort()[0] ?? null;
    const s2 = both ? asOf(s.y2, both) : null, s10 = both ? asOf(s.y10, both) : null;
    return { ...c, y2: y2?.value ?? null, y10: y10?.value ?? null, y10AsOf: y10?.date ?? null, asOf: both,
      slope: y2 && y10 && Number.isFinite(s2) && Number.isFinite(s10) ? r1((s10 - s2) * 100) : null,
      // 20d = 20 sessions to the last print, the site's one rule (2026-12-29). It was 28 calendar days from 2026-12-12 and 20 prints of an unaligned store before that.
      chg2y20d: r1(changeBpSess(s.y2, 20)), chg10y20d: r1(changeBpSess(s.y10, 20)), chg2y20dFrom: changeFromSess(s.y2, 20), chg10y20dFrom: changeFromSess(s.y10, 20),
      gapToUs: gap?.length ? r1(gap.at(-1).value * 100) : null, gapChg20d: gap?.length > 20 ? r1((gap.at(-1).value - gap.at(-21).value) * 100) : null,
      ...(gap10?.length ? { gap10ToUs: r1(gap10.at(-1).value * 100), gap10Chg20d: r1(changeBpSess(gap10, 20)), gap10AsOf: gap10.at(-1).date, gap10Own: gap10.at(-1).own, gap10Us: gap10.at(-1).us,
        // the two halves of the 20-day move, on the gap's own dates, so a reader can add it up
        ...(changeObs(gap10, 20) ? { gap10Own20d: r1((gap10.at(-1).own - gap10.at(-21).own) * 100), gap10Us20d: r1((gap10.at(-1).us - gap10.at(-21).us) * 100), gap10From20d: gap10.at(-21).date } : {}) } : {}),
      ...curveWords(c.ccy, s, both, gap),
      fxChg20d: f.length > 20 ? r2((f.at(-1).value / f.at(-21).value - 1) * 100) : null, gapFxCorr: gap ? changeCorr(gap, f) : null,
      spark2y: spark(s.y2), sparkGap: gap ? spark(gap) : [] };
  });
  return { rows, label: 'government yields, daily from each issuer; gap = 2y minus the US 2y (bp): a fall in gapChg20d is a move in the dollar\'s favour; chgSlope20d < 0 = the curve flattened; currency move vs the dollar' };
}

// ── 2. The credit board ──────────────────────────────────────────────────────────────────────────────────────────
export const CREDIT_SERIES = [
  { id: 'BAMLC0A0CM', label: 'US investment grade', group: 'US' }, { id: 'BAMLC0A4CBBB', label: 'US BBB', group: 'US' },
  { id: 'BAMLH0A0HYM2', label: 'US high yield', group: 'US' }, { id: 'BAMLH0A3HYC', label: 'US CCC', group: 'US' },
  { id: 'BAMLHE00EHYIOAS', label: 'Euro high yield', group: 'Europe' }, { id: 'BAMLEMCBPIOAS', label: 'EM corporate', group: 'EM' },
];
/** series: { FREDID: [{date, value}] } option-adjusted spreads in %. Spreads reported in bp. */
// The window pctile(s, n) actually used: FRED now serves the ICE BofA series only from 2023-12-12, so "5y" (1260 prints) is ~3 years. Measured, not assumed.
export function windowOf(s, n) {
  const w = (s ?? []).slice(-n); if (w.length < 2) return { n: w.length, from: w[0]?.date ?? null, years: null, full: false };
  return { n: w.length, from: w[0].date, years: Math.round((Date.parse(w.at(-1).date) - Date.parse(w[0].date)) / (365.25 * 864e5) * 10) / 10, full: w.length >= n };
}
// "stress" needs an absolute floor as well as a high 1-year percentile (validation 2026-12-12: HY 376bp after a calm year read "stress" on percentile alone,
// beside today.html calling the same spread contained). Floor = the HY level creditCore's gate treats as stressed (js/creditCore.js stressBps 450).
export const CREDIT_STRESS_FLOOR_BP = 450;
/** 1st, 2nd, 3rd, 93rd, 11th ... (a percentile on screen read "93th"). */
export const ordinal = n => { const v = Math.round(Number(n)), t = v % 100; return `${v}${t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][v % 10] ?? 'th'}`; };
/** The past year's highest and lowest close with their dates, in bp (252 prints). {} without two prints. */
const extremes = s => { const w = (s ?? []).slice(-252).filter(p => Number.isFinite(p?.value)); if (w.length < 2) return {}; const at = f => { const p = w.reduce((a, b) => (f(b.value, a.value) ? b : a)); return { bp: Math.round(p.value * 100), date: p.date }; }; return { hi1y: at((b, a) => b >= a), lo1y: at((b, a) => b <= a) }; };
export function creditBoard(series) {
  const rows = CREDIT_SERIES.map(c => { const s = series[c.id] ?? [], l = last(s);
    return { ...c, oas: l ? Math.round(l.value * 100) : null, asOf: l?.date ?? null, chg20d: l && ago(s, 20) != null ? Math.round((l.value - ago(s, 20)) * 100) : null,
      ...extremes(s), pctile1y: pctile(s), pctile5y: pctile(s, 1260), pctile5yWindow: windowOf(s, 1260), z1y: z(s), spark: spark(s, 120) }; });
  const hy = rows.find(r => r.id === 'BAMLH0A0HYM2');
  const fast = hy?.chg20d >= 75, highPct = hy?.pctile1y >= 90, aboveFloor = hy?.oas >= CREDIT_STRESS_FLOOR_BP;
  // a top-decile year below the floor is 'widening' (the watch level), not 'stress'; the thresholds themselves are unchanged
  const state = !hy?.oas ? null : fast || (highPct && aboveFloor) ? 'stress' : highPct || hy.chg20d >= 30 || hy.pctile1y >= 75 ? 'widening' : hy.pctile1y <= 15 ? 'tight' : 'normal';
  // WHAT TRIPPED IT, and a name that says so (2026-12-22): the key 'widening' covers two different things, a spread that is RISING (20-day change of 30bp
  // or more) and a spread that is HIGH against its year (75th percentile or above) while it may be falling. The second was shown as "widening" beside a
  // 20-day change that was tightening. The key is unchanged (readers switch on it); stateName names the level case by level, and stateWhy always carries
  // the number that set the state.
  const byMove = hy?.chg20d >= 30, sg20 = v => `${v >= 0 ? '+' : ''}${v}bp`;
  const ord = n => ordinal(n);
  const stateName = state === 'widening' ? (byMove ? 'widening' : 'wide vs 1 year') : state === 'tight' ? 'tight vs 1 year' : state;
  const stateWhy = !hy?.oas ? null : fast ? `HY +${hy.chg20d}bp in 20 days (75bp or more)` : highPct ? `HY at the ${ord(hy.pctile1y)} percentile of the past year, ${aboveFloor ? 'at or above' : `below the ${CREDIT_STRESS_FLOOR_BP}bp floor, so not called stress`} (${hy.oas}bp)`
    : state === 'widening' && byMove ? `HY ${sg20(hy.chg20d)} in 20 days (30bp or more)`
    : state === 'widening' ? `HY at the ${ord(hy.pctile1y)} percentile of the past year (${hy.oas}bp; 75th or above), while the 20-day change is ${hy.chg20d != null ? sg20(hy.chg20d) : 'n/a'}`
    : state === 'tight' ? `HY at the ${ord(hy.pctile1y)} percentile of the past year (${hy.oas}bp; 15th or below)` : null;
  const yrs = hy?.pctile5yWindow?.years;
  return { rows, state, stateName, stateWhy, stressFloorBp: CREDIT_STRESS_FLOOR_BP, stateBasis: `stress = HY up 75bp or more in 20 days, or HY in the top decile of its past year AND at or above ${CREDIT_STRESS_FLOOR_BP}bp; watch (amber) = up 30bp in 20 days, or above the 75th percentile of the past year, whichever way it is moving`,
    label: `ICE BofA option-adjusted spreads via FRED; bp; 1y percentile = where today sits in the last year; long percentile (pctile5y) = over the history FRED serves, which is ${yrs != null ? `${yrs} years (from ${hy.pctile5yWindow.from})` : 'shorter than 5 years'}, not 5 years` };
}

// ── 3. The liquidity board ───────────────────────────────────────────────────────────────────────────────────────
/**
 * Fed net liquidity = the Fed's balance sheet (WALCL, $m weekly) minus the Treasury General Account (WTREGEN, $m
 * weekly) minus reverse repo (RRPONTSYD, $bn daily); reserves (WRESBAL, $m weekly) beside it. Reported in $bn.
 */
export function liquidityBoard({ WALCL = [], WTREGEN = [], RRPONTSYD = [], WRESBAL = [] } = {}) {
  // net liquidity through the one definition (js/netLiquidity.js netLiquidityBn: WALCL $M, WTREGEN $M, RRP $bn), 2026-12-12; was a hand copy
  const net = WALCL.map(p => { const tga = asOf(WTREGEN, p.date), rrp = asOf(RRPONTSYD, p.date); return tga != null && rrp != null ? { date: p.date, value: netLiquidityBn(p.value, tga, rrp) } : null; }).filter(Boolean);
  const chg = (s, n) => (s.length > n ? r1(s.at(-1).value - s.at(-1 - n).value) : null);
  // a daily series counts its four weeks in days (28), as Dollar plumbing does: 20 prints across Thanksgiving gave +0.5 there and +0.6 here (2026-12-29)
  const chgDays = (s, d) => { const l = last(s), a = l && asOf(s, new Date(Date.parse(`${l.date}T00:00:00Z`) - d * 864e5).toISOString().slice(0, 10)); return l && a != null ? r1(l.value - a) : null; };
  // ONE ROUNDING FOR A SMALL BALANCE (2026-12-29): the reverse repo balance read "$0.8bn", "0.9 $bn" and "1" on one page, the same 0.85 rounded three ways.
  // A $bn figure under 10 keeps two decimals here and wherever it is printed (js/fundingRead.js bnTxt, the Fed liquidity and Dollar plumbing tables).
  const small = v => (Math.abs(v) < 10 ? Math.round(v * 100) / 100 : r1(v));
  const item = (label, s, scale = 1, weeks = true) => { const v = s.map(p => ({ date: p.date, value: p.value * scale })), l = last(v); return { label, value: l ? small(l.value) : null, asOf: l?.date ?? null, chg4w: weeks ? chg(v, 4) : chgDays(v, 28), chg13w: weeks ? chg(v, 13) : chgDays(v, 91), pctile: pctile(v, weeks ? 260 : 1260), spark: spark(v, weeks ? 52 : 120) }; };
  const items = [item('Net liquidity', net), item('Fed balance sheet', WALCL, 1 / 1000), item('Treasury cash (TGA, H.4.1 week average)', WTREGEN, 1 / 1000), item('Reverse repo', RRPONTSYD, 1, false), item('Bank reserves', WRESBAL, 1 / 1000)];
  // the sum behind net liquidity, each part on net's own day: the table's reverse repo row is a day newer, and on 31 Dec 2026 its year-end $22bn made the printed rows add up to 5,830, not 5,851
  const nd = items[0].asOf; if (nd) { const a = asOf(WALCL, nd), g = asOf(WTREGEN, nd), r = asOf(RRPONTSYD, nd); if ([a, g, r].every(Number.isFinite)) items[0].parts = { date: nd, assets: r1(a / 1000), tga: r1(g / 1000), rrp: small(r) }; }
  const n = items[0], state = n.chg4w == null ? null : n.chg4w <= -150 ? 'draining' : n.chg4w >= 150 ? 'adding' : 'steady';
  return { items, state, label: '$bn; net liquidity = Fed assets (Wednesday level) - TGA (H.4.1 week average, WTREGEN) - reverse repo (weekly); percentile = last 5 years' };
}

// ── 4. Cross-currency basis ──────────────────────────────────────────────────────────────────────────────────────
/**
 * Covered-interest-parity basis in bp, exactly as scripts/xccy-basis/build.py: F and S in USD per unit of the foreign
 * currency, t = days from spot value to delivery, ru and rf overnight rates in %, fxBasis 360 (EUR, JPY, CHF) or 365
 * (GBP). Negative = dollars are expensive offshore.
 */
export const xccyBasis = (F, S, t, ru, rf, fxBasis = 360) => ((S * (1 + (ru / 100) * t / 360) / F - 1) * fxBasis / t * 100 - rf) * 100;
export const XCCY = { EUR: { root: '6E', fxBasis: 360, rate: '€STR' }, GBP: { root: '6B', fxBasis: 365, rate: 'SONIA' }, JPY: { root: '6J', fxBasis: 360, rate: 'TONA' }, CHF: { root: '6S', fxBasis: 360, rate: 'SARON (policy rate proxy)' } };
/** The live board from the laptop's pull: { asOf, legs: { EUR: { F, S, t, contract } } } and overnight rates { USD, EUR, GBP, JPY, CHF } (%). */
/**
 * An overnight rate (SOFR, ESTR, SONIA) brought up to today's policy setting. The published fixing runs a day or two behind (on the morning
 * after the 9 Dec 2026 hike the latest SOFR was still the pre-hike 3.91), and the basis holds it flat for ~92 days, so a policy move after the
 * fixing's date is added to it: value = fixing + (policy now - policy on the fixing's date). on, policy: [{ date, value }] ascending.
 * Returns { value, date, adjBp } or null.
 */
export function overnightToPolicy(on, policy) {
  const o = last(on); if (!o || !Number.isFinite(o.value)) return null;
  const p1 = last(policy), p0 = asOf(policy, o.date);
  if (!p1 || p0 == null || p1.date <= o.date || !Number.isFinite(p1.value) || Math.abs(p1.value - p0) < 1e-9) return { value: o.value, date: o.date, adjBp: 0 };
  return { value: +(o.value + p1.value - p0).toFixed(4), date: o.date, adjBp: Math.round((p1.value - p0) * 100), policyDate: p1.date };
}

/** What the number is (review 2026-12-25): both overnight rates are held flat to delivery, so any policy move the market already expects sits inside it, next to the
 *  true basis. The words say that; the state ids and their lines (-30, -60) are unchanged, because the stress strip and the plumbing read key on them. */
export const BASIS_NAME = 'Dollar basis plus expected rate moves';
export const BASIS_NOTE = 'It includes the rate moves the market expects before delivery, so it is not a clean price of dollar funding: an expected Fed hike makes it more negative with no shortage of dollars.';
export const basisSays = s => ({ 'dollars dear': 'beyond -30bp', 'dollar squeeze': 'beyond -60bp', normal: 'above -30bp' }[s] ?? s ?? null);
export function basisBoard(pull, rates, history = {}) {
  const rows = Object.entries(XCCY).map(([ccy, c]) => {
    const l = pull?.legs?.[ccy], ru = rates?.USD, rf = rates?.[ccy];
    const b = l && [l.F, l.S, l.t, ru, rf].every(Number.isFinite) && l.t >= 10 ? r1(xccyBasis(l.F, l.S, l.t, ru, rf, c.fxBasis)) : null;
    // the pull's own day may already be stored: the history is every OTHER day, so today is drawn once and 'five readings back' never counts today
    const day = String(pull?.asOf ?? '').slice(0, 10), h = (history[ccy] ?? []).filter(p => !day || p.date !== day), l5 = h.slice(-5).map(p => p.value).filter(Number.isFinite).sort((a, b) => a - b);
    return { ccy, ...c, basis: b, contract: l?.contract ?? null, t: l?.t ?? null, chg5d: b != null && h.length >= 5 ? r1(b - h.at(-5).value) : null, vsMed5: b != null && l5.length === 5 ? r1(b - l5[2]) : null, spark: [...h.map(p => p.value).slice(-59), ...(b != null ? [b] : [])] };
  });
  const jpy = rows.find(r => r.ccy === 'JPY')?.basis, eur = rows.find(r => r.ccy === 'EUR')?.basis;
  const worst = Math.min(...rows.map(r => r.basis).filter(Number.isFinite));
  const state = !Number.isFinite(worst) ? null : worst <= -60 ? 'dollar squeeze' : worst <= -30 ? 'dollars dear' : 'normal';
  // the state is set by the MOST NEGATIVE of the four, which may be GBP or CHF: it is named, so a reader of the state always sees the number behind it
  const worstCcy = Number.isFinite(worst) ? rows.find(r => r.basis === worst)?.ccy ?? null : null;
  return { asOf: pull?.asOf ?? null, rows, state, eur, jpy, worst: Number.isFinite(worst) ? worst : null, worstCcy, stateWhy: Number.isFinite(worst) ? `the most negative basis is ${worstCcy} ${worst}bp (amber at -30bp or below, red at -60bp or below). ${BASIS_NOTE}` : null, name: BASIS_NAME, stateSays: basisSays(state), note: BASIS_NOTE, label: 'bp; the front CME FX future with at least 25 days to delivery against spot, both overnight rates held flat; negative = dollars dearer through the forward, or a fall in the rate gap already expected' };
}

// ── 5. Term premium ──────────────────────────────────────────────────────────────────────────────────────────────
/** Kim-Wright 10-year term premium (FRED THREEFYTP10, %, daily) beside the 10y yield: how much of the 10y is term premium. */
export function termPremium(tp = [], y10 = []) {
  const l = last(tp), y = asOf(y10, l?.date ?? '');
  return l ? { value: r2(l.value), asOf: l.date, chg20d: ago(tp, 20) != null ? Math.round((l.value - ago(tp, 20)) * 100) : null, chg60d: ago(tp, 60) != null ? Math.round((l.value - ago(tp, 60)) * 100) : null,
    pctile5y: pctile(tp, 1260), y10: y, expectations: y != null ? r2(y - l.value) : null, spark: spark(tp, 120),
    label: 'Kim-Wright 10-year term premium (Fed Board, via FRED): the extra yield for holding a 10-year bond rather than rolling short bills; the rest of the 10y is the expected path of short rates' } : null;
}

// ── 6. The World stress strip ────────────────────────────────────────────────────────────────────────────────────
const LV = { ok: 0, watch: 1, stress: 2 };
/**
 * One line, every input green / amber / red, and an overall reading. inputs: { risk, credit, funding, em, liquidity,
 * basis, cycle, termPremium } each already-built board (or null when unavailable).
 */
export function worldStress(i = {}) {
  const tiles = [];
  // asOf (2026-12-29): the date of the print behind the tile, where the board carries one. The strip read as current with a 24 Dec credit print on it.
  const add = (id, label, level, detail, asOf = null) => { if (level) tiles.push({ id, label, level, detail, ...(asOf ? { asOf: String(asOf).slice(0, 10) } : {}) }); };
  if (i.risk?.level) add('risk', 'Risk flags', i.risk.level === 'RISK_OFF' ? 'stress' : i.risk.level === 'CAUTION' ? 'watch' : 'ok', `${i.risk.active ?? 0} of ${i.risk.available ?? 0} market flags on${(i.risk.flags?.length ?? 0) > (i.risk.available ?? 0) ? `, ${i.risk.flags.length - i.risk.available} more not counted` : ''}`);
  // every tile prints the number that set its colour (2026-12-22): credit went amber on a 1-year percentile while its text showed only a 20-day change
  // that was tightening; the basis went amber on a currency its text did not show
  if (i.credit?.state) { const lvl = i.credit.state === 'stress' ? 'stress' : i.credit.state === 'widening' ? 'watch' : 'ok';
    add('credit', 'Credit', lvl, (() => { const h = i.credit.rows.find(r => r.id === 'BAMLH0A0HYM2'); if (!h) return '';
      const base = `HY ${h.oas}bp (${h.chg20d >= 0 ? '+' : ''}${h.chg20d} in 20d)`, pc = h.pctile1y != null ? `${ordinal(h.pctile1y)} percentile of 1 year` : null;
      // level and direction in one phrase, the same one the Credit section prints (js/creditWords.js, 2026-12-29)
      const w = creditWords(i.credit); if (w && lvl === 'watch') return `${w.word}: HY ${h.oas}bp, ${pc} (${h.chg20d >= 0 ? '+' : ''}${h.chg20d} in 20d)`;
      const easing = h.chg20d < 0 ? `, ${Math.abs(h.chg20d)}bp tighter` : `, ${h.chg20d >= 0 ? '+' : ''}${h.chg20d}`;
      const byLevel = lvl !== 'ok' && !(h.chg20d >= (lvl === 'stress' ? 75 : 30));   // the colour came from the level against the year, not from the 20-day move
      return byLevel && pc ? `${i.credit.stateName ?? i.credit.state}: HY ${h.oas}bp at the ${pc}${easing} in 20d` : lvl !== 'ok' ? `${i.credit.stateName ?? i.credit.state}: ${base}` : base; })(), i.credit.rows.find(r => r.id === 'BAMLH0A0HYM2')?.asOf); }
  // 2027-01-02: the tile counted the table's stress flags only and said "plumbing quiet" beside $20bn drawn from the Fed's standing repo. It now reads the Credit page's own read
  // (funding.plumbing, js/fundingRead.js buildPlumbingRead): overnight cash tight or the tap in use is amber at least, and the two figures are printed.
  if (i.funding?.items) { const fl = i.funding.flags?.length ?? 0, st = id => (i.funding.plumbing?.steps ?? []).find(s => s.id === id) ?? null, thr = st('through'), tap = st('tap'), fig = (s, re) => re.exec(String(s?.text ?? ''))?.[1] ?? null;
    const gap = fig(thr, /: ([+\-\u2212]?\d+(?:\.\d+)?bp) on /), drawn = fig(tap, /^Standing Repo Facility: (\$[\d.,]+(?:bn|m|tn)?) on /), used = /^used/.test(tap?.state ?? '') && parseFloat(String(drawn ?? '').replace(/[$,]/g, '')) >= 1 && !/m$/.test(drawn), tight = thr?.state === 'tight';
    const say = [thr?.state ? `overnight cash ${thr.stateSays ?? thr.state}${gap ? ` (${gap} over the Fed's own rate)` : ''}` : '', used ? `${drawn} drawn from the Fed's standing repo${/\((year-end|quarter-end|month-end)\)/.exec(tap.text)?.[1] ? `, ${/\((year-end|quarter-end|month-end)\)/.exec(tap.text)[1]}` : ''}` : ''].filter(Boolean).join('; ');
    const flags = fl ? `${fl} funding warning${fl > 1 ? 's' : ''}: ${i.funding.flags.map(id => { const x = i.funding.items.find(y => y.id === id), fg = String(x?.text ?? '').split(' (')[0], pc = /\d+(?:st|nd|rd|th) pct(?: since \d{4})?/.exec(x?.text ?? '')?.[0];
      return `${x?.label ?? String(id)}${/\d/.test(fg) && fg.length < 20 ? ` ${fg}${pc ? ` (${pc})` : ''}` : ''}`; }).join('; ')}` : '';
    add('funding', 'Dollar funding', fl >= 2 ? 'stress' : fl === 1 || tight || used ? 'watch' : 'ok', [flags, say].filter(Boolean).join('; ') || 'no funding flag is on',
      // the date of the oldest figure behind the colour
      [...(i.funding.flags ?? []).map(id => i.funding.items.find(y => y.id === id)?.stat?.date), ...(say && !fl ? [thr?.asOf, used ? tap.asOf : null] : [])].filter(Boolean).sort()[0]); }
  if (i.basis?.state) { const lvl = i.basis.state === 'dollar squeeze' ? 'stress' : i.basis.state === 'dollars dear' ? 'watch' : 'ok', b = i.basis;
    const shown = [b.eur != null ? `EUR ${b.eur}bp` : '', b.jpy != null ? `JPY ${b.jpy}bp` : ''].filter(Boolean);
    // the state comes from the most negative of EUR, GBP, JPY and CHF: when that is not one of the two printed, print it and say it set the colour
    const wc = b.worstCcy ?? (Array.isArray(b.rows) ? [...b.rows].filter(r => Number.isFinite(r.basis)).sort((x, y) => x.basis - y.basis)[0]?.ccy : null), wv = b.worst ?? b.rows?.find(r => r.ccy === wc)?.basis;
    // 2026-12-30: "beyond -30bp: EUR -3bp, JPY -7bp, CHF -37.5bp" read as if all three were beyond it. The one that is comes first, with the line it passed; the others follow
    const lead = lvl !== 'ok' && wc && Number.isFinite(wv) ? `${wc} ${wv}bp, ${basisSays(b.state)} (sets the colour)` : '', rest = lead ? shown.filter(x => !x.startsWith(wc)) : wc && Number.isFinite(wv) && !shown.some(x => x.startsWith(wc)) ? [...shown, `${wc} ${wv}bp`] : shown;
    add('basis', BASIS_NAME, lvl, lead ? [lead, rest.join(', ')].filter(Boolean).join('; ') : `${lvl !== 'ok' ? `${basisSays(b.state)}: ` : ''}${rest.join(', ')}`, b.asOf); }
  if (i.em?.stress) add('em', 'EM carry', i.em.stress.level === 'stress' ? 'stress' : i.em.stress.level === 'watch' ? 'watch' : 'ok', `z ${i.em.stress.z}`);
  if (i.liquidity?.state) add('liquidity', 'Fed liquidity', i.liquidity.state === 'draining' ? 'watch' : 'ok', i.liquidity.items?.[0]?.chg4w != null ? `net ${i.liquidity.items[0].chg4w >= 0 ? '+' : ''}${i.liquidity.items[0].chg4w}bn in 4w` : '', i.liquidity.items?.[0]?.asOf);
  if (i.termPremium?.chg20d != null) add('tp', 'Term premium', i.termPremium.chg20d >= 25 ? 'watch' : 'ok', `${i.termPremium.value}% (${i.termPremium.chg20d >= 0 ? '+' : ''}${i.termPremium.chg20d}bp in 20d)`, i.termPremium.asOf);
  if (i.cycle?.summary) { const s = i.cycle.summary, h = s.banks ? s.hiking / s.banks : 0; const asOf = i.cycle.asOfDay ?? i.cycle.asOf; add('cycle', 'Global rate cycle', h >= 0.4 ? 'watch' : 'ok', `${s.hiking} hiking, ${s.cutting} cutting of ${s.banks}${asOf ? ` (BIS, as of ${asOf}; decisions since then not in it)` : ''}`); }
  const score = tiles.reduce((a, t) => a + LV[t.level], 0), reds = tiles.filter(t => t.level === 'stress').length;
  const overall = !tiles.length ? null : reds >= 2 || score >= tiles.length ? 'stress' : reds === 1 || score >= 2 ? 'watch' : 'calm';
  return { overall, score, tiles, label: 'each input green (ok), amber (watch) or red (stress); overall stress with two reds, watch with one red or two ambers' };
}
