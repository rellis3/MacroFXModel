// js/gdpEngine.js — GDP / Growth Numeric-Composition Engine.
//
// Same shape and philosophy as js/laborMarketEngine.js and js/cpiEngine.js:
// a pure numeric score built from FRED series, not a text-reading engine.
//
// UNLIKE CPI (which had a real unit mismatch between USD's index-level
// series and the other 7 currencies' pre-computed YoY% series), GDP uses
// ONE uniform series family across all 8 currencies: OECD's `NAEXKP01`
// ("National Accounts: GDP by Expenditure: Constant Prices: Total"),
// `{cc}Q657S` suffix = "Growth rate previous period, Seasonally Adjusted"
// — quarter-over-quarter, NOT annualized. This deliberately uses the OECD
// series for USD too (`NAEXKP01USQ657S`) rather than the more commonly
// headlined BEA annualized print (`A191RL1Q225SBEA`) — the US
// convention of annualizing QoQ growth (compounding to an implied annual
// rate) is NOT directly comparable to the other 7 currencies' raw QoQ
// prints, and mixing methodologies would produce a currency-strength
// comparison that looks meaningful but silently isn't. One series family,
// one methodology, genuinely comparable across the board — worth the
// tradeoff of reporting a less commonly-quoted number for USD. (From
// 2026-12-12 USD takes that same non-annualised q/q from BEA's level
// GDPC1 instead of the OECD copy, which lagged BEA's revisions; see below.)
//
// EUR used Germany (`NAEXKP01DEQ657S`) until 2026-12-27; it now reads the euro area itself (see GDP_FROM_LEVEL below).
//
// Series verified via web search (all 8, including a live-updating check
// on JPY/CHF/NZD showing recent real prints) — this sandbox can't reach
// api.stlouisfed.org directly, same constraint as every other fetch module
// here; re-verify the first time this actually runs against FRED.
import { fetchFredObservations } from './zscoreSpreadEngine.js';

// USD (validation 2026-12-11): the OECD mirror NAEXKP01USQ657S still carried BEA's ADVANCE estimate (0.83% q/q for 2026 Q3) two weeks
// after BEA's second estimate (1.05%), so the USD growth pillar lagged BEA's revisions by weeks. USD now reads BEA's real GDP level GDPC1
// and takes the same unit from it: % change on the previous quarter, seasonally adjusted, NOT annualised. Checked 2025 Q3 to 2026 Q2
// against the OECD series: equal to three decimals (0.956, 0.052, 0.617, 0.550); they differ only where the OECD copy is behind.
// EUR (owner, 2026-12-27: "yes" to a true euro-area series, knowing the euro's growth score moves): Germany stood in for the euro area. The OECD euro-area growth series
// (NAEXKP01EZQ657S) stopped at 2023 Q1 on FRED, so the euro reads Eurostat's real GDP LEVEL for the euro area (CLVMEURSCAB1GQEA19: chain-linked volumes, seasonally and
// calendar adjusted) and takes the same unit from it as the US does. 2026 Q3: +0.39% on the quarter, where Germany's was +0.12%.
export const GDP_FROM_LEVEL = { USD: 'GDPC1', EUR: 'CLVMEURSCAB1GQEA19' };
export const GDP_UNIVERSE = {
  USD: 'GDPC1',
  EUR: 'CLVMEURSCAB1GQEA19',
  GBP: 'NAEXKP01GBQ657S',
  JPY: 'NAEXKP01JPQ657S',
  AUD: 'NAEXKP01AUQ657S',
  CAD: 'NAEXKP01CAQ657S',
  CHF: 'NAEXKP01CHQ657S',
  NZD: 'NAEXKP01NZQ657S',
};

// ── Pure stats helpers (identical shape to laborMarketEngine.js's) ─────────

export function toSeries(obsMap) {
  if (!obsMap) return [];
  return [...obsMap.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
}

export function latestZScore(values, lookback = 12, minBaseline = 6) {
  const clean = values.filter(v => v != null && Number.isFinite(v));
  if (clean.length < minBaseline + 1) return null;
  const latest = clean.at(-1);
  const baseline = clean.slice(Math.max(0, clean.length - 1 - lookback), clean.length - 1);
  if (baseline.length < minBaseline) return null;
  const mean = baseline.reduce((s, v) => s + v, 0) / baseline.length;
  const variance = baseline.reduce((s, v) => s + (v - mean) ** 2, 0) / baseline.length;
  const sd = Math.sqrt(variance);
  const flatFloor = Math.max(1e-9, Math.abs(mean) * 1e-9);
  if (sd < flatFloor) return Math.abs(latest - mean) < flatFloor ? 0 : (latest > mean ? 4 : -4);
  return +((latest - mean) / sd).toFixed(2);
}

const clip = (v, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));
const zToScore = z => (z == null ? null : round2(clip(z / 2.5)));

