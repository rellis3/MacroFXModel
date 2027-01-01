/**
 * CORE BRAIN: the wrapped engines (owner, 2026-12-03: "like for like ... just migrate it to the brand new architecture").
 *
 * Every engine the site already runs gets a place in the layered registry WITHOUT a rewrite: its maths, inputs and output shape are unchanged.
 * What the wrap adds, on every response the engine serves (server.js tap on its own route, so every page, Helix, Jarvis and the desk read through it):
 *   - a layer and a registry entry (js/core/registry.js DATASETS, status 'adopted', wrapped: true)
 *   - the core envelope at /api/core/e/<key> (ok, layer, version, asOf, stale, sources, data = the engine's own payload, untouched)
 *   - the quant check (js/core/quality.js) recorded for /api/core/quality and the Core Brain page
 * Like for like means a wrapped engine's quality is REPORTED, never withheld: a fail is flagged to the desk, and the payload reaches its readers
 * exactly as before. Withholding stays with the rebuilt datasets (cb-pricing, yield-2y, ...), whose rules were dry-run on production first.
 * A wrapped engine may still read raw stores (layer 0) directly; moving its inputs onto layer 1 datasets is the next step for each, one at a time.
 */
import * as Q from './quality.js';
import { boardClosed } from '../marketCalendars.js';

export const VERSION = 'core-wrap-1';

