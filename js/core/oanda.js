// js/core/oanda.js: CORE BRAIN, layer 0. THE ONE READ DOOR TO OANDA PRICES: every candle and pricing pull the server makes goes through oandaRead,
// a drop-in for fetch(url, init).
//
// WHY THIS FILE EXISTS (2026-12-05, plans/archive/core_duplicate_reads.md: OANDA candles were pulled by about 48 separate fetch sites in server.js and the
// modules, each with its own URL, granularity, count, timeout and parse). Like js/core/fred.js it changes none of that (owner: "use data in the same
// way as previously, just coupled"): it returns fetch's own Response untouched, so every reader parses exactly what it parsed before. It adds the
// one place that sees every price pull (how many, which instrument and granularity, how many failed: transportStats, served at
// /api/core/oanda-pulls), and the place a shared bar cache goes later, once proven identical.
//
// READ ONLY, BY CONSTRUCTION. Only GET, only an OANDA REST host, only the paths /v3/instruments/{i}/candles, /v3/instruments/{i}/positionBook
// and orderBook, /v3/accounts/{id}/pricing and /v3/accounts/{id}/instruments. An order,
// trade, position or any write throws here before a request is made: this door can never trade. Order code keeps its own fetch and never comes
// through this file. The account id and the key never enter the log (the instrument and granularity only).
//
// Pure apart from the fetch it is handed (fetchImpl for tests); no clock except Date.now for the pull log. Tested in js/core/oanda.test.mjs.

export const HOSTS = new Set(['api-fxtrade.oanda.com', 'api-fxpractice.oanda.com']);
const CANDLES = /^\/v3\/instruments\/([^/]+)\/candles$/, PRICING = /^\/v3\/accounts\/[^/]+\/pricing$/;
const BOOK = /^\/v3\/instruments\/([^/]+)\/(positionBook|orderBook)$/, ACCT_INSTRUMENTS = /^\/v3\/accounts\/[^/]+\/instruments$/;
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
  const b = BOOK.exec(u.pathname);
  if (b) return { kind: b[2], instrument: decodeURIComponent(b[1]), gran: null };
  if (ACCT_INSTRUMENTS.test(u.pathname)) return { kind: 'instruments', instrument: 'account', gran: null };
  return null;
}

function note(r, status, ms, error) {
  const now = Date.now(), at = new Date(now).toISOString();
  stats.since ??= at; stats.pulls++;
  const bad = error || !(status >= 200 && status < 300);
  if (error) stats.thrown++; else if (bad) stats.failed++; else stats.succeeded++;
  const k = error ? 'error' : String(status);
  stats.byStatus[k] = (stats.byStatus[k] ?? 0) + 1;
  const kind = r.kind === 'candles' ? `candles ${r.gran}` : r.kind;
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
export function _resetStats() { Object.assign(stats, fresh()); shared.clear(); inflight.clear(); }

// ── THE PRICE SERVICE (2026-12-05, plans/DATA_REVIEW.md step 1) ─────────────────────────────────────────────────────────────────────
// One place builds every OANDA price request: the host (OANDA_ENV), the key, the URL, the timeout and the status check. Callers get OANDA's own
// candles / prices array back and keep their own conversion into bars, so no reader's numbers change. Two kinds of sharing:
//   in flight  the same request made while an identical one is still running waits for that one (same request, same answer);
//   maxAgeMs   a caller that already kept its own cache for N ms passes N and reads the one shared cache instead (default 0: always fresh).
const LIVE = 'https://api-fxtrade.oanda.com', PRACTICE = 'https://api-fxpractice.oanda.com';
/** The REST host for this server: practice when OANDA_ENV=practice, else live. */
export const oandaBase = () => ((process.env.OANDA_ENV || 'live') === 'practice' ? PRACTICE : LIVE);
const auth = () => ({ Authorization: `Bearer ${process.env.OANDA_KEY}` });
const shared = new Map(), inflight = new Map(), SHARED_MAX = 400;
// No key: thrown before any request, with status 401, which is what OANDA answered the old hand-built requests that sent 'Bearer undefined'
// (so every reader that handled a failed status handles this the same way it always did).
const noKey = msg => Object.assign(new Error(msg), { status: 401 });
/** A query object in the caller's key order -> 'k=v&k=v' (values URI-encoded; undefined / null keys left out). */
export const queryOf = q => Object.entries(q).filter(([, v]) => v != null).map(([k, v]) => `${k}=${encodeURIComponent(v instanceof Date ? v.toISOString() : String(v))}`).join('&');

async function readJson(url, timeoutMs, maxAgeMs, fetchImpl, label = 'OANDA HTTP') {
  if (maxAgeMs > 0) { const hit = shared.get(url); if (hit && Date.now() - hit.at < maxAgeMs) return hit.body; }
  if (inflight.has(url)) return inflight.get(url);
  const p = (async () => {
    const res = await oandaRead(url, { headers: auth(), ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}) }, { fetchImpl });
    if (!res.ok) { const body = await res.text?.().catch(() => '') ?? ''; const e = new Error(typeof label === 'function' ? label(res.status, body) : `${label} ${res.status}`); e.status = res.status; e.body = body; throw e; }
    const body = await res.json();
    shared.set(url, { at: Date.now(), body });
    if (shared.size > SHARED_MAX) shared.delete(shared.keys().next().value);
    return body;
  })();
  inflight.set(url, p);
  try { return await p; } finally { inflight.delete(url); }
}

