// js/core/eventCalendar.js: CORE BRAIN, layer 1. Dataset: THIS WEEK'S ECONOMIC CALENDAR (every scheduled release: country, event, impact, time,
// forecast, previous, actual), with the next high-impact events in front.
//
// WHY THIS FILE EXISTS (2026-12-04, kanban "Fiscal and news dataset", split: the calendar is the one real duplicate, fiscal and news each have one
// owner). About twenty readers take the week from js/econCalendar.js fetchWeekEvents (one ForexFactory pull, one 30-minute cache, Finnhub fallback),
// while server.js _refreshCalFeed pulls the same ForexFactory file a second time on its own clock with its own parser (js/calendarFeed.js
// parseForexFactory). This dataset is the week as the twenty readers see it, one shape, with the quant check in front, and its compare is the two
// pulls side by side, so they can be folded into one when they agree. Values copied unchanged.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in); server.js hands in the fetchWeekEvents
// result. Tested in js/core/eventCalendar.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'event-calendar', VERSION = 'core-ec-1';
export const IMPACTS = new Set(['high', 'medium', 'low', 'holiday', 'non-economic', '']);
export const STALE_H = 8 * 24;   // ForexFactory lists the current week: a newest event over 8 days old means the week never rolled

export const QUALITY = [
  { id: 'feed', what: 'the calendar pull answered (a quiet week is not a failure)', warn: 'it failed and cached rows are served', fail: 'it failed with nothing cached' },
  { id: 'week', what: 'the rows cover the current week', warn: 'the newest row is over 8 days old (the week did not roll)' },
  { id: 'rows', what: 'every row has a time and a known impact', warn: 'some do not' },
  { id: 'unique', what: 'no row repeated (same event, same time)', warn: 'repeats (the feed ships exact duplicates; readers dedupe themselves)' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);

export function qualityOf(res, now = Date.now()) {
  const ev = Array.isArray(res?.events) ? res.events : [];
  const bad = ev.filter(e => !fin(e?.ms) || !IMPACTS.has(String(e?.impact ?? ''))).length;
  const keys = ev.map(e => `${e?.event}|${e?.ms}|${e?.country}`), dup = keys.length - new Set(keys).size;
  const newest = ev.filter(e => fin(e?.ms)).map(e => e.ms).sort((a, b) => a - b).at(-1);
  return Q.item([
    res?.ok ? Q.res('feed', 'pass') : Q.res('feed', ev.length ? 'warn' : 'fail', `calendar pull failed: ${res?.error ?? 'no detail'}${ev.length ? ' (cached rows served)' : ''}`),
    newest != null ? Q.rule('week', now - newest <= STALE_H * 36e5, 'warn', `newest row ${new Date(newest).toISOString().slice(0, 10)}`) : null,
    ev.length ? Q.rule('rows', bad === 0, 'warn', `${bad} of ${ev.length} rows without a time or with an unknown impact`) : null,
    ev.length ? Q.rule('unique', dup === 0, 'warn', `${dup} repeated rows`) : null,
  ]);
}

/** The core store from the fetchWeekEvents result ({ ok, source, error, events }). */
export function coreStore(res, now = Date.now()) {
  const ev = (Array.isArray(res?.events) ? res.events : []).map(e => ({ country: e.country, event: e.event, impact: e.impact, time: e.time, ms: e.ms,
    estimate: e.estimate ?? null, prev: e.prev ?? null, actual: e.actual ?? null }));
  const qi = qualityOf(res, now);
  const byImpact = {}; for (const e of ev) byImpact[e.impact || 'none'] = (byImpact[e.impact || 'none'] ?? 0) + 1;
  const nextHigh = ev.filter(e => e.impact === 'high' && fin(e.ms) && e.ms >= now).slice(0, 10);
  const released = ev.filter(e => fin(e.ms) && e.ms <= now).length;
  const ms = ev.filter(e => fin(e.ms)).map(e => e.ms);
  const newest = ms.length ? Math.max(...ms) : null, ageH = newest != null ? Math.round((now - newest) / 36e5) : null;
  const stale = !ev.length || (ageH != null && ageH > STALE_H);
  return envelope(DATASET, { quality: Q.summarise({ week: qi }, { now }), ok: ev.length > 0 || !!res?.ok, version: VERSION, builtAt: new Date(now).toISOString(),
    asOf: ms.length ? new Date(Math.min(...ms)).toISOString() : null, stale,
    staleWhy: stale ? (!ev.length ? (res?.ok ? 'a quiet week: no rows' : `no rows (${res?.error ?? 'pull failed'})`) : 'the newest row is over 8 days old') : null,
    sources: [{ id: 'fetchWeekEvents', label: `js/econCalendar.js fetchWeekEvents (${res?.source ?? 'none'}; ForexFactory this week; Nasdaq rated with ForexFactory impacts, then Finnhub, as fallbacks; 30-minute cache shared by every reader)`, ok: !!res?.ok, error: res?.error ?? null }],
    data: { source: res?.source ?? null, n: ev.length, released, byImpact, nextHigh, events: ev },
    notes: ['Rows copied unchanged from fetchWeekEvents (the shape every reader receives). The second ForexFactory pull (server.js _refreshCalFeed) is the compare.'] });
}

/**
 * Compare against /api/calendar-feed (the second ForexFactory pull, its own parser and clock): the scheduled-row count (its health line) and the
 * upcoming high-impact events (its `ahead`, rank 3 = high, next 7 days, deduped by event and time). Counts and sets that differ are a real gap.
 */
export function compare(core, feed, now = Date.now()) {
  const rows = [], ev = core?.data?.events ?? [];
  const m = String(feed?.health?.detail ?? '').match(/(\d+) scheduled this week/);
  if (m) rows.push({ ccy: 'all', measure: 'scheduled rows this week', way: 'calendar-feed', core: ev.length, other: +m[1], diff: ev.length - +m[1], verdict: ev.length === +m[1] ? 'agree' : 'differ' });
  if (Array.isArray(feed?.ahead)) {
    const end = now + 7 * 864e5, mine = new Set(), theirs = new Set();
    for (const e of ev) if (e.impact === 'high' && fin(e.ms) && e.ms >= now - 36e5 && e.ms <= end) mine.add(`${e.event}|${e.ms}`);
    for (const d of feed.ahead) for (const e of d?.events ?? []) theirs.add(`${e.event}|${e.ms}`);
    const onlyMine = [...mine].filter(k => !theirs.has(k)), onlyTheirs = [...theirs].filter(k => !mine.has(k));
    rows.push({ ccy: 'all', measure: 'upcoming high-impact events (7 days)', way: 'calendar-feed', core: mine.size, other: theirs.size, diff: mine.size - theirs.size,
      verdict: !onlyMine.length && !onlyTheirs.length ? 'agree' : 'differ', ...(onlyMine.length || onlyTheirs.length ? { note: `core only: ${onlyMine.slice(0, 3).join('; ') || 'none'}; feed only: ${onlyTheirs.slice(0, 3).join('; ') || 'none'}` } : {}) });
  }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), rows, byWay: { 'calendar-feed': { agree, differ, missing: rows.length - agree - differ } },
    ways: { 'calendar-feed': '/api/calendar-feed (server.js _refreshCalFeed: a second ForexFactory pull, js/calendarFeed.js parser)' }, summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}

