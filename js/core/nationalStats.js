// js/core/nationalStats.js: CORE BRAIN, layer 0/1. The country release series read from the statistics offices and the OECD's own service, for the inputs whose
// copy on FRED has stopped or runs a release or more behind.
//
// WHY THIS FILE EXISTS (owner, 2026-12-23: the release pages feed the scorecard, fundamental-core, the swing bias and the bias call, and must be current
// for every country). FRED's non-US series are copies of the OECD database: they land weeks after the OECD's own, and several have stopped (Canadian retail
// sales in 2022, Australian in 2025, NZ CPI in 2023). Each entry in SPECS names the source, the series it replaces, how far the two differ on their common
// dates (checked 2026-12-23, scripts/check_national_stats.mjs reprints it) and, where the definition is not the same, what differs.
//
// INPUT-SOURCE CHANGE, 2026-12-23. No formula, weight or threshold in any engine changed; the engines score these series with the rules they already had
// for a monthly / quarterly, index / y/y series. Retail sales for EUR, GBP, JPY, CAD, CHF moved from the quarterly growth rate to the monthly index behind it.
//
// HOW IT READS. Every request goes through the one door (js/core/officialStats.js). A series lists its sources in order; the first that answers with a usable
// series wins. A failure never returns an empty series: the last good copy is kept (KV national_stats_v1) with the error beside it, and with no copy held the
// caller falls back to the FRED series it always used. Tested in js/core/nationalStats.test.mjs on saved real replies.
import { statFetch, URLS } from './officialStats.js';
import { jsonStatSeries, onsSeries, statcanSeries } from '../fredActuals.js';

export const KV_KEY = 'national_stats_v1';
const UA = { 'User-Agent': 'stats-reader/1.0' };   // the OECD refuses browser-like agents
const TTL = { oecd: 6 * 3600e3, def: 3600e3 }, RETRY_MS = 10 * 60e3;
const FROM = 2000;

// ── parsers: a reply -> [{ date: 'YYYY-MM-01', value }] ascending ───────────
const Q0 = (y, q) => `${y}-${String((+q - 1) * 3 + 1).padStart(2, '0')}-01`;
const clean = rows => { const m = new Map(); for (const r of rows) if (r && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && Number.isFinite(r.value)) m.set(r.date, r.value);
  return [...m].map(([date, value]) => ({ date, value })).sort((a, b) => (a.date < b.date ? -1 : 1)); };

