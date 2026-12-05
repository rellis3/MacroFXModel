// js/core/oanda.js: CORE BRAIN, layer 0. THE ONE READ DOOR TO OANDA PRICES: every candle and pricing pull the server makes goes through oandaRead,
// a drop-in for fetch(url, init).
//
// WHY THIS FILE EXISTS (2026-12-05, plans/core_duplicate_reads.md: OANDA candles were pulled by about 48 separate fetch sites in server.js and the
// modules, each with its own URL, granularity, count, timeout and parse). Like js/core/fred.js it changes none of that (owner: "use data in the same
// way as previously, just coupled"): it returns fetch's own Response untouched, so every reader parses exactly what it parsed before. It adds the
// one place that sees every price pull (how many, which instrument and granularity, how many failed: transportStats, served at
// /api/core/oanda-pulls), and the place a shared bar cache goes later, once proven identical.
//
// READ ONLY, BY CONSTRUCTION. Only GET, only an OANDA REST host, only the paths /v3/instruments/{i}/candles and /v3/accounts/{id}/pricing. An order,
// trade, position or any write throws here before a request is made: this door can never trade. Order code keeps its own fetch and never comes
// through this file. The account id and the key never enter the log (the instrument and granularity only).
//
// Pure apart from the fetch it is handed (fetchImpl for tests); no clock except Date.now for the pull log. Tested in js/core/oanda.test.mjs.

export const HOSTS = new Set(['api-fxtrade.oanda.com', 'api-fxpractice.oanda.com']);
const CANDLES = /^\/v3\/instruments\/([^/]+)\/candles$/, PRICING = /^\/v3\/accounts\/[^/]+\/pricing$/;
const KEEP = 200;

const fresh = () => ({ since: null, pulls: 0, succeeded: 0, failed: 0, thrown: 0, byStatus: {}, byKind: {}, byInstrument: {}, recent: [] });
const stats = fresh();

/** What a URL asks for: { kind: 'candles' | 'pricing', instrument, gran } or null when it is not a read this door allows. */
export function readOf(url) {
  let u; try { u = new URL(url); } catch { return null; }
  if (!HOSTS.has(u.host)) return null;
  const c = CANDLES.exec(u.pathname);
  if (c) return { kind: 'candles', instrument: decodeURIComponent(c[1]), gran: u.searchParams.get('granularity') ?? 'S5' };
  if (PRICING.test(u.pathname)) return { kind: 'pricing', instrument: u.searchParams.get('instruments') ?? '?', gran: null };
  return null;
}

function note(r, status, ms, error) {
  const now = Date.now(), at = new Date(now).toISOString();
  stats.since ??= at; stats.pulls++;
  const bad = error || !(status >= 200 && status < 300);
  if (error) stats.thrown++; else if (bad) stats.failed++; else stats.succeeded++;
  const k = error ? 'error' : String(status);
  stats.byStatus[k] = (stats.byStatus[k] ?? 0) + 1;
  const kind = r.kind === 'candles' ? `candles ${r.gran}` : 'pricing';
  stats.byKind[kind] = (stats.byKind[kind] ?? 0) + 1;
  for (const inst of r.instrument.split(',')) {
    const s = (stats.byInstrument[inst] ??= { pulls: 0, failed: 0, last: null, lastStatus: null });
    s.pulls++; if (bad) s.failed++; s.last = at; s.lastStatus = k;
  }
  stats.recent.push({ at, kind, instrument: r.instrument, status: k, ms, ...(error ? { error: String(error).slice(0, 160) } : {}) });
  if (stats.recent.length > KEEP) stats.recent.splice(0, stats.recent.length - KEEP);
}

/**
 * Drop-in for fetch(url, init) on an OANDA candles or pricing URL: the same request, fetch's own Response (or its own thrown error), plus one line
 * in the pull log. Anything else (another host, another path, a method other than GET, a body) throws before any request is made.
 */
export async function oandaRead(url, init, { fetchImpl = globalThis.fetch } = {}) {
  const href = typeof url === 'string' ? url : String(url);
  const r = readOf(href);
  if (!r) throw new Error(`core oanda: not a candles or pricing read (${(() => { try { const u = new URL(href); return u.host + u.pathname.replace(/accounts\/[^/]+/, 'accounts/…'); } catch { return 'a bad URL'; } })()})`);
  const method = String(init?.method ?? 'GET').toUpperCase();
  if (method !== 'GET' || init?.body != null) throw new Error(`core oanda: read only (refused ${method}${init?.body != null ? ' with a body' : ''})`);
  const t0 = Date.now();
  try {
    const res = await fetchImpl(url, init);
    note(r, res.status, Date.now() - t0, null);
    return res;
  } catch (e) { note(r, null, Date.now() - t0, e?.message ?? e); throw e; }
}

/** The pull log: totals, by HTTP status, by kind (candles per granularity, pricing), by instrument, the last 200 pulls. A copy, safe to serve. */
export function transportStats() {
  return JSON.parse(JSON.stringify({ ...stats, instruments: Object.keys(stats.byInstrument).length }));
}
/** Test seam. */
export function _resetStats() { Object.assign(stats, fresh()); }
