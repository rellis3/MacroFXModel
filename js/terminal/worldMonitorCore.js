// js/terminal/worldMonitorCore.js: the PURE core of the one-screen world monitor (Bloomberg WEI / WB style). No DOM, no fetch, no clock (pass `now`).
// The server route /api/world-monitor passes in OANDA daily bars (indices, commodities, the FX majors), the government yields behind
// /api/global-yields and the Fed's broad dollar index; the view (worldMonitorView.js) draws what comes out. Tested in worldMonitorCore.test.mjs.
//
// THE RULES
//   Level is the last value the source published, with its date. Changes are 1d (against the previous print), 1w and YTD (the same reference rules as
//   the FX table, js/terminal/fxPerfCore.js refIndex). Yields change in basis points, everything else in %.
//   z of the 1d move = today's 1d change over the standard deviation of the 1d changes of the year before it (at least 120 of them, or no z):
//   how unusual the move is for THAT market, not a direction.
//   Every row carries its as-of date; a source is STALE when it is more weekdays behind than it normally is (OANDA: 0, yields: 2 (the issuers publish a day late, and a holiday adds one), the broad dollar,
//   which the Fed publishes weekly: 7), and the row says how many weekdays old it is.
import { cleanBars, refIndex, shiftDate } from './fxPerfCore.js';
import { dxyFrom } from '../dxyIce.js';
import { boardClosed, closuresBetween } from '../marketCalendars.js';

/** The index rows are OANDA's CFD prices on a 17:00 New York day, not the cash indices. For the Asian three that day ends hours after the local close, so the 1D change can even have
 *  the other sign (the Nikkei on 57 of 183 days the cash index moved 0.5% or more; review of 25 Dec 2026): their names carry the letters. */
export const EQUITY = [
  ['SPX500', 'S&P 500', 'US'], ['NQ', 'Nasdaq 100', 'US'], ['US30', 'Dow Jones 30', 'US'], ['US2000', 'Russell 2000', 'US'],
  ['EU50', 'Euro Stoxx 50', 'EU'], ['DE30', 'DAX 40', 'EU'], ['UK100', 'FTSE 100', 'EU'],
  ['JP225', 'Nikkei 225 CFD', 'Asia'], ['HK33', 'Hang Seng CFD', 'Asia'], ['AU200', 'ASX 200 CFD', 'Asia'],
];
/** Mainland China: the one share index here that is a real local close (Shanghai, 15:00 there), from Yahoo; OANDA has no mainland index. Its holidays are not held, so it is called late only after a week and always prints its day. */
export const CHINA = ['CSI300', 'CSI 300, Shanghai close', 'Asia'];
export const COMMODITIES = [['GOLD', 'Gold', 'USD/oz'], ['SILVER', 'Silver', 'USD/oz'], ['WTI', 'WTI crude', 'USD/bbl'], ['BRENT', 'Brent crude', 'USD/bbl'], ['COPPER', 'Copper', 'USD/lb'], ['NATGAS', 'US natural gas', 'USD/MMBtu']];
export const FX = [['EURUSD', 'EUR/USD'], ['GBPUSD', 'GBP/USD'], ['USDJPY', 'USD/JPY'], ['AUDUSD', 'AUD/USD'], ['NZDUSD', 'NZD/USD'], ['USDCAD', 'USD/CAD'], ['USDCHF', 'USD/CHF']];
/** The OANDA instrument of every bar series the monitor reads (the server fetches these; most are already in js/volForecastScheduler.js). */
export const OANDA_OF = {
  SPX500: 'SPX500_USD', NQ: 'NAS100_USD', US30: 'US30_USD', US2000: 'US2000_USD', EU50: 'EU50_EUR', DE30: 'DE30_EUR', UK100: 'UK100_GBP', JP225: 'JP225_USD', HK33: 'HK33_HKD', AU200: 'AU200_AUD',
  GOLD: 'XAU_USD', SILVER: 'XAG_USD', WTI: 'WTICO_USD', BRENT: 'BCO_USD', COPPER: 'XCU_USD', NATGAS: 'NATGAS_USD',
  EURUSD: 'EUR_USD', GBPUSD: 'GBP_USD', USDJPY: 'USD_JPY', AUDUSD: 'AUD_USD', NZDUSD: 'NZD_USD', USDCAD: 'USD_CAD', USDCHF: 'USD_CHF', USDSEK: 'USD_SEK',
};
/** The yield rows. Every 2y is the core 2y store's since 2026-12-03 (/api/global-yields), so the UK row is a true 2y (BoE GLC; until then the 5y par, labelled 5y).
 *  The euro 2y is the ECB's AAA curve, not a German bond: it carries its own name (sixth field); the 10y is the Bund. */
