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
export const TOL = { pct: 2, sharePp: 0.05, contracts: 0 };   // agreement bands: percentile points (rounding), pp of open interest, contracts (exact)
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

const DAY = 864e5, fin = Number.isFinite, num = v => (v == null || v === '' ? NaN : Number(v));
const nOr = v => (fin(num(v)) ? num(v) : null);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''));
const releaseOf = d => (isDay(d) ? new Date(Date.parse(`${d}T20:30:00Z`) + 3 * DAY).toISOString() : null);   // Friday 15:30 New York

/** /api/cot-extremes body ({ instruments, reportDate }) or the KV cot_extremes_v3 value ({ ts, data }) -> the core store. */
export function coreStore(extremes, now = Date.now()) {
  const qItems = {};
  const body = extremes?.data && !Array.isArray(extremes.data) ? extremes.data : extremes;
  const rows = Array.isArray(body?.instruments) ? body.instruments : [];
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
      'Percentile = share of open interest ranked against the prior up to 155 reports. Context, not a direction: the COT positioning factor tested null (cot-positioning-factor).',
      ...(behind.length ? [`Behind the newest report: ${behind.join(', ')} (carried forward by the worker).`] : []),
      ...(missing.length ? [`No row: ${missing.join(', ')}.`] : [])] });
}

/** One market's checks (rules: QUALITY). */
export function qualityOf(m, newestReport, now) {
  const share = m.netPctOI, recomputed = fin(m.net) && fin(m.openInterest) && m.openInterest > 0 ? (m.net / m.openInterest) * 100 : NaN;
  const wd = isDay(m.reportDate) ? new Date(`${m.reportDate}T00:00:00Z`).getUTCDay() : null;
  return Q.item([
    Q.onSchedule('schedule', { last: m.release, cadenceDays: 7, market: false, label: `${m.key} COT` }, now),
    wd == null ? null : Q.rule('report-day', wd === 2, 'warn', `report dated ${m.reportDate}, not a Tuesday (a holiday shift: check)`),
    m.reportDate && newestReport ? Q.rule('behind', m.reportDate >= newestReport, 'warn', `report ${m.reportDate}, behind the newest ${newestReport} (carried forward)`) : null,
    Q.inRange('share', share, { soft: [-60, 60], hard: [-100, 100], unit: '%' }),
    fin(recomputed) && fin(share) ? (Math.abs(Math.abs(recomputed) - Math.abs(share)) > 0.1 ? Q.res('net-vs-oi', 'fail', `share ${share}% held, net / open interest = ${r2(recomputed)}%`) : Q.res('net-vs-oi', 'pass')) : null,
    Q.inRange('pct', m.pct, { hard: [0, 100] }),
    Q.inRange('week', fin(m.week?.pp) ? Math.abs(m.week.pp) : NaN, { soft: [0, 15], hard: [0, 100], unit: 'pp' }),
    fin(m.histLen) ? Q.rule('history', m.histLen >= LOOKBACK.minReports, 'warn', `the percentile ranks ${m.histLen} reports (${LOOKBACK.minReports} wanted)`) : null,
  ]);
}