/**
 * OANDA candles for one instrument. `query` = { granularity, count, from, to, price, ... } in the order the URL should carry them.
 * `label` sets the error text on a non-2xx: `${label} ${status}` (default 'OANDA HTTP'), or label(status, bodyText) when a function, so a
 * reader keeps its own message. The error carries .status and .body (OANDA's reply text).
 * Returns OANDA's `candles` array exactly as sent (shared between callers: map it, never change it in place). Throws when OANDA_KEY is
 * missing, on a non-2xx (err.status set) or on a network error / timeout.
 */
export async function candles(instrument, query, { timeoutMs = 0, maxAgeMs = 0, label, fetchImpl = globalThis.fetch } = {}) {
  if (!process.env.OANDA_KEY) throw noKey('OANDA_KEY not configured');
  const url = `${oandaBase()}/v3/instruments/${encodeURIComponent(instrument)}/candles?${queryOf(query)}`;
  return (await readJson(url, timeoutMs, maxAgeMs, fetchImpl, label)).candles ?? [];
}

/** OANDA live prices for a list of instruments (one call). Returns OANDA's `prices` array. Same failure rules as candles; needs OANDA_ACCOUNT_ID. */
export async function pricing(instruments, { timeoutMs = 0, maxAgeMs = 0, label, fetchImpl = globalThis.fetch } = {}) {
  if (!process.env.OANDA_KEY || !process.env.OANDA_ACCOUNT_ID) throw noKey('OANDA_KEY / OANDA_ACCOUNT_ID not configured');
  const list = (Array.isArray(instruments) ? instruments : [instruments]).map(encodeURIComponent).join('%2C');
  const url = `${oandaBase()}/v3/accounts/${process.env.OANDA_ACCOUNT_ID}/pricing?instruments=${list}`;
  return (await readJson(url, timeoutMs, maxAgeMs, fetchImpl, label)).prices ?? [];
}

/** An instrument's position or order book (`kind` 'positionBook' | 'orderBook'): OANDA's book object. Same failure rules as candles. */
export async function book(instrument, kind = 'positionBook', { timeoutMs = 0, maxAgeMs = 0, label, fetchImpl = globalThis.fetch } = {}) {
  if (!process.env.OANDA_KEY) throw noKey('OANDA_KEY not configured');
  const url = `${oandaBase()}/v3/instruments/${encodeURIComponent(instrument)}/${kind}`;
  return (await readJson(url, timeoutMs, maxAgeMs, fetchImpl, label))[kind];
}

/** The account's tradeable instruments with their financing (swap) rates: OANDA's `instruments` array. Needs OANDA_ACCOUNT_ID. */
export async function accountInstruments({ timeoutMs = 0, maxAgeMs = 0, label, fetchImpl = globalThis.fetch } = {}) {
  if (!process.env.OANDA_KEY || !process.env.OANDA_ACCOUNT_ID) throw noKey('OANDA_KEY / OANDA_ACCOUNT_ID not configured');
  const url = `${oandaBase()}/v3/accounts/${process.env.OANDA_ACCOUNT_ID}/instruments`;
  return (await readJson(url, timeoutMs, maxAgeMs, fetchImpl, label)).instruments ?? [];
}