/** key -> { path: the engine's own route, layer, name, cadenceH: how old its newest input may be before it is late, market: business days } */
const E = (path, layer, name, cadenceH = 24, market = true, byHand = false) => ({ path, layer, name, cadenceH, market, ...(byHand ? { byHand: true } : {}) });   // byHand: written when someone presses its button, so no schedule is held against it
export const ENGINES = {
  // layer 1: raw families served as one board each (not yet rebuilt as core datasets)
  'policy-rates': E('/api/policy-rates', 1, 'Policy rates (each bank’s own series)', 72),
  'global-yields': E('/api/global-yields', 1, 'Global yields board (2y from the core, 10y legs)', 24),
  'world-rates': E('/api/world-rates', 1, 'World rates and cycle', 72),
  'xccy-basis': E('/api/xccy-basis', 1, 'Cross-currency basis', 72),
  'tic-holders': E('/api/tic-holders', 1, 'US Treasury holders by country (TIC major foreign holders: latest month and the change over twelve; holdings by custody location, not flows)', 24 * 80, false),
  'country-money': E('/api/country-money', 1, 'Who owes the world and who is owed: net position abroad, current account, foreign buying of shares and bonds, 13 economies (IMF and World Bank, quarterly)', 24 * 200, false),
  'em-gauges': E('/api/em-gauges', 1, 'EM carry gauges', 48),
  'china-em': E('/api/china-em', 1, 'China and emerging markets board (policy rates, China 10-year, inflation, exports, EM credit spreads)', 24 * 10, false),
  'credit-board': E('/api/credit-board', 1, 'Credit board (HY, IG, CCC spreads)', 48),
  'credit-cycle': E('/api/credit-cycle', 1, 'Credit cycle (BIS credit gaps and debt service ratios)', 24 * 290, false),
  'liquidity-board': E('/api/liquidity-board', 1, 'Liquidity board', 168, false),
  'econ-surprise': E('/api/econ-surprise', 1, 'Economic surprise index', 72),
  'calendar-feed': E('/api/calendar-feed', 1, 'Calendar with actuals', 24, false),
  'cvol': E('/api/cvol', 1, 'Implied vol (CVOL, VIX family)', 48),
  'oi-today': E('/api/oi-today', 1, 'Options open interest today', 48),
  'oi-levels': E('/api/oi-levels', 1, 'Options open-interest levels', 48),
  'oi-replay': E('/api/oi-replay', 3, 'OI Replay (every OI line per archived capture day, the live Profile build on all books)', 96),
  'oi-replay-futures': E('/api/oi-replay/futures', 1, 'Futures 1m candles for the OI Replay (NT8 bars in R2 fut_m1, laptop upload)', 168, false),
  'ohlc-range': E('/api/ohlc-range', 1, 'Daily ranges (OHLC)', 48),
  'fx-expiries': E('/api/fx-expiries', 1, 'FX option expiries (DTCC public FX options, laptop daily push): open size by pair, date and strike; today\'s near-spot list', 24, false),
  'published-check': E('/api/published-check', 6, 'The check after publishing: the newest Helix Letter as read, one quantity across every route that serves it, and a missing issue', 24, false),
  'event-odds': E('/api/event-odds', 1, 'Prediction-market odds per release (Kalshi): the priced range before a print, how surprising it was after', 24, false),
  'political-odds': E('/api/political-odds', 1, 'Political-risk prices (Polymarket): the open market swept and grouped into stories (Hormuz, Iran, the Fed, Taiwan, France, a shutdown), each with what it bears on, what it re-priced over a day/week/month and a daily series in R2; read by catalysts (L3) in two halves: the UNDATED risk, and the DATED votes (elections, which are months out and which our own calendar does not hold at all). Settled rows (the lead at or above 97%) and spent level ladders are dropped: a slot is never used on a question the calendar has answered', 24, false),
  // layer 2: fundamentals
  'macro-scorecard': E('/api/macro-scorecard', 2, 'Macro scorecard (the fundamental pillars’ engine)', 24 * 45, false),
  // layer 3: derived engines
  'fx-factors': E('/api/fx-factors', 3, 'Factor scorecard', 72),
  'tot-board': E('/api/tot-board', 3, 'Terms of trade', 72),
  'fci-board': E('/api/fci-board', 3, 'Financial conditions', 72),
  'taylor-board': E('/api/taylor-board', 3, 'Taylor rule', 24 * 45, false),
  // 2026-12-06 (owner: "migrate the others"): the live layer, wrapped like for like: prices since the open, the core's currency strength, the risk tape (u)
  'market-live': E('/api/market-live', 3, 'Market live (moves since the open, currency strength, the live risk tape)', 24),
  'jobs-read': E('/api/jobs-read', 3, 'Jobs-report read (one score per employment report: US, GB, CA, AU, NZ)', 24 * 40, false),
  'fair-value': E('/api/fair-value', 3, 'Real effective exchange rates (BIS)', 24 * 45, false),
  'fx-fair-value': E('/api/fx-fair-value', 3, 'FX fair value', 72),
  'term-premium': E('/api/term-premium', 3, 'Term premium', 24 * 10, false),
  'leading-indicators': E('/api/leading-indicators', 3, 'Leading indicators (OECD)', 24 * 45, false),
  'commodity-fx': E('/api/commodity-fx', 3, 'Commodity currencies', 72),
  'carry-vol': E('/api/carry-vol', 3, 'Carry against vol', 72),
  'copper-gold': E('/api/copper-gold', 3, 'Copper / gold', 72),
  'session-heat': E('/api/session-heat', 3, 'Session heat', 72),
  'autocorrelation': E('/api/autocorrelation', 3, 'Autocorrelation board', 72),
  'lead-lag': E('/api/lead-lag', 3, 'Lead-lag board', 72),
  'regime': E('/api/regime', 3, 'Regime', 72),
  'macro-regime-fx': E('/api/macro-regime-fx', 3, 'Currency regime table', 24 * 45, false),
  'rates-regime': E('/api/rates-regime', 3, 'Rates regime', 72),
  // 2026-12-12 (owner: "let's build it"): the Multiverse live cloud (plans/MULTIVERSE_ENGINE.md): the rest of today drawn from past sessions like it; symmetric, no direction
  'multiverse-cloud': E('/api/multiverse/cloud', 3, 'Multiverse cloud (the spread of the rest of today from past London sessions like it; how far, never which way). Carries `junction`: at each fork of the tree, the state each bundle of futures stands in (range used over one ADR, where price sits in it) and the core market-stats base rate for that state at that half-hour, with the random walk beside each number', 1),
  'multiverse-book': E('/api/multiverse/book', 3, 'Multiverse book river (every open swing-book trade on the same past London sessions: the book\'s rest of today in R, stop odds, co-movement against independent legs)', 1),
  'multiverse-scorecard': E('/api/multiverse/scorecard', 3, 'Multiverse scorecard (prereg Q1 realism, Q2 oracle, A2 power, Q3 coverage, Q4 skill from the research outputs, Q5 the forward record)', 72),
  'multiverse-score': E('/api/multiverse/score', 3, 'Multiverse forward record (07:00, 12:00, 15:00 snapshots scored after 22:00 against the clock; prereg Q5)', 72),
  'world-stress': E('/api/world-stress', 3, 'World stress', 72),
  'risk-flags': E('/api/risk-flags', 3, 'Risk flags', 72),
  'funding-read': E('/api/funding-read', 3, 'Dollar funding read', 72),
  'cb-expectations': E('/api/cb-expectations', 3, 'Central-bank expectations board', 48),
  // 2026-12-13 (owner: "if the priced rate happens, the last time that happened price did x"): per big release of the week, above / in line / below from stored history
  'release-scenarios': E('/api/release-scenarios', 3, 'Release scenarios (each big release: its record against forecast, the first half hour against an ordinary one, the first-30-minute direction after above / below prints with n; banks: consensus matched; never held to the close)', 24 * 7, false),
  'fed-path': E('/api/fed-path', 3, 'Fed path', 48),
  'rates-board': E('/api/rates-board', 3, 'Rates board', 48),
  'vol-forecast': E('/api/vol-forecast', 3, 'Vol forecast', 48),
  'vol-line-engine': E('/api/vol-line-engine', 3, 'Vol line engine (big-move odds at QLIKE line touches)', 72),
  'wider-market': E('/api/wider-market', 3, 'Wider market board', 72),
  'world-monitor': E('/api/world-monitor', 3, 'World monitor', 72),
  // layer 4: decision rules
  'bias-engine': E('/api/bias-engine', 4, 'Bias engine V1', 48),
  'bias-engine-v2': E('/api/bias-engine-v2', 4, 'Bias engine V2', 48),
  'range-calls': E('/api/range-calls', 4, 'Range calls', 72),
  // layer 5: narrative
  'daily-brief': E('/api/daily-brief', 5, 'Daily brief', 72),
  'morning-brief': E('/api/morning-brief', 5, 'Morning brief', 24 * 7, false, true),   // by hand, by design (owner): a paid model call
  'desk-pack': E('/api/desk-pack', 5, 'Desk Pack (the desk run’s inputs)', 72),
  // layer 4 (added 2026-12-03 night, owner: "get all the layers built"): the desk's decision process and the rule-based reads
  'desk-bias-process': E('/api/desk-bias-process', 4, 'Desk bias process (V1 against V2, rechecks)', 72),
  'global-read': E('/api/global-read', 4, 'Global read (the world axis)', 72),
  'hedge-today': E('/api/hedge-today', 4, 'Hedge today (session hedge card)', 72),
  'trade-watch': E('/api/trade-watch', 4, 'Trade Watch', 72),
  'weekmap': E('/api/weekmap', 4, 'The week, scored', 72),
  // the morning sheet (js/core/morningSheet.js, 2026-12-29): one market on one screen, composed from the routes that already hold each figure; no pull and no maths of its own
  'morning-sheet': E('/api/core/morning-sheet', 4, 'Morning sheet (one market on one screen)', 24),
  // rate gap against price (js/core/rateGap.js, 2026-12-29): one pair's 2-year and 10-year yield gap and its closes on one dated chart; the reading is core rates-read's
  'rate-gap': E('/api/core/rate-gap', 4, 'Rate gap against price (one pair, one dated chart)', 72),
  // layer 5: narrative (explains the calls, originates no numbers)
  'helix-bundle': E('/api/helix/bundle', 5, 'H.E.L.I.X. bundle (what each broadcast reads)', 48),
  'helix-week': E('/api/helix/week', 5, 'H.E.L.I.X. week', 24 * 8, false),
  'helix-week-ahead': E('/api/helix/week-ahead', 5, 'H.E.L.I.X. week ahead', 24 * 8, false),
  'helix-factcheck': E('/api/helix/factcheck', 5, 'H.E.L.I.X. fact check', 72),
  'newsletter': E('/api/newsletter/archive', 5, 'Newsletter (the issues sent)', 72),
  'desk-run': E('/api/desk-run', 5, 'Desk run (the desk’s written call)', 72),
  'desk-weekly': E('/api/desk-weekly', 5, 'Desk weekly', 24 * 8, false),
  'desk-news': E('/api/desk-news', 5, 'Desk news', 24),
  'news-channel': E('/api/news-channel', 5, 'News channel', 24),
  // layer 6: views that grade the layers below (each layer's track record)
  'helix-scorecard': E('/api/helix/scorecard', 6, 'H.E.L.I.X. track record', 24 * 8, false),
  'analyst-scorecard': E('/api/analyst-scorecard', 6, 'Analyst track record', 24 * 8, false),
  'forecast-scorecard': E('/api/forecast-scorecard', 6, 'Forecast track record', 24 * 8, false),
  'desk-bias-record': E('/api/desk-bias-record', 6, 'Desk bias track record', 72),
  'news-outcome': E('/api/news-outcome', 6, 'News outcome record', 72),
  'data-health': E('/api/data-health', 6, 'Data health board (every source on its own cadence)', 24, false),
};

