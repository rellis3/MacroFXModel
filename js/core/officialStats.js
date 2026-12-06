// The one door to the official statistics sources (core layer 0): the central banks and finance ministries that publish yields,
// policy rates and money-market series as free files. Japan MoF, Bundesbank, Bank of England, Bank of Canada, RBA, ECB, SNB,
// RBNZ, Riksbank and Norges Bank. Before this file each reader built its own URL and its own fetch: the MoF JGB history
// file alone was downloaded by eight readers.
//
//   statFetch(url, opts)  one file, through js/core/pull.js (the shared download routine: options, sharing, error text there).
//     Default User-Agent 'Mozilla/5.0 MacroFXDashboard'; any host not listed in HOSTS is refused.
//
//   URLS  the one place the source addresses live: each reader asks for its file here.
//   jgbFiles({ history })  the MoF current-month and full-history CSVs. The history file (several MB, changes once a month)
//     is kept 6 h inside the same UTC month; the current-month file is always pulled fresh, so the merged series is the
//     same one every reader built before.

import { pull, hostOf } from './pull.js';

export const HOSTS = ['www.mof.go.jp', 'api.statistiken.bundesbank.de', 'www.bankofengland.co.uk', 'www.bankofcanada.ca',
  'www.rba.gov.au', 'data-api.ecb.europa.eu', 'data.snb.ch', 'www.rbnz.govt.nz', 'api.riksbank.se', 'data.norges-bank.no'];

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MOF = 'https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/';

export const URLS = {
  mofJgb: MOF + 'jgbcme.csv',
  mofJgbAll: MOF + 'historical/jgbcme_all.csv',
  /** Bundesbank BBSIS daily par yield of Federal securities, code e.g. 'R10XX'. */
  buba: code => `https://api.statistiken.bundesbank.de/rest/download/BBSIS/D.I.ZAR.ZI.EUR.S1311.B.A604.${code}.R.A.A._Z._Z.A?format=csv&lang=en`,
  /** BoE IADB CSV; from is a Date, an ISO date or an already formatted 'DD/Mon/YYYY'. */
  boeIadb: (codes, from) => `https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&Datefrom=${boeDate(from)}&Dateto=now&SeriesCodes=${[].concat(codes).join(',')}&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N`,
  /** Bank of Canada Valet JSON for one or more series; query e.g. 'recent=5' or 'start_date=2020-01-01'. */
  valet: (ids, query = '') => `https://www.bankofcanada.ca/valet/observations/${[].concat(ids).join(',')}/json${query ? `?${query}` : ''}`,
  /** RBA statistical table CSV, name e.g. 'f2' or 'i2'. */
  rba: name => `https://www.rba.gov.au/statistics/tables/csv/${name}-data.csv`,
  /** ECB data API CSV, key e.g. 'YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_2Y'; query e.g. 'startPeriod=2020-01-01'. */
  ecb: (key, query = '') => `https://data-api.ecb.europa.eu/service/data/${key}?format=csvdata${query ? `&${query}` : ''}`,
  /** ECB data API in SDMX-JSON, key as for ecb. */
  ecbJson: key => `https://data-api.ecb.europa.eu/service/data/${key}?format=jsondata`,
  /** SNB data portal cube CSV, cube e.g. 'rendoeid' or 'snbgwdzid'. */
  snb: cube => `https://data.snb.ch/api/cube/${cube}/data/csv/en`,
  /** BoE yield-curve zip, name e.g. 'latest-yield-curve-data' or 'glcnominalddata'. */
  boeCurveZip: name => `https://www.bankofengland.co.uk/-/media/boe/files/statistics/yield-curves/${name}.zip`,
  /** Riksbank SWEA observations of one series from an ISO date (JSON). */
  riksbank: (series, from) => `https://api.riksbank.se/swea/v1/Observations/${series}/${from}`,
  /** Norges Bank generic government bond rate, tenor e.g. '10Y' (semicolon CSV). */
  norges: (tenor, from) => `https://data.norges-bank.no/api/data/GOVT_GENERIC_RATES/B.${tenor}.GBON?format=csv&startPeriod=${from}`,
};

/** 'DD/Mon/YYYY' for the BoE IADB. A string already in that form passes through. */
export function boeDate(from) {
  if (typeof from === 'string' && /^\d{2}\/[A-Z][a-z]{2}\/\d{4}$/.test(from)) return from;
  const d = new Date(from);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${MON[d.getUTCMonth()]}/${d.getUTCFullYear()}`;
}

/** One file from an official source through the shared download routine (js/core/pull.js). Refuses any other host. */
export function statFetch(url, { headers = { 'User-Agent': 'Mozilla/5.0 MacroFXDashboard' }, ...opts } = {}) {
  const host = hostOf(url);
  if (!HOSTS.includes(host)) return Promise.reject(new Error(`officialStats: ${host || url} is not an official statistics source`));
  return pull(url, { headers, ...opts });
}

const HIST_MS = 6 * 3600_000;
/** The MoF JGB CSVs as text: { cur, all } (all is '' with history false). Each timeout and label is the reader's own. */
export async function jgbFiles({ history = true, timeoutMs = 45_000, historyTimeoutMs = 90_000, headers, label, fetchImpl } = {}) {
  const [cur, all] = await Promise.all([
    statFetch(URLS.mofJgb, { timeoutMs, headers, label, fetchImpl }),
    history ? jgbHistory({ timeoutMs: historyTimeoutMs, headers, label, fetchImpl }) : '',
  ]);
  return { cur, all };
}
/** The MoF full-history CSV alone (kept 6 h inside the same UTC month). */
export const jgbHistory = ({ timeoutMs = 90_000, headers, label, fetchImpl } = {}) =>
  statFetch(URLS.mofJgbAll, { timeoutMs, headers, label, fetchImpl, maxAgeMs: HIST_MS, cacheTag: new Date().toISOString().slice(0, 7) });

export { stats, _resetForTest } from './pull.js';