export const YIELDS = [
  ['USD', 'US', 'Treasury', '2y', '10y'], ['EUR', 'Germany', 'Bund', '2y', '10y', 'Euro area AAA'], ['GBP', 'UK', 'Gilt', '2y', '10y'],
  ['JPY', 'Japan', 'JGB', '2y', '10y'], ['CAD', 'Canada', 'GoC', '2y', '10y'], ['AUD', 'Australia', 'ACGB', '2y', '10y'],
];
export const STALE_AFTER = { oanda: 0, china: 7, yields: 2, broad: 7, dxy: 0 };

const fin = v => v != null && Number.isFinite(+v);
const round = (v, dp) => (fin(v) ? +(+v).toFixed(dp) : null);

/** Whose holidays a row keeps, as js/marketCalendars.js names them. The US index CFDs trade part of the day on US holidays, and Asia's holidays are not held, so neither is listed. */
const HOME = { DE30: ['Euro area', 'German stock market'], EU50: ['Euro area', 'German stock market'], UK100: ['UK'], USD2y: ['US stock market'], USD10y: ['US stock market'], EUR2y: ['Euro area'], EUR10y: ['Euro area'], GBP2y: ['UK'], GBP10y: ['UK'] };
/** Sydney shuts on these five with the UK, weekend substitutes included (2026-12-29: the ASX row was amber on Tuesday for a Monday it was shut, Boxing Day kept on the 28th). */
const AU_WITH_UK = new Set(["New Year's Day", 'Good Friday', 'Easter Monday', 'Christmas Day', 'Boxing Day']);
/** No close to expect from this row on this date: 25 December, 1 January, or its home market's full holiday. */
export const noClose = (id, date) => !!boardClosed(date) || (/^AU(200|D2y|D10y)$/.test(id) && closuresBetween(date, date).some(c => c.market === 'UK' && AU_WITH_UK.has(c.name))) || (HOME[id] ? closuresBetween(date, date).some(c => HOME[id].includes(c.market) && !/^early/.test(c.kind)) : false);
/** Weekdays strictly after `asOf` and strictly before `today` (both YYYY-MM-DD) that should have had a close: the closes a source has missed. shut(date) = no session that day. */
export function weekdaysBehind(asOf, today, shut = d => !!boardClosed(d)) {
  if (!asOf || !today || asOf >= today) return 0;
  let n = 0;
  for (let d = shiftDate(asOf, { days: -1 }); d < today; d = shiftDate(d, { days: -1 })) { const wd = new Date(`${d}T12:00:00Z`).getUTCDay(); if (wd !== 0 && wd !== 6 && !shut(d)) n++; if (n > 400) break; }
  return n;
}
/** The London calendar date of an instant. */
export const londonDay = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

/** 1d changes of a cleaned series: % for prices, bp for yields (value in %). */
function changes(bars, unit) { const out = []; for (let i = 1; i < bars.length; i++) out.push(unit === 'bp' ? (bars[i].close - bars[i - 1].close) * 100 : (bars[i].close / bars[i - 1].close - 1) * 100); return out; }

/** z of the latest 1d change against the 1d changes of the year before it (dated by bar). null with fewer than `min` of them. */
export function moveZ(bars, unit, { min = 120 } = {}) {
  if (bars.length < min + 2) return null;
  const from = shiftDate(bars.at(-2).date, { days: 365 });
  const ch = changes(bars, unit), hist = [];
  for (let i = 1; i < bars.length - 1; i++) if (bars[i].date >= from) hist.push(ch[i - 1]);
  if (hist.length < min) return null;
  const m = hist.reduce((s, x) => s + x, 0) / hist.length, sd = Math.sqrt(hist.reduce((s, x) => s + (x - m) ** 2, 0) / (hist.length - 1));
  return sd > 0 ? round(ch.at(-1) / sd, 2) : null;
}

