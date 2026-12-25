// js/core/swingBook.js: CORE BRAIN, layer 4 (decision rules). Dataset: SWING BOOK, the multi-asset midnight swing bias (FX, indices, metals, energy).
//
// WHY THIS FILE EXISTS (owner, 2026-12-06): "a fx, indices and metals bias engine which we can at midnight London trade on and be confident that it's
// using all the data we have, from slower shifting data like months and weekly, daily and even intraday up to right now, to make the best decision it
// can, like a hedge fund would." Scope and the research behind every weight: plans/SWING_ENGINE_BRIEF.md and plans/SWING_ENGINE_EVIDENCE_MAP.md.
//
// HOW IT DECIDES (frozen 2026-12-06, from the banked studies; owner chose "unproven inputs get a small vote, confidence capped"):
//   - Every asset reads its inputs on four clocks: MONTHLY (macro, value, policy gap via swing-bias), WEEKLY (COT, via swing-bias), DAILY (2y-gap shocks,
//     dollar, rates, breakevens, real yields, credit, price trend) and INTRADAY (the move since midnight, for the reviews).
//   - Each input has an evidence grade. V (validated out of sample) casts a full vote, but only past the threshold it was tested at. U (unproven) and
//     H (held, never tested) cast small votes. X (tested, no edge) casts none and is shown only.
//   - Confidence follows the evidence: HIGH = a V input fires and nothing weighted disagrees; MEDIUM = a V input fires with some disagreement;
//     LOW = no V input fires and the small votes add up past a band (half size). Otherwise FLAT. An asset with no V input can never be above LOW.
//   - Exit: the hold each V rule was tested at (FX 2y shock 3 sessions; dollar -> metals and rates -> energy 20), LOW calls 5, plus a 2.5-sigma stop.
//     swing-monitor-test3 (2005-19): exiting on a weakening daily bias did not beat the fixed hold, so the daily re-read is LIFECYCLE INFORMATION
//     (confirmed / strengthening / weakening / reversed) and a shadow exit flag, not the exit.
//
// v2 (owner 2026-12-06, "fix them all; they are just using the same 4 pieces of data"):
//   - UP TO NOW: official 2y yields publish a day late, so each currency's missing days are nowcast from its bond future (OANDA D1 bars, a beta fitted
//     on the overlap; flagged as estimates). The replay used same-day yields, so this brings live back in line with how the rules were tested.
//   - MORE DATA, SMALL VOTES: currency strength (1d shown, 5d small vote), risk-off (VIX 5d x safe-haven beta), VIX term structure, VXN, US data
//     surprises, dollar and US 2y moves for indices and energy; COT shown only (cot-crowding-programme P9/P10: COT added nothing out of sample).
//   - ONE BET, ONE BUDGET: calls whose positions move together (60-day correlation >= 0.5) form a group that shares one risk budget, and the whole
//     book has a cap, as a hedge fund would size it. Each call shows risk % of equity; notional follows from the stop.
//   - EVENT RISK (shown only): high-impact releases for the call's currencies in the next 24 hours. FOR / AGAINST: one plain sentence per market.
//   - INDICES are watch-only: no validated input, and their LOW calls lost in replay. They stay in the forward record (risk 0) to build evidence.
//
// v3 (2026-12-11, owner's C.OG brief: "hold while the original reason remains valid; exit when that reason is gone"; plans/SWING_ENGINE_BRIEF.md):
//   - THESIS STATE: every call carries its thesis, the validated input(s) that fired (key, z at entry, the threshold it fired at, the noise band, the
//     side it argues). Each midnight the book re-reads that same input on every open trade: intact / inside noise / flipped.
//   - THESIS EXIT, SHADOW BY DEFAULT (RULES.thesisExit): the reason is gone when the thesis input reads s*z < band (inside its noise band, or flipped)
//     at a midnight issue. band = 0.5, the exit band swing-monitor-test3 pre-registered (BIAS05: "enter at 1.0/1.5, leave below 0.5"); a measured
//     per-input band goes in THESIS_NOISE. That test already scored this exact exit on these entries (its "bias" was the entry input's own z):
//     0 of 18 cells beat the hold, and for dollar -> metals at 20 days it was WORSE (-0.074 sigma/day, CONTEXT). So the trade keeps the tested hold
//     and the thesis exit is recorded beside it (thesis.exit: date, price, P&L): bookStats.thesisExit compares the two on the forward record.
//     'live' closes the trade on it (exitWhy 'thesis'); switch only when that record, or a re-test, supports it. LOW calls have no validated input,
//     so their thesis is shown (the leading small votes) and never exits a trade.
//   - STOP CONSTRUCTION (stopFor): the 2.5-sigma (20-day) stop stays the live stop and the hard ceiling. A C.OG noise-threshold stop (education/
//     cog-snippets.md #1: the adverse excursion past which the trade's outcome gets worse, per look-back 10/21/42/63 sessions, set just beyond it)
//     is read from NOISE_STOP, which is EMPTY until the pre-registered study forge/SWING_NOISE_STOP_PREREG.md is run: no untested number is used.
//     A VALIDATED entry is used live (never wider than 2.5 sigma); a CONTEXT entry is shown only. Sizing is unchanged: risk % fixed, notional = risk/stop.
//   - ROLES: direction comes only from 'direction' inputs (V full vote; U/H small votes; the slow layer); X inputs are 'shown'; Clock B inputs (the
//     move up to midnight, event risk) are 'timing' and never vote. Each call shows roles { direction, size, timing }.
//   - LOG: each trade keeps the feature vector at entry and at exit and the thesis reads; reviews carry the thesis state.
// v4 (owner 2026-12-12, after commodity-rules-heldout was reopened (DESIGN) and swing-engine-gap-test-VIX20-h40 reopened (FRAGILE)):
//   - The commodity rules (dollar 20d -> metals, US 2y 3-month -> energy) are SHADOW ONLY: shown, marked when past their tested threshold, no vote.
//     Grades: 'S' (shadow: passed a held-out test that is now reopened) for platinum's dollar rule and the 2y rule on Brent/natgas; 'I' (in-sample
//     only) where the market was in the rule's fit set: the dollar rule on gold and silver, the 2y rule on WTI and copper. Metals and energy therefore
//     have no voting validated input and are never above LOW (so they carry no validated thesis either).
//   - Everything else is v3 unchanged. Every older version stays reproducible: coreStore(inputs, { version: 'core-swingbook-2' }) or
//     'core-swingbook-3' gives that version's envelope exactly (swingBook.test.mjs pins both by hash). Stored snapshots and index rows carry the
//     version that made them; trades opened under v4 carry it too. (updateBook's first-session stop fix of 2026-12-11 applies to every version.)
// v5 (owner 2026-12-22: this chain, swing bias -> swing book -> asset bias, is kept as the site's ONE bias system; a review found a correctness fault):
//   - STALE GATE ON VALIDATED VOTES. The 2y yield-gap shock (gapShock5, the only voting validated rule; Evidence Book
//     macro-input-horizon-map-confirm-F5-h3) was tested on same-day yields: the issue at midnight read the yields of the session that had just
//     closed. Live, on 2026-12-22, it fired from a series whose last print was 2026-12-16 (four business days old) and the envelope said
//     stale: false, quality pass. From v5 a validated (V) vote is cast only when the newest point of EVERY series behind it (for the shock: both
//     currencies' 2y series as the rule reads them, official prints plus any bond-future nowcast days) is dated no more than RULES.vMaxAgeBd = 1
//     business day before the snapshot date. Weekends are skipped (a Friday print is fresh on Monday); there is no holiday calendar, so a holiday can
//     suppress a vote that was in truth fresh: that errs to the safe side (no vote), never to a vote on old data.
//   - A suppressed input is still listed with its z and asOf: firing false, push 0, suppressed true, staleDays N, and its note opens with
//     "not cast: yield data N business days old ...". The asset's why says so. Any V input whose data is past the limit carries staleDays, fired or not.
//   - The quality check vFresh WARNS for each market where a V vote was suppressed, the envelope reads stale with the reason, and data.vGate lists
//     each 2y series' newest point and age, the suppressed markets and the markets whose V input could not be read fresh.
//   - coreStore's freshAt option (default: today) is the date freshness is measured against: the asset-bias intraday shadow re-read builds the
//     book for tomorrow's date with today's live bar and passes freshAt = today, so it judges the yields exactly as the midnight issue did.
//   - NOTHING ELSE CHANGES: U and H votes, thresholds, weights, bands, holds, stops, sizing and the thesis are v4's. A re-weighted or fitted vote
//     would be a new untested claim (swing-blend-test2-improves: fitted weights lost to equal weights out of sample).
//   - v2, v3 and v4 stay reproducible (coreStore version option; all three pinned by hash in swingBook.test.mjs; they do not gate). Stored
//     snapshots, index rows and trades keep the version that made them; bookStats adds byVersion so the record is read split at the switch.
// v6 (owner 2026-12-25, after the terminal review found one VIX fall made every index call):
//   - ONE VIX SIGNAL, ONE VOTE. For indices the VIX 5-day change, the VXN 5-day change and the VIX / VIX3M ratio move together (5-day changes of VIX
//     and the ratio correlate 0.96), so a single fall in the VIX voted two or three times (S&P 0.32, Nasdaq 0.47 of a 0.35 threshold). Only the first
//     of VOL_FAMILY that can be read votes; the others are listed with their z, push 0 and countedIn. No weight or threshold changes.
//   - FRESH US YIELDS (server.js _sbHistory): the US 2y and 10y real yield series carry the Treasury's own same-evening prints, not only FRED's
//     copy a day or two later. The 2y-gap shock is untouched: it already read the y2 store.
//   - Everything else is v5's. v2 to v5 stay reproducible.
//
// SHADOW: a forward record starts with the first midnight snapshot (server.js keeps it). Pure: no fetch, no clock (now and today are passed in).
// Tested in js/core/swingBook.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'swing-book', VERSION = 'core-swingbook-6';
/** Every version this module can reproduce (oldest first). The live build uses VERSION. */
export const VERSIONS = ['core-swingbook-2', 'core-swingbook-3', 'core-swingbook-4', 'core-swingbook-5', 'core-swingbook-6'];
const V2 = 'core-swingbook-2', V3 = 'core-swingbook-3', V4 = 'core-swingbook-4', V5 = 'core-swingbook-5', V6 = 'core-swingbook-6';
/** v6: index inputs that are one signal, the VIX. Only the first that can be read votes. */
export const VOL_FAMILY = ['vix5', 'vxn5', 'vixTerm'];
/** True when `version` is `from` or a later one (v5 keeps everything v4 changed). */
const since = (version, from) => VERSIONS.indexOf(version) >= VERSIONS.indexOf(from);

