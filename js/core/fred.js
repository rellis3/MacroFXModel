// js/core/fred.js: CORE BRAIN, layer 0. THE ONE DOOR TO FRED: every FRED pull the server makes (the JSON observations API and the fredgraph CSV)
// goes through fredFetch, a drop-in for fetch(url, init).
//
// WHY THIS FILE EXISTS (2026-12-04, plans/archive/core_duplicate_reads.md: "host:api.stlouisfed.org, 10 separate readers"). Ten pieces of code pulled FRED
// with their own fetch (server.js fetchFredSeries, _fetchFredDaily, _fredSeries, _fredCsv, the nowcast, the release actuals, the policy-uncertainty
// board, refreshFredHistory and its dashboard leg; js/fredFetch.js, js/zscoreSpreadEngine.js, js/nasdaqDataSources.js, js/flowChainSources.js). Each
// keeps its own URL, timeout, parse and error message (owner: "use data in the same way as previously, just coupled"): this file changes none of
// that. It returns fetch's own Response untouched, so every reader parses exactly what it parsed before. What it adds is the one place that sees
// every FRED pull: how many, which series, how many failed and why (transportStats, served at /api/core/fred-pulls), and the place a shared
// cache or rate limit goes later, once proven identical.
//
// Pure apart from the fetch it is handed (fetchImpl for tests); no clock except Date.now for the pull log.

import { isBoeSeries, fetchBoeSeries } from '../boeSeries.js';

export const HOSTS = new Set(['api.stlouisfed.org', 'fred.stlouisfed.org']);
const KEEP = 200;   // the most recent pulls kept in the log

const stats = { since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byStatus: {}, bySeries: {}, recent: [] };

/** The series id a FRED URL asks for (series_id= on the API, id= on the CSV), or null. */
export function seriesOf(url) {
  try { const u = new URL(url); return u.searchParams.get('series_id') ?? u.searchParams.get('id'); } catch { return null; }
}

function note(url, status, ms, error) {
  const id = seriesOf(url) ?? '?', kind = /fredgraph\.csv/.test(url) ? 'csv' : 'api', now = Date.now();
  stats.since ??= new Date(now).toISOString();
  stats.pulls++;
  if (error) stats.thrown++; else if (status >= 200 && status < 300) stats.succeeded++; else stats.failed++;
  const k = error ? 'error' : String(status);
  stats.byStatus[k] = (stats.byStatus[k] ?? 0) + 1;
  const s = (stats.bySeries[id] ??= { pulls: 0, failed: 0, last: null, lastStatus: null });
  s.pulls++; if (error || !(status >= 200 && status < 300)) s.failed++;
  s.last = new Date(now).toISOString(); s.lastStatus = k;
  stats.recent.push({ at: s.last, id, kind, status: k, ms, ...(error ? { error: String(error).slice(0, 160) } : {}) });
  if (stats.recent.length > KEEP) stats.recent.splice(0, stats.recent.length - KEEP);
}

/**
 * Drop-in for fetch(url, init) on a FRED URL: the same request, fetch's own Response (or its own thrown error), plus one line in the pull log.
 * The api_key never enters the log (only the series id is kept). A URL on any other host throws: this door is FRED's only.
 */
export async function fredFetch(url, init, { fetchImpl = globalThis.fetch, fredKey = globalThis.process?.env?.FRED_KEY } = {}) {
  let host; try { host = new URL(url).host; } catch { host = null; }
  if (!HOSTS.has(host)) throw new Error(`core fred: ${host ?? 'a bad URL'} is not FRED`);
  // THE KEYLESS CSV IS REFUSED (2026-12-20): fred.stlouisfed.org/graph/fredgraph.csv answers every scripted request with HTTP 403 (Railway and the
  // laptop alike, any user-agent), so six boards (rates, regime, chapters, weekmap, drill, crack) lost their series. With a key, the same series is
  // read from the keyed API and handed back as the CSV text the reader already parses (same dates, same values, a missing value left blank as the
  // CSV does). The CSV is still tried if the API fails, so nothing is lost when the key is absent.
  const asApi = csvAsApi(url, fredKey);
  if (asApi) {
    // queued behind the same four-at-a-time gate as every keyed pull (the API answers a burst with 403 too), and retried twice on 403/429/5xx
    const t1 = Date.now();
    for (let attempt = 0; attempt < 3; attempt++) {
      let r = null;
      await _fredAcquire();
      try { r = await fetchImpl(asApi.url, { signal: init?.signal }); } catch { r = null; } finally { _fredRelease(); }
      if (r?.ok) {
        const j = await r.json();
        note(url, 200, Date.now() - t1, null);
        stats.viaApi = (stats.viaApi ?? 0) + 1;
        return new Response(apiToCsv(asApi.id, j), { status: 200, headers: { 'content-type': 'text/csv' } });
      }
      if (!r || !(r.status === 403 || r.status === 429 || r.status >= 500)) break;
      await _fredSleep(400 * 2 ** attempt + Math.random() * 250);
    }
    // the API failed: fall through to the CSV itself, as before
  }
  const t0 = Date.now();
  try {
    const r = await fetchImpl(url, init);
    note(url, r.status, Date.now() - t0, null);
    return r;
  } catch (e) { note(url, null, Date.now() - t0, e?.message ?? e); throw e; }
}

