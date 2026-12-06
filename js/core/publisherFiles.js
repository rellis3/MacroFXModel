// The one door to the data files that fund issuers and researchers publish (core layer 0): the gold trusts' own holdings
// (SPDR's GLD archive workbook and the iShares IAU product page) and the Caldara-Iacoviello daily geopolitical risk index.
// They are not official statistics (js/core/officialStats.js) and not a market API; each is one public file read on a timer.
//
//   pubFetch(url, opts)  one file through js/core/pull.js (options, sharing of identical requests in flight, error text there).
//     No default headers: each reader sends the ones it always sent. Any host not listed in HOSTS is refused.
//   URLS  the one place these addresses live.

import { pull, hostOf } from './pull.js';

export const HOSTS = ['api.spdrgoldshares.com', 'www.ishares.com', 'www.matteoiacoviello.com'];

export const URLS = {
  /** SPDR Gold Shares GLD: the historical archive workbook (xlsx, daily since 2004). */
  spdrGld: 'https://api.spdrgoldshares.com/api/v1/historical-archive?product=gld&exchange=NYSE&lang=en',
  /** iShares Gold Trust IAU: the product page ('Tonnes in Trust', 'Net Assets of Fund'). */
  isharesIau: 'https://www.ishares.com/us/products/239561/ishares-gold-trust-fund',
  /** Caldara-Iacoviello daily geopolitical risk index, recent file (xls). */
  gprDaily: 'https://www.matteoiacoviello.com/gpr_files/data_gpr_daily_recent.xls',
};

/** One published file through the shared download routine (js/core/pull.js). Refuses any other host. */
export function pubFetch(url, opts = {}) {
  const host = hostOf(url);
  if (!HOSTS.includes(host)) return Promise.reject(new Error(`publisherFiles: ${host || url} is not a listed publisher file`));
  return pull(url, opts);
}
