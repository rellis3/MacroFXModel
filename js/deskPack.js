/**
 * The Desk Pack: one dated snapshot of every feed the desk reads, built once a day before London.
 *
 * WHY. The plan in plans/DESK_ANALYST_PIPELINE.md runs the day's analysis as a chain of skills (analysts →
 * debate → risk desk → writers), modelled on TradingAgents' structure but fed with this desk's own data. Every
 * skill must read the SAME morning: if the newsletter writer and the directional analyst each fetched their own
 * feeds at different minutes, they would disagree for reasons that have nothing to do with judgement, and
 * nothing could be graded afterwards because nobody would know what each one saw. So Phase 0 is this: call
 * every feed once, stamp what each one is and how old its data is, mark the gaps, and save it under the date.
 *
 * ORDER FOLLOWS THE OWNER'S METHOD: global market first, then what it means for each currency, then the
 * assets (FX, indices, commodities). The `layer` of each skill says where it sits in that order.
 *
 * WHAT A FEED'S STATUS MEANS
 *   ok       answered, has content, and its data is no older than the feed's maxAgeH (or carries no date)
 *   stale    answered with content, but its newest date is older than maxAgeH -- the skill must say so
 *   empty    answered but with nothing in it (null, {}, [], or ok:false) -- a GAP, never read as "nothing happened"
 *   error    non-2xx or the request threw
 *   timeout  no answer inside the time limit
 *   oversize answered, but still too big after slimming; only its shape is kept
 * A gap is information: the Fed Path card that says "the odds are not loaded right now" must reach the
 * analyst as a gap, not as silence.
 *
 * SLIMMING. Some routes return years of history. The pack keeps the shape of every payload but cuts long arrays
 * to the most recent `maxArray` items (or the first ones for calendars, `keep: 'first'`) and long strings, and
 * records every cut in `truncated`, so a skill knows it is looking at a window. Phase 1 replaces this generic
 * cut with a hand-written slice per skill.
 *
 * Pure: no fetch, no KV, no clock reads (pass `now`). The server does the requests (server.js, "Desk Pack").
 * Tested in js/deskPack.test.mjs.
 */

import { zqFromCore } from './fedPathYieldsCore.js';
import { latestAndPrevious as fomcLast } from './fomcCalendar.js';
import { latestAndPrevious as ecbLast } from './ecbCalendar.js';
import { latestAndPrevious as boeLast } from './boeCalendar.js';
import { latestAndPrevious as bojLast } from './bojCalendar.js';
import { latestAndPrevious as bocLast } from './bocCalendar.js';
import { latestAndPrevious as rbaLast } from './rbaCalendar.js';
import { latestAndPrevious as rbnzLast } from './rbnzCalendar.js';
import { latestAndPrevious as snbLast } from './snbCalendar.js';
import { latestAndPrevious as beigeLast } from './beigeBookCalendar.js';

export const DESK_PACK_VERSION = 1;

/**
 * The instruments the asset layer covers: every instrument the vol forecast covers (js/volForecastScheduler.js
 * INSTRUMENTS, 41 names, owner's choice 2026-11-03; 51 from 2026-11-04, prereg A13: the six missing G8 crosses and
 * EURNOK, EURSEK, USDNOK, USDSEK), grouped the way the asset layer batches them. A test keeps this list equal to the
 * scheduler's, so adding an instrument there without adding it here fails the build.
 */
export const DESK_UNIVERSE = {
  fx_majors: ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF'],
  fx_crosses: ['GBPJPY', 'EURGBP', 'EURJPY', 'EURCHF', 'GBPCHF', 'AUDJPY', 'CADJPY', 'EURAUD', 'EURCAD', 'EURNZD', 'GBPAUD', 'GBPCAD', 'AUDCAD', 'NZDCAD', 'NZDJPY',
    'GBPNZD', 'AUDNZD', 'AUDCHF', 'NZDCHF', 'CADCHF', 'CHFJPY', 'EURNOK', 'EURSEK', 'USDNOK', 'USDSEK'],
  indices: ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100'],
  metals: ['GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'PALLADIUM'],
  energy: ['WTI', 'BRENT', 'NATGAS'],
  ags: ['SOYBEAN', 'WHEAT', 'CORN', 'SUGAR'],
  crypto: ['BTCUSD'],
};
/** Instruments some feeds only serve for a subset of the universe (swing map, trade decision engine). */
export const DESK_SUBSETS = {
  swingMap: ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'GBPJPY', 'GOLD', 'NQ', 'SPX500'],   // SWING_MAP_INSTRUMENTS in server.js
  tde: ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'GBPJPY'],
};
export const DESK_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
/**
 * Currencies the desk trades but does not debate (prereg A13): the currency debate and the Head's currency views stay
 * the eight above; a NOK or SEK pair is read from its EUR/USD leg's ruling plus Norges Bank / the Riksbank, NOK's oil
 * link and the risk tone (desk/roles/asset_desk.md). They still count in the per-currency exposure cap.
 */
export const DESK_EXTRA_CCYS = ['NOK', 'SEK'];
export const allInstruments = (u = DESK_UNIVERSE) => Object.values(u).flat();
export const groupOf = name => Object.keys(DESK_UNIVERSE).find(g => DESK_UNIVERSE[g].includes(name)) ?? null;

// Equity indices map to the currency of their home market; commodities and crypto are priced in USD.
const INDEX_CCY = { NQ: 'USD', SPX500: 'USD', US30: 'USD', US2000: 'USD', DE30: 'EUR', UK100: 'GBP' };
/**
 * Which currency views an instrument is read from in the asset layer (top-down: global, then currency, then
 * asset). An FX pair has two legs, base then quote; everything else has one.
 */
export function instrumentLegs(name) {
  const g = groupOf(name);
  if (g === 'fx_majors' || g === 'fx_crosses') return [name.slice(0, 3), name.slice(3, 6)];
  if (g === 'indices') return [INDEX_CCY[name]];
  if (g) return ['USD'];
  return null;
}

/**
 * The analyst skills, in the owner's top-down order. Each one becomes a role prompt in Phase 1
 * (desk/roles/<id>.md); here it only names which feeds that role will read.
 */
