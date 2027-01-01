// js/core/rangePressure.js: CORE BRAIN, layer 3 (derived). Dataset: BIGGER-DAY SIGNALS (how many of the desk's validated "the next days run wider than
// usual" findings are on, at the last daily closes).
//
// WHY THIS FILE EXISTS (owner, 2026-12-23: "wire in the others now"). js/rangePressure.js holds three validated range findings, and until today only
// atlas.html (in the browser) and the newsletter it sends computed them: the desk terminal, Helix and the Ask agent never saw them. This file is the one
// server-side answer. THE MATHS IS NOT TOUCHED: data.pressure is exactly what rangePressure() returns for the market bundle (/api/drill-series), so a
// reader that moves here prints the same words and the same count. What is added beside it: the DATE of every close behind every row, the evidence grade
// of each row in plain words (from the Evidence Book and its code audit, never typed here), a stale flag, and one line for a screen.
//
// NOT TO BE CONFUSED with the Global Read's per-currency number that the code also calls rangePressure (js/globalReadCore.js: the average chance that a
// currency's pairs pass their 75th-percentile line). That one is a probability; this one is a count of daily-close signals. The screens name them apart.
//
// SIZE ONLY, NEVER DIRECTION. A count of zero means "no tested reason to expect more than the usual range", not "a quiet day".
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/rangePressure.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { rangePressure, pressureWords } from '../rangePressure.js';

export const DATASET = 'range-pressure', VERSION = 'core-rp-1';
export const STALE_DAYS = 4;   // daily closes: past four calendar days (a long weekend) a session has been missed

export const QUALITY = [
  { id: 'schedule', what: 'each series\' last close is within 4 calendar days', warn: 'older than that (the row is still shown, with its date)' },
  { id: 'same-close', what: 'a row that compares two series reads both on the same close', warn: 'the two closes are on different days (a feed is one day behind): the row says so' },
  { id: 'measured', what: 'every counted signal can be measured', warn: 'a series is missing, so the signal is neither on nor off' },
];

/** The market bundle's keys each row reads, and every Evidence Book entry behind it. */
export const ROWS = {
  vixInversion: { keys: ['vix', 'vix3m'], evidence: ['vix-inversion'], short: 'near-term fear above 3-month fear' },
  frontDear: { keys: ['vix9d', 'vix'], evidence: ['vol-curve-front'], short: 'very short-term fear priced high' },
  spxFall: { keys: ['spx'], evidence: ['drawdown-forecast-error-fx', 'drawdown-forecast-error-idx'], short: 'S&P 500 down more than 2% over 20 sessions' },
  nqWeek: { keys: ['nq'], evidence: ['nq-down-week'], short: 'Nasdaq down 1% or more over 5 sessions' },
  dispersion: { keys: ['dspx'], evidence: ['mv-dispersion-range'], short: 'crowded market (dispersion very high)' },
};
const SERIES = ['vix', 'vix3m', 'vix9d', 'spx', 'nq', 'dspx'];
const fin = v => v != null && Number.isFinite(v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dmy = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? '')); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ''; };

/** The date of a series' last held close (the bundle's arrays share one dates array; a null is a day the feed did not print). */
export function lastDate(series, dates) {
  for (let i = (series?.length ?? 0) - 1; i >= 0; i--) if (fin(series[i])) return dates?.[i] ?? null;
  return null;
}

/** An Evidence Book entry's grade in plain words. entry: the ledger row; audit: js/evidenceAudit.js status ('stands' | 'resolved' | 'reopened' | 'unverified' | null). */
export function gradeWords(entry, audit = null) {
  if (!entry) return { word: 'not in the Evidence Book', ok: false };
  if (entry.verdict === 'validated') {
    if (audit === 'reopened') return { word: 'passed its test, but the test has been reopened: do not lean on it', ok: false };
    if (audit === 'unverified') return { word: 'passed its test; the code has not been traced', ok: false };
    return { word: 'validated: passed its pre-set test on past data', ok: true };
  }
  if (entry.verdict === 'underpowered') return { word: 'not established: too few cases to tell', ok: false };
  if (entry.verdict === 'null') return { word: 'tested and found nothing', ok: false };
  return { word: 'context only: not a validated signal', ok: false };
}

/** "closes of 22 Dec", or "closes of 21 to 22 Dec" when a feed is behind. */
export function closesWords(from, to) {
  if (!to) return 'no close held';
  return !from || from === to ? `closes of ${dmy(to)}` : `closes of ${dmy(from)} to ${dmy(to)}`;
}

