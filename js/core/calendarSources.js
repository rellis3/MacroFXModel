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
// and every retry from a page load or a refresh kept the block going, so the event-blackout gate wrote nothing). After a refusal the file is not
// asked for again until the back-off ends; callers get the same error straight away. A test's fetchImpl is never held back.
// BACK-OFF (2026-12-12, the calendar blank on the live site while ForexFactory kept answering 429): the wait was a flat 20 minutes, held only in
// memory, so every deploy forgot it and pulled again at boot. Now: a refusal (429/403/503) waits FF_COOLDOWN_MS, doubling with each refusal in a
// row up to FF_MAX_BACKOFF_MS, never less than the host's own Retry-After; any other failure (timeout, a 5xx) waits FF_ERROR_WAIT_MS, doubling the
// same way. The state is kept in the store (FF_BACKOFF_KEY, written only on a failure and on the first success after one), so a restart honours it.
export const FF_COOLDOWN_MS = 20 * 60_000;
export const FF_ERROR_WAIT_MS = 5 * 60_000;
export const FF_MAX_BACKOFF_MS = 3 * 3600_000;
export const FF_BACKOFF_KEY = 'ff_week_backoff_v1';
let _ffBackoff = { until: 0, fails: 0, status: null }, _ffBackoffLoaded = false;
/** Retry-After (seconds, or an HTTP date) -> ms to wait, or 0. */
export function retryAfterMs(v, now = Date.now()) {
  if (v == null || v === '') return 0;
  const s = String(v).trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s) * 1000);
  const t = Date.parse(s); return Number.isFinite(t) ? Math.max(0, t - now) : 0;
}
/** The wait after this failure, given the refusals in a row before it (pure). */
export function ffBackoffMs(err, failsBefore = 0, now = Date.now()) {
  const refused = [429, 403, 503].includes(err?.status);
  const base = (refused ? FF_COOLDOWN_MS : FF_ERROR_WAIT_MS) * 2 ** Math.min(Math.max(0, failsBefore), 8);
  return Math.min(FF_MAX_BACKOFF_MS, Math.max(base, retryAfterMs(err?.retryAfter, now)));
}
async function _ffLoadBackoff() {
  if (_ffBackoffLoaded) return; _ffBackoffLoaded = true;
  if (!_ffStore) return;
  try { const raw = await _ffStore.get(FF_BACKOFF_KEY); const j = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null;
    if (Number.isFinite(j?.until) && j.until > _ffBackoff.until) _ffBackoff = { until: j.until, fails: Number(j.fails) || 0, status: j.status ?? null }; } catch { /* none kept */ }
}
function _ffSaveBackoff() { if (_ffStore) Promise.resolve(_ffStore.put(FF_BACKOFF_KEY, JSON.stringify(_ffBackoff))).catch(() => {}); }
/** The back-off as it stands: { until (ms), fails (in a row), status (the last refusal's HTTP status) }. */
export const ffBackoff = () => ({ ..._ffBackoff });
export const ffWeek = async (opts = {}) => {
  if (!opts.fetchImpl) {
    await _ffLoadBackoff();
    if (Date.now() < _ffBackoff.until) {
      const st = _ffBackoff.status ?? 429, mins = Math.ceil((_ffBackoff.until - Date.now()) / 6e4);
      throw Object.assign(new Error(`${opts.label ?? 'ForexFactory HTTP'} ${st} (backing off, next try in ${mins} min)`), { status: st, backoff: true });
    }
  }
  return calFetch(URLS.ffWeek, { timeoutMs: 20_000, ...(opts.fetchImpl ? {} : { maxAgeMs: FF_SHARE_MS, cacheTag: 'ffWeek' }), ...opts })
    .then(v => {
      if (!opts.fetchImpl) {
        if (_ffBackoff.fails || _ffBackoff.until) { _ffBackoff = { until: 0, fails: 0, status: null }; _ffSaveBackoff(); }
        if (Array.isArray(v)) _ffSaveLastGood(v);
      }
      return v && typeof v === 'object' ? structuredClone(v) : v;
    }, e => {
      if (!opts.fetchImpl && !e?.backoff) {
        const now = Date.now();
        // only the first failure of a shared download counts (callers that shared it see the same error once each)
        if (now >= _ffBackoff.until) { _ffBackoff = { until: now + ffBackoffMs(e, _ffBackoff.fails, now), fails: _ffBackoff.fails + 1, status: e?.status ?? null }; _ffSaveBackoff(); }
      }
      throw e;
    });
};

