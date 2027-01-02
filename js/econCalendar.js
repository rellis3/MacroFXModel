/**
 * Econ Calendar Core — Tier-1 brick: today's / this-week's scheduled economic
 * events from a FREE source (ForexFactory weekly JSON), normalized to the
 * Finnhub `economicCalendar` shape the app already consumes.
 *
 * Why this exists: Finnhub's `/calendar/economic` is a PREMIUM endpoint — a
 * free/basic key 403s on it, and every calendar consumer silently rendered
 * "no events" (the morning brief's "no tier-1 data", the today.html "Watch"
 * strip, per-pair event chips). The failure was swallowed, so the brief could
 * not tell a genuinely-quiet day from a dead feed. ForexFactory's `thisweek`
 * feed is free, needs no key, and covers the tier-1 releases + central-bank
 * events we gate on.
 *
 * Normalizes FF rows → the shape the rest of the app expects:
 *   { country (Finnhub-style code, e.g. 'US'/'EU'), event, impact (lowercase),
 *     time ("YYYY-MM-DD HH:MM:SS" UTC — same string Finnhub returns),
 *     ms (epoch), estimate, prev, actual }
 * FF's `country` field is actually a CURRENCY code ('USD'); we map it back to
 * the Finnhub country codes the downstream filters (_PAIR_NEWS_CC,
 * GATE_COUNTRIES, NEWS_CCY…) are keyed on, so nothing downstream changes.
 *
 * `fetchWeekEvents()` returns { ok, source, error, events } so callers can tell
 * a genuinely-quiet day (ok:true, events:[]) from a dead feed (ok:false) — the
 * morning brief needs that distinction to avoid declaring a data-light day when
 * the feed is just down.
 *
 * Pure-core split: `normalizeForexFactory(rows)` is pure and unit-tested on
 * synthetic rows (js/econCalendar.test.mjs, no network); only `fetchWeekEvents`
 * does I/O. Finnhub time parsing is reused from eventGateCore (not re-inlined).
 */

import { parseFinnhubTimeUTC } from './eventGateCore.js';
import { ffWeek, ffWeekLastGood, finnhubEconomic, nasdaqEconomic, URLS as CAL_URLS } from './core/calendarSources.js';   // the one door to the calendars (core layer 0)
import { parseNasdaq, etOffsetMs } from './calendarFeed.js';
import { impactIndex, weekEvents, FF_NAMES_SINCE } from './calendarAhead.js';

export const FF_URL = CAL_URLS.ffWeek;

// ForexFactory currency code → Finnhub-style calendar country code. Eurozone
// prints arrive as 'EUR' on FF (it does not split DE/FR/IT); 'EU' covers them
// in the downstream country filters, which also list 'DE' explicitly.
export const CCY_TO_COUNTRY = {
  USD: 'US', EUR: 'EU', GBP: 'GB', JPY: 'JP',
  AUD: 'AU', NZD: 'NZ', CAD: 'CA', CHF: 'CH', CNY: 'CN',
};

const _emptyToNull = v => (v == null || v === '' ? null : v);

// Epoch ms → "YYYY-MM-DD HH:MM:SS" in UTC — the exact string shape Finnhub's
// calendar returns and that today.html re-parses (it appends 'Z' itself).
export function msToCalTimeUTC(ms) {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

// ForexFactory `date` is ISO-8601 with an offset (e.g. "2026-07-14T13:30:00-04:00")
// or 'Z'. Date.parse handles both; returns epoch ms or null.
export function parseFFDate(s) {
  if (!s) return null;
  const t = Date.parse(String(s).trim());
  return Number.isFinite(t) ? t : null;
}

// Pure: normalize a ForexFactory `thisweek` array into the app's event shape.
// Rows with an unparseable date are dropped. Sorted ascending by time.
export function normalizeForexFactory(rows) {
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const ms = parseFFDate(r?.date);
    if (ms == null) continue;
    const ccy = String(r?.country ?? '').toUpperCase();
    out.push({
      country:  CCY_TO_COUNTRY[ccy] ?? ccy,               // 'USD' → 'US'; unmapped kept as-is
      event:    r?.title ?? '',
      impact:   String(r?.impact ?? '').toLowerCase(),    // high|medium|low|holiday
      time:     msToCalTimeUTC(ms),
      ms,
      estimate: _emptyToNull(r?.forecast),
      prev:     _emptyToNull(r?.previous),
      actual:   _emptyToNull(r?.actual),
    });
  }
  return out.sort((a, b) => a.ms - b.ms);
}