/** OECD SDMX csvfile for one series: `want` = { COLUMN: value } picks it out of a file holding several. */
export function oecdSeries(csv, want = {}) {
  const lines = String(csv ?? '').split(/\r?\n/), head = (lines[0] ?? '').split(','), at = n => head.indexOf(n), t = at('TIME_PERIOD'), v = at('OBS_VALUE');
  if (t < 0 || v < 0) throw new Error('OECD: not a data file');
  const keys = Object.entries(want).map(([k, x]) => { if (at(k) < 0) throw new Error(`OECD: no ${k} column`); return [at(k), x]; });
  return clean(lines.slice(1).map(l => { const c = l.split(','); if (c[v] === '' || c[v] == null || !keys.every(([i, x]) => c[i] === x)) return null;
    const p = c[t], q = /^(\d{4})-Q([1-4])$/.exec(p); return { date: q ? Q0(q[1], q[2]) : `${p}-01`, value: Number(c[v]) }; }));
}
/** BoJ data API: monthly survey dates are YYYYMM, quarterly ones YYYY0Q. */
export function bojSeries(j, quarterly = false) {
  const s = j?.RESULTSET?.[0]?.VALUES; if (!s) throw new Error(`BoJ: ${j?.MESSAGE ?? 'no series'}`);
  return clean((s.SURVEY_DATES ?? []).map((d, i) => (s.VALUES[i] == null ? null : { date: quarterly ? Q0(String(d).slice(0, 4), String(d).slice(4)) : `${String(d).slice(0, 4)}-${String(d).slice(4, 6)}-01`, value: Number(s.VALUES[i]) })));
}
/** ABS time-series workbook rows (a sheet as an array of rows) for one Series ID. A quarter is stamped with its LAST month: it is moved to its first. */
export function absSeries(sheets, id) {
  for (const rows of sheets) {
    const ids = rows.find(r => r?.[0] === 'Series ID'); const c = ids ? ids.indexOf(id) : -1; if (c < 0) continue;
    const back = String(rows.find(r => r?.[0] === 'Frequency')?.[c] ?? '') === 'Quarter' ? 2 : 0;
    return clean(rows.map(r => { const n = r?.[0]; if (typeof n !== 'number' || r[c] == null || r[c] === '') return null;
      const d = new Date(Math.round((n - 25569) * 864e5)); return { date: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 10), value: Number(r[c]) }; }));
  }
  throw new Error(`ABS: series ${id} not in the workbook`);
}
/** e-Stat getStatsData reply -> the MONTHLY values (time 'YYYY00MMMM'; yearly and fiscal-year rows carry other codes and are left out). A refusal throws with e-Stat's own words. */
export function estatSeries(j) {
  const d = j?.GET_STATS_DATA, st = d?.RESULT?.STATUS;
  if (st == null || Number(st) >= 100) throw new Error(`e-Stat: ${String(d?.RESULT?.ERROR_MSG ?? 'no reply').slice(0, 120)}`);
  return clean([].concat(d?.STATISTICAL_DATA?.DATA_INF?.VALUE ?? []).map(x => { const m = /^(\d{4})00(\d{2})(\d{2})$/.exec(String(x?.['@time'] ?? '')); return m && m[2] === m[3] && +m[2] >= 1 && +m[2] <= 12 && x.$ !== '' && x.$ != null ? { date: `${m[1]}-${m[2]}-01`, value: Number(x.$) } : null; })).filter(r => r.date >= `${FROM}`);
}
/** Bank of Canada Valet observations of one series, [{ d, ID: { v } }]. */
export const valetSeries = (j, id) => clean((j?.observations ?? []).map(o => ({ date: o.d, value: parseFloat(o[id]?.v) })));