export const DESK_SKILLS = [
  { id: 'global_market',   layer: 'global',   label: 'Global market and cross-asset tone', pages: 'Market View, Terminal, Surface Lab, Market State, Regime, Spread-turn episodes, Market-Sense' },
  { id: 'credit_funding',  layer: 'global',   label: 'Credit, banking and funding',        pages: 'Stocks/bonds & credit, Bank credit & funding, Book Stress, Global Liquidity' },
  { id: 'events_news',     layer: 'global',   label: 'Events and news',                    pages: 'Event Book, Release why, Release reaction, Labour market due, The Feed, Fiscal events' },
  { id: 'rates_cb',        layer: 'currency', label: 'Central banks and rates',            pages: 'Rates & Policy, Fed Path Odds, 8 CB Sentiment pages, Rate Matrix, Beige Book, Treasury auctions' },
  { id: 'yields_curve',    layer: 'currency', label: 'Yields and curve',                   pages: 'Yield Curve, Real Yield, Yield-Shape Regime, Rate legs vs price, Rates vs Nasdaq' },
  { id: 'macro_economy',   layer: 'currency', label: 'Macro economy',                    pages: 'CPI..Consumer Confidence, Macro Scorecard, The Economies, The Week Scored' },
  { id: 'cot_positioning', layer: 'currency', label: 'COT and retail positioning',         pages: 'COT Extremes, OANDA book' },
  { id: 'vol_iv',          layer: 'asset',    label: 'Volatility and implied vol',         pages: 'Vol Forecast v2/v3, Expected Moves, Daily Read, Exhaustion research, Forecast Path, Live Range' },
  { id: 'options_oi',      layer: 'asset',    label: 'Options open interest and dealer gamma', pages: 'OI Analytics, OI Lab (v2), Open interest, Swing Map' },
  { id: 'levels_structure', layer: 'asset',   label: 'Levels and structure',               pages: 'Level Scenarios, Level/Fib Atlas vote portfolios, Asia Fib Atlas Live, Daily Plan, Trade Decision' },
  { id: 'evidence_memory', layer: 'evidence', label: 'Evidence clerk and memory',          pages: 'Evidence Book, Chapters, direction ledger, forward track, yesterday\'s brief and review' },
];

// maxAgeH: how old the newest date in the payload may be before the feed counts as stale. Monthly macro prints
// are allowed weeks; intraday reads a few hours. null = the payload carries no usable date, so freshness is not
// judged (the status stays ok and asOf stays null -- "undated", which the skills are told).
const H = 1, D = 24 * H;
/** /api/daily-read: keep the tags, tally and the newest `n` scored days (the 'days' dict is ~240 KB of history, which made the feed 'oversize' and the analyst saw a gap). */
export function dailyReadSlice(j, n = 10) {
  if (!j || typeof j !== 'object' || !j.days || typeof j.days !== 'object') return j;
  const keys = Object.keys(j.days).sort().slice(-n);
  // 25 December 2026: the story wrote "1.472 times realised" of the ratio to the day's forecast (1.606 was the realised one)
  return { fields: { ratio: "implied vol against the day's FORECAST vol (sigma). Never call it a ratio to realised", ivrv: 'implied vol against REALISED vol (the last 20 daily closes): the only figure that may be called "times realised"', rich: 'ivrv at or above the market\'s own rich mark' }, ...j, days: Object.fromEntries(keys.map(k => [k, j.days[k]])), daysKept: keys.length, daysTotal: Object.keys(j.days).length };
}
/** /api/cot-extremes on ONE scale (owner 2026-12-03): drop the retired raw contract-count percentiles and z (specPct, specZ, commPct, commZ) so the
 *  analyst reads only the share-of-open-interest percentile, the number the core COT store (js/core/cot.js) serves. Every other field is kept. */
/** A yen, Canadian dollar or franc row comes in USD-pair terms (long = long USD/CHF). It is turned round here, so a row named CHF says what funds hold in francs: until 2 Jan 2027 only a note said so,
 *  and the franc card read "a crowded long (89th percentile)" of a market that was net short at the 11th. */
const USD_FIRST = new Set(['JPY', 'CAD', 'CHF']);
export const cotOwnTerms = r => (!r || !USD_FIRST.has(r.sym) ? r : Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v !== 'number' || /^(oiPct|openInterest|histLen)$/.test(k) ? v : /Pct$/.test(k) ? 100 - v : v === 0 ? 0 : -v])));
export const COT_RAW_RETIRED = ['specPct', 'specZ', 'commPct', 'commZ'];
export function cotOneScale(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.instruments)) return j;
  const instruments = j.instruments.map(r => (r && typeof r === 'object' ? Object.fromEntries(Object.entries(cotOwnTerms(r)).filter(([k]) => !COT_RAW_RETIRED.includes(k))) : r));
  return { ...j, instruments, scale: 'percentiles are net as a SHARE of open interest ranked against the prior up to 155 weekly reports (specSharePct, commSharePct); the raw contract-count ranking is retired. Every currency row is in the terms of that currency itself: a long CHF row is long the franc, so short USD/CHF.' };
}
/** /api/oanda-book/history with its latest row NAMED. The row is a bare array [t, spot, longPct, staleShare, longsUW, shortsUW, nearShare] (js/positionBookHistory.js COLS), and the
 *  desk text read the sixth as the share long: "99.4% long USD/JPY" where 65.6% of the book was long and 99.4% of the shorts were under water (2026-12-29). */
export function retailNamed(j) {
  if (!j || typeof j !== 'object' || !j.instruments || typeof j.instruments !== 'object') return j;
  const NAMES = ['at', 'spot', 'percentOfBookLong', 'staleShare', 'percentOfLongsUnderWater', 'percentOfShortsUnderWater', 'nearShare'];
  const instruments = Object.fromEntries(Object.entries(j.instruments).map(([k, r]) => [k, Array.isArray(r?.latest) ? { ...r, latest: Object.fromEntries(NAMES.map((n, i) => [n, r.latest[i] ?? null])) } : r]));
  return { ...j, instruments, fields: 'percentOfBookLong is the retail positioning figure (how much of the book is long the pair). percentOfShortsUnderWater is how many of the SHORTS are losing: never quote it as positioning.' };
}
// ── CORE BRAIN (2026-12-03): the analysts read the core central-bank pricing store's numbers (js/core/cbPricing.js, /api/core/cb-pricing) under the SAME feed
// keys and shapes. A feed with `join: 'core/cb-pricing'` is fetched with the core alongside (server.js _dpFetchFeed) and its trim(json, core) swaps the numbers.
// The core down = the numbers go null (a gap the analyst sees), never the old reading.
const finN = v => v != null && v !== '' && Number.isFinite(+v);
const coreBanksOf = core => (core && core.ok !== false && core.data?.banks && typeof core.data.banks === 'object' ? core.data.banks : null);
const coreNote = (core, what) => ({ dataset: 'cb-pricing', route: '/api/core/cb-pricing', ok: !!coreBanksOf(core), asOf: core?.asOf ?? null, note: what });
/** /api/cb-expectations with every bank's ~3/6/12-month read and the meeting path taken from the core: each horizon is the cumulative change priced by the last
 *  meeting inside it (date = that meeting; month = its YYYYMM; local = null, no contract), weekBp = the core's week change at that horizon (null where it has
 *  none). The raw futures rungs and the policy rates are kept as pulled. */