/** One monitor row from one series. unit 'pct' (price) or 'bp' (a yield in %). */
export function seriesRow(id, label, raw, { unit = 'pct', dp = 2, source, today, staleAfter = 0, extra = {} } = {}) {
  const bars = cleanBars(raw);
  if (!bars.length) return { id, label, ok: false, unit, source, why: 'no data', ...extra };
  const last = bars.at(-1), at = bars.length - 1;
  const chg = win => { const i = refIndex(bars, win, at); if (i < 0) return null; return unit === 'bp' ? round((last.close - bars[i].close) * 100, 1) : round((last.close / bars[i].close - 1) * 100, 2); };
  const behind = weekdaysBehind(last.date, today, d => noClose(id, d));
  // the close the 1D change is measured from, so the column can say which two closes it compares (2026-12-29)
  const i1 = refIndex(bars, '1d', at);
  // 2026-12-29: a YIELD's 1W is 5 trading sessions (5 prints back), the site's one 5-day change for yields (the core rates read's d5): over Christmas week the
  // calendar week read US 2y -1.0bp here beside +4bp on the Rates overnight card. A price row keeps the calendar week of the performance boards. w1From is the
  // close either is measured from, so the cell can say so. A pair of prints more than 12 days apart is a gap in the series, not a week.
  const i5 = unit === 'bp' ? (at - 5 >= 0 && (Date.parse(last.date) - Date.parse(bars[at - 5].date)) / 864e5 <= 12 ? at - 5 : -1) : refIndex(bars, '1w', at);
  const w1 = i5 < 0 ? null : unit === 'bp' ? round((last.close - bars[i5].close) * 100, 1) : chg('1w');
  return { id, label, ok: true, unit, source, level: round(last.close, dp), dp, asOf: last.date, d1From: i1 >= 0 ? bars[i1].date : null, d1: chg('1d'), w1, w1From: i5 >= 0 ? bars[i5].date : null, ytd: chg('ytd'), z: moveZ(bars, unit), behind, stale: behind > staleAfter, ...extra };
}

/** The ICE dollar index rebuilt from its six OANDA legs, on the dates all six printed. */
export function dxySeries(barsByName) {
  const legs = { eurusd: 'EURUSD', usdjpy: 'USDJPY', gbpusd: 'GBPUSD', usdcad: 'USDCAD', usdsek: 'USDSEK', usdchf: 'USDCHF' };
  const maps = Object.fromEntries(Object.entries(legs).map(([k, n]) => [k, new Map(cleanBars(barsByName?.[n]).map(b => [b.date, b.close]))]));
  const dates = [...maps.eurusd.keys()].filter(d => Object.values(maps).every(m => m.has(d))).sort();
  return dates.map(date => ({ date, close: dxyFrom(Object.fromEntries(Object.entries(maps).map(([k, m]) => [k, m.get(date)]))) })).filter(b => fin(b.close));
}

/**
 * The whole /api/world-monitor payload.
 *   bars    { name: OANDA daily bars } (EQUITY, COMMODITIES, FX names and USDSEK for the dollar index)
 *   yields  { USD: { y2: [{date,value}], y10: [...] }, EUR: ..., GBP: (5y, 10y), JPY, CAD, AUD }
 *   broad   [{ date, value }]: the Fed's nominal broad dollar index (FRED DTWEXBGS)
 *   errors  { key: message } of what failed to load; each is listed in `missing`
 */
