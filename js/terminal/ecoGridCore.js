// js/terminal/ecoGridCore.js: the PURE core of the economic calendar grid (Bloomberg ECO style) on the Calendar tab. No DOM, no fetch, no clock.
// The server route /api/eco-grid passes in the week's calendar (ForexFactory, js/econCalendar.js), the rated rows ahead of it (Nasdaq, /api/calendar-ahead),
// the surprise store (econ_surprise_v1: every printed release with its actual) and the live surprise reader's log (/api/release-surprises); the view
// (ecoGridView.js) filters and draws the rows. Tested in js/terminal/ecoGridCore.test.mjs.
//
// THE RULES
//   One row per release (country, name, minute: js/surpriseReader.js releaseKey). The week's calendar is the base; the store adds the released rows of
//   the days before the week began and fills an actual the calendar does not carry; the ahead rows add what lies past the calendar's last event.
//   surprise = actual - consensus in the release's own units; z = that over the spread of the release's own past surprises (js/surpriseReader.js
//   surprise(): at least 6 past prints, or no z). A row the reader HOLDS BACK is shown with its numbers but not scored: the reader's log marked it
//   `rejected` or its surprise `heldBack` (a value from a different release on the feed), or surprise() itself holds it back here (a surprise several
//   times any in the release's last prints). Speeches, minutes and statements carry no number, so no surprise.
//   Revision = the previous print as first reported against what this release says it now is (the store's `revision`, US releases rebuilt from FRED vintages).
import { releaseKey, surprise, historyFor, parseValue, NO_NUMBER, CCY_OF } from '../surpriseReader.js';

export const IMPACTS = ['high', 'medium', 'low'];
const lc = s => String(s ?? '').trim().toLowerCase();
const normImpact = s => { const x = lc(s); return x.startsWith('high') ? 'high' : x.startsWith('med') ? 'medium' : x.startsWith('low') ? 'low' : x.includes('holiday') ? 'holiday' : x || null; };
const hasVal = v => v != null && String(v).trim() !== '';
const val = v => (hasVal(v) ? String(v).trim() : null);
const sKey = (country, event) => `${String(country ?? '').toUpperCase()}|${lc(event)}`;

/** Index the store by country|event so each row's history is a short scan. */
export function indexStore(store = []) {
  const by = new Map();
  for (const x of store ?? []) { if (!x || x.ms == null) continue; const k = sKey(x.country, x.event); let a = by.get(k); if (!a) by.set(k, a = []); a.push(x); }
  return by;
}

function fromEvent(e, source) {
  const ms = Number(e.ms ?? Date.parse(String(e.time ?? '').replace(' ', 'T') + 'Z'));
  return { key: releaseKey({ ...e, ms }), ms, country: String(e.country ?? '').toUpperCase(), event: String(e.event ?? '').trim(), impact: normImpact(e.impact),
    estimate: val(e.estimate ?? e.forecast), prev: val(e.prev ?? e.previous), actual: val(e.actual), revision: e.revision ?? null, source: e.source ?? source, ...(e.ratedAs ? { ratedAs: e.ratedAs } : {}), ...(e.timeTentative ? { timeTentative: true } : {}) };
}

/**
 * The grid rows for [from, to] (ms), sorted by time. Inputs (all optional): week (ForexFactory rows), ahead (Nasdaq rated rows), store (surprise store
 * rows), log (live surprise reader log). `now` decides released / upcoming.
 */