/** Never asked by the sweep (server.js _coreEngineSweep): routes that run a paid model call or need a login. The tap still checks them when a reader asks. */
export const NO_SWEEP = new Set(['helix-bundle', 'helix-week', 'helix-week-ahead', 'helix-factcheck', 'helix-scorecard', 'news-channel']);

export const QUALITY = [
  { id: 'built', what: 'the engine answered (no error, ok is not false)', fail: 'it returned an error or ok: false' },
  { id: 'cached-after-failure', what: 'the answer is fresh, not an older copy served after a failed rebuild', warn: 'an older copy (warning field set)' },
  { id: 'errors', what: 'every input of the engine loaded', warn: 'some inputs failed (its errors field), the rest are used' },
  { id: 'future', what: 'its time stamp is not after now', fail: 'dated in the future' },
  { id: 'schedule', what: 'its newest input is as recent as the engine’s cadence allows', warn: '2-30 cadences behind', fail: 'over 30 (discontinued)' },
  { id: 'empty', what: 'it holds something', fail: 'an empty answer' },
  { id: 'holds', what: 'the part its readers use is filled (engines listed in HOLDS)', fail: 'that part is empty when it should not be' },
];

// 2026-12-09: an engine can answer with fields and still hold nothing its readers use (the live layer answered with markets: {} and passed 'empty').
// key -> (payload, now) => null when the rule does not apply now, else { ok, why }. Reported like every wrapped rule, never withheld.
const _fxWeekOpen = now => { const d = new Date(now), w = d.getUTCDay(), h = d.getUTCHours();   // Mon 00:00 to Fri 20:00 UTC: inside the FX week at any DST
  return !boardClosed(d.toISOString().slice(0, 10)) && !(h >= 20 && boardClosed(new Date(now + 864e5).toISOString().slice(0, 10))) && (w >= 1 && w <= 4 || (w === 5 && h < 20)); };