// Pure: normalize a Finnhub `economicCalendar` array into the same shape (used
// by the fallback path). Finnhub already gives country codes + "YYYY-MM-DD
// HH:MM:SS" UTC times.
export function normalizeFinnhub(rows) {
  const out = [];
  for (const e of Array.isArray(rows) ? rows : []) {
    const ms = parseFinnhubTimeUTC(e?.time);
    if (ms == null) continue;
    out.push({
      country:  String(e?.country ?? '').toUpperCase(),
      event:    e?.event ?? '',
      impact:   String(e?.impact ?? '').toLowerCase(),
      time:     e?.time,
      ms,
      estimate: _emptyToNull(e?.estimate),
      prev:     _emptyToNull(e?.prev),
      actual:   _emptyToNull(e?.actual),
    });
  }
  return out.sort((a, b) => a.ms - b.ms);
}

// Module-level cache — one fetch feeds every consumer (morning brief, per-pair
// snapshots, /api/events) for the TTL.
let _cache = { at: 0, res: null };
let _inflight = null, _finnhubOffUntil = 0, _impactRows = null, _failMemo = null;
// After a call where every source failed, its answer is reused for FAIL_MEMO_MS, so twenty readers do not each re-ask Nasdaq's seven days.
export const FAIL_MEMO_MS = 5 * 60_000;

/** The server hands over the rows that carry ForexFactory's names and ratings (the surprise store), used to rate Nasdaq's week. */
export function setImpactRowsProvider(fn) { _impactRows = typeof fn === 'function' ? fn : null; }

/** Start of ForexFactory's week (Sunday 00:00 New York) holding `now`, in ms. Its this-week file runs Sunday to Saturday, New York time. */
export function weekStartMs(now = Date.now()) {
  const local = now + etOffsetMs(now), d = new Date(local);
  const sunLocal = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - d.getUTCDay());
  return sunLocal - etOffsetMs(sunLocal);
}
/** Is this session's DAY inside the week these rows are for?  A Friday-night pull holds last week, so Monday is not in it (2 Jan 2027). */
export function holdsDay(events, day) {
  const t = Date.parse(`${day}T12:00:00Z`), n = new Map(); if (!Number.isFinite(t)) return false;
  for (const e of events ?? []) { const ms = Number(e?.ms); if (Number.isFinite(ms) && ms > 0) { const w = weekStartMs(ms); n.set(w, (n.get(w) ?? 0) + 1); } }
  return n.has(weekStartMs(t));
}
/** Do these events cover the week holding `now` (any row inside it)? A previous week's file has none. */
export function coversWeek(events, now = Date.now()) {
  const ws = weekStartMs(now), we = ws + 7 * 864e5;
  return (events ?? []).some(e => Number(e?.ms) >= ws && Number(e?.ms) < we);
}
const _age = (ms, now = Date.now()) => `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC (${Math.round((now - ms) / 6e4)} min old)`;

/** Nasdaq's list for each day of the week holding `now`, rated with ForexFactory's own impacts; { events, days, failed } or throws. */
async function _nasdaqWeek(now, { fetchImpl, ffRows = [] } = {}) {
  const ws = weekStartMs(now), we = ws + 7 * 864e5, nas = []; let failed = 0, lastErr = null;
  // Nasdaq's list for ?date=D is New York's day D-1 (js/calendarFeed.js parseNasdaq): the week's Sunday..Saturday is ?date= Monday..Sunday
  for (let k = 1; k <= 7; k++) {
    const d = new Date(ws + 12 * 3600e3 + k * 864e5).toISOString().slice(0, 10);
    try { nas.push(...parseNasdaq(await nasdaqEconomic(d, { timeoutMs: 12_000, label: 'Nasdaq calendar HTTP', fetchImpl }), d, { fetchMs: Date.now() })); }
    catch (e) { failed++; lastErr = e; }
    if (!fetchImpl && k < 7) await new Promise(r => setTimeout(r, 250));   // spaced, as /api/calendar-ahead asks it
  }
  if (failed === 7) throw lastErr ?? new Error('Nasdaq calendar: no day answered');
  let store = []; try { store = _impactRows ? (await _impactRows()) ?? [] : []; } catch { /* the week file's own names still rate it */ }
  const index = impactIndex([...ffRows, ...(Array.isArray(store) ? store : [])], { since: FF_NAMES_SINCE });
  return { events: weekEvents(nas, index, { from: ws, to: we }), failed };
}