export function cbxWithCore(j, core) {
  if (!j || typeof j !== 'object' || !j.banks || typeof j.banks !== 'object') return j;
  const K = coreBanksOf(core), banks = {};
  for (const [c, b] of Object.entries(j.banks)) {
    const k = K?.[c]?.status === 'priced' ? K[c] : null, pol = finN(k?.policy) ? +k.policy : b?.policy;
    const hz = h => { const bp = finN(h?.bp) ? +h.bp : null; return { month: h?.date ? String(h.date).slice(0, 7).replace('-', '') : null, date: h?.date ?? null, local: null, rate: bp != null && finN(pol) ? +(+pol + bp / 100).toFixed(3) : null, bp, steps: bp != null ? +(bp / 25).toFixed(1) : null, weekBp: finN(h?.w1Bp) ? +h.w1Bp : null }; };
    const nb = { ...b, ...(k?.source?.asOf ? { pricedOn: String(k.source.asOf).slice(0, 10), carried: !!k.source.carried } : {}), ...(k?.dayAgo ? { dayAgo: k.dayAgo } : {}), ...(k?.alt ? { alt: k.alt } : {}), m3: k ? hz(k.m3) : null, m6: k ? hz(k.m6) : null, m12: k ? hz(k.m12) : null };
    if (b?.path) nb.path = { ...b.path, meetings: k ? (k.meetings ?? []).filter(m => finN(m?.stepBp)).map(m => ({ date: m.date, stepBp: m.stepBp, cumBp: m.cumBp ?? null, rate: m.rate ?? null, probMove: Math.round(Math.min(1, Math.abs(m.stepBp) / 25) * 100) / 100, direction: Math.abs(m.stepBp) < 2 ? 'none' : m.stepBp > 0 ? 'hike' : 'cut' })) : [],
      method: 'meeting rows from the core central-bank pricing store (/api/core/cb-pricing); the BoE from its own OIS curve' };
    banks[c] = nb;
  }
  return { ...j, banks, core: coreNote(core, 'm3/m6/m12 and path.meetings are the core central-bank pricing store, meeting by meeting (not the contract nearest the horizon); rungs are the raw futures pull') };
}
/** /api/fed-path with zq (the per-FOMC path) taken from the core's Fed path (fedPathYieldsCore.zqFromCore: meetings, and the week-ago strip from the core's week
 *  change). The core keeps no 1-day or 28-day strip, so zq.ago is empty; the Atlanta Fed window odds (another dataset) are kept as served. */
export function fedPathWithCore(j, core) {
  if (!j || typeof j !== 'object') return j;
  const zq = zqFromCore(coreBanksOf(core)?.USD);
  return { ...j, zq, core: coreNote(core, 'zq is the Fed path from the core central-bank pricing store (fed funds futures, per FOMC meeting); windows are the Atlanta Fed tracker') };
}
/** /api/fx-expiries trimmed for the desk: today's near-spot list and its line, and each of the next two days' biggest strikes per pair (no full ladders). */
export function fxExpiriesForDesk(d) {
  if (!d?.ok) return d;
  const top = day => ({ date: day.date, pairs: Object.fromEntries(Object.entries(day.pairs ?? {}).map(([p, v]) => [p, { total: v.total, top: [...(v.strikes ?? [])].sort((a, b) => b.n - a.n).slice(0, 3) }])) });
  return { asOf: d.asOf, through: d.through, note: d.note, cut: d.cut, spot: d.spot, today: d.today, next: (d.days ?? []).slice(0, 2).map(top) };
}
/** /api/event-odds trimmed for the desk: per mapped release its phase and the odds' headline numbers (no ladders), liquid flag kept. */
export function eventOddsForDesk(d) {
  if (!d || !Array.isArray(d.events)) return d;
  const keep = o => (o ? { kind: o.kind, liquid: o.liquid, volume: o.volume, middle: o.middle, range80: o.range80, consensus: o.consensus, pAboveConsensus: o.pAboveConsensus, actual: o.actual, tail: o.tail,
    favourite: o.favourite ? { key: o.favourite.key, p: o.favourite.p } : undefined, delivered: o.delivered ? { key: o.delivered.key, p: o.delivered.p } : undefined } : null);
  return { asOf: d.asOf, note: d.note, events: d.events.filter(e => e.found !== false && e.odds).map(e => ({ country: e.country, event: e.event, ms: e.ms, phase: e.phase, odds: keep(e.odds), say: e.say?.post || e.say?.pre || null })) };
}
/** /api/macro-regime-fx for the desk: its `policy.movesPriced` is the 2-year yield less the policy rate over 25bp, a yield gap that holds term premium, not what futures price.
 *  Handed over under that name it was written up as "2.8 hikes priced" while the futures path priced 2.5 (2026-12-25), so the desk gets it under its own name. */
export function regimeFxForDesk(j) {
  if (!j?.policy || typeof j.policy !== 'object') return j;
  const { movesPriced, direction, ...p } = j.policy;
  return { ...j, policy: { ...p, note: 'gapBp = the 2-year yield less the policy rate: a yield gap, term premium included. For the hikes or cuts priced read cb-expectations (futures).' } };
}
/** The QLIKE board cut to its widths, in the shape every ladder here has ({ oh, ol, hl } by p50/p75/p90), dated by its session. */
export function qlikeLines(d) {
  if (!d?.session || !d.levels) return d;
  const leg = (v, k) => Object.fromEntries(['p50', 'p75', 'p90'].filter(q => Number.isFinite(v?.[`${k}_${q}`])).map(q => [q, Math.round(v[`${k}_${q}`] * 1000) / 1000]));
  return { ok: d.ok, session_date: d.session, what: 'QLIKE per-line forecast lines, % of the 00:00 London open: how far, never which way', instruments: Object.fromEntries(Object.entries(d.levels).map(([n, v]) => [n, { oh: leg(v, 'oh'), ol: leg(v, 'ol'), hl: leg(v, 'hl') }])) };
}
const F = (skill, path, maxAgeH, extra = {}) => ({ id: path.replace(/\?.*$/, ''), skill, path, maxAgeH, ...extra });
// A central bank's newest decision on or before `now` (its calendar in js/<bank>Calendar.js), as YYYY-MM-DD. A bank's
// */latest document older than this does not cover that decision, so the pack marks it stale (validation 2026-12-12:
// on 11 Dec the desk read the SNB's September summary as current the morning after the 10 Dec decision).
const CB_LAST = { fomc: fomcLast, ecb: ecbLast, boe: boeLast, boj: bojLast, boc: bocLast, rba: rbaLast, rbnz: rbnzLast, snb: snbLast, beigebook: beigeLast };
const lastDecisionOf = bank => now => CB_LAST[bank](now)?.latest?.date ?? null;

