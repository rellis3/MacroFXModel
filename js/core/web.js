// js/core/web.js: CORE BRAIN, layer 0. THE DOOR FOR EVERY OTHER DOWNLOAD: the sources that have no door of their own (news and research RSS
// feeds, the literature APIs, the fiscal pages, Finnhub's calendar in the old API layer, CFTC's files, Myfxbook, Yahoo's headline and crumb
// endpoints). Together with the source doors (oanda, fred, cbDocs, yahoo, cboe, usOfficial, officialStats, calendarSources, publisherFiles)
// every download the server makes now passes through js/core.
//
// WHY THIS FILE EXISTS (2026-12-06, owner: "do it all"). A scan of every fetch() in the server's code found about 25 downloads still made with a
// bare fetch(): nothing saw how often each source was hit or which ones were failing. Like cbDocs.js, this door changes nothing about the request
// or the answer: each reader keeps its URL, headers, timeout, parse and error text and gets fetch's own Response back. What it adds is the one
// place that sees every such pull, by source (group) and by host, with the last 200 (pullStats, /api/core/web-pulls). Query strings are never
// logged (they can hold API keys).

const KEEP = 200;
const stats = { since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byGroup: {}, byHost: {}, recent: [] };
const hostOf = url => { try { return new URL(String(url)).host.toLowerCase(); } catch { return 'bad-url'; } };

function note(url, group, status, ms, error) {
  const host = hostOf(url), at = new Date().toISOString(), k = error ? 'error' : String(status), ok = !error && status >= 200 && status < 400;
  stats.since ??= at; stats.pulls++;
  if (error) stats.thrown++; else if (ok) stats.succeeded++; else stats.failed++;
  for (const [tab, name] of [[stats.byGroup, group], [stats.byHost, host]]) {
    const b = (tab[name] ??= { pulls: 0, failed: 0, byStatus: {}, last: null, lastStatus: null });
    b.pulls++; if (!ok) b.failed++; b.byStatus[k] = (b.byStatus[k] ?? 0) + 1; b.last = at; b.lastStatus = k;
  }
  let path = host; try { const u = new URL(String(url)); path = `${u.host}${u.pathname}`.slice(0, 160); } catch { /* bad url: host only */ }
  stats.recent.push({ at, group, path, status: k, ms, ...(error ? { error: String(error).slice(0, 160) } : {}) });
  if (stats.recent.length > KEEP) stats.recent.splice(0, stats.recent.length - KEEP);
}

/** Drop-in for fetch(url, init): the same request, fetch's own Response (or its own thrown error), plus one line in the pull log under `group`. */
export async function webFetch(url, init, { group = 'other', fetchImpl = globalThis.fetch } = {}) {
  const t0 = Date.now();
  try { const r = await fetchImpl(url, init); note(url, group, r.status, Date.now() - t0, null); return r; }
  catch (e) { note(url, group, null, Date.now() - t0, e?.message ?? e); throw e; }
}

/** The pull log: totals, by group and by host, the last 200 pulls (host and path only, never the query). A copy, safe to serve. */
export function pullStats() { return JSON.parse(JSON.stringify(stats)); }
export function _resetStats() { Object.assign(stats, { since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byGroup: {}, byHost: {}, recent: [] }); }