// ── the comparison: every other way the terminal reads the same numbers, against the core ──────────────────────────────────────────────────────────
/** Who reads each old way today: the products that switch when the core is adopted. Kept by hand; checked against the code on 2026-12-02. */
export const WAYS = {
  'cot-state': { label: 'Crowding-map state (/api/cot-state pct + share)', file: 'server.js _buildCotState + js/cotState.js',
    readers: ['Bias engine V1 and V2 positioning driver (server.js inputs.cot)', 'Factor scorecard positioning (/api/fx-factors)', 'Desk run external.cot (_dlExternal)',
      'Desk Pack feed cot_positioning (cot-state)', 'desk-terminal pair Positioning card (js/terminal/terminalTabs.js pairPos)', 'today.html per-pair drawer', 'Atlas newsletter (atlas.html)',
      'Gold card (js/terminal/goldCore.js)', 'Trader read (js/traderRead.js)', 'Broadcast stress panel (js/terminal/broadcastPanels.js)', 'Helix podcast data', '/api/state cot-state'] },
  // RETIRED 2026-12-03 (owner: one scale). The worker still computes specPct (the compare below keeps checking it so the gap stays visible), but no
  // product reads it for a number any more. Left: the comparison panel on cot-extremes.html (labelled retired) and fallbacks that fire only when a row
  // has no share rank (no open interest that week, or no share fields in the snapshot).
  'extremes-raw': { label: 'Raw-contract percentile (/api/cot-extremes specPct), the second scale: RETIRED 2026-12-03', file: '_worker.js processTFF / processDisagg',
    readers: ['cot-extremes.html "Where the two rankings disagree" panel (comparison only, labelled retired)',
      'Fallback only, when a snapshot has no share fields: Python bot cot_filter (bot/modules/cot_filter.py; live trading bot, left alone)'] },
  // Switched 2026-12-03 from 'extremes-raw': these read specSharePct / specShareZ off the same /api/cot-extremes row the core wraps, so their
  // percentile IS the core's pct (currency terms for currency cards; JPY/CAD/CHF rows shown as USDJPY/USDCAD/USDCHF read 100 minus it).
  'extremes-share': { label: 'Share-of-OI percentile read straight off /api/cot-extremes (specSharePct), the number the core serves', file: '_worker.js specSharePct (the field the core wraps)',
    readers: ['desk-terminal Positioning heat map (desk-terminal.html enrichPos)', 'today.html currency drawer COT pctile + z, pair COT bias and cross composite (js/pairCompositeEngine.js)',
      'Global Read currency COT + the 95/5 extreme alert (js/globalReadInputs.js)', 'desk.html COT card + exceptions (js/deskApp.js)',
      'Per-pair AI snap (server levPct = net % of OI, crowdSharePct = the percentile; today.html snap the same)', 'Morning brief + C+Z export (_cotForExport, no raw fallback)',
      'cot-extremes.html (only basis; toggle removed)', 'Desk Pack feed cot_positioning (cot-extremes, raw fields cut by js/deskPack.js cotOneScale)',
      'index COT card + levels alert COT pill (js/cot.js, js/levels.js)', 'Atlas positioning (js/atlasPosition.js)',
      'server.js COT weekly-read AI (_buildCotAnalysis) and per-pair cotMarket: share only since 2026-12-03 (the specPct / commPct / specZ fallbacks removed; no share = not ranked)'] },
  // 2026-12-03: the percentile these readers recompute now comes from this file's rule (sharePct, the rule the worker's specSharePct uses), and Helix week
  // reads the core store itself (netPctOI + week.pp, currency terms). The series is still the drawing: the readers below draw it, they no longer rank it their own way.
  'cot-history': { label: 'Weekly share series (/api/desk-cot-history): drawn by the readers; percentile = the core rule (sharePct) since 2026-12-03', file: 'server.js /api/desk-cot-history, js/terminal/cotHoloCore.js',
    readers: ['Jarvis COT terrain (js/terminal/jarvisViewCot.js; pct via cotHoloCore.pctRank = core sharePct; its 4-week change is its own measure)', 'desk-terminal COT grid (crowded chip = core sharePct >= 90 / <= 10, was the window decile)',
      'desk-terminal pair Positioning sparkline (draws the series only; its pct is /api/cot-state, already the core number)'] },
  'cot-core-direct': { label: 'Reads the core store (/api/core/cot or _coreCotStore in process)', file: 'js/core/cot.js',
    readers: ['Helix week + week-ahead positioning (js/jarvis/helixWeekCore.js cotWeek, js/helixRoutes.js coreCot; was recomputed from /api/desk-cot-history in USD-pair terms for JPY/CAD/CHF)'] },
  'cot-legacy': { label: 'Old manual CFTC text-file pull (/api/cot, KV cot_urls)', file: '_worker.js parseCFTCFile / parseCFTCDisaggFile',
    readers: ['index COT card fallback (js/cot.js)', 'gold-app.js', 'Global Read COT live feed (js/globalReadInputs.js)'] },
  'fx-factors': { label: 'Factor scorecard positioning column (/api/fx-factors)', file: 'js/terminal/factorScorecardCore.js positioningFactor',
    readers: ['fx-factor pages and the factor composite (contrarian)'] },
  'bias-engine': { label: 'Bias engine positioning driver reading (/api/bias-engine)', file: 'js/biasEngine.js cotDriver (V2 the same input)',
    readers: ['Bias engine V1 / V2 calls', 'desk run', 'Desk Pack bias'] },
};