export const DESK_FEEDS = [
  // ── global ──────────────────────────────────────────────────────────────────
  F('global_market', 'global-read', 2 * H),
  F('global_market', 'wider-market', 4 * D, { asOfPath: 'to' }),   // US daily closes, dated by the board's last day (`to`), not its most lagging series
  F('global_market', 'risk-flags', 4 * D),   // US daily closes: a Monday read is ~3 days old by construction
  F('global_market', 'regime', 45 * D),
  F('global_market', 'hmm/regimes', 1 * D),
  F('global_market', 'macro-regime-fx', 45 * D, { trim: regimeFxForDesk }),
  F('global_market', 'gpr', 10 * D),
  F('global_market', 'crack', 10 * D),
  F('global_market', 'gold-etf-flow', 5 * D),
  F('global_market', 'desk-watch', 4 * D),   // watch states carry the daily close date: yesterday's (Friday's on a Monday)
  F('global_market', 'spread-episodes/live', 3 * D),
  F('global_market', 'trend-basket', 3 * D, { asOfPath: 'last' }),
  F('global_market', 'daily-snapshot?days=2', 3 * D),
  F('global_market', 'market-sense/last', 10 * D),
  F('global_market', 'world-stress', 1 * D),     // §9ag: one line across risk, credit, funding, basis, EM, liquidity, term premium, rate cycle
  F('global_market', 'em-gauges', 3 * D),
  F('global_market', 'copper-gold', 4 * D),     // growth against fear and Brent less WTI (js/globalBoards.js)
  F('global_market', 'commodity-fx', 100 * D),  // AUD, CAD, NOK against the commodity baskets they export (monthly)
  F('macro_economy', 'leading-indicators', 100 * D),   // OECD leading indicators by cycle phase (monthly, ~6-week lag)
  F('macro_economy', 'fair-value', 100 * D),    // BIS real effective rates against their 20-year average (monthly)
  F('rates_cb', 'carry-vol', 1 * D),            // carry against realised vol for all 28 pairs       // §9af: USD/CNH, USD/MXN, USD/ZAR, USD/TRY and the carry-stress read (gauges, not trades)
  F('global_market', 'chain-extra', 3 * D),     // §9af: EM dollar index and EM corporate spreads, MOVE, CCC, sector ETFs
  // the credit composite is read two days behind on purpose (point-in-time, js/creditStressEngine.js lagDays) and FRED's
  // Moody's series land a day or two late, so over a weekend the newest row is ~4-5 days old while the feed is healthy
  F('credit_funding', 'credit-stress', 6 * D),
  F('credit_funding', 'credit-quality', 6 * D),
  F('credit_funding', 'credit-board', 6 * D),     // FRED spreads land a day late, so on a Monday the newest row is ~4-5 days old (as credit-stress); §9ag: IG / BBB / HY / CCC, euro HY, EM corporate spreads with percentiles
  F('credit_funding', 'liquidity-board', 10 * D), // §9ag: Fed net liquidity, TGA, reverse repo, reserves
  F('credit_funding', 'xccy-basis', 4 * D),       // §9ag: EUR/GBP/JPY/CHF cross-currency basis (dollar shortage)
  F('credit_funding', 'bank-credit', 120 * D),
  F('credit_funding', 'credit-cycle', 300 * D),   // BIS credit gaps and debt service ratios (quarterly, ~2 quarters late)
  F('credit_funding', 'funding-read?spark=0', 4 * D),
  F('credit_funding', 'liquidity-pulse/data', 10 * D),
  F('credit_funding', 'liquidity-gate/live', 4 * D),
  F('events_news', 'calendar-ahead', 1 * D, { keep: 'first', timeoutMs: 150_000 }),   // cold cache = 9 sequential Nasdaq calls
  F('events_news', 'events', 1 * D, { keep: 'first' }),
  F('events_news', 'event-day', 1 * D, { keep: 'first' }),
  F('events_news', 'release-calls', 4 * D),
  F('events_news', 'news-outcome', 4 * D),
  F('events_news', 'desk-news?pack=1', 1 * D),   // agent 21: the last 18 h of tier-1/2 headlines, tagged and read (context, never a signal)
  F('events_news', 'release-reactions?pack=1', 14 * D),   // build list 2: how surprises actually moved markets against history (priced in / over / under), by family and regime; history, not a forecast
  F('events_news', 'earnings-ahead', 4 * D, { keep: 'first' }),
  // what the prediction markets (Kalshi) price for this week's prints and decisions: the middle and 80% range before, the odds of the print after (2026-12-10); context, never a lean
  F('events_news', 'event-odds', 1 * D, { keep: 'first', trim: eventOddsForDesk }),
  F('options_oi', 'fx-expiries', 1 * D, { keep: 'first', trim: fxExpiriesForDesk }),
  F('events_news', 'fiscal/events', 30 * D, { keep: 'first' }),
  // ── currency ────────────────────────────────────────────────────────────────
  F('rates_cb', 'rates', 4 * D),
  F('rates_cb', 'rate-diff', 100 * D),   // monthly FRED short rates; asOf = the oldest currency's last month (2026-12-12), not the build time
  F('rates_cb', 'rates-regime', 4 * D),
  F('rates_cb', 'fed-path', 6 * D, { join: 'core/cb-pricing', trim: fedPathWithCore }),   // zq from the core pricing store (2026-12-03); the Atlanta Fed tracker publishes ~2 business days late (asOf); the fresh leg is zq (fed funds futures, nightly)
  F('rates_cb', 'fed-speakers', 7 * D),
  F('rates_cb', 'speech-drift', null, { asOfPath: false }),          // build list 4: each bank's speakers against its last statement (js/cbSpeeches.js); dated per speech inside
  // dated by meetingDate; stale when the bank has decided since (lastDecision), whatever the age (meetings are 6 to 13 weeks apart)
  ...['fomc', 'ecb', 'boe', 'boj', 'boc', 'rba', 'rbnz', 'snb'].map(b => F('rates_cb', `${b}/latest`, null, { lastDecision: lastDecisionOf(b) })),
  F('rates_cb', 'beigebook/latest', null, { lastDecision: lastDecisionOf('beigebook') }),
  F('rates_cb', 'policy-rates', 4 * D),        // §9aa: every bank's own policy rate with its date (not the 3m interbank rate)
  F('rates_cb', 'cb-expectations', 3 * D, { join: 'core/cb-pricing', trim: cbxWithCore }),     // numbers from the core pricing store (2026-12-03); §9aa: what short-rate futures price for every bank (laptop IBKR pull)
  F('rates_cb', 'world-rates', 100 * D),   // dated by the month's first day and published weeks after the month ends        // §9af: the world's policy-rate cycle (BIS, ~39 banks, monthly): who is hiking, who is cutting
  F('rates_cb', 'rbnz/decisions', 120 * D),   // OCR decisions from RSS headlines: the RBNZ statements are firewalled from the server
  F('rates_cb', 'treasury-auctions', 10 * D, { keep: 'first' }),
  F('yields_curve', 'yield-curve', 100 * D),   // monthly averages; asOf = the oldest currency's last month
  F('yields_curve', 'intl-yields', 4 * D),
  F('yields_curve', 'global-yields', 4 * D),     // §9ag: 2y/10y for US, DE, UK (5y), JP, CA, AU; 2y gap to the US and its link to each currency
  F('yields_curve', 'term-premium', 12 * D),      // §9ag: Kim-Wright 10y term premium vs the expectations part of the 10y
  F('yields_curve', 'real-yield', 100 * D),   // monthly 10y minus CPI y/y; asOf = the oldest currency's last month
  // the route reads one pair (?symbol=, the four it holds legs for); with no symbol it only ever answered "no yield spread for " (fixed 2026-12-12)
  ...['EUR_USD', 'GBP_USD', 'EUR_GBP', 'USD_JPY'].map(p => F('yields_curve', `yield-context?symbol=${p}`, 4 * D, { id: `yield-context:${p.replace('_', '')}` })),
  F('yields_curve', 'yield-coupling', 4 * D),
  F('yields_curve', 'yield-spread/plan', 4 * D),
  F('macro_economy', 'gdp', 220 * D),   // quarterly, dated the quarter's first day: Q3 (1 Jul) stays the newest until the Q4 advance print in late January
  ...['cpi', 'ppi', 'ism', 'labor-market', 'retail-sales', 'trade-balance', 'consumer-confidence'].map(p => F('macro_economy', p, 100 * D)),
  F('macro_economy', 'econ-surprise', 7 * D, { maxBytes: 400_000 }),   // oversize at 150 KB on the first Railway pack
  F('macro_economy', 'econ-trend', 45 * D, { asOfPath: 'last' }),
  F('macro_economy', 'nowcast', 10 * D),
  F('macro_economy', 'macro-scorecard', 70 * D),   // ranks monthly and quarterly prints; dated by the newest of them (a month's 1st)
  F('macro_economy', 'macro-changes', 7 * D),
  F('cot_positioning', 'cot-state', 12 * D),   // CFTC: Tuesday's report lands on Friday, so the newest is ~10.9 days old just before the next release
  F('cot_positioning', 'cot-extremes', 12 * D, { trim: cotOneScale }),   // one scale: the raw contract-count percentile is cut (2026-12-03)
  F('cot_positioning', 'oanda-book/history', 2 * D, { trim: retailNamed }),   // the unnamed latest row is given names: the text called the shorts-under-water share the long share (2026-12-29)
  // ── asset ───────────────────────────────────────────────────────────────────
  F('vol_iv', 'vol-forecast', 1 * D, { maxBytes: 400_000 }),   // the core vol feed: every instrument's lines; ~200 KB raw
  F('vol_iv', 'vol-forecast/session', 1 * D),
  F('vol_iv', 'vol-forecast/persist-ladder/json?line=site', 1 * D),   // "Forecast · chosen ★" (forecast-pick, validated): the card price lines where it covers the market (prereg A17)
  F('vol_iv', 'vol-forecast/ladder-v2/qlike-today?track=cfd', 1 * D, { trim: qlikeLines }),   // the QLIKE per-line lines: the terminal's forecast lines and size of day (owner 2026-11-26, 2026-12-30; prereg A28), so the cards' price lines where they cover the market
  F('vol_iv', 'vol-forecast/weekly', 7 * D),
  F('vol_iv', 'vol-forecast/intelligence', 1 * D),
  F('vol_iv', 'cvol', 5 * D),   // FRED daily vol indices: Thursday's close is the newest on a Monday morning; stale series are named by the payload (staleParts)
  F('vol_iv', 'forecast-path/summary', 3 * D),
  F('vol_iv', 'forecast-path/iv', 3 * D),
  F('vol_iv', 'exhaustion-ladder', 8 * D),
  F('vol_iv', 'options-skew', 4 * D),           // risk reversals, butterflies, ATM vol (laptop IBKR pull, js/optionsSkew.js)   // a weekly refit (serviceFlags exhaustionLadder)
  F('vol_iv', 'daily-read', 3 * D, { trim: dailyReadSlice }),   // the payload carries every scored day since September (240 KB): the analyst gets the newest 10
  F('vol_iv', 'today-reads', 4 * D),   // built the evening before from that day's closes (Friday's on a Monday)
  F('options_oi', 'oi-today', 3 * D),
  F('options_oi', 'oi-levels', 3 * D),
  F('options_oi', 'chain-read', 3 * D),
  F('options_oi', 'hedging-summary', 2 * D),   // the core's one gamma state per market (js/gammaState.js), its switch price and the hedge after a 1% move
  F('levels_structure', 'levels', 1 * D),
  F('levels_structure', 'asia-today', 1 * D),
  F('levels_structure', 'weekmap', 7 * D),
  F('levels_structure', 'range-calls', 3 * D),
  F('levels_structure', 'daily-open-fib', 3 * D),
  // ── evidence & memory ───────────────────────────────────────────────────────
  F('evidence_memory', 'ledger', 7 * D, { asOfPath: 'latestDay' }),
  F('evidence_memory', 'direction-ledger', 7 * D, { asOfPath: 'last' }),
  F('evidence_memory', 'data-health', 1 * D),
  F('evidence_memory', 'morning-brief', 3 * D),
  F('evidence_memory', 'eod-review', 3 * D),
  F('evidence_memory', 'desk-memory', 5 * D),
  F('evidence_memory', 'analyst-scorecard?brief=1', 5 * D),   // build list item 1 (prereg A10): each analyst's running hit rate, calibration and shrunk weight
  F('evidence_memory', 'thesis-reality?brief=1', 5 * D),   // build item 5 (prereg A15): the latest morning's claims against its evening, and the running tally
  F('evidence_memory', 'book-risk', 4 * D, { timeoutMs: 120_000 }),   // §9ak: the latest book's factor exposure, VaR and scenarios (a cold model = 51 OANDA calls)
  F('evidence_memory', 'desk-weekly', 8 * D),   // agent 19: the Sunday week view (context for the week, labelled; never a card)   // Phase 4: the desk's own end-of-day reflections (one-day anecdotes, labelled)
];