/**
 * The core store. in: { bundle: /api/drill-series ({ dates, series, carried }), evidence: { id: { verdict } }, audit: { id: status } }.
 */
export function coreStore({ bundle = null, evidence = {}, audit = {} } = {}, now = Date.now()) {
  const S = bundle?.series ?? null, dates = bundle?.dates ?? [];
  const pressure = S ? rangePressure(Object.fromEntries(SERIES.map(k => [k, S[k]]))) : null;
  const last = Object.fromEntries(SERIES.map(k => [k, lastDate(S?.[k], dates)]));
  const qItems = {}, day = 864e5, age = d => (d ? Math.floor((now - Date.parse(`${d}T00:00:00Z`)) / day) : null);
  const rows = (pressure?.rows ?? []).map(r => {
    const R = ROWS[r.key], ds = R.keys.map(k => last[k]).filter(Boolean).sort(), from = ds[0] ?? null, to = ds.at(-1) ?? null, mixed = ds.length > 1 && from !== to;
    const ids = R.evidence, grades = ids.map(id => ({ id, ...gradeWords(evidence[id], audit[id] ?? null) }));
    const worst = grades.find(g => !g.ok) ?? grades[0];
    qItems[r.key] = Q.item([
      Q.rule('measured', r.on != null || !!r.context, 'warn', `${R.keys.filter(k => !last[k]).join(', ') || 'a series'} missing`),
      Q.rule('same-close', !mixed, 'warn', `${R.keys.map(k => `${k} ${last[k]}`).join(', ')}`),
      from ? Q.rule('schedule', age(from) <= STALE_DAYS, 'warn', `the last close is ${from}`) : null]);
    return { ...r, short: R.short, counted: !r.context, asOf: from, asOfTo: to, closes: closesWords(from, to),
      mixedCloses: mixed ? `${R.keys.map(k => `${k.toUpperCase()} ${dmy(last[k])}`).join(', ')}: one feed is a close behind the other` : null,
      grade: worst.word, gradeOk: worst.ok, evidenceIds: ids };
  });
  const counted = rows.filter(r => r.counted && r.on != null), ds = counted.flatMap(r => [r.asOf, r.asOfTo]).filter(Boolean).sort();
  const from = ds[0] ?? null, to = ds.at(-1) ?? null, stale = !to || age(from) > STALE_DAYS;
  const line = pressure?.n ? `Bigger-day signals: ${pressure.on} of ${pressure.n} on (${closesWords(from, to)})` : 'Bigger-day signals: not measurable (no closes held)';
  const onRows = counted.filter(r => r.on === true);
  const words = !pressure?.n ? 'Not measurable today.'
    : pressure.on ? `On: ${onRows.map(r => r.short).join('; ')}. Each has gone with bigger-than-usual ranges, never with a direction.`
      : `None of our extra signs of a bigger day is on.${pressure.calmFront ? ' Very short-term fear is low, which has gone with narrower index days.' : ''} That does not promise a quiet day: a very big day is often followed by another, and the day's range forecast already allows for that.`;
  const asOf = to ? `${to}T21:00:00.000Z` : null;   // the US cash close these daily series are struck at or before
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!pressure?.n, version: VERSION, builtAt: new Date(now).toISOString(), asOf: asOf && Date.parse(asOf) > now ? new Date(now).toISOString() : asOf,
    stale, staleWhy: stale ? (to ? `the oldest close behind the count is ${from}` : 'no market bundle is held') : null,
    sources: [{ id: '/api/drill-series', label: 'The market bundle: daily closes of the VIX family, the S&P 500, the Nasdaq and the Cboe dispersion index', asOf, ageH: to ? Math.max(0, Math.round((now - Date.parse(asOf)) / 36e5)) : null }],
    data: { line, words, n: pressure?.n ?? 0, on: pressure?.on ?? 0, calmFront: !!pressure?.calmFront, from, to, rows, pressure, sentence: pressureWords(pressure) },
    notes: ['Size only, never direction. A count of zero is not a forecast of a quiet day.',
      'data.pressure is js/rangePressure.js rangePressure() on the bundle, unchanged: the same object atlas.html and its newsletter computed for themselves until 2026-12-23.',
      'Do not add these on top of the chosen range line (persistence and implied vol): on the US indices that line already carries most of what they measure (Evidence Book one-range-forecast, NULL).',
      'Context rows (Nasdaq down-week, dispersion) are shown and never counted.'] });
}