/** One check: the core's number against another way's. */
export function check(ccy, measure, way, core, other, { tol = TOL.pct, note = null } = {}) {
  const c = num(core), o = num(other);
  if (!fin(c) && !fin(o)) return null;
  const diff = fin(c) && fin(o) ? r3(o - c) : null;
  const verdict = diff == null ? (fin(c) ? 'old-missing' : 'core-missing') : Math.abs(diff) <= tol + 1e-9 ? 'agree' : 'differ';
  return { ccy, measure, way, core: r3(c), other: r3(o), diff, verdict, note };
}

/** "speculators at the 11th percentile, net short 6.1% of OI" -> { pct: 11, share: -6.1 } */
export function parseReading(s) {
  const m = String(s ?? '').match(/at the (\d+)\w* percentile(?:, net (long|short) ([\d.]+)% of OI)?/);
  return m ? { pct: +m[1], share: m[3] != null ? (m[2] === 'short' ? -1 : 1) * +m[3] : null } : null;
}

const LEGACY_KEY = { EUR: 'EUR/USD', GBP: 'GBP/USD', JPY: 'USD/JPY', AUD: 'AUD/USD', NZD: 'NZD/USD', CHF: 'USD/CHF', CAD: 'USD/CAD', NQ: 'NAS100_USD', GOLD: 'XAU/USD' };
const STATE_KEY = { EUR: 'EURUSD', GBP: 'GBPUSD', JPY: 'USDJPY', AUD: 'AUDUSD', NZD: 'NZDUSD', CHF: 'USDCHF', CAD: 'USDCAD', GOLD: 'GOLD', NQ: 'NQ', ES: 'SPX500', YM: 'US30', RTY: 'US2000' };
const BIAS_KEY = { EUR: 'EUR', GBP: 'GBP', JPY: 'JPY', AUD: 'AUD', NZD: 'NZD', CHF: 'CHF', CAD: 'CAD', GOLD: 'GOLD', NQ: 'NQ', ES: 'SPX500', YM: 'US30', RTY: 'US2000' };
const posDriver = x => (x?.drivers ?? []).find(d => d?.key === 'positioning') ?? null;

/**
 * Every check for every market.
 *   core     coreStore(...)               state  /api/cot-state body          extremes  /api/cot-extremes body
 *   history  /api/desk-cot-history body   legacy /api/cot body                factors   /api/fx-factors body        bias  /api/bias-engine body
 * -> { rows: [check], byWay: { way: { agree, differ, missing } }, summary }
 */