/** Feeds read once per instrument. `{inst}` is the upper-case key, `{lower}` the lower-case one. */
export const DESK_INSTRUMENT_FEEDS = [
  { skill: 'options_oi', tpl: 'swing-map?inst={inst}', base: 'swing-map', maxAgeH: 5 * D, subset: 'swingMap' },   // dated by its OI lines (CME, a day late: Thursday's on a Monday)
  { skill: 'levels_structure', tpl: 'trade-decision/state/{lower}', base: 'trade-decision/state', maxAgeH: 2 * D, subset: 'tde' },   // dated by its newest input (the daily macro read is yesterday's)
];

/** The full list of requests for one build, instrument feeds expanded. */
export function expandFeeds(feeds = DESK_FEEDS, instFeeds = DESK_INSTRUMENT_FEEDS, universe = DESK_UNIVERSE, subsets = DESK_SUBSETS) {
  const out = feeds.map(f => ({ ...f }));
  for (const t of instFeeds) {
    const all = allInstruments(universe);
    const list = t.subset ? (subsets[t.subset] ?? []).filter(x => all.includes(x)) : all;
    for (const inst of list) {
      const path = t.tpl.replace('{inst}', inst).replace('{lower}', inst.toLowerCase());
      out.push({ id: `${t.base}:${inst}`, skill: t.skill, path, maxAgeH: t.maxAgeH, instrument: inst, ...(t.keep ? { keep: t.keep } : {}) });
    }
  }
  const ids = new Set();
  for (const f of out) { if (ids.has(f.id)) throw new Error(`duplicate desk feed id ${f.id}`); ids.add(f.id); }
  return out;
}

