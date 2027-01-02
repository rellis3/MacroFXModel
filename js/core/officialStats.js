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
  'www.rba.gov.au', 'data-api.ecb.europa.eu', 'data.snb.ch', 'www.rbnz.govt.nz', 'api.riksbank.se', 'data.norges-bank.no',
  // batch 3: BoJ, the statistics offices (ONS, StatCan, Eurostat), the OECD, BIS and IMF, and the UK fiscal documents (OBR, gov.uk)
  'www.stat-search.boj.or.jp', 'www.ons.gov.uk', 'www150.statcan.gc.ca', 'ec.europa.eu', 'sdmx.oecd.org', 'stats.bis.org', 'data.bis.org', 'api.imf.org',
  'obr.uk', 'www.gov.uk',
  // 2026-12-23: the Australian Bureau of Statistics' release pages and workbooks (js/core/nationalStats.js)
  'www.abs.gov.au',
  // 2026-12-28: Japan's official statistics portal (the owner's application ID, env ESTAT_APP_ID; js/core/nationalStats.js)
  'api.e-stat.go.jp',
  // 2027-01-02: China's government bond yields, the central depository's daily page (js/chinaEm.js)
  'yield.chinabond.com.cn',
  // 2026-12-23: the offices' release schedules (js/core/officialCalendar.js)
  'www.stats.govt.nz', 'www.stat.go.jp', 'www.esri.cao.go.jp', 'api.beta.ons.gov.uk', 'apps.bea.gov'];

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
  /** BoJ time-series data API, database FM01 (call rates); code e.g. 'STRDCLUCON', from 'YYYYMM'. */
  bojFm01: (code, from) => `https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=FM01&code=${code}&startDate=${from}`,
  /** BoJ time-series data API, any database, e.g. ('CO', <Tankan code>) or ('PR01', <producer price code>). */
  boj: (db, code, from) => `https://www.stat-search.boj.or.jp/api/v1/getDataCode?format=json&lang=en&db=${db}&code=${code}&startDate=${from}`,
  /** e-Stat (Japan) statistical data, JSON, English labels; needs the registered application ID. query e.g. 'cdTab=3&cdCat01=0168&cdArea=00000'. */
  estat: (appId, statsDataId, query) => `https://api.e-stat.go.jp/rest/3.0/app/json/getStatsData?appId=${encodeURIComponent(appId)}&statsDataId=${statsDataId}&${query}&lang=E&metaGetFlg=N&cntGetFlg=N`,
  /** Bank of Canada Valet: the series of one group (a survey, a chart). */
  valetGroup: id => `https://www.bankofcanada.ca/valet/groups/${id}/json`,
  /** The latest release page of an ABS statistic, topic e.g. 'economy/finance/monthly-household-spending-indicator'; it links that release's workbooks. */
  absRelease: topic => `https://www.abs.gov.au/statistics/${topic}/latest-release`,
  /** The offices' own release schedules (js/core/officialCalendar.js). ABS month 'YYYYMM'. */
  absCalendar: month => `https://www.abs.gov.au/release-calendar/future-releases-calendar/${month}`,
  statsNzCalendar: 'https://www.stats.govt.nz/release-calendar/calendar-export',
  eurostatCalendar: 'https://ec.europa.eu/eurostat/o/calendars/eventsIcal?theme=0&category=0',
  jpCpiSchedule: 'https://www.stat.go.jp/english/data/cpi/1582.html',
  jpLabourSchedule: 'https://www.stat.go.jp/english/data/roudou/1543.html',
  jpSpendingSchedule: 'https://www.stat.go.jp/english/data/kakei/1562.html',
  jpGdpSchedule: 'https://www.esri.cao.go.jp/en/sna/kouhyou/kouhyou_top.html',
  onsCalendar: query => `https://api.beta.ons.gov.uk/v1/search/releases?limit=100&release-type=type-upcoming&query=${encodeURIComponent(query)}`,
  statcanSchedule: 'https://www150.statcan.gc.ca/n1/dai-quo/ssi/homepage/schedule-key_indicators-eng.json',
  beaSchedule: 'https://apps.bea.gov/API/signup/release_dates.json',
  /** ONS time series JSON, e.g. ('economy/inflationandpriceindices', 'd7g7', 'mm23'). */
  ons: (path, id, dataset) => `https://www.ons.gov.uk/${path}/timeseries/${id}/${dataset}/data`,
  /** StatCan WDS vector query (asked by POST with a JSON body). */
  statcanLatestN: 'https://www150.statcan.gc.ca/t1/wds/rest/getDataFromVectorsAndLatestNPeriods',
  /** Eurostat dissemination API JSON-stat; query e.g. 'geo=EA20&unit=RCH_A&lastTimePeriod=18'. */
  eurostat: (id, query) => `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${id}?${query}`,
  /** OECD SDMX REST data; flowKey e.g. 'OECD.SDD.STES,DSD_STES@DF_CLI,4.1/USA.M.LI...AA...H'. */
  oecd: (flowKey, query) => `https://sdmx.oecd.org/public/rest/data/${flowKey}?${query}`,
  /** BIS SDMX v2 data, version 1.0; flow e.g. 'WS_CBPOL', key e.g. 'M.'; query e.g. 'startPeriod=2025-01&format=csv'. */
  bis: (flow, key, query) => `https://stats.bis.org/api/v2/data/dataflow/BIS/${flow}/1.0/${key}?${query}`,
  /** IMF SDMX 2.1 data, e.g. ('COFER', 'G001....Q', 'detail=dataonly'). */
  imf: (flow, key, query) => `https://api.imf.org/external/sdmx/2.1/data/${flow}/${key}?${query}`,
  /** OBR Economic and fiscal outlook page; no slug = the latest (obr.uk/efo/ redirects there). */
  obrEfo: (slug = '') => `https://obr.uk/efo/${slug ? `${slug}/` : ''}`,
  /** GOV.UK content API for a page path ('/government/...'). */
  govukContent: path => `https://www.gov.uk/api/content${path}`,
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
  // the OECD answers HTTP 500 to Node's own 'Accept-Language: *' (seen 2026-12-23, and the cause of the 502 on /api/leading-indicators): name a language
  if (host === 'sdmx.oecd.org') headers = { 'Accept-Language': 'en', ...headers };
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