export function compare({ core, state = null, extremes = null, history = null, legacy = null, factors = null, bias = null, now = Date.now() } = {}) {
  const rows = [], push = r => { if (r) rows.push(r); };
  const exBySym = Object.fromEntries((extremes?.instruments ?? []).filter(x => x?.sym).map(x => [x.sym, x]));
  const facByCcy = Object.fromEntries((factors?.rows ?? []).map(r => [r.ccy, r.factors?.positioning ?? null]));
  for (const [key, k] of Object.entries(core?.data?.markets ?? {})) {
    const sgn = k.flippedFromFeed ? -1 : 1, toC = v => (fin(num(v)) ? sgn * num(v) : null), pToC = v => (fin(num(v)) ? (sgn < 0 ? 100 - num(v) : num(v)) : null);
    const dNote = d => (d && k.reportDate && String(d).slice(0, 10) !== k.reportDate ? `different report: core ${k.reportDate}, old ${String(d).slice(0, 10)}` : null);
    // B: /api/cot-state (pct and share, instrument terms)
    const st = state?.instruments?.[STATE_KEY[key]];
    if (st) {
      const n = dNote(st.reportDate);
      push(check(key, 'percentile', 'cot-state', k.pct, pToC(st.pct), { tol: TOL.pct, note: n }));
      push(check(key, 'net % of OI', 'cot-state', k.netPctOI, toC(st.share), { tol: TOL.sharePp, note: n }));
    }
    // C: the raw-contract percentile on the same feed row
    const ex = exBySym[k.sym];
    if (ex) push(check(key, 'percentile', 'extremes-raw', k.pct, pToC(ex.specPct), { tol: TOL.pct, note: 'ranks the raw net contract count, not the share of open interest' }));
    // D: the weekly series; the reader's own percentile and week change
    const s = history?.series?.[k.sym];
    if (s?.dates?.length && s?.specShare?.length) {
      const n = Math.min(s.dates.length, s.specShare.length), i = s.dates.lastIndexOf(k.reportDate), j = i >= 0 ? i : n - 1, sh = s.specShare.slice(0, n).map(num);
      const note = (i < 0 ? `series ends ${s.dates[n - 1]}, core report ${k.reportDate}; ` : '') + 'series rounded to 3dp, ranked with the core rule (sharePct) as the history readers now do';
      push(check(key, 'net % of OI', 'cot-history', k.netPctOI, toC(sh[j]), { tol: TOL.sharePp, note }));
      push(check(key, 'week change, pp of OI', 'cot-history', k.week.pp, j >= 1 && fin(sh[j]) && fin(sh[j - 1]) ? toC(sh[j] - sh[j - 1]) : null, { tol: TOL.sharePp, note: 'Helix week computes it this way' }));
      push(check(key, 'percentile', 'cot-history', k.pct, pToC(sharePct(sh.slice(0, j), sh[j])), { tol: TOL.pct, note }));
    }
    // E: the old manual pull (pair terms: USD/JPY, USD/CHF, USD/CAD flipped; gold from the legacy report)
    const lg = legacy?.data?.[LEGACY_KEY[key]];
    if (lg) {
      const note = `${legacy.reportDate ? dNote(legacy.reportDate) ?? '' : 'no report date in /api/cot; '}${lg._report === 'legacy' ? 'legacy report (non-commercials), not managed money' : 'CFTC text file'}`.trim();
      push(check(key, 'net (contracts)', 'cot-legacy', k.net, toC(lg.levNet), { tol: TOL.contracts, note }));
      push(check(key, 'week change, contracts', 'cot-legacy', k.week.contracts, toC(lg.levNetChg), { tol: TOL.contracts, note }));
      push(check(key, 'net % of OI', 'cot-legacy', k.netPctOI, toC(lg.levPct), { tol: 0.1, note: `${note}; levPct is rounded to 0.1` }));
    }
    // F: factor scorecard (already currency terms; USD derived)
    const fp = facByCcy[key];
    if (fp && k.terms === 'currency') push(check(key, 'percentile', 'fx-factors', k.pct, fp.value, { tol: TOL.pct,
      note: key === 'USD' ? 'derived: 100 minus the mean of the other seven, not the dollar index future' : dNote(fp.asOf) }));
    // G: bias engine driver (currency terms for the currencies, own terms for assets)
    const bk = BIAS_KEY[key], bd = bk ? posDriver(bias?.currencies?.[bk] ?? bias?.markets?.[bk]) : null, br = parseReading(bd?.reading);
    if (br) {
      push(check(key, 'percentile', 'bias-engine', k.pct, br.pct, { tol: TOL.pct, note: 'parsed from the driver reading' }));
      if (br.share != null) push(check(key, 'net % of OI', 'bias-engine', k.netPctOI, br.share, { tol: 0.1, note: 'reading rounds to 0.1' }));
    }
  }
  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); if (r.verdict === 'agree') w.agree++; else if (r.verdict === 'differ') w.differ++; else w.missing++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), tol: TOL, rows, byWay, ways: WAYS,
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
