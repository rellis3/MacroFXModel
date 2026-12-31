// js/core/macroSeries.js: CORE BRAIN, layer 1. Dataset: MACRO MARKET SERIES (US Treasury tenors, TIPS and breakevens, VIX and VIX3M, HY and IG
// spreads, the broad dollar, SOFR / IORB / RRP, the ACM term premium, and the OECD 10y and short rates of the other G10), the last 90 observations each.
//
// WHY THIS FILE EXISTS (2026-12-04, plans/archive/core_duplicate_reads.md batch D/E). The FRED history cache (KV fredhistory_series_<key>, written by server.js
// refreshFredHistory every 6h) is read by about a dozen pieces of code (the bias engines' VIX/HY/VIX3M, the macro changes strip, the chain, the risk
// flags, the drill ...), each parsing its own key. This file is the data layer's one read of it: values copied unchanged, one shape, with the quant
// check in front. Readers that pull FRED directly (their own freshness) are not this cache and are not switched.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/macroSeries.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'macro-series', VERSION = 'core-ms-1';
export const keyOf = k => `fredhistory_series_${k}`;
// key -> FRED id and cadence (monthly = the OECD / BoE month series; discontinued = kept for history only). release 'weekly': daily observations the
// publisher releases in weekly batches (the Fed H.10 dollar index and JPY rate, the NY Fed ACM term premium), judged on a 7-day schedule.
export const SERIES = {
  us2y: { id: 'DGS2', cadence: 'daily' }, us5y: { id: 'DGS5', cadence: 'daily' }, us10y: { id: 'DGS10', cadence: 'daily' }, us30y: { id: 'DGS30', cadence: 'daily' },
  dxy: { id: 'DTWEXBGS', cadence: 'daily', release: 'weekly' }, tips: { id: 'DFII10', cadence: 'daily' }, tips5: { id: 'DFII5', cadence: 'daily' }, bei: { id: 'T10YIE', cadence: 'daily' },
  vix: { id: 'VIXCLS', cadence: 'daily' }, vix3m: { id: 'VXVCLS', cadence: 'daily' }, hy: { id: 'BAMLH0A0HYM2', cadence: 'daily' }, ig: { id: 'BAMLC0A0CM', cadence: 'daily' },
  usd_jpy: { id: 'DEXJPUS', cadence: 'daily', release: 'weekly' }, sofr: { id: 'SOFR', cadence: 'daily' }, rrp: { id: 'RRPONTSYD', cadence: 'daily' }, iorb: { id: 'IORB', cadence: 'daily' },
  ioer: { id: 'IOER', cadence: 'discontinued' }, tp10: { id: 'THREEFYTP10', cadence: 'daily', release: 'weekly' }, fy10: { id: 'THREEFY10', cadence: 'daily', release: 'weekly' },
  de10y: { id: 'IRLTLT01DEM156N', cadence: 'monthly' }, gb10y: { id: 'IRLTLT01GBM156N', cadence: 'monthly' }, jp10y: { id: 'IRLTLT01JPM156N', cadence: 'monthly' },
  au10y: { id: 'IRLTLT01AUM156N', cadence: 'monthly' }, ca10y: { id: 'IRLTLT01CAM156N', cadence: 'monthly' }, ch10y: { id: 'IRLTLT01CHM156N', cadence: 'monthly' },
  de_short: { id: 'IRSTCI01DEM156N', cadence: 'monthly' }, gb_short: { id: 'BOE_IUDBEDR_M', cadence: 'monthly' }, jp_short: { id: 'IRSTCI01JPM156N', cadence: 'monthly' },
  au_short: { id: 'IR3TIB01AUM156N', cadence: 'monthly' }, ca_short: { id: 'IRSTCI01CAM156N', cadence: 'monthly' }, ch_short: { id: 'IR3TIB01CHM156N', cadence: 'monthly' },
};
export const STALE_H = 5 * 24;   // the daily series: past 5 calendar days with no new observation the cache has stopped