// ── sources ─────────────────────────────────────────────────────────────────
const json = { as: 'json', timeoutMs: 60_000, headers: UA };
const OECD = {
  // one file per survey for every country, shared by that survey's readers
  bts: 'OECD.SDD.STES,DSD_STES@DF_BTS,/AUS+CAN+JPN+NZL.Q.BCICP.PB.C.Y._Z._Z.N',
  cs: 'OECD.SDD.STES,DSD_STES@DF_CS,/AUS+CHE+DEU+GBR+JPN+NZL.M+Q.CCICP.PB._Z.Y._Z._Z.N',
  retail: 'OECD.SDD.STES,DSD_STES@DF_INDSERV,/CAN+CHE+DEU+GBR+JPN+NZL.M+Q.TOVM.IX.G47.Y._Z._Z.N',
  labour: 'OECD.SDD.TPS,DSD_LFS@DF_IALFS_INDIC,/AUS.LF_WAP+UNE_LF...Y._T.Y_GE15..M',
  cpi: 'OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,/NZL.Q.N.CPI.PA._T.N.GY',
  cpiCore: 'OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,/GBR+AUS+NZL.M+Q.N.CPI.PA._TXCP01_NRG.N.GY',   // all items less food and energy, y/y
  gdp: 'OECD.SDD.STES,DSD_KEI@DF_KEI,/NZL.Q.B1GQ_Q.GR._T.Y.G1',
};
const read = {
  async oecd(s, f) { return oecdSeries(await f(URLS.oecd(OECD[s.file], `startPeriod=${FROM}-01&dimensionAtObservation=AllDimensions&format=csvfile`), { timeoutMs: 90_000, headers: UA, maxAgeMs: 30 * 60e3 }), s.want); },
  async ons(s, f) { return clean(onsSeries(await f(URLS.ons(s.path, s.id, s.dataset), json)).filter(r => r.date >= `${FROM}`)); },
  async statcan(s, f) { return clean(statcanSeries(await f(URLS.statcanLatestN, { ...json, method: 'POST', headers: { ...UA, 'Content-Type': 'application/json' }, body: JSON.stringify([{ vectorId: s.id, latestN: 324 }]) }))); },
  async eurostat(s, f) { return clean(jsonStatSeries(await f(URLS.eurostat(s.id, `${s.params}&sinceTimePeriod=${FROM}-01`), json))); },
  async valet(s, f) { return valetSeries(await f(URLS.valet(s.id, `start_date=${FROM}-01-01`), json), s.id); },
  /** The application ID is the owner's (env ESTAT_APP_ID): never written to a log or an error, and without one the series is simply not read. */
  async estat(s, f) {
    const id = String(globalThis.process?.env?.ESTAT_APP_ID ?? '').trim(); if (!id) throw new Error('e-Stat: no application ID set (ESTAT_APP_ID)');
    try { return estatSeries(await f(URLS.estat(id, s.id, s.params), { ...json, label: 'e-Stat HTTP' })); }
    catch (e) { throw new Error(String(e?.message ?? e).split(id).join('…')); }
  },
  async boj(s, f) { return bojSeries(await f(URLS.boj(s.db, s.id, `${FROM}01`), json), s.quarterly); },
  async abs(s, f) {
    const page = await f(URLS.absRelease(s.page), { timeoutMs: 60_000, headers: { 'User-Agent': 'Mozilla/5.0' }, maxAgeMs: 30 * 60e3 });
    const href = new RegExp(`href="(/statistics/[^"]*/${s.file}\\.xlsx)"`).exec(page)?.[1]; if (!href) throw new Error(`ABS: ${s.file}.xlsx not on the release page`);
    const buf = await f(`https://www.abs.gov.au${href}`, { as: 'buffer', timeoutMs: 60_000, headers: { 'User-Agent': 'Mozilla/5.0' } });
    const X = await import('xlsx'), wb = X.read(buf); return absSeries(wb.SheetNames.filter(n => n.startsWith('Data')).map(n => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true })), s.id);
  },
  /** The BoC names each survey's indicator by the survey (CSCE_2026Q3_C4_S4) and republishes the whole history with it: find the newest survey's. */
  async csce(s, f, now) {
    const d = new Date(now); let y = d.getUTCFullYear(), q = Math.floor(d.getUTCMonth() / 3) + 1, err = null;
    for (let k = 0; k < 5; k++) {
      try {
        const g = await f(URLS.valetGroup(`CSCE_${y}Q${q}`), json), id = Object.entries(g?.groupDetail?.groupSeries ?? {}).find(([, v]) => v.label === 'CSCE indicator')?.[0];
        if (id) return valetSeries(await f(URLS.valet(id), json), id);
        err = new Error(`BoC: no CSCE indicator in the ${y}Q${q} survey`);
      } catch (e) { err = e; if (e.status !== 404) throw e; }
      if (--q === 0) { q = 4; y--; }
    }
    throw err;
  },
};

// ── the series ──────────────────────────────────────────────────────────────
const o = (file, area, freq, label, extra = {}) => ({ src: 'oecd', file, want: { REF_AREA: area, FREQ: freq, ...extra }, label });
const M = 'monthly', Q = 'quarterly';
/**
 * SPECS['<engine>.<currency>.<factor>'] = { cadence, isIndex, replaces (FRED id, null = nothing was held), was (the replaced series' cadence when it is not the
 * same), maxDiff (largest difference from it over the common dates since 2010, in the series' own points; null = no old series; diffAt = where and why), differs (what is not the same; null = same definition), sources }.
 */