// ── dates ─────────────────────────────────────────────────────────────────────

/** The London calendar date of `now` (ms), YYYY-MM-DD: the desk's day. */
export function londonDate(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date(now));
}
/** London hour and minute of `now`, and whether it is a weekday there. */
export function londonClock(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false })
    .formatToParts(new Date(now)).map(p => [p.type, p.value]));
  const hour = Number(parts.hour) % 24, minute = Number(parts.minute);
  return { hour, minute, weekday: !['Sat', 'Sun'].includes(parts.weekday) };
}

// When is a payload's data from? Two kinds of field (validation pass 2026-12-12: only 27 of 132 feeds were dated by a
// data date; a payload rebuilt this morning from week-old data read as 0h old because its build stamp won):
//   DATA_KEYS   the date of the data itself (an observation, a session, a report, a meeting).
//   BUILD_KEYS  when the payload was computed or fetched. Used only when no data date is found, and labelled 'built'.
// STRONG data keys are searched at the top level, then one level down (objects and the rows of an array), then two
// levels down (by currency, by instrument); the newest hit at the first level that has one wins. 'date' and 'day' are
// weaker (calendars and request echoes use them too) and are tried after every strong key, objects only.
const STRONG_DATA_KEYS = ['asOf', 'as_of', 'asof', 'dataAsOf', 'asOfDate', 'asOfDay', 'latestDate', 'latestDay', 'lastDate', 'last_date', 'lastAsOf',
  'reportDate', 'report_date', 'session_date', 'sessionDate', 'meetingDate', 'meeting_date'];
const WEAK_DATA_KEYS = ['date', 'day'];
const BUILD_KEYS = ['updatedAt', 'updated_at', 'lastUpdated', 'updated', 'generatedAt', 'generated_at', 'builtAt', 'fetchedAt', 'fetched_at',
  'computedAt', 'computed_at', 'ts', 'timestamp'];
const MIN_DATE_MS = Date.UTC(2000, 0, 1);   // a small number under a date key (a count, a price) is not a date

/** A date-like value as ms, or null. Numbers below 1e11 are taken as seconds. */
export function toMs(v) {
  if (v == null || v === '' || typeof v === 'boolean') return null;
  if (typeof v === 'number') { if (!Number.isFinite(v) || v <= 0) return null; return v < 1e11 ? v * 1000 : v; }
  if (typeof v !== 'string') return null;
  if (!/^\d{4}-\d{2}(-\d{2})?/.test(v)) return null;           // only ISO-shaped strings; "Tue 03:30" is not a date
  const ms = Date.parse(v.length === 7 ? `${v}-01` : v);
  return Number.isFinite(ms) ? ms : null;
}

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
/**
 * When a payload's data is from, as { ms, key, kind } or null. kind 'data' = a data date; kind 'built' = only a
 * build or fetch stamp was found, so the age is how long ago it was built, not how old its data is. Times more than
 * a day in the future are ignored (a calendar's next event is not the feed's as-of).
 */
export function findAsOf(json, now) {
  if (Array.isArray(json)) {               // an array of rows: the newest dated row
    let best = null;
    const rank = h => (h.kind === 'data' ? 1 : 0);   // a row's data date beats another row's build stamp
    for (const row of json.slice(-200)) { const h = findAsOf(row, now); if (h && (!best || rank(h) > rank(best) || (rank(h) === rank(best) && h.ms > best.ms))) best = h; }
    return best;
  }
  if (!isObj(json)) return null;
  const ok = ms => ms != null && ms >= MIN_DATE_MS && ms <= now + D * 3600e3;
  // A value under a data key: a date, or a map of dates (cvol's asOf: { EVZCLS: '2025-03-11', GVZCLS: '2026-12-09' }) whose newest counts.
  const valMs = (v, allowMap) => {
    const ms = toMs(v); if (ok(ms)) return ms;
    if (allowMap && isObj(v)) { let b = null; for (const x of Object.values(v)) { const m = toMs(x); if (ok(m) && (b == null || m > b)) b = m; } return b; }
    return null;
  };
  // Objects to search at each depth, with their path. Depth 1 includes the rows of a top-level array field (last 200).
  const levels = [[['', json]]];
  for (let d = 1; d <= 2; d++) {
    const next = [];
    for (const [path, o] of levels[d - 1]) for (const [k, v] of Object.entries(o)) {
      const p = path ? `${path}.${k}` : k;
      if (isObj(v)) next.push([p, v]);
      else if (d === 1 && Array.isArray(v)) for (const row of v.slice(-200)) if (isObj(row)) next.push([`${p}[]`, row]);
    }
    levels.push(next);
  }
  const search = (keys, depths, { rows = true, maps = false } = {}) => {
    for (const d of depths) {
      let best = null;
      for (const [path, o] of levels[d]) {
        if (!rows && path.includes('[]')) continue;
        for (const k of keys) { const ms = valMs(o[k], maps); if (ms != null && (!best || ms > best.ms)) best = { ms, key: path ? `${path}.${k}` : k }; }
      }
      if (best) return best;
    }
    return null;
  };
  const data = search(STRONG_DATA_KEYS, [0, 1, 2], { maps: true }) ?? search(WEAK_DATA_KEYS, [0, 1, 2], { rows: false });
  if (data) return { ...data, kind: 'data' };
  const built = search(BUILD_KEYS, [0, 1], { rows: false });
  return built ? { ...built, kind: 'built' } : null;
}

