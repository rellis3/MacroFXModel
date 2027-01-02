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
// ONE LIST (panel review, 2 Jan 2027). Macro, Markets and FX read four tested conditions (js/stateLayers.js EDGE_RULES) and printed "2 tested conditions are on"; Today and Record read the
// three here and printed "0 of 3 on", for the same closes. Both sets are joined below, one row and one grade per condition, and every page prints data.on of data.n. No rule, cut-off or
// verdict changed: an on or off is still worked out where it was. data.pressure stays the three-rule object atlas.html and its newsletter draw.
//
// SIZE ONLY, NEVER DIRECTION. A count of zero means "no tested reason to expect more than the usual range", not "a quiet day".
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/rangePressure.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { rangePressure, pressureWords } from '../rangePressure.js';
import { isMonthEndSession, EDGE_RULES } from '../stateLayers.js';

export const DATASET = 'range-pressure', VERSION = 'core-rp-2';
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
/** The conditions the market-state engine reads (js/stateLayers.js EDGE_RULES), by Evidence Book id. fx / idx: which markets it was measured on; pct: how far past the forecast those days ran. */
export const STATE_ROWS = {
  'forecast-miss-month-end-fx': { key: 'monthEnd', on: ['fx'], counted: true, pct: 7, label: 'The turn of the month', short: 'the turn of the month', onWhen: 'the session is one of the last two or first two of a month', effect: 'Currency days ran about 7% wider than the forecast on these sessions (2020 to 2026).' },
  'forecast-miss-shock-idx': { key: 'shockIdx', on: ['idx'], counted: true, pct: 6, label: 'Shares fell, or fear rose, over five sessions', short: 'shares fell or fear rose over five sessions', onWhen: 'the S&P 500 is down 0.3% or more, or the VIX is up 0.7 points or more, over five sessions', effect: 'Share-index days ran about 6% wider than the forecast with both on, 2% with one (2020 to 2026).' },
  'forecast-miss-shock-fx': { key: 'shockFx', on: ['fx'], counted: true, pct: 6, label: 'Four of five share and fear alarms at once', short: 'several share and fear alarms at once', onWhen: 'four of these five are on: S&P down over 5 sessions, VIX up over 5, VIX high, VIX above its 3-month level, S&P down over 60', effect: 'Currency days ran 6% wider than the forecast with four on, 15% with all five (2020 to 2026).' },
  'gex-range-es': { key: 'gexEs', on: ['idx'], counted: false, label: 'Option dealers estimated short gamma on the S&P 500', short: 'dealers estimated short gamma', onWhen: 'our option book puts dealers short gamma', effect: 'The next S&P session ran wider in the test, but most of that is already in what options charge.' },
};
/** Which markets each of this file's own rows was measured on, and how far past the forecast. */
const MEASURED_ON = { vixInversion: { on: ['idx', 'fx'] }, frontDear: { on: ['idx'] }, spxFall: { on: ['fx', 'idx'], pct: 7 }, nqWeek: { on: ['idx'] }, dispersion: { on: ['idx'] } };
/** One grade a reader can use, from our own second look at each test (js/evidenceAudit.js): strong, fair, or not counted. */
export const STRENGTH = { ROBUST: 'strong', PLAUSIBLE: 'fair' };
/** The next session to trade: the coming weekday, and from 22:00 UTC the one after (the same step the state engine takes). */
export function nextSession(now) { const d = new Date(now); if (d.getUTCHours() >= 22) d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() % 6 === 0) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
const sgn = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toFixed(d)}`;
/** edges = /api/regime-board edges (null = not read); stress = /api/stress-shadow, for the figures behind them. */
function stateRows({ edges, stress, session, evidence, audit, auditWord, at }) {
  const i = stress?.inputs ?? {}, c = stress?.conditions ?? {};
  return Object.entries(STATE_ROWS).map(([id, r]) => {
    const e = (edges ?? []).find(x => x.id === id) ?? null, g = gradeWords(evidence[id], audit[id] ?? null), own = stress?.conditions && /shock/.test(id) ? EDGE_RULES.find(x => x.id === id)?.when({ stress })?.active ?? null : null,   // the engine rebuilt itself during a stall and held 'input not loaded' (2 Jan 2027): its own rule on the daily stress record answers
      on = e && typeof e.active === 'boolean' ? e.active : own != null ? own : id === 'forecast-miss-month-end-fx' ? isMonthEndSession(session) : null;
    const value = on == null ? null : r.key === 'monthEnd' ? `next session ${dmy(session)}` : r.key === 'shockIdx' && fin(i.spx5) && fin(i.vixChg5) ? `S&P 500 ${sgn(i.spx5)}%, VIX ${sgn(i.vixChg5)} over 5 sessions` : r.key === 'shockFx' && fin(c.fxCount) ? `${c.fxCount} of 5 alarms on` : r.key === 'gexEs' ? (on ? 'estimated short' : 'estimated long') : String(e?.why ?? '').split(';')[0];
    return { key: r.key, evidence: id, label: r.label, short: r.short, value, on, effect: r.effect, onWhen: r.onWhen, counted: r.counted, ...(r.counted ? {} : { context: true }), markets: r.on, pct: r.pct ?? null, asOf: null, asOfTo: null, closes: r.key === 'monthEnd' ? 'the calendar' : at ? `read ${dmy(at)}` : '', mixedCloses: null,
      grade: r.counted ? g.word : 'context only: mostly already in the price of options', gradeOk: r.counted && g.ok, strength: r.counted && g.ok ? STRENGTH[auditWord[id]] ?? 'fair' : null, evidenceIds: [id] };
  });
}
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
 * The core store. in: { bundle: /api/drill-series ({ dates, series, carried }), evidence: { id: { verdict } }, audit: { id: status }, auditWord: { id: 'ROBUST' | 'PLAUSIBLE' | ... },
 * edges: /api/regime-board edges or null, edgesAt, stress: /api/stress-shadow or null }.
 */
export function coreStore({ bundle = null, evidence = {}, audit = {}, auditWord = {}, edges = null, edgesAt = null, stress = null } = {}, now = Date.now()) {
  const session = nextSession(now);
  const S = bundle?.series ?? null, dates = bundle?.dates ?? [];
  const pressure = S ? rangePressure(Object.fromEntries(SERIES.map(k => [k, S[k]]))) : null;
  const last = Object.fromEntries(SERIES.map(k => [k, lastDate(S?.[k], dates)]));
  const qItems = {}, day = 864e5, age = d => (d ? Math.floor((now - Date.parse(`${d}T00:00:00Z`)) / day) : null);
  const own = (pressure?.rows ?? []).map(r => {
    const R = ROWS[r.key], ds = R.keys.map(k => last[k]).filter(Boolean).sort(), from = ds[0] ?? null, to = ds.at(-1) ?? null, mixed = ds.length > 1 && from !== to;
    const ids = R.evidence, grades = ids.map(id => ({ id, ...gradeWords(evidence[id], audit[id] ?? null) }));
    const worst = grades.find(g => !g.ok) ?? grades[0];
    qItems[r.key] = Q.item([
      Q.rule('measured', r.on != null || !!r.context, 'warn', `${R.keys.filter(k => !last[k]).join(', ') || 'a series'} missing`),
      Q.rule('same-close', !mixed, 'warn', `${R.keys.map(k => `${k} ${last[k]}`).join(', ')}`),
      from ? Q.rule('schedule', age(from) <= STALE_DAYS, 'warn', `the last close is ${from}`) : null]);
    return { ...r, short: R.short, counted: !r.context, asOf: from, asOfTo: to, closes: closesWords(from, to),
      mixedCloses: mixed ? `${R.keys.map(k => `${k.toUpperCase()} ${dmy(last[k])}`).join(', ')}: one feed is a close behind the other` : null,
      grade: worst.word, gradeOk: worst.ok, strength: !r.context && worst.ok ? (ids.every(id => auditWord[id] === 'ROBUST') ? 'strong' : 'fair') : null, markets: MEASURED_ON[r.key]?.on ?? [], pct: MEASURED_ON[r.key]?.pct ?? null, evidenceIds: ids };
  });
  const more = pressure ? stateRows({ edges, stress, session, evidence, audit, auditWord, at: edgesAt }) : [];
  for (const r of more) if (r.counted) qItems[r.key] = Q.item([Q.rule('measured', r.on != null, 'warn', 'the market-state engine did not answer')]);
  // counted first, the ones that are on at the top of each half
  const rows = [...own, ...more].sort((a, b) => (b.counted ? 2 : 0) + (b.on ? 1 : 0) - (a.counted ? 2 : 0) - (a.on ? 1 : 0)), unread = rows.filter(r => r.counted && r.on == null).length;
  const counted = rows.filter(r => r.counted && r.on != null), ds = counted.flatMap(r => [r.asOf, r.asOfTo]).filter(Boolean).sort();
  const from = ds[0] ?? null, to = ds.at(-1) ?? null, nAll = counted.length, onRows = counted.filter(r => r.on === true), nOn = onRows.length, stale = !to || age(from) > STALE_DAYS;
  const line = pressure?.n ? `Bigger-day signals: ${nOn} of ${nAll} on (${closesWords(from, to)})` : 'Bigger-day signals: not measurable (no closes held)';
  // what it means for each kind of market: the conditions that are on for it, and the widest measured effect among them (never added up: several rest on the same fall in shares)
  const forMkts = Object.fromEntries([['fx', 'Currencies'], ['idx', 'Share indices']].map(([k, name]) => { const xs = onRows.filter(r => r.markets.includes(k)), pct = Math.max(0, ...xs.map(r => r.pct ?? 0)); const un = rows.filter(r => r.counted && r.on == null && r.markets.includes(k)).length; return [k, { name, on: xs.map(r => r.short), pct: pct || null, ...(un ? { unread: un } : {}) }]; }));
  const calm = pressure?.calmFront ? ' Against that, very short-term fear is low, which has gone with narrower index days.' : '';
  const words = !pressure?.n ? 'Not measurable today.'
    : nOn ? `On: ${onRows.map(r => r.short).join('; ')}. Each has gone with bigger-than-usual ranges, never with a direction.${calm}${unread ? ` ${unread} could not be read.` : ''}`
      : `None of our extra signs of a bigger day is on.${pressure.calmFront ? ' Very short-term fear is low, which has gone with narrower index days.' : ''} That does not promise a quiet day: a very big day is often followed by another, and the day's range forecast already allows for that.${unread ? ` ${unread} could not be read.` : ''}`;
  const asOf = to ? `${to}T21:00:00.000Z` : null;   // the US cash close these daily series are struck at or before
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: !!pressure?.n, version: VERSION, builtAt: new Date(now).toISOString(), asOf: asOf && Date.parse(asOf) > now ? new Date(now).toISOString() : asOf,
    stale, staleWhy: stale ? (to ? `the oldest close behind the count is ${from}` : 'no market bundle is held') : null,
    sources: [{ id: '/api/drill-series', label: 'The market bundle: daily closes of the VIX family, the S&P 500, the Nasdaq and the Cboe dispersion index', asOf, ageH: to ? Math.max(0, Math.round((now - Date.parse(asOf)) / 36e5)) : null }],
    data: { line, words, n: pressure ? nAll : 0, on: nOn, unread, session, forMarkets: forMkts, calmFront: !!pressure?.calmFront, from, to, rows, pressure, sentence: pressureWords(pressure) },
    notes: ['Size only, never direction. A count of zero is not a forecast of a quiet day.',
      'data.pressure is js/rangePressure.js rangePressure() on the bundle, unchanged: the same object atlas.html and its newsletter computed for themselves until 2026-12-23.',
      'Do not add these on top of the chosen range line (persistence and implied vol): on the US indices that line already carries most of what they measure (Evidence Book one-range-forecast, NULL).',
      'Context rows (Nasdaq down-week, dispersion, dealer gamma) are shown and never counted.', 'n and on count every tested condition on the site once (2027-01-02). data.pressure and data.sentence are the older three-rule object, kept for atlas.html.'] });
}
