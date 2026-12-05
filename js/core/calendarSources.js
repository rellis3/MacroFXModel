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

export const ffWeek = (opts = {}) => calFetch(URLS.ffWeek, { timeoutMs: 20_000, ...opts });
export const nasdaqEconomic = (date, opts = {}) => calFetch(URLS.nasdaqEconomic(date), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const nasdaqEarnings = (date, opts = {}) => calFetch(URLS.nasdaqEarnings(date), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const nasdaqEarningsSurprise = (symbol, opts = {}) => calFetch(URLS.nasdaqEarningsSurprise(symbol), { headers: NASDAQ_HEADERS, timeoutMs: 20_000, ...opts });
export const finnhubEconomic = (from, to, { key, ...opts } = {}) => calFetch(URLS.finnhubEconomic(from, to, key ?? process.env.FINNHUB_KEY), { timeoutMs: 10_000, ...opts });
export const finnhubEarnings = (from, to, { key, ...opts } = {}) => calFetch(URLS.finnhubEarnings(from, to, key ?? process.env.FINNHUB_KEY), { timeoutMs: 20_000, ...opts });
