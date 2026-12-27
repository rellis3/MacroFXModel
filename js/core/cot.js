// js/core/cot.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: COT POSITIONING (CFTC Commitments of Traders, speculators).
//
// WHY THIS FILE EXISTS (owner, 2026-12-02: "one central brain", built alongside, compared, then switched, then the old ways deleted).
// The terminal reads the same weekly CFTC report several ways, on two percentile scales and in two sign conventions:
//   A  /api/cot-extremes      the CFTC Socrata pull, 36 markets, 156 reports each, cached in KV cot_extremes_v3 (+ weekly series cot_series_v2)
//                             (_worker.js `/api/cot-extremes`, processTFF / processDisagg)                                    -> THE CORE (this file wraps it)
//                             It carries BOTH percentile scales: specPct ranks the raw net CONTRACT count, specSharePct ranks net as a SHARE OF OPEN
//                             INTEREST. JPY / CAD / CHF rows arrive in USD-pair terms (long = long USDJPY = short the yen).
//   B  /api/cot-state         A's row + a trend read, the crowding-map state (server.js _buildCotState, js/cotState.js). pct = A.specSharePct, instrument terms.
//                             Feeds the bias engines V1/V2 (inputs.cot, turned to currency terms), the factor scorecard, the desk run's external block.
//   C  /api/cot-extremes      specPct: the RAW-CONTRACT percentile (the second scale). RETIRED 2026-12-03 (owner): today.html, the pair composite,
//                             Global Read, desk.html, the desk terminal heat map, the AI snap / morning brief and the Desk Pack now read specSharePct.
//   D  /api/desk-cot-history  A's weekly share series (KV cot_series_v2); readers recompute the percentile (js/terminal/cotHoloCore.js pctRank) and the
//                             week change (js/jarvis/helixWeekCore.js) from it themselves.
//   E  /api/cot               the OLD manual pull: CFTC current-week text files from saved URLs (KV cot_urls, _worker.js parseCFTCFile). Gold from the
//                             LEGACY report (non-commercials), not managed money. No report date in the answer.
//   F  /api/fx-factors        positioning column (js/terminal/factorScorecardCore.js positioningFactor): B's pct in currency terms; USD DERIVED as 100 minus
//                             the mean of the other seven (the direct DXY row in A is not used).
//   G  /api/bias-engine       the positioning driver's reading (js/biasEngine.js cotDriver; V2 reads the same inputs.cot): B's pct and share.
// SHADOW ONLY. Nothing reads this file's output to make a call yet. The maths of A is not changed here; this file gives it one fixed shape.
//
// THE ONE SHAPE, per market (data.markets[KEY]): report date (Tuesday) and release (the Friday after); the speculative trader class; net position in
// contracts and as % of open interest; open interest; the week's change (contracts as CFTC reports it, and percentage points of OI); and ONE percentile:
// the share-of-OI percentile (A.specSharePct). Lookback: the prior up to 155 weekly reports (156 including this one, about 3 years), rank = share of prior
// reports strictly below this one, rounded 0-100, none under 52 reports. Plus its z on the same window.
// SIGN: currencies in "long the currency" terms (JPY / CAD / CHF turned back with js/cotState.js toCcyRow, every field together); USD is the ICE dollar index
// future (long = long USD); assets in their own terms. pairSign turns a currency value into the quoted pair's terms (USDJPY: -1).
//
// The answer is the standard core envelope (js/core/registry.js ENVELOPE). Pure: no fetch, no clock (now is passed in). Tested in js/core/cot.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