export const QUALITY = [
  { id: 'schedule', what: 'a new observation on the series’ own cadence (daily = business days; weekly-released = 7 days; monthly from the month’s end)', warn: '2-30 cadences behind', fail: 'over 30 (discontinued)' },
  { id: 'empty', what: 'the series holds observations', fail: 'none' },
  { id: 'order', what: 'dates strictly ascending (one value per day)', fail: 'they are not (a merge fault)' },
  { id: 'jump', what: 'the last change against the series’ own past changes', warn: 'over 6x its typical move (check before trusting)' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const monthEnd = d => { const t = new Date(`${String(d).slice(0, 7)}-01T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + 1); return new Date(t.getTime() - 1).toISOString(); };

/** Layer 0 -> core: one series, read exactly as the readers do (raw ? JSON.parse(raw) : null); a KV or JSON error throws; kvSafe: a failed KV read is null. */
export async function readSeries(kv, key, { kvSafe = false } = {}) {
  if (!SERIES[key]) throw new Error(`core macro-series: ${key} is not a held series`);
  const raw = await (kvSafe ? kv.get(keyOf(key)).catch(() => null) : kv.get(keyOf(key)));
  return raw ? JSON.parse(raw) : null;
}
/** The FRED dashboard cache (KV fred_data_v3, server.js refreshFredDashboard: { d: { key: { value, prev, asOf, prevAsOf } }, t }), parsed and NOT
 * unwrapped: each reader keeps its own unwrap (.d, a legacy flat blob). A KV or JSON error throws; kvSafe: a failed KV read is null. */
// The Treasury's own daily curve columns for the series FRED republishes a day or two later (server.js _vixTopUp adds the newer prints): nominal par curve, real par curve.
export const TREASURY_PAR = { us2y: '2 Yr', us5y: '5 Yr', us10y: '10 Yr', us30y: '30 Yr' }, TREASURY_REAL = { tips: '10 YR', tips5: '5 YR' };
export const DASH_KV = 'fred_data_v3';
export async function readDash(kv, { kvSafe = false } = {}) {
  const raw = await (kvSafe ? kv.get(DASH_KV).catch(() => null) : kv.get(DASH_KV));
  return raw ? JSON.parse(raw) : null;
}
/** Every series (one at a time: 31 small reads); a series that fails to read is null and named. */
export async function readAll(kv) {
  const out = {}, errors = {};
  for (const k of Object.keys(SERIES)) { try { out[k] = await readSeries(kv, k); } catch (e) { out[k] = null; errors[k] = e.message; } }
  return { series: out, errors };
}

/**
 * THE VIX IS CBOE'S OWN CLOSE (2026-12-24): FRED's copy of it arrives a day later, so the core risk state (Cboe) said 15.7 while the charts, the desk pack and the Letter
 * (FRED) said 17.35. Newer closes are added to the FRED series when the two agree on the last day both hold. pts and closes: [{ date, value }] ascending; before = only closes
 * dated earlier than this day. Returns the longer series (the same length kept), or the one given when nothing is newer or they disagree.
 */
export function withNewerCloses(pts, closes, { before = null, tol = 0.06 } = {}) {
  const xs = Array.isArray(pts) ? pts : [], last = xs.at(-1), same = last && (closes ?? []).find(c => c.date === last.date);
  if (!same || Math.abs(same.value - last.value) > tol) return pts;
  const add = closes.filter(c => c.date > last.date && fin(c.value) && c.value > 0 && (!before || c.date < before));
  return add.length ? [...xs, ...add.map(c => ({ date: c.date, value: c.value }))].slice(-xs.length) : pts;
}

/**
 * THE DASHBOARD SNAPSHOT NEVER TRAILS THE HISTORY (2026-12-24): both caches hold the same FRED ids but refresh on their own clocks, and a restart refetches only the history, so
 * after a deploy /api/fred served high yield 3.58 while the core held the next day's 3.55. A row whose series holds a later day is moved to that day; `fred` keeps the row as it was
 * fetched (the bots' copy is written from it). d = { key: { value, prev, asOf, prevAsOf } }; series = { key: [{ date, value }] ascending }; sources names a key whose newest print is
 * not FRED's. Returns { d, moved: [keys] }; d is the one given when nothing moved. A row with no value or no date is left alone.
 */
export function withNewerRows(d, series, { sources = {} } = {}) {
  const out = { ...d }, moved = [];
  for (const [key, pts] of Object.entries(series ?? {})) {
    const row = d?.[key], xs = (Array.isArray(pts) ? pts : []).filter(p => p && typeof p.date === 'string' && fin(p.value)), last = xs.at(-1), prior = xs.at(-2);
    if (row?.value == null || !row.asOf || !last || last.date <= row.asOf) continue;
    out[key] = { value: last.value, prev: prior?.value ?? row.value, asOf: last.date, prevAsOf: prior?.date ?? row.asOf, source: sources[key] ?? 'FRED', fred: row.fred ?? row };
    moved.push(key);
  }
  return moved.length ? { d: out, moved } : { d, moved };
}

/** The held observations of one series (the Helix Letter's Chart of the Day, 2026-12-11): { key, id, cadence, points: [[date, value]] }, values copied unchanged. */
export function pointsOf(key, pts) {
  const s = SERIES[key], xs = (Array.isArray(pts) ? pts : []).filter(p => p && typeof p.date === 'string' && fin(p.value));
  return { key, id: s.id, cadence: s.cadence, n: xs.length, points: xs.map(p => [p.date, p.value]) };
}

export function seriesOf(key, pts) {
  const s = SERIES[key], xs = (Array.isArray(pts) ? pts : []).filter(p => p && typeof p.date === 'string' && fin(p.value));
  const last = xs.at(-1) ?? null, prev = xs.at(-2) ?? null;
  return { key, id: s.id, cadence: s.cadence, n: xs.length, from: xs[0]?.date ?? null, last: last ? { date: last.date, value: last.value } : null,
    prev: prev ? { date: prev.date, value: prev.value } : null, chg: last && prev ? +(last.value - prev.value).toFixed(6) : null };
}

export function qualityOf(m, pts, now = Date.now()) {
  const xs = (Array.isArray(pts) ? pts : []).filter(p => p && fin(p.value));
  const dates = xs.map(p => p.date), changes = xs.slice(1).map((p, i) => p.value - xs[i].value);
  const asc = dates.every((d, i) => i === 0 || d > dates[i - 1]);
  return Q.item([
    m.cadence === 'discontinued' || !m.last ? null
      : Q.onSchedule('schedule', { last: m.cadence === 'monthly' ? monthEnd(m.last.date) : `${m.last.date}T23:00:00Z`, cadenceDays: m.cadence === 'monthly' ? 31 : SERIES[m.key].release === 'weekly' ? 7 : 1, market: m.cadence === 'daily' && !SERIES[m.key].release, label: `${m.key} (${m.id})` }, now),
    Q.rule('empty', m.n > 0, 'fail', 'no observations held'),
    m.n > 1 ? Q.rule('order', asc, 'fail', 'dates not strictly ascending') : null,
    m.chg != null ? Q.jump('jump', m.chg, changes.slice(0, -1), { warnZ: 6, minObs: 20 }) : null,
  ]);
}

/** The core store from readAll's { series, errors }. */
export function coreStore({ series = {}, errors = {} } = {}, now = Date.now()) {
  const out = {}, qItems = {};
  for (const key of Object.keys(SERIES)) {
    const pts = series[key];
    if (pts == null) { out[key] = { key, id: SERIES[key].id, cadence: SERIES[key].cadence, n: 0, last: null, prev: null, chg: null, missing: errors[key] ?? 'not in the cache' }; continue; }
    const m = seriesOf(key, pts), qi = qualityOf(m, pts, now);
    qItems[key] = qi;
    out[key] = qi.status === 'fail' ? { ...m, last: null, prev: null, chg: null, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : m;
  }
  const daily = Object.values(out).filter(m => m.cadence === 'daily' && m.last).map(m => m.last.date).sort();
  const newest = daily.at(-1) ?? null, asOf = newest ? `${newest}T23:00:00.000Z` : null;
  const ageH = asOf ? Math.round((now - Date.parse(asOf)) / 36e5) : null;
  const stale = ageH == null || ageH > STALE_H;
  const missing = Object.values(out).filter(m => m.missing && m.cadence !== 'discontinued').map(m => m.key);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.values(out).some(m => m.last), version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale,
    staleWhy: stale ? (ageH == null ? 'no daily series held' : `newest daily observation ${newest} is ${Math.round(ageH / 24)} days old`) : null,
    sources: [{ id: 'fredhistory_series_*', label: 'FRED (and BoE) series, last 90 observations each (server.js refreshFredHistory, every 6h)', asOf, ageH }],
    data: { newest, series: out },
    notes: ['VIX and VIX3M: closes newer than FRED holds are Cboe\'s own (withNewerCloses).', 'Values copied unchanged from the FRED history cache; this dataset adds one shape and the quality check. Points: { date, value } in the series’ own units.',
      ...(missing.length ? [`Not in the cache: ${missing.join(', ')}.`] : [])] });
}