// THE LAST GOOD WEEK (2026-12-09). The calendar was held only in memory, so a restart while ForexFactory was refusing (429 on 6 Dec) left the
// event calendar with no rows for up to 20 minutes and the dataset withheld. Each good file is now saved to the store (KV FF_LAST_GOOD_KEY, only
// when it changed, at most every FF_SHARE_MS); a reader with nothing cached can ask for it with ffWeekLastGood(). It is the same file, unchanged,
// with the time it was fetched: the reader reports the pull as failed and the copy's age (the event-calendar quality reads "cached rows served").
// Copies older than FF_LAST_GOOD_MAX_MS are not handed out. The store is set by the server (setFfStore); without one nothing is saved.
// fetchedAt (2026-12-12): the copy is also re-saved, unchanged, once FF_REFETCH_SAVE_MS has passed, so its fetchedAt says how fresh it is; the
// shared calendar serves a copy fetched within its 30-minute cache after a restart instead of pulling again (161 deploys in a day were 161 pulls).
export const FF_LAST_GOOD_KEY = 'ff_week_last_good_v1';
export const FF_LAST_GOOD_MAX_MS = 7 * 864e5;
export const FF_REFETCH_SAVE_MS = 25 * 60_000;
let _ffStore = null, _ffLastGood = null, _ffLastSavedJson = null, _ffLastSavedAt = 0;
export function setFfStore(store) { _ffStore = store ?? null; _ffBackoffLoaded = false; }
function _ffSaveLastGood(rows, now = Date.now()) {
  try {
    const json = JSON.stringify(rows), changed = json !== _ffLastGood?.rows;
    _ffLastGood = { rows: json, savedAt: changed || !_ffLastGood ? now : _ffLastGood.savedAt, fetchedAt: now };
    if (!_ffStore || now - _ffLastSavedAt < FF_SHARE_MS) return;
    if (json === _ffLastSavedJson && now - _ffLastSavedAt < FF_REFETCH_SAVE_MS) return;
    _ffLastSavedJson = json; _ffLastSavedAt = now;
    Promise.resolve(_ffStore.put(FF_LAST_GOOD_KEY, JSON.stringify({ savedAt: _ffLastGood.savedAt, fetchedAt: now, rows }))).catch(() => { _ffLastSavedJson = null; });
  } catch { /* the copy is a fallback: never disturbs the pull */ }
}
/** The last good ForexFactory week: { rows (a fresh copy), savedAt (ms, when its content last changed), fetchedAt (ms, when it was last
 *  fetched) }, or null when none is held or it is older than FF_LAST_GOOD_MAX_MS. */
export async function ffWeekLastGood(now = Date.now()) {
  if (!_ffLastGood && _ffStore) {
    try { const raw = await _ffStore.get(FF_LAST_GOOD_KEY); const j = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null;
      if (Array.isArray(j?.rows) && Number.isFinite(j?.savedAt)) _ffLastGood = { rows: JSON.stringify(j.rows), savedAt: j.savedAt, fetchedAt: Number.isFinite(j.fetchedAt) ? j.fetchedAt : j.savedAt }; } catch { /* none */ }
  }
  if (!_ffLastGood || now - _ffLastGood.savedAt > FF_LAST_GOOD_MAX_MS) return null;
  return { rows: JSON.parse(_ffLastGood.rows), savedAt: _ffLastGood.savedAt, fetchedAt: _ffLastGood.fetchedAt ?? _ffLastGood.savedAt };
}
export function _resetFfLastGood() { _ffStore = null; _ffLastGood = null; _ffLastSavedJson = null; _ffLastSavedAt = 0; _ffBackoff = { until: 0, fails: 0, status: null }; _ffBackoffLoaded = false; }
export const nasdaqEconomic = (date, opts = {}) => calFetch(URLS.nasdaqEconomic(date), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const nasdaqEarnings = (date, opts = {}) => calFetch(URLS.nasdaqEarnings(date), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const nasdaqEarningsSurprise = (symbol, opts = {}) => calFetch(URLS.nasdaqEarningsSurprise(symbol), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const finnhubEconomic = (from, to, { key, ...opts } = {}) => calFetch(URLS.finnhubEconomic(from, to, key ?? process.env.FINNHUB_KEY), { timeoutMs: 10_000, ...opts });
export const finnhubEarnings = (from, to, { key, ...opts } = {}) => calFetch(URLS.finnhubEarnings(from, to, key ?? process.env.FINNHUB_KEY), { timeoutMs: 20_000, ...opts });