/**
 * Fetch this week's scheduled events. ForexFactory (free) is primary. When it fails, in order: the week's rows already held (in memory or the
 * last good file in the store) if they cover the current week, marked stale; else Nasdaq's list for the week, rated with ForexFactory's own
 * impacts (source 'nasdaq'); else Finnhub (premium, usually 403) if a key is present; else whatever rows are held, marked stale.
 *
 * ONE FETCH FOR EVERY READER (2026-12-12): about twenty readers call this; concurrent callers share one promise, so a cold cache after a
 * restart is one pull, not twenty. After a restart a copy of the file fetched within ttlMs (kept in the store) is served without pulling.
 *
 * @returns {Promise<{ok:boolean, source:'forexfactory'|'nasdaq'|'finnhub'|null, error:string|null, events:Array, stale?:boolean}>}
 *   ok=false means the feed itself failed (distinct from a quiet week). stale=true: the rows were not fetched by this call's sources just now
 *   (a held copy), with error saying how old. Consumers degrade to stale rather than blank.
 */
export async function fetchWeekEvents(opts = {}) {
  const { ttlMs = 30 * 60_000, now = Date.now(), _fetch = fetch } = opts;
  if (_cache.res?.ok && now - _cache.at < ttlMs) return _cache.res;
  if (_fetch !== fetch) return _fetchWeek(opts);              // a test's fake: never shared
  if (_failMemo && now >= _failMemo.from && now < _failMemo.until) return _failMemo.res;
  if (!_inflight) _inflight = _fetchWeek(opts).then(r => { _failMemo = r.ok ? null : { from: now, until: now + FAIL_MEMO_MS, res: r }; return r; })
    .finally(() => { _inflight = null; });
  return _inflight;
}