/** The quant check on every market's positioning (js/core/quality.js). fail = withheld (net, share, percentile, z and week null; reason in quality). */
export const QUALITY = [
  { id: 'schedule', what: 'a report released each week (Friday 15:30 New York for the Tuesday before), calendar days', warn: 'one or more weekly releases missed', fail: 'over 30 weeks behind (discontinued)' },
  { id: 'report-day', what: 'the report date is a Tuesday', warn: 'another weekday (a holiday shift: check)' },
  { id: 'behind', what: 'the market carries the newest report date', warn: 'it is a week or more behind the other markets (carried forward)' },
  { id: 'share', what: 'net speculative position as a share of open interest', warn: 'beyond +-60%', fail: 'beyond +-100% (impossible)' },
  { id: 'net-vs-oi', what: 'the share equals net / open interest x 100 (0.1pp rounding)', fail: 'it does not (a field from another week or contract)' },
  { id: 'pct', what: 'the percentile is 0-100', fail: 'outside it' },
  { id: 'week', what: 'the week change in share', warn: 'over 15pp in a week', fail: 'over 100pp (impossible)' },
  { id: 'history', what: 'the percentile ranks at least 52 reports', warn: 'fewer: the percentile is thin' },
];
import { toCcyRow, FLIPPED } from '../cotState.js';
import { releaseAt, TWICE_WEEKLY_FROM } from '../cotFreshness.js';

export const DATASET = 'cot', VERSION = 'core-cot-1';
// THE ONE DOOR TO THE COT STORES (2026-12-05): every server read of the CFTC stores the _worker.js COT engine writes comes through readKey, so the
// core knows each reader of positioning. It returns kv.get's own answer (the raw text, or null) untouched: each reader keeps its own parse and its
// own failure handling, so its numbers cannot change. KV keys: cot_extremes_v3 (the reports, held by this dataset), cot_series_v2 (weekly history).
export const STORE_KEYS = { extremes: 'cot_extremes_v3', series: 'cot_series_v2' };
export function readKey(kv, key) {
  if (!Object.values(STORE_KEYS).includes(key)) return Promise.reject(new Error(`core cot: ${key} is not a COT store`));   // callers only pass COT_KV keys
  return kv.get(key);
}
// The report is Tuesday's; it is published the Friday after (the Monday after in a federal-holiday week, so up to 13 days after the report). The next
// report is then due 7 days later. Past 14 days from the report date, one release has been missed.
export const STALE_H = 14 * 24;
export const LOOKBACK = { reports: 156, prior: 155, minReports: 52, basis: 'net speculative position as a share of open interest',
  rule: 'share of the prior reports strictly below this one, x100, rounded; none under 52 reports', source: '_worker.js /api/cot-extremes specSharePct' };
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
/** Every market the core holds: key -> feed sym, the pair the desk quotes and its sign against the currency value, the terms. */
export const MARKETS = {
  USD: { sym: 'USD', pair: 'DXY', pairSign: 1, terms: 'currency' },
  EUR: { sym: 'EUR', pair: 'EURUSD', pairSign: 1, terms: 'currency' },
  GBP: { sym: 'GBP', pair: 'GBPUSD', pairSign: 1, terms: 'currency' },
  JPY: { sym: 'JPY', pair: 'USDJPY', pairSign: -1, terms: 'currency' },
  CHF: { sym: 'CHF', pair: 'USDCHF', pairSign: -1, terms: 'currency' },
  CAD: { sym: 'CAD', pair: 'USDCAD', pairSign: -1, terms: 'currency' },
  AUD: { sym: 'AUD', pair: 'AUDUSD', pairSign: 1, terms: 'currency' },
  NZD: { sym: 'NZD', pair: 'NZDUSD', pairSign: 1, terms: 'currency' },
  MXN: { sym: 'MXN', pair: 'USDMXN', pairSign: -1, terms: 'currency' },
  GOLD: { sym: 'GOLD', pair: 'GOLD', pairSign: 1, terms: 'own' },
  NQ: { sym: 'NQ', pair: 'NQ', pairSign: 1, terms: 'own' },
  ES: { sym: 'ES', pair: 'SPX500', pairSign: 1, terms: 'own' },
  YM: { sym: 'YM', pair: 'US30', pairSign: 1, terms: 'own' },
  RTY: { sym: 'RTY', pair: 'US2000', pairSign: 1, terms: 'own' },
};