/** The universe. sym = the OANDA instrument; cls drives the input set. */
export const ASSETS = [
  ...['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD', 'EURNZD', 'GBPJPY', 'GBPCHF',
    'GBPAUD', 'GBPCAD', 'GBPNZD', 'AUDJPY', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDJPY', 'NZDCAD', 'NZDCHF', 'CADJPY', 'CADCHF', 'CHFJPY']
    .map(p => ({ asset: p, label: `${p.slice(0, 3)}/${p.slice(3)}`, cls: 'FX', sym: `${p.slice(0, 3)}_${p.slice(3)}` })),
  { asset: 'US500', label: 'S&P 500', cls: 'IDX', sym: 'SPX500_USD' }, { asset: 'NAS100', label: 'Nasdaq 100', cls: 'IDX', sym: 'NAS100_USD' },
  { asset: 'US30', label: 'Dow 30', cls: 'IDX', sym: 'US30_USD' }, { asset: 'US2000', label: 'Russell 2000', cls: 'IDX', sym: 'US2000_USD' },
  { asset: 'DE40', label: 'DAX 40', cls: 'IDX', sym: 'DE30_EUR' }, { asset: 'UK100', label: 'FTSE 100', cls: 'IDX', sym: 'UK100_GBP' },
  { asset: 'JP225', label: 'Nikkei 225', cls: 'IDX', sym: 'JP225_USD' },
  { asset: 'XAUUSD', label: 'Gold', cls: 'METAL', sym: 'XAU_USD' }, { asset: 'XAGUSD', label: 'Silver', cls: 'METAL', sym: 'XAG_USD' },
  { asset: 'XPTUSD', label: 'Platinum', cls: 'METAL', sym: 'XPT_USD' },
  { asset: 'WTI', label: 'WTI crude', cls: 'ENERGY', sym: 'WTICO_USD' }, { asset: 'BRENT', label: 'Brent crude', cls: 'ENERGY', sym: 'BCO_USD' },
  { asset: 'NATGAS', label: 'Natural gas', cls: 'ENERGY', sym: 'NATGAS_USD' }, { asset: 'COPPER', label: 'Copper', cls: 'ENERGY', sym: 'XCU_USD' },
];
/** ICE dollar index weights (log DXY = sum w * log pair); the six legs are fetched as bars too. */
export const DXY_W = { EUR_USD: -0.576, USD_JPY: 0.136, GBP_USD: -0.119, USD_CAD: 0.091, USD_SEK: 0.042, USD_CHF: 0.036 };
/** The 2y yields with tested history (macro-input-horizon-map): the shock rule runs on pairs of these. */
export const Y2_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'];
/** Bond futures (OANDA) that nowcast each 2y yield's unpublished days. CAD and AUD have no OANDA bond: the US 2y note stands in (beta and fit shown). */
export const Y2_PROXY = { USD: 'USB02Y_USD', EUR: 'DE10YB_EUR', GBP: 'UK10YB_GBP', JPY: 'JP10YB_JPY', CAD: 'USB02Y_USD', AUD: 'USB02Y_USD' };
/** Safe-haven beta for the risk-off input (+ = gains when VIX jumps). */
export const HAVEN = { JPY: 1, CHF: 1, USD: 0.5, EUR: 0, GBP: -0.25, CAD: -0.5, AUD: -1, NZD: -1 };
/** COT market per asset (core cot dataset). */
export const COT_KEY = { XAUUSD: 'GOLD', US500: 'ES', NAS100: 'NQ', US30: 'YM', US2000: 'RTY' };
/** Currencies whose releases move each non-FX asset (event risk). */
const EVENT_CCYS = { METAL: ['USD'], ENERGY: ['USD'], DE40: ['EUR', 'USD'], UK100: ['GBP', 'USD'], JP225: ['JPY', 'USD'], IDX: ['USD'] };
const CTRY = { US: 'USD', EU: 'EUR', EZ: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', DE: 'EUR', FR: 'EUR', IT: 'EUR' };

export const QUALITY = [
  { id: 'bars', what: 'each asset has a daily bar within 5 days of the snapshot', warn: 'older or missing (the asset reads FLAT on thin data)' },
  { id: 'future', what: 'no input dated on or after the snapshot date (point in time at London midnight)', fail: 'dated on or after it' },
  { id: 'vFresh', what: 'v5: every validated vote rests on data no more than 1 business day old (the rule was tested on same-day yields)', warn: 'a validated input was past its threshold on older data: its vote was not cast' },
];
export const EVIDENCE_V2 = Object.freeze({ V: 'validated out of sample', U: 'unproven / underpowered', H: 'held, not tested', X: 'tested: no edge (shown only)' });
export const EVIDENCE = { ...EVIDENCE_V2, S: 'shadow: passed a held-out test that is reopened (shown, no vote)', I: 'in-sample only: this market was in the fit set (shown, no vote)' };
export const RULES = {
  wU: 0.25, wH: 0.15,     // small votes (owner 2026-12-06): push = w * clip(z / 2, -1, 1)
  wSlow: 0.25,            // the FX slow layers (swing-bias pair score, a U/H composite): push = wSlow * clip(score / 1, -1, 1)
  callV: 0.5,             // |S| to call when a V input fires (a lone V vote is 1.0)
  callLow: 0.35,          // |S| to call on small votes only (LOW confidence)
  agree: 0.1,             // the opposing small-vote total under which a V call is HIGH
  size: { HIGH: 1, MEDIUM: 0.75, LOW: 0.5 },
  holdLow: 5, stopK: 2.5, riskPct: 0.5, zMinObs: 60, zMaxObs: 250,
  move: 0.1,              // |change in S| that counts as strengthening / weakening
  shockK: 1.5,            // intraday review: a move against of 1.5 daily sigma since entry/midnight is a Clock B shock (shadow exit flag)
  corr: 0.5, corrWin: 60, // calls whose daily position moves correlate >= 0.5 over 60 days are one bet
  groupRiskPct: 1.0,      // one bet's total risk (% of equity), split across its calls
  bookRiskPct: 3.0,       // the whole book's risk cap
  nowcastMinR2: 0.2, nowcastMinObs: 60, nowcastMaxDays: 5,
  eventHours: 24,         // event risk window after the snapshot
  // v3 thesis exit and stop construction (see the header)
  thesisExit: 'shadow',   // 'shadow' = record the thesis exit beside the tested hold; 'live' = close on it (exitWhy 'thesis')
  thesisBand: 0.5,        // the reason is gone when the thesis input reads s*z < 0.5 (swing-monitor-test3 BIAS05 exit band, pre-registered there)
  thesisReads: 1,         // midnight reads in a row with the reason gone (test3 exited at the first such midnight)
  stopLookbacks: [10, 21, 42, 63],   // the noise-stop look-back family (2 weeks, 1, 2, 3 months), forge/SWING_NOISE_STOP_PREREG.md
  // v5 stale gate (see the header)
  vMaxAgeBd: 1,           // a validated vote needs data dated no more than this many business days before the snapshot date
};
/** RULES as core-swingbook-2 published them (the v3 thesis and stop keys came later). */
const V3_RULE_KEYS = ['thesisExit', 'thesisBand', 'thesisReads', 'stopLookbacks'];
const V5_RULE_KEYS = ['vMaxAgeBd'];
const rulesV2 = () => Object.fromEntries(Object.entries(RULES).filter(([k]) => !V3_RULE_KEYS.includes(k) && !V5_RULE_KEYS.includes(k)));
/** RULES as each version published them: v2 without the v3 and v5 keys, v3 and v4 without the v5 key. */
const rulesFor = version => (version === V2 ? rulesV2() : since(version, V5) ? RULES : Object.fromEntries(Object.entries(RULES).filter(([k]) => !V5_RULE_KEYS.includes(k))));
/**
 * Measured noise band per validated input key: { band, verdict, source }. EMPTY: no input has a measured band yet, so RULES.thesisBand (the band
 * swing-monitor-test3 pre-registered) applies to every thesis.
 */
export const THESIS_NOISE = {};
/**
 * The noise-threshold stop per asset or class: { lookback (sessions), k (stop = k x that look-back's daily sigma), verdict, source }. EMPTY until
 * forge/SWING_NOISE_STOP_PREREG.md is run. verdict VALIDATED = the live stop (capped at RULES.stopK x 20-day sigma); CONTEXT = shown only.
 */
export const NOISE_STOP = {};
/** Clock B inputs: information about timing. They may delay an entry or cut size once a timing rule is validated; they never set the side. */
export const TIMING_KEYS = new Set(['str1', 'mom1']);

const fin = Number.isFinite;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const clip = (v, a = 1) => Math.max(-a, Math.min(a, v));
const sd = xs => { const m = xs.reduce((s, x) => s + x, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); };

/** Points dated before `today` (London date), ascending, finite. */
export function before(points, today) {
  return (points ?? []).filter(p => p && fin(Number(p.value)) && String(p.date) < today).map(p => ({ date: String(p.date).slice(0, 10), value: Number(p.value) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
/** w-observation change series of `vals`, and the latest change as a z against the previous changes' sd (>= zMinObs, <= zMaxObs; current excluded). */
export function changeZ(vals, w) {
  const ch = []; for (let i = w; i < vals.length; i++) ch.push(vals[i] - vals[i - w]);
  if (ch.length < RULES.zMinObs + 1) return { value: ch.at(-1) ?? null, z: null, n: ch.length };
  const hist = ch.slice(Math.max(0, ch.length - 1 - RULES.zMaxObs), -1), s = sd(hist);
  return { value: ch.at(-1), z: s > 0 ? ch.at(-1) / s : null, n: hist.length };
}
/**
 * How many business days old a print is at a snapshot: the weekdays (Mon-Fri) after `printDate`, up to and including `today`. A print dated the
 * snapshot date is 0, the business day before it 1 (a Friday print on a Monday snapshot is 1), two before it 2. Weekends never count. There is no
 * holiday calendar: a market holiday counts as a business day, so a print can read one day older than it is (the gate then errs to no vote).
 * null when either date cannot be read.
 */
export function businessDaysOld(printDate, today) {
  const a = Date.parse(`${String(printDate ?? '').slice(0, 10)}T00:00:00Z`), b = Date.parse(`${String(today ?? '').slice(0, 10)}T00:00:00Z`);
  if (!fin(a) || !fin(b)) return null;
  let n = 0;
  for (let t = a + 864e5; t <= b; t += 864e5) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) n++; }
  return n;
}
/** Completed daily closes (ascending) dated before today. bars: [{date, c, complete?}] */
const closes = (bars, today) => (bars ?? []).filter(b => b && fin(Number(b.c)) && Number(b.c) > 0 && b.complete !== false && String(b.date) < today)
  .sort((a, b) => (a.date < b.date ? -1 : 1));
/** n-day sd of daily log moves, % (20 days = the stop ruler). */
export function sigmaPct(cl, n = 20) { if (cl.length < n + 1) return null; const r = []; for (let i = cl.length - n; i < cl.length; i++) r.push(Math.log(cl[i].c / cl[i - 1].c)); return sd(r) * 100; }
function logChangeZ(cl, w) { return changeZ(cl.map(b => Math.log(b.c)), w); }

/**
 * Nowcast a 2y yield's unpublished days from a bond future's daily closes. Fits dy = beta * dlnP (no intercept) on the last <= 250 days where both
 * have a value on consecutive official dates; when the fit holds (R2 >= nowcastMinR2, n >= nowcastMinObs), adds an estimated point for each proxy bar
 * dated after the last official point and before today (at most nowcastMaxDays). Returns { points, est: [{date, value}], beta, r2, n, why }.
 */
export function nowcastY2(points, proxyBars, today) {
  const off = before(points, today), px = new Map(closes(proxyBars, today).map(b => [b.date, Math.log(b.c)]));
  const out = { points: off, est: [], beta: null, r2: null, n: 0, why: null };
  if (!off.length) { out.why = 'no official points'; return out; }
  if (!px.size) { out.why = 'no bond-future bars'; return out; }
  const xs = [], ys = [];
  for (let i = Math.max(1, off.length - 250); i < off.length; i++) { const a = off[i - 1], b = off[i];
    if (px.has(a.date) && px.has(b.date)) { xs.push(px.get(b.date) - px.get(a.date)); ys.push(b.value - a.value); } }
  out.n = xs.length;
  if (xs.length < RULES.nowcastMinObs) { out.why = `only ${xs.length} overlapping days`; return out; }
  const sxy = xs.reduce((s, x, i) => s + x * ys[i], 0), sxx = xs.reduce((s, x) => s + x * x, 0), syy = ys.reduce((s, y) => s + y * y, 0);
  const beta = sxx > 0 ? sxy / sxx : null, r2 = beta != null && syy > 0 ? (beta * sxy) / syy : null;
  out.beta = r3(beta); out.r2 = r2 != null ? Math.round(r2 * 100) / 100 : null;
  if (beta == null || r2 == null || r2 < RULES.nowcastMinR2) { out.why = `fit too weak (R2 ${out.r2})`; return out; }
  const last = off.at(-1);
  if (!px.has(last.date)) {      // a proxy that stopped (OANDA's bond CFDs printed nothing after 2026-12-04) is named as such; the official points stand alone either way
    const lastPx = [...px.keys()].sort().at(-1);
    out.why = lastPx < last.date ? `bond-future proxy has no bar after ${lastPx} (official to ${last.date}): official points only, no nowcast` : `no bond-future bar on ${last.date}`;
    return out;
  }
  const after = [...px.keys()].filter(d => d > last.date).sort().slice(0, RULES.nowcastMaxDays);
  out.est = after.map(d => ({ date: d, value: last.value + beta * (px.get(d) - px.get(last.date)), est: true }));
  out.points = [...off, ...out.est];
  return out;
}

/** Log strength index per currency (mean of its pairs' signed log closes) on dates all its pairs share. pairs: the 28 FX syms. */
export function strengthIndex(bars, today) {
  const ccys = Object.keys(HAVEN), idx = {};
  const pairSyms = Object.keys(bars).filter(s => /^[A-Z]{3}_[A-Z]{3}$/.test(s) && ccys.includes(s.slice(0, 3)) && ccys.includes(s.slice(4)));
  const cl = Object.fromEntries(pairSyms.map(s => [s, new Map(closes(bars[s], today).map(b => [b.date, Math.log(b.c)]))]));
  for (const c of ccys) {
    const legs = pairSyms.filter(s => s.slice(0, 3) === c || s.slice(4) === c).map(s => ({ m: cl[s], sign: s.slice(0, 3) === c ? 1 : -1 }));
    if (legs.length < 5) continue;
    const dates = [...legs[0].m.keys()].filter(d => legs.every(l => l.m.has(d))).sort();
    idx[c] = new Map(dates.map(d => [d, legs.reduce((s, l) => s + l.sign * l.m.get(d), 0) / legs.length]));
  }
  return idx;
}
/** w-day change in (strength base - strength quote), z on its own history. */
function strengthZ(idx, base, quote, w) {
  const b = idx?.[base], q = idx?.[quote]; if (!b || !q) return { z: null, asOf: null };
  const dates = [...b.keys()].filter(d => q.has(d)).sort(), r = changeZ(dates.map(d => b.get(d) - q.get(d)), w);
  return { z: r.z, asOf: dates.at(-1) ?? null };
}
/** VIX / VIX3M ratio level, z against its own last <= 250 days (above 1 = backwardation, stress). */
function termZ(vix, vix3m, today) {
  const a = new Map(before(vix, today).map(p => [p.date, p.value])), b = before(vix3m, today).filter(p => a.has(p.date) && p.value > 0);
  const r = b.map(p => a.get(p.date) / p.value); if (r.length < RULES.zMinObs + 1) return { z: null, asOf: b.at(-1)?.date ?? null, ratio: r.at(-1) ?? null };
  const h = r.slice(Math.max(0, r.length - 1 - RULES.zMaxObs), -1), m = h.reduce((s, x) => s + x, 0) / h.length, s = sd(h);
  return { z: s > 0 ? (r.at(-1) - m) / s : null, asOf: b.at(-1).date, ratio: r.at(-1) };
}

/** The 2y gap shock per FX pair: per-currency own-index changes (the tested rule: gap0 - gap_w = chg_w(base) - chg_w(quote)), z on its own history. */
export function gapShock(y2, base, quote, today, w) {
  const b = before(y2?.[base], today), q = before(y2?.[quote], today);
  if (b.length < w + 70 || q.length < w + 70) return { value: null, z: null, asOf: null };
  const chg = arr => { const m = new Map(); for (let i = w; i < arr.length; i++) m.set(arr[i].date, arr[i].value - arr[i - w].value); return m; };
  const cb = chg(b), cq = chg(q), dates = [...new Set([...cb.keys(), ...cq.keys()])].sort();
  const series = []; let lb = null, lq = null;
  for (const d of dates) { if (cb.has(d)) lb = cb.get(d); if (cq.has(d)) lq = cq.get(d); if (lb != null && lq != null) series.push(lb - lq); }
  const z = (() => { if (series.length < RULES.zMinObs + 1) return null; const h = series.slice(Math.max(0, series.length - 1 - RULES.zMaxObs), -1), s = sd(h); return s > 0 ? series.at(-1) / s : null; })();
  return { value: series.at(-1) ?? null, z, asOf: [b.at(-1).date, q.at(-1).date].sort()[0], legs: { [base]: b.at(-1).date, [quote]: q.at(-1).date } };
}

/** The inputs per class. Each returns { key, label, clock, evidence, z, side (+1 with / -1 against), q (V threshold), hold (V), asOf, note }. */
function inputsFor(a, ctx) {
  const { today, y2, series, bars, dxy, swingBias, strength, cot, surprise } = ctx, cl = closes(bars[a.sym], today), out = [];
  const mom = (w, label, ev) => { const r = logChangeZ(cl, w); out.push({ key: `mom${w}`, label, clock: 'daily', evidence: ev, z: r.z, side: 1, asOf: cl.at(-1)?.date ?? null }); };
  const ser = (key, w, label, ev, side, extra = {}) => { const p = before(series?.[key], today), r = changeZ(p.map(x => x.value), w);
    out.push({ key: `${key}${w}`, label, clock: 'daily', evidence: ev, z: r.z, side, asOf: p.at(-1)?.date ?? null, ...extra }); };
  const dxyIn = (w, ev, note) => out.push({ key: `dxy${w}`, label: `Dollar index, ${w}-day change`, clock: 'daily', evidence: ev, z: dxy[w]?.z ?? null, side: -1, asOf: dxy[w]?.asOf ?? null, note });
  const usData = (side, ev) => { const u = surprise?.USD; out.push({ key: 'usData', label: 'US data surprises (60-day half-life)', clock: 'weekly', evidence: ev, z: fin(u?.score) ? u.score * 2 : null, side,
    asOf: u?.lastPrint ? String(u.lastPrint).slice(0, 10) : null, note: fin(u?.score) ? `surprise score ${u.score > 0 ? '+' : ''}${u.score}` : 'not held' }); };
  const cotIn = k => { const m = cot?.[k]; if (!m) return; out.push({ key: 'cot', label: `COT positioning (${m.trader ?? 'speculators'})`, clock: 'weekly', evidence: 'X', z: fin(m.z) ? m.z : null, side: 1,
    asOf: m.reportDate ?? null, note: `net ${m.netPctOI}% of OI, percentile ${m.pct ?? '-'}; shown only (cot-crowding-programme: no out-of-sample gain)` }); };
  if (a.cls === 'FX') {
    const base = a.asset.slice(0, 3), quote = a.asset.slice(3), p = swingBias?.data?.pairs?.[a.asset];
    out.push({ key: 'slow', label: 'Macro, value, carry, policy gap, surprises (swing-bias layers)', clock: 'monthly / weekly', evidence: 'U', slowScore: fin(p?.score) ? p.score : null,
      z: null, side: 1, asOf: swingBias?.asOf ?? null, note: p ? `${p.read}; COT crowd: ${p.decision?.crowd ?? 'not extreme'}` : 'swing-bias not held' });
    if (Y2_CCYS.includes(base) && Y2_CCYS.includes(quote)) {
      const s5 = gapShock(y2, base, quote, today, 5), s1 = gapShock(y2, base, quote, today, 1);
      const est = [base, quote].filter(c => ctx.nowcast?.[c]?.est?.length).map(c => `${c} to ${ctx.nowcast[c].est.at(-1).date}`);
      out.push({ key: 'gapShock5', label: '2y yield-gap shock, 5 days', clock: 'daily', evidence: 'V', q: 1.5, hold: 3, z: s5.z, side: 1, asOf: s5.asOf, legs: s5.legs ?? null,
        note: `macro-input-horizon-map-confirm: +0.085 sigma a trade 2005-15, hold 3 days${est.length ? `; latest days estimated from bond futures (${est.join(', ')})` : ''}` });
      out.push({ key: 'gapShock1', label: '2y yield-gap move, 1 day', clock: 'daily', evidence: 'X', z: s1.z, side: 1, asOf: s1.asOf, note: 'about 0 at 1-5 days' });
    }
    const st1 = strengthZ(strength, base, quote, 1), st5 = strengthZ(strength, base, quote, 5);
    out.push({ key: 'str1', label: 'Currency strength, last session', clock: 'up to midnight', evidence: 'X', z: st1.z, side: 1, asOf: st1.asOf, note: 'hold-day-one-confirm: 1-5 day follow-through NULL' });
    out.push({ key: 'str5', label: 'Currency strength, 5 days', clock: 'daily', evidence: 'H', z: st5.z, side: 1, asOf: st5.asOf });
    const hb = (HAVEN[base] ?? 0) - (HAVEN[quote] ?? 0);
    if (hb) { const p = before(series?.vix, today), r = changeZ(p.map(x => x.value), 5);
      out.push({ key: 'riskOff', label: 'Risk-off: VIX 5-day change x safe-haven gap', clock: 'daily', evidence: 'U', z: fin(r.z) ? r.z * Math.sign(hb) * Math.min(1, Math.abs(hb)) : null, side: 1,
        asOf: p.at(-1)?.date ?? null, note: 'daily-driver-horizon-map: VIX 5-day rise -> risk-off over 5 days (CONTEXT)' }); }
    mom(21, '1-month price trend', 'X');
  } else if (a.cls === 'METAL') {
    // Held out on platinum only; gold and silver were the fit set (cross-asset-swing-test, CONTEXT). v2 keeps its frozen full vote (wording from the
    // 2026-12-12 validation); v3 keeps its frozen vote and wording as stored; v4 (owner 2026-12-12) makes it shadow only: S on platinum, I on gold/silver.
    const heldOut = a.asset === 'XPTUSD';
    if (ctx.version === V3) out.push({ key: 'dxy20', label: 'Dollar index, 20-day change', clock: 'daily', evidence: 'V', q: 1.5, hold: 20, z: dxy[20]?.z ?? null, side: -1,
      asOf: dxy[20]?.asOf ?? null, note: 'commodity-rules-heldout: +0.24 on platinum 2005-19 (fitted on gold/silver)' });
    else if (since(ctx.version, V4)) {   // v4 on: shadow only (S on platinum, I on gold/silver: their fit set), no vote
      out.push({ key: 'dxy20', label: 'Dollar index, 20-day change', clock: 'daily', evidence: heldOut ? 'S' : 'I', q: 1.5, hold: 20, z: dxy[20]?.z ?? null, side: -1, asOf: dxy[20]?.asOf ?? null,
        note: heldOut ? 'commodity-rules-heldout: +0.24 on platinum 2005-19 held out; reopened 2026-12-12 (DESIGN): shadow, no vote'
          : `in-sample only: ${a.label.toLowerCase()} was in the fit set of commodity-rules-heldout (cross-asset-swing-test: CONTEXT); the held-out pass was on platinum and is reopened: shown, no vote` });
    } else
    out.push({ key: 'dxy20', label: 'Dollar index, 20-day change', clock: 'daily', evidence: 'V', q: 1.5, hold: 20, z: dxy[20]?.z ?? null, side: -1, asOf: dxy[20]?.asOf ?? null,
      validatedOn: 'XPTUSD', ...(heldOut ? {} : { inSampleHere: true }),
      note: heldOut ? 'commodity-rules-heldout: +0.24 on platinum 2005-19, held out (fitted on gold/silver)'
        : `commodity-rules-heldout passed this on platinum only (reopened by a code audit 2026-12-12, not settled); ${a.label.toLowerCase()} was in the fit set (in-sample, cross-asset-swing-test: CONTEXT)` });
    ser('tips', 20, 'US 10y real yield, 20-day change', 'U', -1);
    ser('us2y', 5, 'US 2y yield, 5-day change', 'H', -1);
    if (a.asset === 'XAUUSD') ser('vix', 5, 'VIX, 5-day change (haven demand)', 'H', 1);
    usData(-1, 'H');
    mom(63, '3-month price trend', 'U');
    cotIn(COT_KEY[a.asset]);
  } else if (a.cls === 'ENERGY') {
    // v4: shadow only. Held out on Brent and natgas (S); WTI and copper were its fit set (I, in-sample), the same split as the dollar rule on metals.
    if (since(ctx.version, V4)) { const ho = a.asset === 'BRENT' || a.asset === 'NATGAS';
      ser('us2y', 63, 'US 2y yield, 3-month change', ho ? 'S' : 'I', -1, { q: 1.5, hold: 20, note: ho ? 'commodity-rules-heldout: +0.22 on Brent/natgas 2005-19 held out; reopened 2026-12-12 (DESIGN): shadow, no vote'
        : `in-sample only: ${a.label.toLowerCase()} was in the fit set of commodity-rules-heldout; the held-out pass was on Brent/natgas and is reopened: shown, no vote` }); }
    else ser('us2y', 63, 'US 2y yield, 3-month change', 'V', -1, { q: 1.5, hold: 20, note: 'commodity-rules-heldout: +0.22 on Brent/natgas 2005-19' });
    ser('bei', 5, '10y breakevens, 5-day change', 'U', 1);
    dxyIn(20, 'H', 'the dollar rule was tested on metals, not energy');
    usData(1, 'H');
    mom(21, '1-month price trend', 'U');
  } else if (a.cls === 'IDX') {
    mom(21, '1-month price trend', 'U');
    mom(1, 'Last session move', 'X');
    ser('hy', 20, 'High-yield spread, 20-day change', 'U', -1);
    ser('tips', 20, 'US 10y real yield, 20-day change', a.asset === 'NAS100' ? 'U' : 'H', -1);
    ser('us2y', 5, 'US 2y yield, 5-day change', 'H', -1);
    ser('vix', 5, 'VIX, 5-day change', 'U', -1, { note: 'daily-driver-horizon-map: VIX 5-day rise -> risk-off over 5 days (CONTEXT)' });
    if (a.asset === 'NAS100') ser('vxn', 5, 'VXN (Nasdaq vol), 5-day change', 'H', -1);
    const t = termZ(series?.vix, series?.vix3m, today);
    out.push({ key: 'vixTerm', label: 'VIX term structure (VIX / VIX3M)', clock: 'daily', evidence: 'H', z: t.z, side: -1, asOf: t.asOf, note: fin(t.ratio) ? `ratio ${t.ratio.toFixed(3)}${t.ratio > 1 ? ' (backwardation: stress)' : ' (contango)'}` : null });
    dxyIn(5, 'H');
    usData(1, 'H');
    cotIn(COT_KEY[a.asset]);
  }
  return { list: out, cl };
}

/** One plain sentence: what argues for the call (or the lean when flat) and what against, strongest first. */
function forAgainst(list, dir) {
  if (!dir) return null;
  const lab = i => `${i.label.replace(/ \(.*\)$/, '')}${i.firing ? ' (fired)' : ''}`;
  const voting = list.filter(i => i.push), f = voting.filter(i => Math.sign(i.push) === dir).sort((x, y) => Math.abs(y.push) - Math.abs(x.push));
  const g = voting.filter(i => Math.sign(i.push) === -dir).sort((x, y) => Math.abs(y.push) - Math.abs(x.push));
  return `For: ${f.length ? f.slice(0, 3).map(lab).join(', ') : 'nothing weighted'}. Against: ${g.length ? g.slice(0, 3).map(lab).join(', ') : 'nothing weighted'}.`;
}

/** High-impact events for these currencies in [now, now + eventHours]. */
function eventsFor(ccys, events, now) {
  const end = now + RULES.eventHours * 36e5;
  return (events ?? []).filter(e => e && String(e.impact).toLowerCase() === 'high' && fin(e.ms) && e.ms >= now && e.ms <= end && ccys.includes(CTRY[e.country] ?? e.country))
    .sort((x, y) => x.ms - y.ms).map(e => ({ ccy: CTRY[e.country] ?? e.country, event: e.event, at: new Date(e.ms).toISOString() }));
}

/** An input's role: 'timing' (Clock B, never votes), 'shown' (X: tested, no edge) or 'direction' (votes on the side). */
export const roleOf = i => (TIMING_KEYS.has(i.key) ? 'timing' : i.evidence === 'X' ? 'shown' : 'direction');

/** The noise band for a thesis input: a measured one (THESIS_NOISE) or the band swing-monitor-test3 pre-registered. */
const bandFor = key => (fin(THESIS_NOISE[key]?.band) ? { band: THESIS_NOISE[key].band, basis: `measured: ${THESIS_NOISE[key].source}` }
  : { band: RULES.thesisBand, basis: 'swing-monitor-test3 exit band (BIAS05: enter at 1.0/1.5, leave below 0.5); no measured band yet' });

/**
 * The thesis of a call: why the trade exists. V call = the validated input(s) that fired, each with its z at entry, the threshold it fired at and its
 * noise band; LOW = the leading small votes (shown; no thesis exit, since no validated input made the call). FLAT = null.
 */
export function thesisFor(list, call, vFor) {
  if (call === 'FLAT') return null;
  const dir = call === 'LONG' ? 1 : -1;
  if (vFor.length) return { kind: 'validated', dir, exitMode: RULES.thesisExit,
    inputs: vFor.map(i => ({ key: i.key, label: i.label, side: i.side, zEntry: r2(i.z), threshold: i.q, ...bandFor(i.key), hold: i.hold })),
    rule: `the reason is gone when ${vFor.map(i => i.label).join(' / ')} reads inside its noise band (side x z < ${bandFor(vFor[0].key).band}) or flips, at a midnight issue` };
  const lean = list.filter(i => i.push && Math.sign(i.push) === dir).sort((x, y) => Math.abs(y.push) - Math.abs(x.push)).slice(0, 3);
  return { kind: 'lean', dir, exitMode: 'none', inputs: lean.map(i => ({ key: i.key, label: i.label, evidence: i.evidence, push: r3(i.push), z: r2(i.z) })),
    rule: 'no validated input made this call: the thesis is shown, the exit is the fixed hold or the stop' };
}

/**
 * Re-read a validated thesis against tonight's inputs ([{key, z}]): 'intact', 'inside noise' (0 <= s*z < band), 'flipped' (s*z < 0) or 'unknown'
 * (the input has no value tonight). With several thesis inputs the reason is gone only when all are gone. Returns { state, gone, reads: [{key, z, sz}] }.
 */
export function thesisCheck(thesis, inputs = []) {
  if (!thesis || thesis.kind !== 'validated') return { state: 'none', gone: false, reads: [] };
  const by = new Map(inputs.map(i => [i.key, i]));
  const reads = thesis.inputs.map(t => { const z = by.get(t.key)?.z, sz = fin(z) ? r2(t.side * z * thesis.dir) : null;
    return { key: t.key, z: fin(z) ? z : null, sz, state: sz == null ? 'unknown' : sz < 0 ? 'flipped' : sz < t.band ? 'inside noise' : 'intact' }; });
  const known = reads.filter(r => r.state !== 'unknown');
  if (!known.length) return { state: 'unknown', gone: false, reads };
  const gone = known.length === reads.length && known.every(r => r.state !== 'intact');
  return { state: gone ? (known.some(r => r.state === 'inside noise') ? 'inside noise' : 'flipped') : 'intact', gone, reads };
}

/**
 * The stop. Live: RULES.stopK x the 20-day daily sigma (the hard ceiling). A noise-threshold stop from NOISE_STOP (asset, then class) replaces it
 * when its verdict is VALIDATED and it is tighter; a CONTEXT entry is shown only. Returns { stopPct, basis, sigma20, ceilingPct, noise, note }.
 */
export function stopFor(a, cl) {
  const sig = sigmaPct(cl, 20), ceiling = fin(sig) ? RULES.stopK * sig : null, m = NOISE_STOP[a.asset] ?? NOISE_STOP[a.cls] ?? null;
  const out = { stopPct: ceiling, basis: 'sigma', sigma20: fin(sig) ? RULES.stopK : null, ceilingPct: r3(ceiling), noise: null,
    note: `${RULES.stopK} x 20-day sigma; noise-threshold stop not measured yet (pre-registered: forge/SWING_NOISE_STOP_PREREG.md)` };
  if (!m || !fin(ceiling)) return out;
  const sL = sigmaPct(cl, m.lookback), pct = fin(sL) ? m.k * sL : null;
  out.noise = { lookback: m.lookback, k: m.k, verdict: m.verdict, source: m.source, stopPct: r3(pct), sigma20: fin(pct) ? r2(pct / sig) : null };
  if (m.verdict !== 'VALIDATED' || !fin(pct)) { out.note = `${RULES.stopK} x 20-day sigma; noise stop ${m.verdict ?? 'unscored'}: shown only`; return out; }
  if (pct >= ceiling) { out.note = `noise stop (${m.k} x ${m.lookback}-day sigma) is wider than the ${RULES.stopK}-sigma ceiling: ceiling used`; return out; }
  return { ...out, stopPct: pct, basis: 'noise', sigma20: r2(pct / sig), note: `noise threshold: ${m.k} x ${m.lookback}-day sigma (${m.source}); ceiling ${RULES.stopK} x 20-day sigma` };
}

/** Decide one asset. */
export function decideAsset(a, ctx) {
  const { list, cl } = inputsFor(a, ctx);
  let S = 0, vPush = 0, oppSmall = 0; const fired = [];
  // v5 stale gate: a validated vote needs every series behind it dated within RULES.vMaxAgeBd business days of the snapshot (i.asOf is the OLDEST
  // of its series' newest points; for the 2y shock, the staler currency). No holiday calendar: a holiday may suppress a fresh vote (the safe side).
  const gated = since(ctx.version, V5), freshAt = ctx.freshAt ?? ctx.today;
  const ageOf = i => (i.asOf ? businessDaysOld(i.asOf, freshAt) : null), tooOld = age => age == null || age > RULES.vMaxAgeBd;
  const volVoter = since(ctx.version, V6) && a.cls === 'IDX' ? VOL_FAMILY.map(k => list.find(i => i.key === k)).find(i => i && fin(i.z)) ?? null : null;
  for (const i of list) {
    i.firing = false; i.push = 0; i.role = roleOf(i);
    if (volVoter && i !== volVoter && VOL_FAMILY.includes(i.key)) { i.role = 'shown'; i.countedIn = volVoter.key; i.note = `same signal as ${volVoter.label}: shown, counted once${i.note ? `; ${i.note}` : ''}`; continue; }
    if (i.role !== 'direction') i.push = 0;                    // X inputs and Clock B timing inputs never set the side
    else if (i.key === 'slow') { if (fin(i.slowScore)) i.push = RULES.wSlow * clip(i.slowScore / 1); }
    else if (!fin(i.z)) i.push = 0;
    else if (i.evidence === 'V') {
      const age = gated ? ageOf(i) : 0, old = gated && tooOld(age);
      if (old) i.staleDays = age;                                // shown on the input whether or not it is past its threshold
      if (Math.abs(i.z) >= i.q) {
        if (old) {                                               // past its tested threshold on old data: listed with its z and asOf, vote not cast
          const what = i.legs ? 'yield data' : 'data', legs = i.legs ? Object.entries(i.legs).map(([c, d]) => `${c} ${d}`).join(', ') : `last print ${i.asOf ?? 'not dated'}`;
          i.suppressed = true;
          i.note = `not cast: ${what} ${age == null ? 'not dated' : `${age} business days old`} (${legs}; rule tested on same-day ${i.legs ? 'yields' : 'data'}, limit ${RULES.vMaxAgeBd} business day)${i.note ? `; ${i.note}` : ''}`;
        } else { i.firing = true; i.push = i.side * Math.sign(i.z); fired.push(i); }
      }
    }
    else if (i.evidence === 'U') i.push = RULES.wU * i.side * clip(i.z / 2);
    else if (i.evidence === 'H') i.push = RULES.wH * i.side * clip(i.z / 2);
    else if (i.evidence === 'S' || i.evidence === 'I') i.shadowFiring = Math.abs(i.z) >= i.q;   // v4: no vote; past its tested threshold is shown
    S += i.push; if (i.firing) vPush += i.push;
  }
  for (const i of list) if (!i.firing && i.push && fin(vPush) && vPush !== 0 && Math.sign(i.push) !== Math.sign(vPush)) oppSmall += Math.abs(i.push);
  let call = 'FLAT', confidence = null, hold = null, why;
  const sig = sigmaPct(cl);
  const vFor = fired.filter(i => Math.sign(i.push) === Math.sign(vPush));
  if (!fin(sig)) why = 'no recent price bars: no call';
  else if (fired.length && vPush !== 0 && Math.sign(S) === Math.sign(vPush) && Math.abs(S) >= RULES.callV) {
    call = S > 0 ? 'LONG' : 'SHORT'; confidence = oppSmall < RULES.agree ? 'HIGH' : 'MEDIUM'; hold = Math.max(...vFor.map(i => i.hold));
    why = `${vFor.map(i => i.label).join(' + ')} fired (${vFor.every(i => i.validatedOn === 'XPTUSD') ? `passed on platinum only (commodity-rules-heldout, reopened by a code audit 2026-12-12, not settled)${vFor.every(i => i.inSampleHere) ? '; in-sample for this market' : ''}` : 'validated'})${oppSmall >= RULES.agree ? '; some slower inputs disagree' : '; nothing weighted disagrees'}`;
  } else if (fired.length && vPush !== 0) {
    why = 'a validated input fired but the other inputs outvote it: no trade (conflict)';
  } else if (Math.abs(S) >= RULES.callLow) {
    call = S > 0 ? 'LONG' : 'SHORT'; confidence = 'LOW'; hold = RULES.holdLow;
    const top = list.filter(i => i.push && Math.sign(i.push) === Math.sign(S)).sort((x, y) => Math.abs(y.push) - Math.abs(x.push)).slice(0, 2).map(i => i.label);
    why = `no validated input firing; unproven inputs lean ${call.toLowerCase()} (${top.join(', ')}): half size`;
  } else why = fired.length ? 'validated inputs cancel out' : 'no validated input firing and the small votes are mixed';
  const suppressed = list.filter(i => i.suppressed);
  if (suppressed.length) why += `; validated input not cast: ${suppressed.map(i => `${i.label} past its tested threshold (${i.side * Math.sign(i.z) > 0 ? 'long' : 'short'} side) on ${i.legs ? 'yield ' : ''}data ${i.staleDays == null ? 'with no date' : `${i.staleDays} business days old`}`).join(', ')}`;
  const shadowed = list.filter(i => i.shadowFiring);
  if (shadowed.length) why += `; shadow only, no vote: ${shadowed.map(i => `${i.label} past its tested threshold (${i.side * Math.sign(i.z) > 0 ? 'long' : 'short'} side)`).join(', ')}`;
  const stop = stopFor(a, cl), stopPct = stop.stopPct, size = confidence ? RULES.size[confidence] : null;   // v2's stop = the same 2.5 sigma (NOISE_STOP empty)
  const watchOnly = a.cls === 'IDX';
  const ccys = a.cls === 'FX' ? [a.asset.slice(0, 3), a.asset.slice(3)] : (EVENT_CCYS[a.asset] ?? EVENT_CCYS[a.cls] ?? ['USD']);
  const eventRisk = eventsFor(ccys, ctx.events, ctx.now);
  const dir = call === 'LONG' ? 1 : call === 'SHORT' ? -1 : Math.sign(S);
  const v2 = ctx.version === V2, thesis = v2 ? null : thesisFor(list, call, vFor);   // v2 had no thesis, stop or roles fields
  return { asset: a.asset, label: a.label, cls: a.cls, sym: a.sym, call, confidence, score: r3(S), hold, size, why, watchOnly,
    forAgainst: forAgainst(list, dir), eventRisk, ...(v2 ? {} : { thesis,
    stop: { basis: stop.basis, sigma20: stop.sigma20, ceilingPct: stop.ceilingPct, noise: stop.noise, note: stop.note },
    roles: { direction: { side: call, score: r3(S), from: list.filter(i => i.push && Math.sign(i.push) === dir).map(i => i.key), validated: vFor.map(i => i.key) },
      size: null,   // filled after grouping (coreStore)
      timing: { inputs: list.filter(i => i.role === 'timing').map(i => i.key), events: eventRisk.length,
        rule: 'Clock B (the move up to midnight, event risk): may delay an entry or cut size once a timing rule is validated; never flips the midnight side. None validated yet, so it changes nothing tonight.' } } }),
    lastClose: cl.at(-1)?.c ?? null, lastDate: cl.at(-1)?.date ?? null, sigmaDailyPct: r3(sig), stopPct: r3(stopPct),
    riskPct: confidence && !watchOnly ? r3(RULES.riskPct * size) : 0, group: null,
    notionalPctOfEquity: confidence && stopPct && !watchOnly ? r2(RULES.riskPct / stopPct * 100 * size) : null,
    inputs: list.map(i => ({ key: i.key, label: i.label, clock: i.clock, evidence: i.evidence, ...(v2 ? {} : { role: i.role }), z: r2(i.z), slowScore: r3(i.slowScore), firing: i.firing,
      threshold: i.q ?? null, hold: i.hold ?? null, side: i.side === -1 ? 'against' : 'with', push: r3(i.push), asOf: i.asOf ?? null, note: i.note ?? null,
      ...(i.shadowFiring != null ? { shadowFiring: i.shadowFiring } : {}), ...(i.suppressed ? { suppressed: true } : {}), ...(i.countedIn ? { countedIn: i.countedIn } : {}), ...('staleDays' in i ? { staleDays: i.staleDays } : {}) })) };
}

/**
 * One bet, one budget. Calls (not watch-only) are grouped when their daily position moves (side x log return) correlate >= RULES.corr over the last
 * RULES.corrWin shared days (greedy, in ranking order: a call joins the first group whose leader it correlates with). Each group's risk is capped at
 * groupRiskPct, split pro rata; then the whole book at bookRiskPct. Sets riskPct, notionalPctOfEquity and group on each call; returns the groups.
 */
export function groupRisk(calls, bars, today) {
  const ret = a => { const cl = closes(bars[a.sym], today), m = new Map(); const s = a.call === 'LONG' ? 1 : -1;
    for (let i = 1; i < cl.length; i++) m.set(cl[i].date, s * Math.log(cl[i].c / cl[i - 1].c)); return m; };
  const corr = (x, y) => { const d = [...x.keys()].filter(k => y.has(k)).sort().slice(-RULES.corrWin); if (d.length < 30) return 0;
    const a = d.map(k => x.get(k)), b = d.map(k => y.get(k)), ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
    return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0; };
  const groups = [], R = new Map(calls.map(a => [a.asset, ret(a)]));
  for (const a of calls) {
    const g = groups.find(x => corr(R.get(x.leader.asset), R.get(a.asset)) >= RULES.corr);
    if (g) { g.members.push(a); g.corrs.push(r2(corr(R.get(g.leader.asset), R.get(a.asset)))); } else groups.push({ leader: a, members: [a], corrs: [1] });
  }
  for (const g of groups) { const want = g.members.reduce((s, a) => s + a.riskPct, 0), k = want > RULES.groupRiskPct ? RULES.groupRiskPct / want : 1;
    for (const a of g.members) a.riskPct = a.riskPct * k; }
  const total = calls.reduce((s, a) => s + a.riskPct, 0), kb = total > RULES.bookRiskPct ? RULES.bookRiskPct / total : 1;
  const out = groups.map((g, i) => ({ id: i + 1, leader: g.leader.asset, members: g.members.map(a => a.asset), corrToLeader: g.corrs,
    riskPct: r3(g.members.reduce((s, a) => s + a.riskPct * kb, 0)), label: g.members.length > 1 ? `${g.leader.label} ${g.leader.call.toLowerCase()} and ${g.members.length - 1} more: one bet` : `${g.leader.label}: on its own` }));
  groups.forEach((g, i) => { for (const a of g.members) { a.riskPct = r3(a.riskPct * kb); a.group = i + 1; a.groupLabel = out[i].label;
    a.notionalPctOfEquity = a.stopPct ? r2(a.riskPct / a.stopPct * 100) : null; } });
  return out;
}

/** Lifecycle against yesterday's snapshot: new / confirmed / strengthening / weakening / faded / reversed (information; the exit stays the fixed hold). */
export function lifecycle(cur, prev) {
  if (!prev || prev.call === 'FLAT') return cur.call === 'FLAT' ? 'flat' : 'new';
  if (cur.call === 'FLAT') return 'faded';
  if (cur.call !== prev.call) return 'reversed';
  const d = Math.abs(cur.score) - Math.abs(prev.score);
  return d >= RULES.move ? 'strengthening' : d <= -RULES.move ? 'weakening' : 'confirmed';
}

/** The DXY 20-day log change from the six legs' closes (aligned on dates every leg has), z on its own history. */
export function dxyChange(bars, today, w = 20) {
  const legs = Object.keys(DXY_W).map(s => new Map(closes(bars[s], today).map(b => [b.date, Math.log(b.c)])));
  const dates = [...legs[0].keys()].filter(d => legs.every(m => m.has(d))).sort();
  const vals = dates.map(d => Object.keys(DXY_W).reduce((s, k, j) => s + DXY_W[k] * legs[j].get(d), 0));
  const r = changeZ(vals, w);
  return { z: r.z, value: r.value, asOf: dates.at(-1) ?? null };
}

/**
 * The midnight book. inputs = { swingBias (envelope), y2 ({CCY: points}), bars ({SYM: [{date, o, h, l, c, complete}]}; also the Y2_PROXY bond futures),
 * series ({us2y, bei, tips, hy, vix, vix3m, vxn}: points), cot (core cot data.markets), surprise (core surprise-z data.ccys), events (core
 * event-calendar data.events), prev (yesterday's snapshot data or null) }. today = the London date of the snapshot (YYYY-MM-DD); only data dated
 * before it is used (events: those after `now`, for the event-risk flag only).
 */
export function coreStore(inputs = {}, { now = Date.now(), today, version = VERSION, freshAt = today } = {}) {
  if (!VERSIONS.includes(version)) throw new Error(`swing book: unknown version ${version} (have ${VERSIONS.join(', ')})`);
  const bars = inputs.bars ?? {}, nowcast = {}, y2 = {};
  for (const [c, pts] of Object.entries(inputs.y2 ?? {})) { const n = Y2_PROXY[c] ? nowcastY2(pts, bars[Y2_PROXY[c]], today) : { points: before(pts, today), est: [] }; nowcast[c] = n; y2[c] = n.points; }
  const ctx = { version, today, now, freshAt, y2, nowcast, series: inputs.series ?? {}, bars, swingBias: inputs.swingBias ?? null, dxy: { 5: dxyChange(bars, today, 5), 20: dxyChange(bars, today, 20) },
    strength: strengthIndex(bars, today), cot: inputs.cot ?? null, surprise: inputs.surprise ?? null, events: inputs.events ?? [] };
  const prev = inputs.prev?.assets ?? {}, qItems = {}, assets = {}, gated = since(version, V5);
  for (const a of ASSETS) {
    const d = decideAsset(a, ctx);
    d.lifecycle = lifecycle(d, prev[a.asset]); d.prevCall = prev[a.asset]?.call ?? null; d.prevScore = prev[a.asset]?.score ?? null;
    assets[a.asset] = d;
    const stale = d.lastDate == null ? 'no price bars' : (Date.parse(today) - Date.parse(d.lastDate)) / 864e5 > 5 ? `last bar ${d.lastDate}` : null;
    const sup = d.inputs.filter(i => i.suppressed);
    qItems[`asset:${a.asset}`] = Q.item([Q.rule('bars', !stale, 'warn', stale ?? 'ok'),
      Q.rule('future', d.inputs.every(i => !i.asOf || String(i.asOf).slice(0, 10) <= today), 'fail', 'an input is dated on or after the snapshot date'),
      ...(gated ? [Q.rule('vFresh', !sup.length, 'warn', sup.map(i => `${i.label}: past its threshold (z ${i.z}) on data ${i.staleDays == null ? 'with no date' : `${i.staleDays} business days old`} (as of ${i.asOf ?? 'n/a'}); vote not cast`).join('; '))] : [])]);
  }
  const confRank = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const ranked = Object.values(assets).filter(x => x.call !== 'FLAT').sort((x, y) => (x.watchOnly - y.watchOnly) || confRank[y.confidence] - confRank[x.confidence] || Math.abs(y.score) - Math.abs(x.score));
  const groups = groupRisk(ranked.filter(x => !x.watchOnly), bars, today);
  if (version !== V2) for (const x of Object.values(assets)) x.roles.size = x.call === 'FLAT' ? null : { confidence: x.confidence, size: x.size, riskPct: x.riskPct, group: x.group,
    stopPct: x.stopPct, stopBasis: x.stop.basis, notionalPctOfEquity: x.notionalPctOfEquity, watchOnly: x.watchOnly,
    rule: `risk ${RULES.riskPct}% x size (HIGH 1, MEDIUM 0.75, LOW 0.5); calls that move together share ${RULES.groupRiskPct}%; book cap ${RULES.bookRiskPct}%` };
  const ranking = ranked.map((x, i) => ({ rank: i + 1, asset: x.asset, label: x.label, cls: x.cls, call: x.call, confidence: x.confidence, score: x.score, hold: x.hold, why: x.why,
    watchOnly: x.watchOnly, riskPct: x.riskPct, group: x.group, events: x.eventRisk.length }));
  const y2Info = Object.fromEntries(Object.entries(nowcast).map(([c, n]) => [c, { official: n.points.filter(p => !p.est).at(-1)?.date ?? null, estimatedTo: n.est?.at(-1)?.date ?? null,
    proxy: Y2_PROXY[c] ?? null, beta: n.beta ?? null, r2: n.r2 ?? null, why: n.why ?? null }]));
  const src = [['swing-bias', 'FX slow layers (core L4 swing-bias)', inputs.swingBias?.asOf], ['yield2y', '2y yields (official, latest common date)', Object.values(y2Info).map(v => v.official).filter(Boolean).sort()[0]],
    ['macro-history', 'US 2y, breakevens, real yields, HY, VIX, VIX3M, VXN', Object.values(ctx.series).map(p => before(p, today).at(-1)?.date).filter(Boolean).sort()[0]],
    ['oanda-d1', 'Daily bars (OANDA D1)', Object.values(assets).map(x => x.lastDate).filter(Boolean).sort().at(-1)]];
  const sources = src.map(([id, label, at]) => ({ id, label, asOf: at ? new Date(Date.parse(at)).toISOString() : null, ageH: at ? Math.round((now - Date.parse(at)) / 36e5) : null }));
  const times = sources.map(s => Date.parse(s.asOf)).filter(fin);
  const missing = sources.filter(s => !s.asOf).map(s => s.label);
  // v5: the stale gate, in one place. Each 2y series' newest point as the rule reads it (official or nowcast) and its age in business days.
  let vGate = null, gateWhy = null;
  if (gated) {
    const all = Object.values(assets), has = f => all.filter(x => x.inputs.some(f)).map(x => x.asset);
    const y2Age = Object.fromEntries(Object.entries(y2).map(([c, pts]) => { const last = pts.at(-1)?.date ?? null, bd = last ? businessDaysOld(last, freshAt) : null;
      return [c, { last, estimated: !!pts.at(-1)?.est, businessDays: bd, fresh: bd != null && bd <= RULES.vMaxAgeBd }]; }));
    vGate = { maxAgeBd: RULES.vMaxAgeBd, measuredAt: freshAt, y2: y2Age, suppressed: has(i => i.suppressed), staleInputs: has(i => i.evidence === 'V' && 'staleDays' in i),
      note: 'A validated vote is cast only on data no more than maxAgeBd business days before the snapshot date (the rule was tested on same-day yields). No holiday calendar: a holiday can suppress a fresh vote, never allow a stale one.' };
    const oldY2 = Object.entries(y2Age).filter(([, v]) => !v.fresh).map(([c, v]) => `${c} ${v.last ?? 'none'}${v.businessDays != null ? ` (${v.businessDays} business days)` : ''}`);
    if (vGate.suppressed.length) gateWhy = `${vGate.suppressed.length} validated vote${vGate.suppressed.length === 1 ? '' : 's'} not cast on old yield data (${vGate.suppressed.join(', ')})${oldY2.length ? `: 2y last print ${oldY2.join(', ')}` : ''}`;
  }
  const staleWhy = [missing.length ? `not held: ${missing.join(', ')}` : null, gateWhy].filter(Boolean).join('; ') || null;
  return envelope(DATASET, {
    ok: Object.values(assets).some(x => x.lastDate), version, builtAt: new Date(now).toISOString(), asOf: times.length ? new Date(Math.max(...times)).toISOString() : null,
    stale: !!staleWhy, staleWhy, sources, quality: Q.summarise(qItems, { now }),
    notes: [
      'SHADOW: the forward record starts with the first midnight snapshot. Not live until that record (or |t| >= 3) supports it.',
      !since(version, V4) ? 'Votes follow the evidence: validated inputs (2y-gap shock for FX; dollar 20d for metals; US 2y 3-month change for energy) cast full votes past their tested threshold; unproven inputs cast small votes; tested-null inputs are shown only. Indices have no validated input yet, so they are never above LOW.'
        : 'Votes follow the evidence: the validated input (2y-gap shock for FX) casts a full vote past its tested threshold; unproven inputs cast small votes; tested-null inputs are shown only. The commodity rules (dollar 20d for metals, US 2y 3-month change for energy) are shadow only since 2026-12-12 (commodity-rules-heldout reopened; in-sample for gold and silver): shown, no vote. Indices, metals and energy have no voting validated input, so they are never above LOW.',
      'Exit = the tested hold (FX shock 3, metals/energy 20, LOW 5) or a 2.5-sigma stop. The daily re-read is lifecycle information (swing-monitor-test3: daily exits did not beat the hold).',
      ...(version === V2 ? [] : [`Thesis: every call names the validated input that made it. Each midnight the book re-reads it; the reason is gone when it reads inside its noise band (side x z < ${RULES.thesisBand}) or flips. That exit is ${RULES.thesisExit === 'live' ? 'LIVE' : 'a SHADOW recorded beside the hold'} (swing-monitor-test3 scored this exit on these entries: no gain anywhere, worse for metals).`,
      `Stop: ${RULES.stopK} x 20-day sigma, the ceiling. ${Object.keys(NOISE_STOP).length ? 'Noise-threshold stops where validated (stop.basis).' : 'Noise-threshold stops (C.OG method) are pre-registered, not yet measured: none in use.'} Direction, size and timing are separate (roles): Clock B inputs never set the side.`]),
      'Only data dated before the snapshot date is used (point in time at London midnight). Official 2y yields publish a day late: missing days are estimated from bond futures (see y2).',
      `Sizing: calls that move together (60-day correlation >= ${RULES.corr}) share one ${RULES.groupRiskPct}% risk budget; the book is capped at ${RULES.bookRiskPct}%. Indices are watch-only (risk 0).`,
      ...(gated ? [`Stale gate (v5): a validated vote is cast only when every series behind it is dated no more than ${RULES.vMaxAgeBd} business day before the snapshot date (the 2y-gap shock was tested on same-day yields). A vote past its threshold on older data is listed, not cast (suppressed, staleDays), the market warns (quality vFresh) and the answer reads stale. Weekends are skipped; there is no holiday calendar, so a holiday can suppress a fresh vote.`] : []),
    ],
    data: { today, ...(since(version, V4) ? { version } : {}), rules: rulesFor(version), evidence: since(version, V4) ? EVIDENCE : EVIDENCE_V2, ...(gated ? { vGate } : {}), dxy: { z: r2(ctx.dxy[20].z), change20: r3(ctx.dxy[20].value), z5: r2(ctx.dxy[5].z), asOf: ctx.dxy[20].asOf }, y2: y2Info, groups,
      bookRiskPct: r3(groups.reduce((s, g) => s + g.riskPct, 0)), ranking, assets,
      counts: { calls: ranking.filter(x => !x.watchOnly).length, watch: ranking.filter(x => x.watchOnly).length, high: ranking.filter(x => x.confidence === 'HIGH').length,
        medium: ranking.filter(x => x.confidence === 'MEDIUM').length, low: ranking.filter(x => x.confidence === 'LOW' && !x.watchOnly).length, groups: groups.length } },
  });
}

/** The feature vector kept with a trade: { score, confidence, x: { key: [z or slow score, vote] } } (calibration later). */
export const features = a => (a ? { score: a.score, confidence: a.confidence, call: a.call,
  x: Object.fromEntries((a.inputs ?? []).map(i => [i.key, [i.key === 'slow' ? i.slowScore : i.z, i.push]])) } : null);

/**
 * The forward book (pure). trades = the stored list; snap = tonight's coreStore data; bars as above (for stops: highs/lows after entry).
 * Opens a trade for each call with no open trade in that asset (entry = the last close before the snapshot); closes on the hold (counted in snapshots)
 * or the stop (daily high/low touch, checked on every completed bar of the trade from the entry session on; stop first if both in one bar). P&L in %
 * and in entry sigma. v3: each open trade re-reads its thesis input at every snapshot (thesis.reads). When the reason is gone for RULES.thesisReads midnights in a row, the
 * thesis exit is taken at the last close: recorded in thesis.exit (shadow) or, with RULES.thesisExit 'live', the trade closes (exitWhy 'thesis').
 * Order on one night: stop, then the tested hold, then the thesis. features at entry and exitFeatures at the close are kept with the trade.
 * opts.firstSessionStop = false reproduces the v2 book exactly (stops checked from entryDate + 1), for replays of core-swingbook-2 only.
 */
export function updateBook(trades = [], snap, bars = {}, { firstSessionStop = true } = {}) {
  const out = trades.map(t => ({ ...t, thesis: t.thesis ? { ...t.thesis, reads: [...(t.thesis.reads ?? [])] } : t.thesis })), today = snap.today;
  const pnl = (t, px) => (t.side === 'LONG' ? 1 : -1) * (px / t.entry - 1) * 100;
  for (const t of out.filter(x => x.status === 'open')) {
    t.days = (t.days ?? 0) + 1;
    // the trade's sessions: from the bar dated entryDate (entry = the close before it, at that midnight) to the last completed bar before tonight.
    // (v2 started at entryDate + 1, so a stop touched in the first session was missed; fixed 2026-12-11.)
    const after = (bars[t.sym] ?? []).filter(b => b.complete !== false && (firstSessionStop ? b.date >= t.entryDate : b.date > t.entryDate) && b.date < today).sort((x, y) => (x.date < y.date ? -1 : 1));
    const stopPx = t.side === 'LONG' ? t.entry * (1 - t.stopPct / 100) : t.entry * (1 + t.stopPct / 100);
    const hit = after.find(b => (t.side === 'LONG' ? b.l <= stopPx : b.h >= stopPx));
    const last = after.at(-1), now = snap.assets?.[t.asset];
    if (t.thesis?.kind === 'validated' && !t.thesis.exit) {
      const c = thesisCheck(t.thesis, now?.inputs);
      t.thesis.goneReads = c.gone ? (t.thesis.goneReads ?? 0) + 1 : c.state === 'unknown' ? (t.thesis.goneReads ?? 0) : 0;
      t.thesis.state = c.state;
      t.thesis.reads.push({ date: today, state: c.state, z: c.reads.map(r => r.z) });
      if (t.thesis.reads.length > 60) t.thesis.reads = t.thesis.reads.slice(-60);
      if (!hit && last && t.thesis.goneReads >= RULES.thesisReads && t.days < t.hold) {
        const pct = pnl(t, last.c);
        t.thesis.exit = { date: last.date, issue: today, px: last.c, day: t.days, pnlPct: r3(pct), pnlSigma: t.sigmaPct ? r2(pct / t.sigmaPct) : null, state: c.state };
        if (RULES.thesisExit === 'live') Object.assign(t, { status: 'closed', exitDate: last.date, exit: last.c, exitWhy: 'thesis' });
      }
    }
    if (t.status === 'open' && hit) Object.assign(t, { status: 'closed', exitDate: hit.date, exit: stopPx, exitWhy: 'stop' });
    else if (t.status === 'open' && t.days >= t.hold && last) Object.assign(t, { status: 'closed', exitDate: last.date, exit: last.c, exitWhy: 'hold' });
    if (t.status === 'closed') { const pct = pnl(t, t.exit); t.pnlPct = r3(pct); t.pnlSigma = t.sigmaPct ? r2(pct / t.sigmaPct) : null; t.exitFeatures = features(now); }
    else if (last) t.openPnlPct = r3(pnl(t, last.c));
  }
  for (const a of Object.values(snap.assets)) {
    if (a.call === 'FLAT' || !fin(a.lastClose) || !fin(a.stopPct)) continue;
    if (out.some(t => t.status === 'open' && t.asset === a.asset)) continue;
    out.push({ id: `${today}-${a.asset}`, asset: a.asset, sym: a.sym, cls: a.cls, side: a.call, confidence: a.confidence, score: a.score, size: a.size,
      entryDate: today, entry: a.lastClose, sigmaPct: a.sigmaDailyPct, stopPct: a.stopPct, stopBasis: a.stop?.basis ?? 'sigma', hold: a.hold, days: 0, status: 'open', why: a.why,
      watch: !!a.watchOnly, riskPct: a.riskPct ?? null, group: a.group ?? null, events: (a.eventRisk ?? []).length,
      thesis: a.thesis ? { ...a.thesis, state: a.thesis.kind === 'validated' ? 'intact' : 'none', goneReads: 0, reads: [] } : null, features: features(a),
      ...(snap.version ? { version: snap.version } : {}) });
  }
  return out;
}

/** Summary of the closed record by class and confidence (the page's track record). */
export function bookStats(trades = []) {
  const closed = trades.filter(t => t.status === 'closed' && fin(t.pnlSigma)), g = {};
  for (const t of closed) for (const k of t.watch ? ['watch', `watch ${t.cls}`] : ['all', t.cls, t.confidence]) { (g[k] ??= []).push(t.pnlSigma); }
  const mean = v => r2(v.reduce((s, x) => s + x, 0) / v.length);
  const cell = v => ({ n: v.length, meanSigma: mean(v), hit: r2(v.filter(x => x > 0).length / v.length) });
  const out = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, cell(v)]));
  // the record split at each version switch (registry rule 5): a closed trade counts under the version that OPENED it ('before core-swingbook-4':
  // v2 and v3 trades carry no version). Risk-bearing trades only, as in 'all'. Added with v5; the pooled cells above are unchanged.
  const bv = {}; for (const t of closed) if (!t.watch) (bv[t.version ?? 'before core-swingbook-4'] ??= []).push(t.pnlSigma);
  if (Object.keys(bv).length) out.byVersion = Object.fromEntries(Object.entries(bv).map(([k, v]) => [k, cell(v)]));
  // the thesis exit beside the tested hold, on the same closed trades (shadow mode: a trade whose thesis held to the end exits on the hold or stop in both)
  const th = closed.filter(t => !t.watch && t.thesis?.kind === 'validated' && t.exitWhy !== 'thesis');
  if (th.length) { const tv = th.map(t => (fin(t.thesis.exit?.pnlSigma) ? t.thesis.exit.pnlSigma : t.pnlSigma)), hv = th.map(t => t.pnlSigma);
    out.thesisExit = { n: th.length, meanSigma: mean(tv), hit: r2(tv.filter(x => x > 0).length / tv.length), holdMeanSigma: mean(hv),
      diffSigma: r2(mean(tv) - mean(hv)), fired: th.filter(t => t.thesis.exit).length, mode: RULES.thesisExit,
      note: 'thesis exit vs the tested hold on the same validated trades, sigma a trade, before costs' }; }
  return out;
}

/** Intraday review (06:00, 08:00, 14:30, 21:00 London): for each open trade, the move since entry in sigma, the thesis state (re-read on the midnight
 * snapshot: daily inputs only change then) and the shadow exit flags. Information only. */
export function review(trades = [], live = {}, snap = null) {
  return trades.filter(t => t.status === 'open').map(t => {
    const px = live[t.sym], pct = fin(px) ? (t.side === 'LONG' ? 1 : -1) * (px / t.entry - 1) * 100 : null, sig = fin(pct) && t.sigmaPct ? pct / t.sigmaPct : null;
    const now = snap?.assets?.[t.asset];
    const biasNow = now ? (now.call === t.side ? 'still with the trade' : now.call === 'FLAT' ? 'faded to flat' : 'reversed') : 'unknown';
    const shock = fin(sig) && sig <= -RULES.shockK;
    const th = t.thesis?.kind === 'validated' ? (t.thesis.exit ? { state: t.thesis.exit.state, gone: true } : thesisCheck(t.thesis, now?.inputs)) : null;
    const thesis = t.thesis ? { kind: t.thesis.kind, inputs: t.thesis.inputs.map(i => i.key), zEntry: t.thesis.inputs.map(i => i.zEntry ?? i.z ?? null),
      zNow: th?.reads?.map(r => r.z) ?? null, state: th?.state ?? 'none', snapDate: snap?.today ?? null,
      exitTaken: t.thesis.exit ? `${RULES.thesisExit === 'live' ? 'closed' : 'shadow exit'} ${t.thesis.exit.date} (${t.thesis.exit.state})` : null,
      markedForExit: !!(th?.gone && !t.thesis.exit) } : null;
    return { asset: t.asset, side: t.side, entryDate: t.entryDate, days: t.days, movePct: r3(pct), moveSigma: r2(sig), biasNow, thesis,
      shadowExit: shock || biasNow === 'reversed', state: shock ? 'shock against (shadow exit)' : biasNow === 'reversed' ? 'bias reversed (shadow exit)' : fin(sig) && sig > 0 ? 'confirmed' : 'weakening' };
  });
}