async function _fetchWeek({ finnhubKey, ttlMs = 30 * 60_000, now = Date.now(), _fetch = fetch } = {}) {
  const fetchImpl = _fetch === fetch ? undefined : _fetch;   // a test's fake goes straight through
  // After a restart: the copy in the store, if it was fetched within the cache's life and is this week's, is what a pull would give.
  let lg = null;
  if (!_cache.res && !fetchImpl) {
    try { lg = await ffWeekLastGood(now); } catch { lg = null; }
    if (lg && now - lg.fetchedAt < ttlMs) {
      const events = normalizeForexFactory(lg.rows);
      if (coversWeek(events, now)) { const res = { ok: true, source: 'forexfactory', error: null, events }; _cache = { at: lg.fetchedAt, res }; return res; }
    }
  }

  // Primary: ForexFactory
  let ffErr = null;
  try {
    const rows = await ffWeek({ headers: { 'User-Agent': 'MacroFXDashboard/1.0' }, timeoutMs: 12_000, label: 'ForexFactory HTTP', fetchImpl });
    if (Array.isArray(rows)) {
      const res = { ok: true, source: 'forexfactory', error: null, events: normalizeForexFactory(rows) };
      _cache = { at: now, res };
      return res;
    }
    ffErr = 'ForexFactory: non-array payload';
  } catch (e) {
    ffErr = e.status ? e.message : `ForexFactory: ${e.message}`;
  }

  // What is held: the cached week, else the last good file the door saved (a restart while ForexFactory refuses, 2026-12-09).
  let held = _cache.res?.events?.length ? { events: _cache.res.events, at: _cache.res.fetchedAt ?? _cache.at, source: _cache.res.source } : null;
  if (!held && !fetchImpl) {
    try { lg ??= await ffWeekLastGood(now); } catch { lg = null; }
    if (lg) {
      held = { events: normalizeForexFactory(lg.rows), at: lg.savedAt, source: 'forexfactory', lastGood: true };
      _cache = { at: 0, res: { ok: true, source: 'forexfactory', error: null, events: held.events, fetchedAt: lg.savedAt } };   // at 0: the next call tries again
    }
  }
  const stale = extra => ({ ok: false, source: null, stale: true, staleSource: held.source ?? null, error: `${ffErr}${extra}; serving ${held.lastGood ? 'the last good ForexFactory file' : `the ${held.source ?? 'cached'} rows`}${held.at ? `, saved ${_age(held.at, now)}` : ''}`, events: held.events });
  // a held ForexFactory week is served as it is; a held Nasdaq week is asked for again (its actuals fill in), and kept if Nasdaq fails too
  if (held && held.source !== 'nasdaq' && coversWeek(held.events, now)) return stale('');

  // Fallback 1: Nasdaq's week, rated with ForexFactory's own impacts (the held file's names help rate it)
  try {
    const ffRows = (held?.source === 'forexfactory' ? held.events : []).map(e => ({ country: e.country, event: e.event, impact: e.impact, ms: e.ms }));
    const nq = await _nasdaqWeek(now, { fetchImpl, ffRows });
    if (nq.events.length) {
      const res = { ok: true, source: 'nasdaq', error: null, events: nq.events, fallbackFrom: ffErr,
        note: `ForexFactory failed (${ffErr}); Nasdaq's list for the week, rated with ForexFactory's own impact, unmatched releases left out${nq.failed ? `; ${nq.failed} of 7 days did not answer` : ''}` };
      _cache = { at: now, res };
      return res;
    }
    ffErr = `${ffErr}; Nasdaq: no rated rows for the week`;
  } catch (e) {
    ffErr = `${ffErr}; ${e.status ? e.message : `Nasdaq: ${e.message}`}`;
  }

  // Fallback 2: Finnhub (only worth trying if a key exists; free plans answer 403, so after a 403 it is not asked again for a day)
  if (finnhubKey && (fetchImpl || now >= _finnhubOffUntil)) {
    try {
      const from = new Date(now).toISOString().slice(0, 10);
      const to   = new Date(now + 6 * 864e5).toISOString().slice(0, 10);
      const j = await finnhubEconomic(from, to, { key: finnhubKey, timeoutMs: 10_000, label: 'Finnhub HTTP', fetchImpl });
      const res = { ok: true, source: 'finnhub', error: null, events: normalizeFinnhub(j.economicCalendar ?? []) };
      _cache = { at: now, res };
      return res;
    } catch (e) {
      if (!fetchImpl && (e.status === 401 || e.status === 403)) _finnhubOffUntil = now + 864e5;
      ffErr = e.status ? `${ffErr}; ${e.message}` : `${ffErr}; Finnhub: ${e.message}`;
    }
  }

  // Every source down: surface the failure, degrade to stale events if any (an older week's rows, marked so).
  if (held) return stale(coversWeek(held.events, now) ? '' : ' (an earlier week: the current week is not held)');
  return { ok: false, source: null, error: ffErr, events: [] };
}

/**
 * The rows the hourly surprise refresh may work from (validation 2026-12-11). fetchWeekEvents returns ok:false WITH the cached or last-good
 * week when ForexFactory refuses the server; the refresh threw on ok:false, so no actual (FRED, statistics offices, Nasdaq) was stored for as
 * long as the refusal lasted. Those rows carry the week's releases and times, which is all the fills need. Throws only when there are none.
 * Returns { events, stale: error text or null }.
 */
export function refreshRows(r) {
  const events = Array.isArray(r?.events) ? r.events : [];
  if (r?.ok) return { events, stale: null };
  if (!events.length) throw new Error(`calendar feed unavailable: ${r?.error || 'unknown'}`);
  return { events, stale: r?.error || 'calendar feed failed; using the held week' };
}

// Test seam — reset the module cache between unit tests.
export function _resetCache() { _cache = { at: 0, res: null }; _inflight = null; _finnhubOffUntil = 0; _failMemo = null; }