/** findAsOf, or the date at a feed's own `asOfPath` (dot path) when it has one; asOfPath false = never dated. */
export function asOfAt(json, asOfPath, now) {
  if (asOfPath === false) return null;
  if (typeof asOfPath === 'string' && isObj(json)) {
    const v = asOfPath.split('.').reduce((o, k) => (o == null ? o : o[k]), json), ms = toMs(v);
    if (ms != null && ms >= MIN_DATE_MS && ms <= now + D * 3600e3) return { ms, key: asOfPath, kind: 'data' };
  }
  return findAsOf(json, now);
}

/**
 * A payload's own staleness flags: `stale: true` at the top level or one level down (rates-regime's state.stale), and a
 * map of per-series flags (cvol's stale: { EVZCLS: true, GVZCLS: false }). Returns { all, parts }: all = the payload
 * says it is stale as a whole (a top-level true, a nested true, or every series in a map flagged); parts = the names
 * the payload flags, for the analyst's header.
 */
export function staleFlags(json) {
  if (!isObj(json)) return { all: false, parts: [] };
  const parts = []; let all = false;
  const read = (v, where) => {
    if (v === true) { all = true; parts.push(where); }
    else if (isObj(v)) { const ks = Object.keys(v).filter(k => typeof v[k] === 'boolean'); const t = ks.filter(k => v[k] === true);
      if (t.length) { parts.push(...t.map(k => (where === 'stale' ? k : `${where}.${k}`))); if (t.length === ks.length) all = true; } }
  };
  read(json.stale, 'stale');
  for (const [k, v] of Object.entries(json)) if (isObj(v) && v.stale === true) read(true, `${k}.stale`);
  return { all, parts };
}

/** Whether a payload has nothing in it. `{ ok: false, ... }` counts as empty: the route said it has no data. */
export function isEmptyPayload(json) {
  if (json == null) return true;
  if (Array.isArray(json)) return json.length === 0;
  if (typeof json !== 'object') return json === '';
  if (json.ok === false || json.available === false) return true;   // available:false = the route had nothing to say (e.g. yield-context "thin data")
  const keys = Object.keys(json).filter(k => !['ok', 'cached', 'error', 'note'].includes(k));
  if (!keys.length) return true;
  return keys.every(k => { const v = json[k]; return v == null || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length); });
}

/**
 * Cut a payload down to fit the pack. Arrays over `maxArray` keep their last (or first, keep:'first') items;
 * strings over `maxString` chars are cut. Every cut is listed in `truncated` as { path, total, kept }.
 */
export function slimPayload(json, { maxArray = 60, maxString = 4000, maxDepth = 8, keep = 'last' } = {}) {
  const truncated = [];
  const walk = (v, path, depth) => {
    if (typeof v === 'string') { if (v.length > maxString) { truncated.push({ path, total: v.length, kept: maxString }); return v.slice(0, maxString) + '…'; } return v; }
    if (!v || typeof v !== 'object') return v;
    if (depth >= maxDepth) { truncated.push({ path, total: null, kept: 0, note: 'depth' }); return Array.isArray(v) ? `[array ${v.length}]` : '[object]'; }
    if (Array.isArray(v)) {
      let arr = v;
      if (v.length > maxArray) { truncated.push({ path, total: v.length, kept: maxArray, from: keep }); arr = keep === 'first' ? v.slice(0, maxArray) : v.slice(-maxArray); }
      return arr.map((x, i) => walk(x, `${path}[${i}]`, depth + 1));
    }
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = walk(x, path ? `${path}.${k}` : k, depth + 1);
    return o;
  };
  return { data: walk(json, '', 0), truncated };
}

const bytesOf = v => { try { return Buffer.byteLength(JSON.stringify(v) ?? ''); } catch { return Infinity; } };

/** A payload's shape only (top-level keys and their types), for oversize feeds. */
export function shapeOf(json) {
  if (Array.isArray(json)) return { type: 'array', length: json.length };
  if (!json || typeof json !== 'object') return { type: typeof json };
  return { type: 'object', keys: Object.fromEntries(Object.entries(json).slice(0, 60).map(([k, v]) => [k, Array.isArray(v) ? `array(${v.length})` : v === null ? 'null' : typeof v])) };
}

/**
 * One feed's entry in the pack, from what the request returned.
 * result: { json, httpStatus, error, timedOut, ms } as the server measured it.
 */
export function packEntry(feed, result, now, { maxBytes = feed.maxBytes ?? 150_000 } = {}) {
  const base = { id: feed.id, skill: feed.skill, path: feed.path, ...(feed.instrument ? { instrument: feed.instrument } : {}), ms: result.ms ?? null };
  if (result.timedOut) return { ...base, status: 'timeout', error: result.error ?? 'timed out', asOf: null, data: null };
  if (result.error || (result.httpStatus && (result.httpStatus < 200 || result.httpStatus >= 300))) {
    const err = result.error ?? (typeof result.json?.error === 'string' ? result.json.error : `HTTP ${result.httpStatus}`);
    return { ...base, status: 'error', httpStatus: result.httpStatus ?? null, error: String(err).slice(0, 300), asOf: null, data: null };
  }
  const json = feed.trim ? feed.trim(result.json, result.join) : result.json;   // result.join: the feed's `join` route body (server.js _dpFetchFeed)
  if (isEmptyPayload(json)) {
    const why = ['error', 'message', 'reason', 'note'].map(k => json?.[k]).find(v => typeof v === 'string' && v) ?? null;
    return { ...base, status: 'empty', ...(why ? { error: why.slice(0, 300) } : {}), asOf: null, data: null };
  }
  const hit = asOfAt(json, feed.asOfPath, now);
  const asOf = hit ? new Date(hit.ms).toISOString() : null;
  const ageH = hit ? Math.round(((now - hit.ms) / 3600e3) * 10) / 10 : null;
  // Stale when (a) the data is older than the feed allows, (b) the payload flags itself stale, or (c) a central-bank
  // document predates that bank's latest decision (feed.lastDecision, from the bank's calendar).
  const flags = staleFlags(json);
  const decision = feed.lastDecision ? feed.lastDecision(now) : null;
  const behindDecision = decision && hit?.kind === 'data' && toMs(decision) > hit.ms ? decision : null;
  const staleWhy = feed.maxAgeH != null && ageH != null && ageH > feed.maxAgeH ? `${hit.kind === 'built' ? 'built' : 'data'} ${ageH}h old, this feed allows ${feed.maxAgeH}h`
    : flags.all ? `the payload marks itself stale (${flags.parts.join(', ')})`
    : behindDecision ? `a decision on ${behindDecision} is not in this document (it covers ${asOf.slice(0, 10)})`
    : null;
  const stale = staleWhy != null;
  const dating = { asOfKind: hit?.kind ?? null, ...(staleWhy ? { staleWhy } : {}), ...(flags.parts.length ? { staleParts: flags.parts.slice(0, 12) } : {}) };
  const rawBytes = bytesOf(json);
  let { data, truncated } = slimPayload(json, { keep: feed.keep ?? 'last' });
  let bytes = bytesOf(data);
  if (bytes > maxBytes) { ({ data, truncated } = slimPayload(json, { keep: feed.keep ?? 'last', maxArray: 15, maxString: 1500, maxDepth: 6 })); bytes = bytesOf(data); }
  if (bytes > maxBytes) return { ...base, status: 'oversize', asOf, asOfKey: hit?.key ?? null, ...dating, ageH, rawBytes, data: null, shape: shapeOf(json) };
  return {
    ...base, status: stale ? 'stale' : 'ok', asOf, asOfKey: hit?.key ?? null, ...dating, ageH, maxAgeH: feed.maxAgeH ?? null,
    rawBytes, bytes, ...(truncated.length ? { truncated: truncated.slice(0, 40), truncatedCount: truncated.length } : {}), data,
  };
}

