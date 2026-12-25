// js/anonGate.js: what a caller with NO login may read from /api. Pure: no fetch, no env. Tested by js/anonGate.test.mjs.
//
// Why (owner, 2026-12-22, after the site review): the pages sit behind the login but /api/* does not, and the repo is public, so anyone could
// read the owner's real trades (/api/trade-history), the model spend and the ops ledgers by typing the route. The bots, the laptop jobs and the
// signal copier call /api without a cookie (KV reads and writes, forecasts, quotes), so the whole API cannot be closed in one step without
// handing each of them a key first. This module is step one:
//   1. ENFORCED now: GETs under ANON_PRIVATE (P&L, trades, cost, ops ledgers) need the owner's login, a service token, or to come from the
//      server itself. No script in the repo reads these except three hand-run analysis scripts, which can send the token.
//   2. RECORDED, not blocked: every other call with no login that writes (any non-GET) or reads an owner-data prefix. The record
//      (/api/anon-calls, owner only) is the list of callers that need a key before the rest is closed.
// Never add a prefix to ANON_PRIVATE that a bot or laptop job reads: check the record first.

/** GET prefixes that hold the owner's own money, trades, costs or ops records. A caller with no login is refused. */
export const ANON_PRIVATE = [
  '/api/trade-history',     // real positions: symbol, lots, prices, profit
  '/api/ai-spend', '/api/ai-config', '/api/agents',   // model spend, model routing and switches
  '/api/egress-audit', '/api/monitor',                // deploy and data-transfer history, monitor state
  '/api/fleet-portfolio', '/api/allocation', '/api/ledger', '/api/combine', '/api/mve-book', '/api/decision-audit',   // books and P&L
  '/api/desk-paper', '/api/desk-journal', '/api/anon-calls',
];

/** Closed to a caller with no login for reading AND writing (owner, 2026-12-25): the hedge records hold tickets, lots, open prices and account logins, and an open write
 *  could add or change them. bot/position_hedge_bot.py sends the service token when API_SERVICE_TOKEN is set where it runs; without it only its log line is lost, never a trade. */
export const ANON_CLOSED = ['/api/hedge-audit'];

/** Owner-data prefixes that are only RECORDED for now (bots and laptop jobs read some of them without a login). */
export const ANON_WATCHED = ['/api/kv', '/api/bot-', '/api/telegram', '/api/services', '/api/r2', '/api/desk-', '/api/oi-bot', '/api/max-copier',
  '/api/volatility-', '/api/hedge-', '/api/signal-', '/api/trade-', '/api/system-', '/api/research-'];

// lower case: Express matches routes whatever the case, so /api/Trade-History reached the route while this list let it past (2026-12-25)
const pathOf = u => { const s = String(u ?? '').toLowerCase(); const i = s.indexOf('?'); return (i < 0 ? s : s.slice(0, i)).replace(/\/+$/, '') || '/'; };
const under = (path, p) => path === p || path.startsWith(p + '/') || (p.endsWith('-') && path.startsWith(p));

/**
 * What to do with one /api call. who: { owner, viewer, token, loopback } (booleans). Returns 'allow' | 'deny' | 'record'.
 * 'record' means allow and note the caller. A logged-in or token-bearing caller, and the server calling itself, are always 'allow'.
 */
export function anonDecision(method, url, who = {}) {
  const path = pathOf(url);
  if (!path.startsWith('/api/')) return 'allow';
  if (who.owner || who.token || who.loopback || who.viewer) return 'allow';   // a viewer is held by js/deskAccess.js, not here
  const m = String(method ?? 'GET').toUpperCase();
  const read = m === 'GET' || m === 'HEAD' || m === 'OPTIONS';
  if (ANON_CLOSED.some(p => under(path, p))) return 'deny';
  if (read && ANON_PRIVATE.some(p => under(path, p))) return 'deny';
  if (!read) return 'record';
  return ANON_WATCHED.some(p => under(path, p)) ? 'record' : 'allow';
}

/** Is this a call the server made to itself? Loopback socket and no proxy header (the host's proxy adds one to every outside request). */
export function isLoopback(remoteAddress, forwardedFor) {
  if (forwardedFor) return false;
  const a = String(remoteAddress ?? '');
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

/** Constant-time compare of a presented service token with the configured one. An unset or short (< 24 characters) configured token never matches. */
export function tokenOk(presented, configured) {
  const a = String(presented ?? '').replace(/^Bearer\s+/i, '').trim(), b = String(configured ?? '').trim();
  if (b.length < 24 || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** A small counter of no-login calls: key = method + first three path parts + caller kind. Capped so a scanner cannot grow it. */
export function makeAnonLog(cap = 400) {
  const rows = new Map();
  const kind = ua => { const s = String(ua ?? '').toLowerCase(); return !s ? 'no agent' : /python|requests|aiohttp|httpx/.test(s) ? 'python' : /node|undici|axios/.test(s) ? 'node' : /curl|wget/.test(s) ? 'curl' : /mozilla/.test(s) ? 'browser' : s.slice(0, 24); };
  return {
    note(method, url, ua, now = Date.now()) {
      const key = `${String(method).toUpperCase()} ${pathOf(url).split('/').slice(0, 4).join('/')} · ${kind(ua)}`;
      const r = rows.get(key);
      if (r) { r.n++; r.last = now; return; }
      if (rows.size >= cap) return;
      rows.set(key, { n: 1, first: now, last: now });
    },
    load(saved) { for (const [k, v] of Object.entries(saved ?? {})) if (!rows.has(k) && rows.size < cap && v && Number.isFinite(v.n)) rows.set(k, { n: v.n, first: v.first, last: v.last }); },
    dump() { return Object.fromEntries(rows); },
    list() { return [...rows].map(([key, v]) => ({ key, n: v.n, first: new Date(v.first).toISOString(), last: new Date(v.last).toISOString() })).sort((a, b) => b.n - a.n); },
    get size() { return rows.size; },
  };
}