/**
 * THE PRINT FROM THE LIVE RELEASE TRACKER (2026-12-10). The ForexFactory week file carries no actuals at all (checked 10 Dec 2026: every row
 * of the week, the RBA on Monday included, had actual null), so the twenty readers of fetchWeekEvents saw a release as never printed: the
 * evening brief and the FOMC special of 9 Dec read the Fed without its 4.25%. The tracker (/api/release-reactions, KV release_reaction_log_v1)
 * holds each tracked high-impact print within minutes, under the same country code, event name and minute. A row with no actual takes the
 * tracker's (and its consensus where the row has none), marked actualFrom 'release tracker'; a row that has one is never changed.
 * Pure, and never mutates its input (fetchWeekEvents hands every caller the same cached copy). live: [{ country, event, ms, surprise: { actual, estimate } }].
 */
export function withTrackerActuals(res, live, maxGapMs = 2 * 60e3) {
  const ev = Array.isArray(res?.events) ? res.events : null; if (!ev || !Array.isArray(live) || !live.length) return res;
  const key = (c, e) => `${String(c ?? '').toUpperCase()}|${String(e ?? '').toLowerCase().trim()}`, by = new Map();
  for (const r of live) {
    const a = r?.surprise?.actual; if (!fin(r?.ms) || a == null || String(a).trim() === '') continue;
    const k = key(r.country, r.event); (by.get(k) ?? by.set(k, []).get(k)).push(r);
  }
  if (!by.size) return res;
  let n = 0;
  const events = ev.map(e => {
    if (e?.actual != null && String(e.actual).trim() !== '') return e;
    const hit = (by.get(key(e?.country, e?.event)) ?? []).find(r => fin(e?.ms) && Math.abs(r.ms - e.ms) <= maxGapMs); if (!hit) return e;
    n++; const est = hit.surprise.estimate;
    return { ...e, actual: String(hit.surprise.actual), ...(e.estimate == null && est != null && est !== '' ? { estimate: String(est) } : {}), actualFrom: 'release tracker' };
  });
  return n ? { ...res, events, trackerActuals: n } : res;
}