/** A keyless fredgraph CSV URL as the keyed API URL for the same series and window, or null (no key, not the CSV, several ids, or a CSV option the API
 *  call would not reproduce). cosd/coed = the CSV's start/end dates. */
export function csvAsApi(url, fredKey) {
  if (!fredKey || !/^[A-Za-z0-9]{16,64}$/.test(String(fredKey))) return null;
  let u; try { u = new URL(url); } catch { return null; }
  if (u.host !== 'fred.stlouisfed.org' || u.pathname !== '/graph/fredgraph.csv') return null;
  const id = u.searchParams.get('id');
  if (!id || !/^[A-Za-z0-9_]+$/.test(id)) return null;
  if ([...u.searchParams.keys()].some(k => !['id', 'cosd', 'coed'].includes(k))) return null;
  const day = v => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null), from = day(u.searchParams.get('cosd')), to = day(u.searchParams.get('coed'));
  return { id, url: `https://api.stlouisfed.org/fred/series/observations?series_id=${id}&api_key=${fredKey}&file_type=json&sort_order=asc${from ? `&observation_start=${from}` : ''}${to ? `&observation_end=${to}` : ''}` };
}
/** The API's observations as fredgraph CSV text: "observation_date,ID", then "YYYY-MM-DD,value", a missing value ('.') left blank. */
export function apiToCsv(id, json) {
  return [`observation_date,${id}`, ...(json?.observations ?? []).map(o => `${o.date},${o.value === '.' || o.value == null ? '' : o.value}`)].join('\n') + '\n';
}

/** The pull log: totals, by HTTP status, by series (pulls, failures, last), the last 200 pulls. A copy, safe to serve. */
export function transportStats() {
  return JSON.parse(JSON.stringify({ ...stats, series: Object.keys(stats.bySeries).length }));
}
/** Test seam. */
export function _resetStats() { Object.assign(stats, { since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byStatus: {}, bySeries: {}, recent: [] }); }

// ── THE ONE FRED SERIES FETCH (2026-12-05: folded from three copies: server.js fetchFredSeries, js/fredFetch.js fetchFredSeries and
// js/zscoreSpreadEngine.js fetchFredObservations). The last, the most careful (a governor against FRED's 403s, retries on transient errors), moved
// here unchanged; the other two call it.
// ── FRED request governor ────────────────────────────────────────────────────
// Every macro builder in server.js fans out Promise.all over currencies AND over
// series, and all twelve builders are registered at boot so they tick together.
// Measured 2026-09-07: ~176 simultaneous requests, and FRED answers the overflow
// with HTTP 403 (not the 429 you would expect). Every caller wraps its fetch in a
// try/catch that files the failure into an availability[] array no page renders,
// so the result was a silently half-empty scorecard -- USD CPI, PPI, GDP, GS2 and
// GS10 all null on the same tick, then perfectly fine when refreshed on their own.
// Proven by triggering one builder in isolation: 14/14 series OK, zero 403s.
//
// One process-wide gate shared by all 17 modules that import from this file, so
// bursts queue instead of being discarded. Concurrency is deliberately well under
// FRED's documented ceiling: these are background refreshes with a whole day of
// slack, so there is nothing to gain from crowding the limit.
const FRED_MAX_INFLIGHT = 4;
const FRED_MAX_RETRIES  = 4;
let _fredInflight = 0;
const _fredQueue = [];

function _fredAcquire() {
  if (_fredInflight < FRED_MAX_INFLIGHT) { _fredInflight++; return Promise.resolve(); }
  return new Promise(resolve => _fredQueue.push(resolve));
}
// Hand the slot straight to the next waiter rather than decrementing and letting
// it re-race -- otherwise a queued caller can be skipped indefinitely under load.
function _fredRelease() {
  const next = _fredQueue.shift();
  if (next) next(); else _fredInflight--;
}

const _fredSleep = ms => new Promise(r => setTimeout(r, ms));

