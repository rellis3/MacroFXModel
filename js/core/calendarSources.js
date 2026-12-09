// The one door to the economic and earnings calendars (core layer 0): ForexFactory's week file, Nasdaq's daily economic and
// earnings lists, and Finnhub's economic and earnings calendars. Before this file the ForexFactory file was pulled by two
// readers, Nasdaq's daily list by four and Finnhub's calendar by four, each with its own URL and fetch. Each function returns
// the parsed JSON; the reader keeps its own parse and its own failure handling (the error carries .status on an HTTP failure).
// Fetching, sharing of identical requests in flight and error text: js/core/pull.js.

import { pull, hostOf } from './pull.js';

export const HOSTS = ['nfs.faireconomy.media', 'api.nasdaq.com', 'finnhub.io'];
const FINNHUB = 'https://finnhub.io/api/v1';
export const URLS = {
  ffWeek: 'https://nfs.faireconomy.media/ff_calendar_thisweek.json',
  nasdaqEconomic: date => `https://api.nasdaq.com/api/calendar/economicevents?date=${date}`,
  nasdaqEarnings: date => `https://api.nasdaq.com/api/calendar/earnings?date=${date}`,
  nasdaqEarningsSurprise: symbol => `https://api.nasdaq.com/api/company/${encodeURIComponent(symbol)}/earnings-surprise`,
  finnhubEconomic: (from, to, key = process.env.FINNHUB_KEY) => `${FINNHUB}/calendar/economic?from=${from}&to=${to}&token=${key}`,
  finnhubEarnings: (from, to, key = process.env.FINNHUB_KEY) => `${FINNHUB}/calendar/earnings?from=${from}&to=${to}&token=${key}`,
};
const NASDAQ_HEADERS = { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' };   // Nasdaq refuses requests without a browser-like agent

/** One calendar file as JSON. Any host not in HOSTS is refused. Error text never carries the URL (the Finnhub token is in it). */
export function calFetch(url, opts = {}) {
  const host = hostOf(url);
  if (!HOSTS.includes(host)) return Promise.reject(new Error(`calendarSources: ${host || url} is not a calendar source`));
  return pull(url, { as: 'json', ...opts });
}

// ONE ForexFactory pull (2026-12-06, owner: "migrate the others"; the event-calendar compare agreed 103/103 rows and 23/23 high-impact events): the
// shared calendar (js/econCalendar.js fetchWeekEvents) and the calendar feed (server.js _refreshCalFeed) both refresh every 30 minutes and used to
// download the same file twice. A copy fetched in the last 10 minutes now serves both; each caller gets its own copy (structuredClone), so neither
// parser can change the other's rows. A test's fetchImpl always goes straight through.
export const FF_SHARE_MS = 10 * 60_000;
// ForexFactory answers 429 once one IP pulls too often (2026-12-06: a day of redeploys, each pulling at boot, left the server refused for hours,
// and every retry from a page load or a refresh kept the block going, so the event-blackout gate wrote nothing). After a 429 the file is not
// asked for again for FF_COOLDOWN_MS; callers get the same 429 error straight away. A test's fetchImpl is never held back.
export const FF_COOLDOWN_MS = 20 * 60_000;
let _ffBlockedUntil = 0;
export const ffWeek = (opts = {}) => {
  if (!opts.fetchImpl && Date.now() < _ffBlockedUntil) {
    return Promise.reject(Object.assign(new Error(`${opts.label ?? 'ForexFactory HTTP'} 429 (cooling down)`), { status: 429 }));
  }
  return calFetch(URLS.ffWeek, { timeoutMs: 20_000, ...(opts.fetchImpl ? {} : { maxAgeMs: FF_SHARE_MS, cacheTag: 'ffWeek' }), ...opts })
    .then(v => { if (!opts.fetchImpl && Array.isArray(v)) _ffSaveLastGood(v); return v && typeof v === 'object' ? structuredClone(v) : v; },
      e => { if (!opts.fetchImpl && e?.status === 429) _ffBlockedUntil = Date.now() + FF_COOLDOWN_MS; throw e; });
};

// THE LAST GOOD WEEK (2026-12-09). The calendar was held only in memory, so a restart while ForexFactory was refusing (429 on 6 Dec) left the
// event calendar with no rows for up to 20 minutes and the dataset withheld. Each good file is now saved to the store (KV FF_LAST_GOOD_KEY, only
// when it changed, at most every FF_SHARE_MS); a reader with nothing cached can ask for it with ffWeekLastGood(). It is the same file, unchanged,
// with the time it was fetched: the reader reports the pull as failed and the copy's age (the event-calendar quality reads "cached rows served").
// Copies older than FF_LAST_GOOD_MAX_MS are not handed out. The store is set by the server (setFfStore); without one nothing is saved.
export const FF_LAST_GOOD_KEY = 'ff_week_last_good_v1';
export const FF_LAST_GOOD_MAX_MS = 7 * 864e5;
let _ffStore = null, _ffLastGood = null, _ffLastSavedJson = null, _ffLastSavedAt = 0;
export function setFfStore(store) { _ffStore = store ?? null; }
function _ffSaveLastGood(rows, now = Date.now()) {
  try {
    const json = JSON.stringify(rows);
    _ffLastGood = { rows: json, savedAt: now };
    if (!_ffStore || json === _ffLastSavedJson || now - _ffLastSavedAt < FF_SHARE_MS) return;
    _ffLastSavedJson = json; _ffLastSavedAt = now;
    Promise.resolve(_ffStore.put(FF_LAST_GOOD_KEY, JSON.stringify({ savedAt: now, rows }))).catch(() => { _ffLastSavedJson = null; });
  } catch { /* the copy is a fallback: never disturbs the pull */ }
}
/** The last good ForexFactory week: { rows (a fresh copy), savedAt (ms) }, or null when none is held or it is older than FF_LAST_GOOD_MAX_MS. */
export async function ffWeekLastGood(now = Date.now()) {
  if (!_ffLastGood && _ffStore) {
    try { const raw = await _ffStore.get(FF_LAST_GOOD_KEY); const j = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null;
      if (Array.isArray(j?.rows) && Number.isFinite(j?.savedAt)) _ffLastGood = { rows: JSON.stringify(j.rows), savedAt: j.savedAt }; } catch { /* none */ }
  }
  if (!_ffLastGood || now - _ffLastGood.savedAt > FF_LAST_GOOD_MAX_MS) return null;
  return { rows: JSON.parse(_ffLastGood.rows), savedAt: _ffLastGood.savedAt };
}
export function _resetFfLastGood() { _ffStore = null; _ffLastGood = null; _ffLastSavedJson = null; _ffLastSavedAt = 0; }
export const nasdaqEconomic = (date, opts = {}) => calFetch(URLS.nasdaqEconomic(date), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const nasdaqEarnings = (date, opts = {}) => calFetch(URLS.nasdaqEarnings(date), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const nasdaqEarningsSurprise = (symbol, opts = {}) => calFetch(URLS.nasdaqEarningsSurprise(symbol), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const finnhubEconomic = (from, to, { key, ...opts } = {}) => calFetch(URLS.finnhubEconomic(from, to, key ?? process.env.FINNHUB_KEY), { timeoutMs: 10_000, ...opts });
export const finnhubEarnings = (from, to, { key, ...opts } = {}) => calFetch(URLS.finnhubEarnings(from, to, key ?? process.env.FINNHUB_KEY), { timeoutMs: 20_000, ...opts });