export const SPECS = {
  'ism.JPY.businessConfidence': { cadence: Q, isIndex: false, replaces: 'JPNBSCICP02STSAQ', maxDiff: 4, diffAt: '2024 Q1, the survey was re-based; 0 since',
    sources: [{ src: 'boj', db: 'CO', id: 'TK99F1000601GCQ00000', quarterly: true, label: 'BoJ Tankan, business conditions, manufacturing, all enterprises' }, o('bts', 'JPN', 'Q', 'OECD business confidence, manufacturing (BoJ Tankan)')] },
  'ism.AUD.businessConfidence': { cadence: Q, isIndex: false, replaces: 'BSCICP02AUQ460S', maxDiff: 3, diffAt: '2026 Q1, revised at source', sources: [o('bts', 'AUS', 'Q', 'OECD business confidence, manufacturing')] },
  'ism.CAD.businessConfidence': { cadence: Q, isIndex: false, replaces: 'CANBSCICP02STSAQ', maxDiff: 0, sources: [o('bts', 'CAN', 'Q', 'OECD business confidence, manufacturing')] },
  'ism.NZD.businessConfidence': { cadence: Q, isIndex: false, replaces: 'BSCICP02NZQ460S', maxDiff: 0, sources: [o('bts', 'NZL', 'Q', 'OECD business confidence, manufacturing')] },

  'confidence.EUR.confidence': { cadence: M, isIndex: false, replaces: 'CSCICP02DEM460S', maxDiff: 0, sources: [o('cs', 'DEU', 'M', 'OECD consumer confidence, Germany')] },
  'confidence.GBP.confidence': { cadence: M, isIndex: false, replaces: 'CSCICP02GBM460S', maxDiff: 0, sources: [o('cs', 'GBR', 'M', 'OECD consumer confidence, UK')] },
  'confidence.JPY.confidence': { cadence: M, isIndex: false, replaces: 'CSCICP02JPM460S', maxDiff: 0.9, diffAt: '2026 Jun, revised at source', sources: [o('cs', 'JPN', 'M', 'OECD consumer confidence, Japan')] },
  'confidence.AUD.confidence': { cadence: M, isIndex: false, replaces: 'CSCICP02AUM460S', maxDiff: 0, sources: [o('cs', 'AUS', 'M', 'OECD consumer confidence, Australia')] },
  'confidence.CHF.confidence': { cadence: Q, isIndex: false, replaces: 'CSCICP02CHQ460S', maxDiff: 0, sources: [o('cs', 'CHE', 'Q', 'OECD consumer confidence, Switzerland')] },
  'confidence.NZD.confidence': { cadence: Q, isIndex: false, replaces: 'NZLCSCICP02STSAQ', maxDiff: 0, sources: [o('cs', 'NZL', 'Q', 'OECD consumer confidence, New Zealand')] },
  'confidence.CAD.confidence': { cadence: Q, isIndex: false, replaces: null, maxDiff: null, differs: 'the Bank of Canada’s survey indicator (spending plans, jobs, finances), not the OECD consumer confidence measure the others use',
    sources: [{ src: 'csce', label: 'Bank of Canada consumer survey (CSCE) indicator, quarterly' }] },

  'retail.EUR.headline': { cadence: M, isIndex: true, replaces: 'SLRTTO01DEQ659S', maxDiff: 0.5, was: Q, sources: [o('retail', 'DEU', 'M', 'Retail sales volume, Germany (OECD, monthly)')] },
  'retail.GBP.headline': { cadence: M, isIndex: true, replaces: 'SLRTTO01GBQ659S', maxDiff: 0.17, was: Q,
    sources: [o('retail', 'GBR', 'M', 'Retail sales volume, UK (OECD from ONS, monthly)')] },
  'retail.JPY.headline': { cadence: M, isIndex: true, replaces: 'SLRTTO01JPQ659S', maxDiff: 0.16, was: Q, sources: [o('retail', 'JPN', 'M', 'Retail sales volume, Japan (OECD, monthly)')] },
  'retail.CHF.headline': { cadence: M, isIndex: true, replaces: 'SLRTTO01CHQ659S', maxDiff: 0, was: Q, sources: [o('retail', 'CHE', 'M', 'Retail sales volume, Switzerland (OECD, monthly)')] },
  'retail.CAD.headline': { cadence: M, isIndex: true, replaces: 'SLRTTO01CAQ659S', maxDiff: 1.22, was: Q, sources: [o('retail', 'CAN', 'M', 'Retail sales volume, Canada (OECD from StatCan, monthly)')] },
  'retail.NZD.headline': { cadence: Q, isIndex: true, replaces: 'SLRTTO01NZQ659S', maxDiff: 0, sources: [o('retail', 'NZL', 'Q', 'Retail sales volume, New Zealand (OECD, quarterly at source)')] },
  'retail.AUD.headline': { cadence: M, isIndex: true, replaces: 'SLRTTO01AUQ659S', maxDiff: 7, was: Q, differs: 'dollar turnover, not volume: price rises are in it (the ABS stopped the volume survey in 2025)',
    sources: [{ src: 'abs', page: 'economy/finance/monthly-household-spending-indicator', file: '5682019', id: 'A130276228K', label: 'ABS retail turnover (experimental, current prices), monthly' }] },

  'labor.GBP.unemployment': { cadence: M, isIndex: false, replaces: 'LRHUTTTTGBM156S', maxDiff: 0, sources: [{ src: 'ons', path: 'employmentandlabourmarket/peoplenotinwork/unemployment', id: 'mgsx', dataset: 'lms', label: 'ONS unemployment rate, 16 and over' }] },
  'labor.GBP.participation': { cadence: M, isIndex: false, replaces: 'LRACTTTTGBQ156S', maxDiff: 0.11, was: Q, sources: [{ src: 'ons', path: 'employmentandlabourmarket/peopleinwork/employmentandemployeetypes', id: 'mgwg', dataset: 'lms', label: 'ONS activity rate, 16 and over, monthly' }] },
  'labor.GBP.wages': { cadence: M, isIndex: false, replaces: 'LCEAMN01GBM659S', maxDiff: 0.17, sources: [{ src: 'ons', path: 'employmentandlabourmarket/peopleinwork/earningsandworkinghours', id: 'k5cb', dataset: 'emp', label: 'ONS average weekly earnings, manufacturing, y/y' }] },
  // EUR labour is the EURO AREA's (owner yes, 2026-12-28, the same move as GDP on 2026-12-27): it was Germany's, so the euro's unemployment read 4.1 beside the
  // calendar's 6.6. Eurostat's own aggregate (EA21 since Bulgaria joined in 2026, back-calculated). FRED's euro-area copies stopped in 2023. The level differs
  // from Germany's by design; the labour score reads the TREND of each series against its own history, with the rules it already had.
  'labor.EUR.unemployment': { cadence: M, isIndex: false, replaces: 'LRHUTTTTDEM156S', maxDiff: 7.3, diffAt: '2013 Mar, the euro crisis: 12.3 against Germany’s 5.0 (2.5 now)', differs: 'the euro area, not Germany alone (Germany’s rate is about 2.5 points lower)',
    sources: [{ src: 'eurostat', id: 'une_rt_m', params: 'geo=EA21&s_adj=SA&age=TOTAL&sex=T&unit=PC_ACT', label: 'Eurostat unemployment rate, euro area' }] },
  'labor.EUR.participation': { cadence: Q, isIndex: false, replaces: 'LRAC64TTDEQ156S', maxDiff: 5.24, diffAt: '2021 Q1 (4.7 now)', differs: 'the euro area, not Germany alone (Germany’s rate is about 5 points higher)',
    sources: [{ src: 'eurostat', id: 'lfsi_emp_q', params: 'geo=EA21&s_adj=SA&age=Y15-64&sex=T&unit=PC_POP&indic_em=ACT', label: 'Eurostat activity rate, 15 to 64, euro area, quarterly' }] },
  'labor.EUR.wages': { cadence: Q, isIndex: false, replaces: 'LCEAMN01DEQ659S', maxDiff: 3.74, diffAt: '2025 Q1: 3.6 against German manufacturing’s -0.1', differs: 'the euro area’s whole-economy wages and salaries (labour cost index), not German manufacturing hourly earnings',
    sources: [{ src: 'eurostat', id: 'lc_lci_r2_q', params: 'geo=EA21&s_adj=SCA&unit=PCH_SM&lcstruct=D11&nace_r2=B-S', label: 'Eurostat labour cost index, wages and salaries, euro area, y/y' }] },
  'labor.AUD.unemployment': { cadence: M, isIndex: false, replaces: 'LRHUTTTTAUM156S', maxDiff: 0.01, sources: [o('labour', 'AUS', 'M', 'OECD unemployment rate, Australia', { MEASURE: 'UNE_LF', ADJUSTMENT: 'Y' })] },
  'labor.AUD.participation': { cadence: M, isIndex: false, replaces: 'LRACTTTTAUM156S', maxDiff: 0.07, sources: [o('labour', 'AUS', 'M', 'OECD participation rate, Australia', { MEASURE: 'LF_WAP', ADJUSTMENT: 'Y' })] },
  // NOT switched, on purpose (2026-12-23): the wage prints for AUD, CAD and NZD (EUR moved to the euro area on 2026-12-28, above). What is newer measures something else: the ABS Wage Price Index
  // differs from the held series by up to 4.6 points, StatCan's household-survey wage by up to 19 and the Eurostat labour cost index by up to 2.1.
  // They stay on FRED with their age shown; wages do not enter the labour score.

  'ppi.EUR.headline': { cadence: M, isIndex: true, replaces: null, sources: [{ src: 'eurostat', id: 'sts_inppd_m', params: 'geo=DE&s_adj=NSA&unit=I21&nace_r2=B-E36', label: 'Producer prices, domestic, Germany (Eurostat)' }] },
  'ppi.GBP.headline': { cadence: M, isIndex: true, replaces: null, sources: [{ src: 'ons', path: 'economy/inflationandpriceindices', id: 'gb7s', dataset: 'ppi', label: 'ONS producer output prices, manufactured products' }] },
  'ppi.JPY.headline': { cadence: M, isIndex: true, replaces: null, sources: [{ src: 'boj', db: 'PR01', id: 'PRCG20_2200000000', label: 'BoJ producer price index, all commodities' }] },
  'ppi.CAD.headline': { cadence: M, isIndex: true, replaces: null, sources: [{ src: 'statcan', id: 1230995983, label: 'StatCan industrial product price index' }] },
  'ppi.CHF.headline': { cadence: M, isIndex: true, replaces: null, sources: [{ src: 'eurostat', id: 'sts_inppd_m', params: 'geo=CH&s_adj=NSA&unit=I21&nace_r2=C', label: 'Producer prices, domestic manufacturing, Switzerland (Eurostat)' }] },
  'ppi.AUD.headline': { cadence: Q, isIndex: true, replaces: null, sources: [{ src: 'abs', page: 'economy/price-indexes-and-inflation/producer-price-indexes-australia', file: '642701', id: 'A2314865F', label: 'ABS producer prices, final demand, quarterly' }] },

  'cpi.NZD.headline': { cadence: Q, isIndex: false, replaces: 'CPALTT01NZQ659N', maxDiff: 0, sources: [o('cpi', 'NZL', 'Q', 'Stats NZ CPI y/y (OECD, quarterly at source)')] },
  // CORE INFLATION for every economy that publishes one we can read without a key (owner yes, 2026-12-28; the site review: "core inflation is not comparable
  // across countries": only the US had it). One definition where it exists: all items less food and energy, y/y. The US stays on FRED (CPILFESL). Core is
  // reported beside the headline and never enters the inflation score (js/cpiEngine.js). Japan (2026-12-28, the owner's e-Stat application ID): the Statistics
  // Bureau's own table, item 0168 "all items, less food (less alcoholic beverages) and energy", the measure that matches the others; not Japan's own two
  // cores (less fresh food, 0161; less fresh food and energy, 0178), which keep processed food in.
  // Japan's HEADLINE is the same table's all-items figure (owner yes, 2026-12-28). Until then it was the calendar's "National Core CPI" print (less fresh food):
  // a core measure beside seven all-items ones, and 0.1 below the Bureau's own figure in each of the four months checked (Aug to Nov 2026: 1.7 / 2.1 / 2.2 / 2.6
  // against 1.8 / 2.2 / 2.3 / 2.7). All items is also what the Bank of Japan's 2% target is set on. The calendar print still fills the releases board's
  // "printed against expected" cell, and stands in here if e-Stat cannot be read (server.js _buildCpiScores, js/cpiEngine.js LIVE_CPI).
  'cpi.JPY.headline': { cadence: M, isIndex: false, replaces: null, differs: 'all items; before 2026-12-28 this row was the calendar’s national core print (less fresh food)',
    sources: [{ src: 'estat', id: '0003427113', params: 'cdTab=3&cdCat01=0001&cdArea=00000', label: 'CPI all items, Japan, y/y (Statistics Bureau, e-Stat)' }] },
  'cpi.JPY.core': { cadence: M, isIndex: false, replaces: null, sources: [{ src: 'estat', id: '0003427113', params: 'cdTab=3&cdCat01=0168&cdArea=00000', label: 'CPI less food and energy, Japan, y/y (Statistics Bureau, e-Stat)' }] },
  'cpi.EUR.core': { cadence: M, isIndex: false, replaces: null, sources: [{ src: 'eurostat', id: 'prc_hicp_minr', params: 'geo=EA&coicop18=TOT_X_NRG_FOOD&unit=RCH_A', label: 'Eurostat HICP less energy, food, alcohol and tobacco, euro area, y/y' }] },
  'cpi.CHF.core': { cadence: M, isIndex: false, replaces: null, sources: [{ src: 'eurostat', id: 'prc_hicp_minr', params: 'geo=CH&coicop18=TOT_X_NRG_FOOD&unit=RCH_A', label: 'Eurostat HICP less energy, food, alcohol and tobacco, Switzerland, y/y' }] },
  'cpi.GBP.core': { cadence: M, isIndex: false, replaces: null, sources: [o('cpiCore', 'GBR', 'M', 'CPI less food and energy, UK, y/y (OECD from ONS)')] },
  'cpi.AUD.core': { cadence: M, isIndex: false, replaces: null, differs: 'all items less food and energy, not the RBA’s trimmed mean', sources: [o('cpiCore', 'AUS', 'M', 'CPI less food and energy, Australia, y/y (OECD from ABS)')] },
  'cpi.NZD.core': { cadence: Q, isIndex: false, replaces: null, sources: [o('cpiCore', 'NZL', 'Q', 'CPI less food and energy, New Zealand, y/y (OECD from Stats NZ, quarterly)')] },
  'cpi.CAD.core': { cadence: M, isIndex: false, replaces: null, differs: 'also leaves out indirect taxes (the Bank of Canada’s CPI-XFET)', sources: [{ src: 'valet', id: 'STATIC_CPIXFET', label: 'CPI less food, energy and indirect taxes, Canada, y/y (Bank of Canada)' }] },
  'gdp.NZD.growth': { cadence: Q, isIndex: false, replaces: 'NAEXKP01NZQ657S', maxDiff: 0.66, diffAt: '2025 Q2, Stats NZ’s yearly revision with the Q3 release', sources: [o('gdp', 'NZL', 'Q', 'OECD GDP growth q/q, New Zealand')] },
};