// 403/429/5xx from FRED under load are transient: the identical series fetched
// alone succeeds. Those are retried with backoff. A 400 (genuinely bad series id)
// is not -- retrying it just burns the budget for series that would have worked.
async function _fredFetchJson(url, label, attempt = 0) {
  await _fredAcquire();
  let r;
  try { r = await fredFetch(url, { signal: AbortSignal.timeout(25_000) }); }   // the one door to FRED (js/core/fred.js): same request, same Response
  finally { _fredRelease(); }
  if (r.ok) return r.json();
  const transient = r.status === 403 || r.status === 429 || r.status >= 500;
  if (transient && attempt < FRED_MAX_RETRIES) {
    await _fredSleep(400 * 2 ** attempt + Math.random() * 250);
    return _fredFetchJson(url, label, attempt + 1);
  }
  // Message shape preserved verbatim -- callers file it into availability[].error
  // and the audit tooling greps for "FRED <series> HTTP <code>".
  throw new Error(`FRED ${label} HTTP ${r.status}`);
}

// Test seam: lets a test assert the gate actually bounds concurrency without
// having to reach FRED. Not used in production paths.
export function _fredGovernorState() {
  return { inflight: _fredInflight, queued: _fredQueue.length, max: FRED_MAX_INFLIGHT };
}

// ── THE SHARED HISTORY (2026-12-06, layer 0). The production pull log showed 185 FRED pulls for 115 series in the first minutes after a restart:
// the 2y, 10y and VIX seven times each, because each engine asks for its own window (90 days, 4, 5, 6, 8, 12 years) on its own clock. Now one pull
// per series serves every caller for HISTORY_TTL_MS: it is fetched from the widest start any caller has asked for, and each caller gets a NEW Map
// of the observations dated on or after its own start, in the same order, the same values (FRED's observation_start is that same >= cut). Errors
// are never kept; calls in flight are shared. Copies older than the TTL are dropped on the next call, so nothing lingers in memory.
export const HISTORY_TTL_MS = 15 * 60e3;
const _hist = new Map();    // `${id}|${key}` -> { from, at, p: Promise<Map> }
const _widest = new Map();  // `${id}|${key}` -> the earliest start any caller has asked for (strings compare as dates)
const hstats = { calls: 0, shared: 0, pulled: 0 };
const sliceFrom = (m, from) => { const out = new Map(); for (const [d, v] of m) if (d >= from) out.set(d, v); return out; };
/** How many FRED series calls the shared history answered without a pull (served on /api/core/fred-pulls). */
export function historyStats() { return { ...hstats, held: _hist.size, ttlMin: HISTORY_TTL_MS / 60e3 }; }
export function _resetHistory() { _hist.clear(); _widest.clear(); _whole.clear(); _paths.clear(); Object.assign(hstats, { calls: 0, shared: 0, pulled: 0 }); }

/** The same sharing for a whole-history pull (the fredgraph CSV): one pull per key for HISTORY_TTL_MS, in-flight calls shared, errors never
 *  kept; every caller gets its own copy of the points (new objects), so no caller can change another's. pull() returns [{ date, value }]. */
const _whole = new Map();   // key -> { at, p }
export async function sharedWhole(key, pull) {
  const now = Date.now(); hstats.calls++;
  for (const [kk, e] of _whole) if (now - e.at > HISTORY_TTL_MS) _whole.delete(kk);
  let e = _whole.get(key);
  if (e) hstats.shared++;
  else { e = { at: now, p: pull() }; _whole.set(key, e); hstats.pulled++; e.p.then(v => { e.v = v; if (key.startsWith('csv|')) _comparePaths(key.slice(4)); }, () => { if (_whole.get(key) === e) _whole.delete(key); }); }
  return (await e.p).map(p => ({ ...p }));
}