export function buildEcoRows({ week = [], ahead = [], store = [], log = [], from, to, now } = {}) {
  const inWin = ms => Number.isFinite(ms) && ms >= from && ms <= to;
  const rows = new Map();
  for (const e of week ?? []) { const r = fromEvent(e, 'forexfactory'); if (inWin(r.ms) && r.impact !== 'holiday') rows.set(r.key, r); }
  const lastWeek = Math.max(0, ...[...rows.values()].map(r => r.ms));
  for (const e of ahead ?? []) { const r = fromEvent(e, 'nasdaq'); if (inWin(r.ms) && r.ms > lastWeek && !rows.has(r.key) && r.impact !== 'holiday') rows.set(r.key, r); }
  // the store: fills actuals and revisions, and adds the printed rows of days the week's feed does not cover
  for (const x of store ?? []) {
    const r = fromEvent(x, 'store'); if (!inWin(r.ms)) continue;
    const have = rows.get(r.key);
    if (have) { if (!have.actual && r.actual) { have.actual = r.actual; have.actualFrom = 'store'; } if (!have.revision && r.revision) have.revision = r.revision; if (!have.prev && r.prev) have.prev = r.prev; }
    else if (r.impact !== 'holiday') rows.set(r.key, r);
  }
  // the reader's log: what it held back, and an actual it found that neither the calendar nor the store carries yet
  const logBy = new Map((log ?? []).filter(Boolean).map(l => [l.key ?? releaseKey(l), l]));
  const idx = indexStore(store);
  const out = [];
  for (const r of rows.values()) {
    const l = logBy.get(r.key);
    if (l && !r.actual && hasVal(l.actual)) { r.actual = String(l.actual); r.actualFrom = 'reader'; }
    if (!r.impact && l) r.impact = 'high';   // the reader only watches high-impact releases
    const numberless = NO_NUMBER.test(r.event);
    const released = r.ms <= now;
    let s = null;
    if (!numberless && r.actual) s = surprise({ actual: r.actual, estimate: r.estimate, history: historyFor(idx.get(sKey(r.country, r.event)) ?? [], r, { before: r.ms }) });
    const heldBy = l?.rejected ? 'reader' : l?.surprise?.heldBack ? 'reader' : s?.heldBack ? 'grid' : null;
    const held = !!heldBy;
    const why = held ? (l?.surprise?.why ?? s?.why ?? 'held back by the surprise reader') : null;
    const ok = !!s?.ok && !held;
    out.push({
      key: r.key, ms: r.ms, at: new Date(r.ms).toISOString(), country: r.country, ccy: CCY_OF[r.country] ?? (r.country === 'ALL' ? null : r.country), event: r.event,
      impact: r.impact ?? null, estimate: r.estimate, actual: r.actual, prev: r.prev,
      revision: r.revision?.was != null && r.revision?.now != null ? { was: String(r.revision.was), now: String(r.revision.now), delta: r.revision.delta ?? null } : null,
      status: r.actual ? 'released' : released ? (numberless ? 'past' : 'awaiting') : 'upcoming',
      numberless, surprise: ok ? s.diff : null, surpriseText: ok ? s.diffText : held ? (s?.diffText ?? l?.surprise?.diffText ?? null) : null, unit: s?.unit ?? null,
      z: ok ? s.z : null, zN: ok ? s.n : null, size: ok ? s.size : null, noZ: ok && s.z == null ? (s.n < 6 ? `only ${s.n} past prints with a consensus (6 needed)` : 'no spread') : null,
      held, heldBy, heldWhy: why, noSurprise: !numberless && r.actual && !s?.ok && !held ? (s?.why ?? null) : null,
      ...(r.ratedAs ? { ratedAs: r.ratedAs } : {}), ...(r.timeTentative ? { timeTentative: true } : {}), source: r.source, actualFrom: r.actualFrom ?? (r.actual ? r.source : null),
    });
  }
  return out.sort((a, b) => a.ms - b.ms || IMPACTS.indexOf(a.impact) - IMPACTS.indexOf(b.impact) || a.country.localeCompare(b.country));
}

/** The default window: from London midnight `back` days ago to `ahead` days ahead (the week ± a few days). */
export function ecoWindow(now, { back = 4, ahead = 8 } = {}) {
  const d = new Date(now), mid = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return { from: mid - back * 864e5, to: mid + (ahead + 1) * 864e5 - 1 };
}

/** The /api/eco-grid payload. */
export function buildEcoGrid(inputs = {}, { now, back = 4, ahead = 8, asOf = {} } = {}) {
  const { from, to } = ecoWindow(now, { back, ahead });
  const rows = buildEcoRows({ ...inputs, from, to, now });
  const countries = [...new Set(rows.map(r => r.country))].sort();
  return {
    ok: rows.length > 0, at: new Date(now).toISOString(), from: new Date(from).toISOString(), to: new Date(to).toISOString(), rows, countries,
    counts: { released: rows.filter(r => r.status === 'released').length, upcoming: rows.filter(r => r.status === 'upcoming').length, held: rows.filter(r => r.held).length, scored: rows.filter(r => r.z != null).length },
    sources: asOf,
    note: 'surprise = actual - consensus in the release\'s own units; z = that over the spread of the release\'s own past surprises (6 prints or more). Rows the surprise reader holds back (a value from a different release on the feed) are shown but not scored. Description, not a forecast.',
  };
}

// ── the view's pure half: filters ──
/** Measured, over ten past releases or more, to move its currency at least twice as far as the same half hour on an ordinary day (ADP: rated medium, 2.1 times). */
export const bigHome = r => { const h = r?.home, m = h?.all?.m30?.[0]; return h?.all?.n >= 10 && m > 0 && h.ord30 > 0 && m >= 2 * h.ord30; };
/** Rows passing the filters { countries: Set|null, impacts: Set|null, status: 'all'|'released'|'upcoming' }. 'released' includes past rows still awaiting their actual. */
export function filterEco(rows = [], { countries = null, impacts = null, status = 'all' } = {}) {
  return (rows ?? []).filter(r => (!countries?.size || countries.has(r.country)) && (!impacts?.size || impacts.has(r.impact ?? 'low') || (impacts.has('high') && bigHome(r)))
    && (status === 'all' || (status === 'upcoming' ? r.status === 'upcoming' : r.status !== 'upcoming')));
}
/** Parsed number of a calendar value, for sorting and tests. */
export const numOf = v => parseValue(v)?.v ?? null;