export const HOLDS = {
  'market-live': (p, now) => _fxWeekOpen(now) ? { ok: Object.keys(p?.markets ?? {}).length > 0, why: 'no markets in the live layer during an open FX week' } : null,
};

// build times only: a session date can name tomorrow (the vol forecast is for the next session), which read as a future-dated fault (2026-12-03)
// asOfDay first (2026-12-28): world-rates stamps asOf with the MONTH ("2026-12"), which parsed as 1 December and read 19 sessions behind beside a print of the 23rd
const STAMPS = ['asOfDay', 'asOf', 'fetchedAt', 'builtAt', 'computed_at', 'computedAt', 'generated_at', 'generatedAt', 'updatedAt', 'at'];
/** The engine's own time stamp: the first of the usual fields that parses. */
export function asOfOf(p) {
  for (const k of STAMPS) { const v = p?.[k]; if (v == null) continue; const t = typeof v === 'number' ? v : Date.parse(String(v)); if (Number.isFinite(t) && t > 0) return new Date(t).toISOString(); }
  return null;
}

/** The quant check on one answer (rules: QUALITY). */
export function engineQuality(key, p, now = Date.now(), { schedule = true } = {}) {
  const e = ENGINES[key], asOf = asOfOf(p);
  const errs = p?.errors && typeof p.errors === 'object' ? Object.keys(p.errors).length : Array.isArray(p?.errors) ? p.errors.length : 0;
  const empty = p == null || (typeof p === 'object' && !Array.isArray(p) && Object.keys(p).filter(k => !['ok', 'error', 'errors', 'warning'].includes(k)).length === 0);
  return Q.item([
    Q.rule('built', !(p?.ok === false || (p?.error && !p?.ok)), 'fail', `the engine returned ${p?.error ? `an error: ${String(p.error).slice(0, 160)}` : 'ok: false'}`),
    Q.rule('cached-after-failure', !p?.warning, 'warn', `an older copy, served after a rebuild failed: ${String(p?.warning ?? '').slice(0, 160)}`),
    Q.rule('errors', errs === 0, 'warn', `${errs} input${errs === 1 ? '' : 's'} failed: ${Array.isArray(p?.errors) ? p.errors.slice(0, 3).join('; ') : Object.entries(p?.errors ?? {}).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join('; ')}`.slice(0, 300)),
    asOf ? Q.notFuture('future', asOf, now) : null,
    asOf && schedule && !e?.byHand ? Q.onSchedule('schedule', { last: asOf, cadenceDays: (e?.cadenceH ?? 24) / 24, market: e?.market ?? true, label: e?.name ?? key }, now) : null,
    Q.rule('empty', !empty, 'fail', 'the engine answered with nothing'),
    ((h) => h ? Q.rule('holds', h.ok, 'fail', h.why) : null)(!empty && HOLDS[key] ? HOLDS[key](p, now) : null),
  ]);
}