/** One series from the first of its sources that answers with at least `min` points: { points, label }. Throws with every source's error. */
export async function fetchSeries(key, { now = Date.now(), fetchImpl, min = 13 } = {}) {
  const sp = SPECS[key]; if (!sp) throw new Error(`nationalStats: no series ${key}`);
  const f = (url, opts) => statFetch(url, { ...opts, fetchImpl }), errs = [];
  for (const s of sp.sources) {
    try {
      const points = await read[s.src](s, f, now); if (points.length < min) throw new Error(`only ${points.length} points`);
      if (points.at(-1).date > new Date(now).toISOString().slice(0, 10)) throw new Error(`newest point ${points.at(-1).date} is in the future`);
      return { points, label: s.label };
    } catch (e) { errs.push(`${s.label}: ${e.message}`); }
  }
  throw new Error(errs.join('; '));
}

/**
 * The reader the engines use. nat(engine, ccy) -> { factor: { obs: Map(date -> value), meta: { series, isIndex, quarterly, cadence, source, differs, replaces }, error } }.
 * A factor that could not be read keeps its last good copy (error and fetchedAt say so); one never read is { error } alone, and the engine uses FRED.
 */
export function createNationalStats({ kv = null, now = () => Date.now(), fetchImpl } = {}) {
  let store = null, loading = null, saving = Promise.resolve();
  const load = () => (loading ??= (async () => { try { const raw = await kv?.get(KV_KEY); store = raw ? JSON.parse(raw).series ?? {} : {}; } catch { store = {}; } })());
  const save = () => { if (kv) saving = saving.then(() => kv.put(KV_KEY, JSON.stringify({ series: store, updatedAt: new Date(now()).toISOString() }))).catch(() => {}); return saving; };
  const inflight = new Map();
  async function one(key) {
    const had = store[key], t = now(), ttl = SPECS[key].sources[0].src === 'oecd' ? TTL.oecd : TTL.def;
    if (had?.points && !had.error && t - had.at < ttl) return had;
    if (had?.error && t - had.errorAt < RETRY_MS) return had;
    try { const r = await fetchSeries(key, { now: t, fetchImpl }); store[key] = { points: r.points.map(p => [p.date, p.value]), label: r.label, at: t }; }
    catch (e) { store[key] = { ...(had ?? {}), error: e.message.slice(0, 300), errorAt: t }; }
    return store[key];
  }
  async function nat(engine, ccy) {
    await load();
    const keys = Object.keys(SPECS).filter(k => k.startsWith(`${engine}.${ccy}.`)), out = {}; let fresh = false;
    await Promise.all(keys.map(async k => {
      const before = store[k]; if (!inflight.has(k)) inflight.set(k, one(k).finally(() => inflight.delete(k)));
      const h = await inflight.get(k), sp = SPECS[k]; if (h !== before) fresh = true;
      out[k.split('.')[2]] = { ...(h.points ? { obs: new Map(h.points), meta: { series: h.label, isIndex: sp.isIndex, ...(sp.cadence === Q ? { quarterly: true } : {}), cadence: sp.cadence, source: h.label, differs: sp.differs ?? null, replaces: sp.replaces ?? null } } : {}),
        ...(h.error ? { error: h.error, ...(h.points ? { fetchedAt: new Date(h.at).toISOString() } : {}) } : {}) };
    }));
    if (fresh) await save();
    return out;
  }
  return nat;
}