/** Counts by status, overall and per skill, plus the list of gaps. */
export function packHealth(entries) {
  const blank = () => ({ ok: 0, stale: 0, empty: 0, error: 0, timeout: 0, oversize: 0, total: 0 });
  const all = blank(), bySkill = {};
  const gaps = [], dating = { data: 0, built: 0, none: 0 }, unknownAge = [];
  for (const e of entries) {
    const s = (bySkill[e.skill] ??= blank());
    all[e.status]++; all.total++; s[e.status]++; s.total++;
    if (e.status !== 'ok') gaps.push({ id: e.id, skill: e.skill, status: e.status, ...(e.ageH != null ? { ageH: e.ageH } : {}), ...(e.staleWhy ? { why: e.staleWhy } : {}), ...(e.error ? { error: e.error } : {}) });
    // How each usable feed was dated: by its data, only by a build stamp, or not at all (its data age is unknown).
    if (e.status === 'ok' || e.status === 'stale') { const k = e.asOfKind ?? 'none'; dating[k] = (dating[k] ?? 0) + 1; if (k !== 'data') unknownAge.push(e.id); }
  }
  return { ...all, usable: all.ok + all.stale, bySkill, gaps, dating, unknownAge };
}

/**
 * Assemble the pack from the measured results.
 * results: array of { feed, result } in any order.
 */
export function buildDeskPack(results, { now, startedAt = now, trigger = 'manual' } = {}) {
  const entries = results.map(({ feed, result }) => packEntry(feed, result, now));
  const order = new Map(DESK_SKILLS.map((s, i) => [s.id, i]));
  entries.sort((a, b) => (order.get(a.skill) ?? 99) - (order.get(b.skill) ?? 99) || a.id.localeCompare(b.id));
  const skills = {};
  for (const s of DESK_SKILLS) skills[s.id] = { layer: s.layer, label: s.label, feeds: {} };
  for (const e of entries) (skills[e.skill] ??= { layer: 'unknown', label: e.skill, feeds: {} }).feeds[e.id] = e;
  return {
    version: DESK_PACK_VERSION,
    date: londonDate(now),
    builtAt: new Date(now).toISOString(),
    buildMs: now - startedAt,
    trigger,
    universe: DESK_UNIVERSE,
    currencies: DESK_CCYS,
    layers: ['global', 'currency', 'asset', 'evidence'],
    health: packHealth(entries),
    skills,
  };
}

/**
 * Is a saved pack still the right one to run the desk on? A run reads the morning as it is now, so a pack more
 * than `maxAgeMs` old is rebuilt, and so is one built from an older feed list (feeds added or dropped since).
 * On 2026-11-03 the 13:08 run read the 04:46 pack: eight hours old, and from before that morning's feed fixes.
 */
export function packFresh(pack, now, { maxAgeMs = 90 * 60_000 } = {}) {
  if (!pack?.skills) return { fresh: false, reason: 'no pack' };
  if (pack.date !== londonDate(now)) return { fresh: false, reason: `pack is for ${pack.date}` };
  const ageMs = now - Date.parse(pack.builtAt);
  if (!(ageMs <= maxAgeMs)) return { fresh: false, reason: `pack is ${Math.round(ageMs / 60_000)} minutes old` };
  const have = new Set(Object.values(pack.skills).flatMap(s => Object.keys(s.feeds ?? {})));
  const want = expandFeeds().map(f => f.id);
  const missing = want.filter(id => !have.has(id)), extra = [...have].filter(id => !want.includes(id));
  if (missing.length || extra.length) return { fresh: false, reason: `feed list changed (${[...missing.map(x => `+${x}`), ...extra.map(x => `-${x}`)].slice(0, 6).join(', ')})` };
  return { fresh: true, reason: null };
}

/** One skill's part of a pack (what that analyst will be handed in Phase 1), with the pack's header. */
export function packForSkill(pack, skillId) {
  const s = pack?.skills?.[skillId];
  if (!s) return null;
  return { version: pack.version, date: pack.date, builtAt: pack.builtAt, skill: skillId, ...s, health: pack.health?.bySkill?.[skillId] ?? null };
}

/** A pack without payloads: health, and per feed its status, date and size. For the index and quick checks. */
export function packSummary(pack) {
  if (!pack) return null;
  const feeds = {};
  for (const [sid, s] of Object.entries(pack.skills ?? {})) for (const [fid, e] of Object.entries(s.feeds)) {
    feeds[fid] = { skill: sid, status: e.status, asOf: e.asOf ?? null, ageH: e.ageH ?? null, bytes: e.bytes ?? null, ms: e.ms ?? null, ...(e.error ? { error: e.error } : {}) };
  }
  return { version: pack.version, date: pack.date, builtAt: pack.builtAt, buildMs: pack.buildMs, trigger: pack.trigger, health: pack.health, feeds };
}

/** The index row kept for each saved pack. */
export function indexRow(pack, storedBytes) {
  const h = pack.health;
  return { date: pack.date, builtAt: pack.builtAt, trigger: pack.trigger, ok: h.ok, stale: h.stale, gaps: h.total - h.usable, total: h.total, storedBytes };
}

/** Add or replace a day's row, newest last, keeping `keepDays`. */
export function upsertIndex(index, row, keepDays = 400) {
  const rows = (Array.isArray(index) ? index : []).filter(r => r.date !== row.date);
  rows.push(row);
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return rows.slice(-keepDays);
}

/**
 * Whether the scheduler should build now: a London weekday, at or after the build time, and no pack for today
 * yet. Weekends are skipped on purpose -- the desk's day is a trading day.
 */
export function shouldBuild(now, haveDate, { hour = 6, minute = 40 } = {}) {
  const c = londonClock(now);
  if (!c.weekday) return false;
  if (c.hour < hour || (c.hour === hour && c.minute < minute)) return false;
  return haveDate !== londonDate(now);
}