// ── TWO PATHS, ONE SERIES (shadow compare, 2026-12-09). A series can be held twice: the keyed API history above (fetchFredObservations) and the
// keyless fredgraph CSV (sharedWhole 'csv|ID', server.js _fredCsv). Each time either copy lands while the other is held, the two are compared on
// every date both carry from the API copy's start; the last result per series is kept (memory only) and served on /api/core/fred-pulls as
// `paths`. Read only: it changes no caller's numbers and makes no pull. Evidence for whether the CSV readers can move onto one copy.
const _paths = new Map();   // id -> { at, apiFrom, overlap, equal, differ, firstDiffs, apiOnly, csvOnly, apiLast, csvLast }
function _comparePaths(id) {
  try {
    const csv = _whole.get(`csv|${id}`)?.v; if (!csv) return;
    let api = null, apiFrom = null;
    for (const [k, e] of _hist) if (k.startsWith(`${id}|`) && e.v && (!api || e.from < apiFrom)) { api = e.v; apiFrom = e.from; }
    if (!api) return;
    const c = new Map(csv.filter(p => p.date >= apiFrom).map(p => [p.date, p.value]));
    let overlap = 0, equal = 0, apiOnly = 0; const firstDiffs = [];
    for (const [d, v] of api) {
      if (!c.has(d)) { apiOnly++; continue; }
      overlap++;
      if (c.get(d) === v) equal++; else if (firstDiffs.length < 5) firstDiffs.push({ date: d, api: v, csv: c.get(d) });
    }
    let csvOnly = 0; for (const d of c.keys()) if (!api.has(d)) csvOnly++;
    const lastOf = keys => { let m = null; for (const d of keys) if (!m || d > m) m = d; return m; };
    _paths.set(id, { at: new Date().toISOString(), apiFrom, overlap, equal, differ: overlap - equal, firstDiffs, apiOnly, csvOnly, apiLast: lastOf(api.keys()), csvLast: lastOf(c.keys()) });
  } catch { /* evidence only: never disturbs a reader */ }
}
/** The API-vs-CSV comparison per series held on both paths (served on /api/core/fred-pulls). */
export function pathCompare() {
  const series = Object.fromEntries([..._paths].sort(([a], [b]) => a.localeCompare(b)));
  const rows = Object.values(series);
  return { series: rows.length, identical: rows.filter(r => r.differ === 0 && r.apiOnly === 0 && r.csvOnly === 0).length,
           valuesDiffer: rows.filter(r => r.differ > 0).length, datesDiffer: rows.filter(r => r.apiOnly + r.csvOnly > 0).length, bySeries: series };
}

export async function fetchFredObservations(seriesId, fromDate, fredKey) {
  // BoE IADB series under a pseudo id (js/boeSeries.js): same Map<date, value> shape for every caller
  if (isBoeSeries(seriesId)) return new Map((await fetchBoeSeries(seriesId, fromDate)).map(p => [p.date, p.value]));
  const k = `${seriesId}|${fredKey}`, now = Date.now(); hstats.calls++;
  for (const [kk, e] of _hist) if (now - e.at > HISTORY_TTL_MS) _hist.delete(kk);
  const w = _widest.get(k); if (!w || fromDate < w) _widest.set(k, fromDate);
  const held = _hist.get(k);
  if (held && held.from <= fromDate) { hstats.shared++; return sliceFrom(await held.p, fromDate); }
  const from = _widest.get(k), entry = { from, at: now, p: _pullObservations(seriesId, from, fredKey) };
  _hist.set(k, entry); hstats.pulled++;
  entry.p.then(v => { entry.v = v; _comparePaths(seriesId); }, () => { if (_hist.get(k) === entry) _hist.delete(k); });
  return sliceFrom(await entry.p, fromDate);
}

async function _pullObservations(seriesId, fromDate, fredKey) {
  const url = `https://api.stlouisfed.org/fred/series/observations`
            + `?series_id=${seriesId}&api_key=${fredKey}&file_type=json`
            + `&observation_start=${fromDate}&sort_order=asc`;
  const json = await _fredFetchJson(url, seriesId);
  const out = new Map();
  for (const obs of json.observations ?? []) {
    if (obs.value === '.' || obs.value == null) continue;
    const v = parseFloat(obs.value);
    if (isFinite(v)) out.set(obs.date, v);
  }
  return out;
}

// The AS-FIRST-PUBLISHED value for each observation date — FRED/ALFRED vintage
// data via output_type=4 ("initial release only"). Needs realtime_start/end to
// activate output_type at all; the wide sentinel range (FRED's own documented
// convention for "every vintage on record") returns the earliest release for
// every date in the observation window, which for a monthly series like
// nonfarm payrolls is exactly "what BLS first reported that month" — the
// number a revision-surprise score needs to diff against the CURRENT
// (most-revised) value from fetchFredObservations above. Used by
// js/laborMarketEngine.js's revisionScore(); not needed for series nobody
// revises after the fact (rates, unemployment rate is barely revised).
export async function fetchFredInitialRelease(seriesId, fromDate, fredKey) {
  const url = `https://api.stlouisfed.org/fred/series/observations`
            + `?series_id=${seriesId}&api_key=${fredKey}&file_type=json`
            + `&observation_start=${fromDate}&sort_order=asc`
            + `&output_type=4&realtime_start=1776-07-04&realtime_end=9999-12-31`;
  const json = await _fredFetchJson(url, `${seriesId} (initial release)`);
  const out = new Map();
  for (const obs of json.observations ?? []) {
    if (obs.value === '.' || obs.value == null) continue;
    const v = parseFloat(obs.value);
    if (isFinite(v)) out.set(obs.date, v);
  }
  return out;
}