/**
 * THE CORE'S PERCENTILE RULE (LOOKBACK), one function every reader of a share series uses (2026-12-03: the history readers switched to it: Jarvis COT
 * terrain via js/terminal/cotHoloCore.js pctRank, the desk-terminal COT grid). Same rule as _worker.js specSharePct, the number coreStore serves:
 * share of the prior reports (the last up to 155) strictly below the current one, x100, rounded; null under 52 reports in all, or no current value.
 */
export function sharePct(prior, cur, minReports = LOOKBACK.minReports) {
  if (typeof cur !== 'number' || !Number.isFinite(cur)) return null;
  const h = (prior ?? []).filter(v => typeof v === 'number' && Number.isFinite(v)).slice(-LOOKBACK.prior);
  if (h.length + 1 < minReports || !h.length) return null;
  return Math.round(h.filter(v => v < cur).length / h.length * 100);
}

/** 'crowded long' / 'crowded short' only when the net position is really on that side; an extreme percentile on the other side is not a crowd. */
export function crowdWord(pct, share) {
  if (!Number.isFinite(pct) || !Number.isFinite(share)) return null;
  if (pct >= 90) return share > 0 ? 'crowded long' : 'least short in 3 years';
  if (pct <= 10) return share < 0 ? 'crowded short' : 'least long in 3 years';
  return null;
}

const DAY = 864e5, fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const nOr = v => (fin(num(v)) ? num(v) : null);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''));

/** /api/cot-extremes body ({ instruments, reportDate }) or the KV cot_extremes_v3 value ({ ts, data }) -> the core store. */
export function coreStore(extremes, now = Date.now()) {
  const qItems = {};
  const body = extremes?.data && !Array.isArray(extremes.data) ? extremes.data : extremes;
  const rows = Array.isArray(body?.instruments) ? body.instruments : [];
  const releaseOf = d => releaseAt(d, d === body?.reportDate ? body?.releasedAt : null);   // the CFTC's own time for the newest report (a holiday week is not a Friday), else the Friday rule
  const bySym = Object.fromEntries(rows.filter(x => x?.sym).map(x => [x.sym, x]));
  const markets = {};
  for (const [key, m] of Object.entries(MARKETS)) {
    const raw = bySym[m.sym]; if (!raw) continue;
    const c = toCcyRow(raw);   // JPY / CAD / CHF back to "long the currency"; a no-op for every other row
    markets[key] = {
      key, sym: m.sym, contract: raw.label ?? m.sym, group: raw.group ?? null, pair: m.pair, pairSign: m.pairSign, terms: m.terms,
      flippedFromFeed: FLIPPED.has(m.sym),
      trader: raw.group === 'fx' || raw.group === 'equities' || raw.group === 'rates' || raw.group === 'crypto' ? 'leveraged funds (TFF)' : 'managed money (Disaggregated)',
      reportDate: isDay(raw.reportDate) ? raw.reportDate : null, release: releaseOf(raw.reportDate),
      net: nOr(c.specNet), netPctOI: nOr(c.specShare), openInterest: nOr(raw.openInterest),
      week: { contracts: nOr(c.weeklyChg), pp: nOr(c.specShareChg) },
      pct: nOr(c.specSharePct), z: nOr(c.specShareZ), histLen: nOr(raw.histLen),
    };
  }
  const newestReport = Object.values(markets).map(x => x.reportDate).filter(Boolean).sort().at(-1) ?? null;
  for (const [key, m] of Object.entries(markets)) {
    const qi = qualityOf(m, newestReport, now); qItems[key] = qi;
    if (qi.status === 'fail') markets[key] = { ...m, net: null, netPctOI: null, pct: null, z: null, week: { contracts: null, pp: null }, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') };
  }
  const dates = Object.values(markets).map(x => x.reportDate).filter(Boolean).sort();
  const reportDate = dates.at(-1) ?? (isDay(body?.reportDate) ? body.reportDate : null);
  const asOf = reportDate ? `${reportDate}T00:00:00.000Z` : null;
  const ageH = asOf ? Math.round((now - Date.parse(asOf)) / 36e5) : null;
  const behind = Object.values(markets).filter(x => x.reportDate && reportDate && x.reportDate < reportDate).map(x => `${x.key} ${x.reportDate}`);
  const stale = ageH == null || ageH > STALE_H;
  const missing = CCYS.filter(c => !markets[c]);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.keys(markets).length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale,
    staleWhy: stale ? (ageH == null ? 'no COT report held' : `report ${reportDate} is ${Math.round(ageH / 24)} days old (more than ${STALE_H / 24}): a release has been missed`) : null,
    sources: [{ id: 'cot_extremes_v3', label: 'CFTC COT via /api/cot-extremes (_worker.js, Socrata TFF + Disaggregated)', asOf, ageH }],
    data: { reportDate, release: releaseOf(reportDate), percentile: LOOKBACK, markets },
    notes: ['Positions as of the Tuesday report date, published the Friday after (Monday in a federal-holiday week). Weekly.',
      'Currencies in "long the currency" terms (JPY, CAD, CHF turned back from the feed\'s USD-pair rows); USD = the ICE dollar index future; assets in their own terms.',
      'Percentile = share of open interest ranked against the prior up to 155 reports. Context, not a direction: COT features added nothing out of sample to a price, vol and macro baseline (cot-crowding-p9 and p10: null, audit stands). The direct direction test (cot-positioning-factor, null) was reopened by a code audit and is not cited as settled.',
      ...(behind.length ? [`Behind the newest report: ${behind.join(', ')} (carried forward by the worker).`] : []),
      ...(missing.length ? [`No row: ${missing.join(', ')}.`] : [])] });
}

