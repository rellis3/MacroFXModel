// The one door to the US official sources (core layer 0): the Federal Reserve Board, the New York Fed, the Cleveland Fed,
// the US Treasury (TreasuryDirect auctions, Fiscal Data daily statement, TIC), the OFR, the BLS and the CFTC.
// Before this file each reader built its own URL and its own fetch.
//
//   usFetch(url, opts)  one file or API answer through js/core/pull.js (options, in-flight sharing and error text there).
//     Any host not in HOSTS is refused. No default headers: each reader passes the ones it always sent.
//     opts.body sends a POST (the BLS query API).
//   URLS  the one place the addresses live: each reader asks for its address here.
//
// Not here, on purpose: the Fed's statement, minutes, Beige Book and speech fetchers (one document fetcher per bank, as for
// every other bank) and the RSS feed lists; the fiscal-events page reader (home.treasury.gov with gov.uk and obr.uk, one
// conditional HTML fetcher that also needs the final address after redirects).

import { pull, hostOf } from './pull.js';

export const HOSTS = ['www.federalreserve.gov', 'markets.newyorkfed.org', 'www.clevelandfed.org', 'www.treasurydirect.gov',
  'api.fiscaldata.treasury.gov', 'ticdata.treasury.gov', 'data.financialresearch.gov', 'api.bls.gov', 'publicreporting.cftc.gov',
  'home.treasury.gov'];   // the daily par yield curve CSV only (js/yield2y.js); the fiscal-events page reader keeps its own fetcher

const q = query => (query ? `?${query}` : '');
const TD = 'https://www.treasurydirect.gov/TA_WS/securities';

export const URLS = {
  /** Federal Reserve Board public calendar (speeches, testimony, FOMC, Beige Book). */
  fedCalendar: 'https://www.federalreserve.gov/json/calendar.json',
  /** NY Fed reference rates, path e.g. 'secured/sofr', 'unsecured/effr'; dates YYYY-MM-DD. */
  nyfedRates: (path, from, to) => `https://markets.newyorkfed.org/api/rates/${path}/search.json?startDate=${from}&endDate=${to}`,
  /** NY Fed reverse repo operations. */
  nyfedRrp: (from, to) => `https://markets.newyorkfed.org/api/rp/reverserepo/propositions/search.json?startDate=${from}&endDate=${to}`,
  /** Cleveland Fed inflation nowcast (monthly chart file). */
  clevelandNowcast: 'https://www.clevelandfed.org/-/media/files/webcharts/inflationnowcasting/nowcast_month.json?sc_lang=en',
  /** TreasuryDirect auctions already held; query after format=json, e.g. 'type=Note&pagesize=400'. */
  tdAuctioned: query => `${TD}/auctioned?format=json${query ? `&${query}` : ''}`,
  /** TreasuryDirect announced upcoming auctions. */
  tdUpcoming: `${TD}/upcoming?format=json`,
  /** Fiscal Data, Daily Treasury Statement operating cash balance (the TGA); query as a string. */
  dtsCash: query => `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance${q(query)}`,
  /** Fiscal Data, Debt to the Penny: the US government's total debt each working day; query as a string. */
  debtToPenny: query => `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny${q(query)}`,
  /** Treasury daily par yield curve for one calendar year, CSV, newest row first (posted the same evening; FRED republishes it a day later as DGS1MO..DGS30). */
  treasuryParCurve: year => `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${year}&page&_format=csv`,
  /** Treasury daily par REAL yield curve (TIPS), same file shape; FRED republishes the 10 YR column later as DFII10. */
  treasuryRealCurve: year => `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=daily_treasury_real_yield_curve&field_tdr_date_value=${year}&page&_format=csv`,
  /** Treasury International Capital text files, file e.g. 'mfhhis01.txt'. */
  tic: file => `https://ticdata.treasury.gov/resource-center/data-chart-center/tic/Documents/${file}`,
  /** OFR financial stability monitor series by mnemonic. */
  ofr: mnemonic => `https://data.financialresearch.gov/v1/series/timeseries?mnemonic=${encodeURIComponent(mnemonic)}`,
  /** BLS public API (POST), version 'v1' (no key) or 'v2'. */
  blsTimeseries: version => `https://api.bls.gov/publicAPI/${version}/timeseries/data/`,
  /** CFTC public reporting (Socrata) dataset, e.g. 'gpe5-46if' (TFF futures only); query as a string. */
  cftc: (dataset, query) => `https://publicreporting.cftc.gov/resource/${dataset}.json${q(query)}`,
};

/** One answer from a US official source through the shared download routine. Refuses any other host. */
export function usFetch(url, opts = {}) {
  const host = hostOf(url);
  if (!HOSTS.includes(host)) return Promise.reject(new Error(`usOfficial: ${host || url} is not a US official source`));
  const y = /\/daily-treasury-rates\.csv\/(\d{4})\//.exec(url)?.[1]; if (!y) return pull(url, opts);
  return pull(url, opts).catch(e => newYear(e, url, +y, opts));
}
/**
 * The Treasury keeps one yield file a calendar year and puts the new one up with the year's first figure. On 1 Jan 2027 every reader asked for 2027, got a 404 and fell back to
 * FRED, a day behind: the two-year read 4.83% of 30 Dec when 4.98% of 31 Dec was out. Early in January a missing file for this year is therefore a year with no rows yet
 * (last year's heading line alone), not a failure; the readers ask for last year's file beside it. Any other error, or a 404 later in the year, still throws.
 */
async function newYear(e, url, y, { now = Date.now(), ...opts } = {}) {
  const d = new Date(now); if (!/\b404\b/.test(String(e?.message ?? e)) || d.getUTCFullYear() !== y || d.getUTCMonth() !== 0 || d.getUTCDate() > 10) throw e;
  const last = await pull(url.replaceAll(String(y), String(y - 1)), opts).catch(() => null), head = typeof last === 'string' ? last.split(/\r?\n/)[0] : ''; if (!/^"?Date"?,/.test(head)) throw e;
  return `${head}\n`;
}

export { stats, _resetForTest } from './pull.js';
