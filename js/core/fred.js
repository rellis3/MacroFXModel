// js/core/fred.js: CORE BRAIN, layer 0. THE ONE DOOR TO FRED: every FRED pull the server makes (the JSON observations API and the fredgraph CSV)
// goes through fredFetch, a drop-in for fetch(url, init).
//
// WHY THIS FILE EXISTS (2026-12-04, plans/core_duplicate_reads.md: "host:api.stlouisfed.org, 10 separate readers"). Ten pieces of code pulled FRED
// with their own fetch (server.js fetchFredSeries, _fetchFredDaily, _fredSeries, _fredCsv, the nowcast, the release actuals, the policy-uncertainty
// board, refreshFredHistory and its dashboard leg; js/fredFetch.js, js/zscoreSpreadEngine.js, js/nasdaqDataSources.js, js/flowChainSources.js). Each
// keeps its own URL, timeout, parse and error message (owner: "use data in the same way as previously, just coupled"): this file changes none of
// that. It returns fetch's own Response untouched, so every reader parses exactly what it parsed before. What it adds is the one place that sees
// every FRED pull: how many, which series, how many failed and why (transportStats, served at /api/core/fred-pulls), and the place a shared
// cache or rate limit goes later, once proven identical.
//
// Pure apart from the fetch it is handed (fetchImpl for tests); no clock except Date.now for the pull log.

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
export async function fredFetch(url, init, { fetchImpl = globalThis.fetch } = {}) {
  let host; try { host = new URL(url).host; } catch { host = null; }
  if (!HOSTS.has(host)) throw new Error(`core fred: ${host ?? 'a bad URL'} is not FRED`);
  const t0 = Date.now();
  try {
    const r = await fetchImpl(url, init);
    note(url, r.status, Date.now() - t0, null);
    return r;
  } catch (e) { note(url, null, Date.now() - t0, e?.message ?? e); throw e; }
}

/** The pull log: totals, by HTTP status, by series (pulls, failures, last), the last 200 pulls. A copy, safe to serve. */
export function transportStats() {
  return JSON.parse(JSON.stringify({ ...stats, series: Object.keys(stats.bySeries).length }));
}
/** Test seam. */
export function _resetStats() { Object.assign(stats, { since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byStatus: {}, bySeries: {}, recent: [] }); }