/** One market's checks (rules: QUALITY). */
export function qualityOf(m, newestReport, now) {
  const share = m.netPctOI, recomputed = fin(m.net) && fin(m.openInterest) && m.openInterest > 0 ? (m.net / m.openInterest) * 100 : NaN;
  const wd = isDay(m.reportDate) ? new Date(`${m.reportDate}T00:00:00Z`).getUTCDay() : null;
  return Q.item([
    Q.onSchedule('schedule', { last: m.release, cadenceDays: 7, market: false, label: `${m.key} COT` }, now),
    wd == null ? null : Q.rule('report-day', m.reportDate >= TWICE_WEEKLY_FROM ? wd === 1 || wd === 3 : wd === 2, 'warn', `report dated ${m.reportDate}, not ${m.reportDate >= TWICE_WEEKLY_FROM ? 'a Monday or a Wednesday' : 'a Tuesday'} (a holiday shift: check)`),
    m.reportDate && newestReport ? Q.rule('behind', m.reportDate >= newestReport, 'warn', `report ${m.reportDate}, behind the newest ${newestReport} (carried forward)`) : null,
    Q.inRange('share', share, { soft: [-60, 60], hard: [-100, 100], unit: '%' }),
    fin(recomputed) && fin(share) ? (Math.abs(Math.abs(recomputed) - Math.abs(share)) > 0.1 ? Q.res('net-vs-oi', 'fail', `share ${share}% held, net / open interest = ${r2(recomputed)}%`) : Q.res('net-vs-oi', 'pass')) : null,
    Q.inRange('pct', m.pct, { hard: [0, 100] }),
    Q.inRange('week', fin(m.week?.pp) ? Math.abs(m.week.pp) : NaN, { soft: [0, 15], hard: [0, 100], unit: 'pp' }),
    fin(m.histLen) ? Q.rule('history', m.histLen >= LOOKBACK.minReports, 'warn', `the percentile ranks ${m.histLen} reports (${LOOKBACK.minReports} wanted)`) : null,
  ]);
}