/**
 * The core envelope around an engine's own answer. envelope = js/core/registry.js envelope (passed in: the registry imports this file).
 * data is the payload, untouched.
 */
export function wrap(key, payload, { envelope, now = Date.now() } = {}) {
  const e = ENGINES[key];
  if (!e) throw new Error(`core: ${key} is not a wrapped engine (js/core/engines.js)`);
  const it = engineQuality(key, payload, now), asOf = asOfOf(payload);
  const sched = it.issues.find(x => x.id === 'schedule');
  return envelope(key, {
    ok: it.status !== 'fail', version: VERSION, builtAt: new Date(now).toISOString(), asOf,
    stale: !!sched, staleWhy: sched?.why ?? null,
    sources: [{ id: e.path, label: e.name, asOf, ageH: asOf ? Math.round((now - Date.parse(asOf)) / 36e5) : null }],
    data: payload, notes: ['Wrapped like for like: the engine’s maths, inputs and output are unchanged. Quality is reported, not withheld.'],
    quality: Q.summarise({ [key]: it }, { now }),
  });
}

/** The registry entries for every wrapped engine (js/core/registry.js merges them into DATASETS). */
export const engineDatasets = (since = '2026-12-03') => Object.fromEntries(Object.entries(ENGINES).map(([k, e]) => [k, {
  layer: e.layer, status: 'adopted', name: e.name, since, wrapped: true,
  module: 'js/core/engines.js', routes: { core: `/api/core/e/${k}` },
  shape: `data = the engine’s own payload from ${e.path}, unchanged`,
  builtOn: `${e.path} (maths and inputs unchanged; tapped on its own route)`,
  oldWays: [], readers: [`every reader of ${e.path} (the route itself is tapped)`],
}]));
