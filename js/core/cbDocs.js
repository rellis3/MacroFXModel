// js/core/cbDocs.js: CORE BRAIN, layer 0. THE ONE DOOR TO THE CENTRAL BANKS' OWN PAGES: every statement, minutes, speech, press-release, RSS and
// Beige Book download the server makes from a central bank's website (Fed, ECB, BoE, BoJ, BoC, RBA, RBNZ, SNB) goes through cbFetch, a drop-in for
// fetch(url, init).
//
// WHY THIS FILE EXISTS (2026-12-06, owner: "migrate the others"). The statement and speech readers (js/fomcFetch.js, beigeBookFetch.js, ecbFetch.js,
// boeFetch.js, bojFetch.js and, through js/cbPageText.js fetchHtml, the BoC, RBA, RBNZ and SNB readers) each called fetch() themselves, so nothing
// saw how often the banks' sites were hit or which ones were refusing (RBNZ's firewall answers 403 to most requests). Like js/core/fred.js, this
// door changes nothing about the request or the answer: each reader keeps its own URL, headers, timeout, parse and error text, and gets fetch's own
// Response back. What it adds is the one place that sees every pull: by bank, by status, the last 200 (pullStats, /api/core/cb-doc-pulls).
//
// A host that is not a known central bank still goes through (logged as 'other'): a reader following a link to a mirror must not break.

const KEEP = 200;
/** host suffix -> bank */
export const BANKS = {
  'federalreserve.gov': 'Fed', 'ecb.europa.eu': 'ECB', 'bankofengland.co.uk': 'BoE', 'boj.or.jp': 'BoJ', 'bankofcanada.ca': 'BoC',
  'rba.gov.au': 'RBA', 'rbnz.govt.nz': 'RBNZ', 'snb.ch': 'SNB',
};
export function bankOf(url) {
  let h; try { h = new URL(url).host.toLowerCase(); } catch { return 'other'; }
  for (const [suf, b] of Object.entries(BANKS)) if (h === suf || h.endsWith(`.${suf}`)) return b;
  return 'other';
}

const stats = { since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byBank: {}, recent: [] };
function note(url, status, ms, error) {
  const bank = bankOf(url), now = Date.now(), k = error ? 'error' : String(status);
  stats.since ??= new Date(now).toISOString();
  stats.pulls++;
  if (error) stats.thrown++; else if (status >= 200 && status < 300) stats.succeeded++; else stats.failed++;
  const b = (stats.byBank[bank] ??= { pulls: 0, failed: 0, byStatus: {}, last: null, lastStatus: null });
  b.pulls++; if (error || !(status >= 200 && status < 300)) b.failed++;
  b.byStatus[k] = (b.byStatus[k] ?? 0) + 1; b.last = new Date(now).toISOString(); b.lastStatus = k;
  let path = ''; try { const u = new URL(url); path = `${u.host}${u.pathname}`.slice(0, 160); } catch { path = String(url).slice(0, 160); }
  stats.recent.push({ at: b.last, bank, path, status: k, ms, ...(error ? { error: String(error).slice(0, 160) } : {}) });
  if (stats.recent.length > KEEP) stats.recent.splice(0, stats.recent.length - KEEP);
}

/** Drop-in for fetch(url, init): the same request, fetch's own Response (or its own thrown error), plus one line in the pull log. */
export async function cbFetch(url, init, { fetchImpl = globalThis.fetch } = {}) {
  const t0 = Date.now();
  try { const r = await fetchImpl(url, init); note(url, r.status, Date.now() - t0, null); return r; }
  catch (e) { note(url, null, Date.now() - t0, e?.message ?? e); throw e; }
}

/** The pull log: totals, by bank (pulls, failures, statuses, last), the last 200 pulls (host and path only). A copy, safe to serve. */
export function pullStats() { return JSON.parse(JSON.stringify(stats)); }
export function _resetStats() { Object.assign(stats, { since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byBank: {}, recent: [] }); }