// ── Composite ────────────────────────────────────────────────────────────

// Growth trend: is the latest QoQ print running hot or cold relative to
// its OWN trailing history — same "relative cycle strength" framing as
// labor market's unemployment/participation trend, just applied to growth
// directly rather than needing a sign flip. A shorter 12-quarter (~3yr)
// lookback than CPI/labor's 24-point default — quarterly cadence means 24
// points would reach back 6 years, diluting "recent" past the point of
// being a useful comparison base.
//
// `recessionFlag` is the standard, widely-understood "two consecutive
// quarters of negative growth" technical-recession framing — reported
// alongside the z-score rather than folded into it, since it's a binary,
// universally-recognized signal a reader looks for directly regardless of
// how unusual the print is relative to its own history.
// Raw OECD values arrive with long floating-point tails (e.g.
// 0.518254492928838) — round to 2dp for anything surfaced as a headline
// "latest" reading; the underlying z-score math still runs on the raw value.
const round2 = v => (v == null ? null : +v.toFixed(2));

export function gdpScore(obsMap, meta = null) {
  const series = toSeries(obsMap);
  const latest = series.at(-1);
  const prev = series.at(-2);
  if (series.length < 8) return { latestGrowth: round2(latest?.value), latestDate: latest?.date ?? null, z: null, score: null, recessionFlag: false };
  const z = latestZScore(series.map(p => p.value));
  const recessionFlag = latest?.value < 0 && prev?.value < 0;
  // prev: the quarter before, on this same series, so a page can say which way growth went without mixing two sources (panel review, 1 Jan 2027). Display only.
  return { latestGrowth: round2(latest?.value), latestDate: latest?.date ?? null, prev: round2(prev?.value), z, score: zToScore(z), recessionFlag, ...(meta?.source ? { source: meta.source } : {}) };
}

// Fetch the one configured series for one currency. Never throws — a
// failed fetch just reports via availability, same pattern as every other
// engine here.
/** A quarterly level series (Map date -> level) as % change on the previous quarter, matched by date (a missing quarter gives no point). */
export function qoqFromLevel(levelMap) {
  const out = new Map();
  if (!levelMap) return out;
  const prevQ = d => { const [y, m] = d.split('-').map(Number); const k = y * 12 + (m - 1) - 3; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-01`; };
  for (const [d, v] of [...levelMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const p = levelMap.get(prevQ(d));
    if (Number.isFinite(v) && Number.isFinite(p) && p !== 0) out.set(d, (v / p - 1) * 100);
  }
  return out;
}

export async function fetchGdpData(ccy, fredKey, fromDate = '1995-01-01', { nat } = {}) {
  // 2026-12-23: NZD from the OECD's own service, a quarter ahead of FRED's copy (js/core/nationalStats.js); FRED is used when that read fails
  if (nat?.growth?.obs) { const n = nat.growth; return { data: n.obs, meta: n.meta, availability: [{ series: n.meta.series, n: n.obs.size, national: true, ...(n.error ? { error: n.error, fetchedAt: n.fetchedAt } : {}) }] }; }
  const seriesId = GDP_UNIVERSE[ccy];
  if (!seriesId) throw new Error(`No GDP series configured for ${ccy}`);
  try {
    const raw = await fetchFredObservations(seriesId, fromDate, fredKey);
    const obs = GDP_FROM_LEVEL[ccy] ? qoqFromLevel(raw) : raw;
    return { data: obs, availability: [{ series: seriesId, n: obs.size, ...(GDP_FROM_LEVEL[ccy] ? { unit: `% q/q from the level (${ccy === 'USD' ? 'BEA' : 'Eurostat'}, not annualised)` } : {}) }] };
  } catch (e) {
    return { data: null, availability: [{ series: seriesId, n: 0, error: e.message }] };
  }
}