export function buildWorldMonitor({ bars = {}, china = null, yields = {}, broad = null, errors = {}, now, fetchedAt = {} } = {}) {
  const today = londonDay(now);
  const o = { source: 'oanda', today, staleAfter: STALE_AFTER.oanda };
  const equity = EQUITY.filter(([n]) => bars[n]).map(([n, label, region]) => seriesRow(n, label, bars[n], { ...o, dp: 1, extra: { region } }));
  if (china?.length) equity.push(seriesRow(CHINA[0], CHINA[1], china, { source: 'china', today, staleAfter: STALE_AFTER.china, dp: 1, extra: { region: CHINA[2] } }));
  const commodities = COMMODITIES.filter(([n]) => bars[n]).map(([n, label, quote]) => seriesRow(n, label, bars[n], { ...o, dp: n === 'NATGAS' || n === 'COPPER' ? 3 : 2, extra: { quote } }));
  const fx = FX.filter(([n]) => bars[n]).map(([n, label]) => seriesRow(n, label, bars[n], { ...o, dp: /JPY/.test(n) ? 3 : 5 }));
  const dollar = [];
  const dx = dxySeries(bars);
  if (dx.length) dollar.push(seriesRow('DXY', 'Dollar index (DXY, ICE formula)', dx, { ...o, source: 'dxy', dp: 2, extra: { note: 'rebuilt from its six OANDA legs (EUR, JPY, GBP, CAD, SEK, CHF) with the ICE weights; the futures-exchange print can differ by a few hundredths' } }));
  if (broad?.length) dollar.push(seriesRow('BROAD', 'Broad dollar index (Fed, 26 currencies, weekly)', broad, { source: 'broad', today, staleAfter: STALE_AFTER.broad, dp: 2, extra: { note: 'FRED DTWEXBGS: the Fed\'s trade-weighted dollar against 26 currencies, Jan 2006 = 100, published weekly' } }));
  const rates = [];
  for (const [ccy, country, bond, t2, t10, name2 = country] of YIELDS) {
    const y = yields?.[ccy]; if (!y) continue;
    for (const [k, tenor] of [['y2', t2], ['y10', t10]]) if (y[k]?.length) rates.push(seriesRow(`${ccy}${tenor}`, `${k === 'y2' ? name2 : country} ${tenor}`, y[k], { unit: 'bp', dp: 3, source: 'yields', today, staleAfter: STALE_AFTER.yields, extra: { ccy, tenor, bond } }));
  }
  const sections = [
    { id: 'equity', label: 'Equity indices, CFD prices', note: 'OANDA CFD prices at 17:00 New York, not the cash close; in Asia the day\'s change can differ from the local index, even in sign', unit: 'pct', rows: equity },
    { id: 'rates', label: 'Government yields', note: `Official figures. ${rates.some(r => r.ccy === 'USD' && r.asOf === today) ? 'The US ones for today are in; other countries publish later' : 'A day is blank until its figures are published'}. The US prints to two decimals, so it moves in whole basis points`, unit: 'bp', rows: rates },
    { id: 'dollar', label: 'Dollar: two different indices', note: 'DXY is six currencies at last night\'s close; the Fed\'s covers 26 and comes out weekly, so it can be days older and point the other way', unit: 'pct', rows: dollar },
    { id: 'commodities', label: 'Commodities', unit: 'pct', rows: commodities },
    { id: 'fx', label: 'FX majors', unit: 'pct', rows: fx },
  ];
  const all = sections.flatMap(s => s.rows).filter(r => r.ok);
  // 2026-12-29: a SOURCE is stale when its own newest close is behind, never because one row is. On Tuesday 29 Dec at 07:59 the chip read "OANDA 28 Dec · stale":
  // Monday's close is the last finished close until Tuesday's exists, and the flag came from one row (the Australian index, shut on Monday). The newest date is
  // judged by the same rule as a row (weekdays that should have had a close, strictly between it and today: weekends, 25 December and 1 January skipped), and
  // the rows that are older than the source's newest are counted and named beside it (older / olderRows), each still carrying its own age chip.
  const src = (id, label, rows, fetched) => { const d = rows.map(r => r.asOf).sort(), newest = d.at(-1) ?? null, late = rows.filter(r => r.stale && r.asOf < newest);
    return { id, label, asOf: newest, oldest: d[0] ?? null, stale: newest ? weekdaysBehind(newest, today) > (STALE_AFTER[id] ?? 0) : false, older: late.length, olderRows: late.map(r => r.label).slice(0, 12), fetchedAt: fetched ?? null, n: rows.length }; };
  const sources = [
    src('oanda', 'OANDA daily closes (17:00 New York)', all.filter(r => r.source === 'oanda' || r.source === 'dxy'), fetchedAt.oanda),
    ...(all.some(r => r.source === 'china') ? [src('china', 'CSI 300, the close in Shanghai (Yahoo)', all.filter(r => r.source === 'china'), fetchedAt.china)] : []),
    src('yields', 'Government yields (US Treasury and FRED, ECB, Bundesbank, Bank of England and the other issuers\' own files)', all.filter(r => r.source === 'yields'), fetchedAt.yields),
    src('broad', 'Fed broad dollar (FRED, weekly)', all.filter(r => r.source === 'broad'), fetchedAt.broad),
  ].filter(s => s.n);
  return {
    ok: all.length > 0, at: now != null ? new Date(now).toISOString() : null, today, big: all.filter(r => fin(r.z) && Math.abs(r.z) >= 2).sort((a, b) => Math.abs(b.z) - Math.abs(a.z)).map(r => ({ id: r.id, label: r.label, unit: r.unit, d1: r.d1, z: r.z })), sections, sources,
    missing: Object.entries(errors ?? {}).map(([k, why]) => ({ key: k, why: String(why).slice(0, 160) })),
    note: 'Levels are the last published close; 1d, 1w and YTD are measured from closes (yields in basis points, the rest in %). z = the 1d move over the spread of the past year\'s 1d moves for that market. Market data, not a call.',
  };
}