/**
 * Fold the national series into one engine's config: { cfg (the FRED factors still to fetch), data, universe, availability }. A factor held nationally is not
 * asked of FRED; one that is not keeps its FRED entry. `discontinued` goes only when a national series stands in for it.
 */
export function mergeNational(cfg, nat = {}) {
  const universe = { ...cfg }, fred = { ...cfg }, data = {}, availability = []; delete fred.discontinued;
  for (const [factor, n] of Object.entries(nat)) {
    if (n.obs) { data[factor] = n.obs; universe[factor] = n.meta; delete fred[factor]; delete universe.discontinued; }
    availability.push({ factor, series: n.meta?.series ?? null, n: n.obs?.size ?? 0, national: true, ...(n.meta?.differs ? { differs: n.meta.differs } : {}), ...(n.error ? { error: n.error, ...(n.fetchedAt ? { fetchedAt: n.fetchedAt } : {}) } : {}) });
  }
  return { cfg: universe.discontinued ? {} : fred, data, universe, availability };
}

/** The currencies an engine has a national series for. */
export const nationalCcys = engine => [...new Set(Object.keys(SPECS).filter(k => k.startsWith(`${engine}.`)).map(k => k.split('.')[1]))];

/** One scored dimension with its input named beside it: cadence always, source / differs when it is a national series. The scores are not touched. */
export const tagDim = (dim, meta) => (dim ? { ...dim, cadence: meta?.cadence ?? (meta?.quarterly ? 'quarterly' : 'monthly'), ...(meta?.source ? { source: meta.source } : {}), ...(meta?.differs ? { differs: meta.differs } : {}) } : dim);
