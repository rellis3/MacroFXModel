// js/core/nqRates.js: CORE BRAIN, layer 3 (derived). Dataset: RATES vs NASDAQ (how much of the Nasdaq-100's daily moves US rates explain right now).
//
// WHY THIS FILE EXISTS (owner, 2026-12-23: "wire in the others now"). The rolling regression (js/nqRatesResidual.js: Nasdaq daily returns on the change in
// the US 2-year and in the 2s10s slope, the coefficients from the 120 sessions BEFORE each day) lived behind one chart page. This is the one dated answer
// the NQ card, Helix and the Ask agent quote. The maths is the monitor's own, untouched: this file only names it, dates it and flags it when stale.
//
// CONTEXT, NOT A SIGNAL (analysis/output/nq-rates-residual-monitor/RESULTS.md: exploratory, never pre-registered). The catch-up trade it suggests (Nasdaq
// closes the gap to what rates implied) is banked NULL, so the gap is not shown on a card and is not in the line. The study covers the Nasdaq-100 only:
// nothing here is said about the S&P 500 or any other index.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/nqRates.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { dmy } from './rangePressure.js';

export const DATASET = 'nq-rates', VERSION = 'core-nqr-1';
export const STALE_DAYS = 6;   // FRED prints the index and the yields a day late, and a holiday week-end adds three
export const EVIDENCE = 'context only: a description of the last 120 sessions, never tested as a signal';

export const QUALITY = [
  { id: 'schedule', what: 'the newest session is within 6 calendar days', warn: 'older than that' },
  { id: 'share', what: 'the share explained (R squared) is between 0 and 1', fail: 'it is not (withheld)' },
];
const fin = v => typeof v === 'number' && Number.isFinite(v);
const lower = s => (s ? s[0].toLowerCase() + s.slice(1) : s);

/** The monitor's own regime words, cut to follow a colon on the Nasdaq's own card. */
export const regimeWords = regime => lower(String(regime ?? '').replace(/^Nasdaq is /, '').replace(/ part of Nasdaq's moves$/, ' part of the move'));

/** in: the monitor's payload (/api/cog-chart/nq-rates: { window, latest: { date, r2, b2y, bslope }, read: { regime, sign }, source }) or null. */
export function coreStore(monitor, now = Date.now()) {
  const L = monitor?.latest ?? null, W = monitor?.window ?? 120, okShare = fin(L?.r2) && L.r2 >= 0 && L.r2 <= 1;
  const ageD = L?.date ? Math.floor((now - Date.parse(`${L.date}T00:00:00Z`)) / 864e5) : null, stale = ageD == null || ageD > STALE_DAYS;
  const q = Q.item([L?.date ? Q.rule('schedule', !stale, 'warn', `the newest session is ${L.date}`) : Q.res('schedule', 'warn', 'no session held'), L ? Q.rule('share', okShare, 'fail', `R squared ${L.r2}`) : null]);
  const pct = okShare ? Math.round(L.r2 * 100) : null, ok = pct != null && !!monitor?.read?.regime;
  const line = ok ? `Rates explain ${pct}% of Nasdaq's moves over ${W} days (to ${dmy(L.date)}): ${regimeWords(monitor.read.regime)}` : null;
  const asOf = L?.date ? `${L.date}T21:00:00.000Z` : null;
  return envelope(DATASET, { quality: Q.summarise({ NQ: q }, { now }), ok, version: VERSION, builtAt: new Date(now).toISOString(), asOf, stale, staleWhy: stale ? (L?.date ? `the newest session held is ${L.date}` : 'the monitor holds no session') : null,
    sources: [{ id: '/api/cog-chart/nq-rates', label: monitor?.source ?? 'FRED NASDAQ100, DGS2, DGS10', asOf, ageH: ageD == null ? null : ageD * 24 }],
    data: { market: 'NQ', line, sharePct: pct, r2: okShare ? L.r2 : null, windowDays: W, date: L?.date ?? null, regime: monitor?.read?.regime ?? null, sign: monitor?.read?.sign ?? null,
      per10bp2y: fin(L?.b2y) ? L.b2y : null, per10bpSlope: fin(L?.bslope) ? L.bslope : null, evidence: EVIDENCE },
    notes: ['Context only. The share is of daily moves; a low share says rates are not what is moving the Nasdaq day to day, not that rates do not matter over months.',
      'Nasdaq-100 only: the study does not cover the S&P 500 or any other index.',
      'The trade this suggests (Nasdaq catching up to what rates implied) is banked NULL in the Evidence Book.'] });
}
