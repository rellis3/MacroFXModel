// The one door to Cboe's public data (core layer 0): cdn.cboe.com. Two kinds of file:
//   the daily index history CSVs (VIX, VXN, VIX3M, GVZ, DSPX, ...: DATE,OPEN,HIGH,LOW,CLOSE or DATE,VALUE), and
//   the delayed option chains (per-contract quotes, open interest and implied vol, JSON).
// Before this file six readers built the CSV address and seven the chain address, each with its own fetch.
//
//   cboeFetch(url, opts)  one file through js/core/pull.js (options, in-flight sharing and error text there). Any host not
//     in HOSTS is refused. No default headers: each reader passes the ones it always sent.
//   dailyCsv(sym, opts)   the history CSV as text.
//   chain(sym, opts)      the option chain JSON. Default headers CHAIN_HEADERS (what every chain reader sent).
//   URLS                  the one place the addresses live.

import { pull, hostOf } from './pull.js';

export const HOSTS = ['cdn.cboe.com'];
const CDN = 'https://cdn.cboe.com/api/global';

export const URLS = {
  /** Daily history CSV of a Cboe index, sym e.g. 'VIX', 'VIX3M', 'GVZ'. */
  daily: sym => `${CDN}/us_indices/daily_prices/${sym}_History.csv`,
  /** Delayed option chain JSON, sym e.g. '_SPX' (indices carry a leading underscore), 'SPY'. */
  chain: sym => `${CDN}/delayed_quotes/options/${sym}.json`,
};

export const CHAIN_HEADERS = { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' };

/** One Cboe file through the shared download routine. Refuses any other host. */
export function cboeFetch(url, opts = {}) {
  const host = hostOf(url);
  if (!HOSTS.includes(host)) return Promise.reject(new Error(`cboe: ${host || url} is not a Cboe source`));
  return pull(url, opts);
}

export const dailyCsv = (sym, opts = {}) => cboeFetch(URLS.daily(sym), opts);
export const chain = (sym, { headers = CHAIN_HEADERS, ...opts } = {}) => cboeFetch(URLS.chain(sym), { as: 'json', headers, ...opts });

export { stats, _resetForTest } from './pull.js';
