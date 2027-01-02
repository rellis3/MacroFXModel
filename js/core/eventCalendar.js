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
import { nameWords, NO_NUMBER, plausibleActual } from '../surpriseReader.js';
import { nextExpected } from '../releaseCadence.js';
import { capImpact } from './publishedDates.js';

export const DATASET = 'event-calendar', VERSION = 'core-ec-2';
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

/** The core store from the fetchWeekEvents result ({ ok, source, error, events }); more = the inputs of data.rows (buildRows): none = the week alone. */
export function coreStore(res, now = Date.now(), more = null) {   // more.impactOf(rows): data.impact (js/releaseImpact.js), one entry per desk market
  const rows = buildRows({ ...(more ?? { eco: res?.events ?? [] }), week: res?.events ?? [] }, now), byKey = new Map(rows.map(r => [r.key, r]));
  // the week's own rows, unchanged in number and order; a value the merged row holds and the week file does not is filled in, never overwritten
  const ev = (Array.isArray(res?.events) ? res.events : []).map(e => { const m = byKey.get(`${String(e.country ?? '').toUpperCase()}|${lc(e.event)}|${Math.round(Number(e.ms) / 60_000)}`); return { country: e.country, event: e.event, impact: e.impact, time: e.time, ms: e.ms,
    estimate: e.estimate ?? m?.estimate ?? null, prev: e.prev ?? m?.prev ?? null, actual: e.actual ?? m?.actual ?? null }; });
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
    sources: [{ id: 'fetchWeekEvents', label: `js/econCalendar.js fetchWeekEvents (${res?.source ?? 'none'}; ForexFactory this week; Nasdaq rated with ForexFactory impacts, then Finnhub, as fallbacks; 30-minute cache shared by every reader)`, ok: !!res?.ok, error: res?.error ?? null },
      ...(more?.officialSources ?? []).map(s => ({ id: s.id, label: s.label, ok: s.rows > 0 && !s.error, error: s.error, asOf: s.at ? new Date(s.at).toISOString() : null }))],
    data: { source: res?.source ?? null, n: ev.length, released, byImpact, nextHigh, events: ev, rows, next: nextOf(rows, now), coverage: coverageOf(rows, now), impact: more?.impactOf?.(rows) ?? {}, releaseImpact: more?.releaseImpactOf?.(rows) ?? {}, homeMoves: more?.homeMovesOf?.(rows) ?? { window: null, series: {}, rows: {} } },
    notes: ['rows: the one calendar every screen shows (a week back, five weeks ahead; confirmed or expected; z = the core point-in-time surprise z, + = stronger economy). events: this week only, for the readers that need the week.', 'The second ForexFactory pull (server.js _refreshCalFeed) is the compare.'] });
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

// ══ THE ONE CALENDAR (2026-12-23): data.rows ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
// The Calendar tab's list read /api/events, where 0 of 51 rows carried an actual, while the grid beside it (/api/eco-grid) had them. data.rows is now the one
// list every screen shows: about a week back to five weeks ahead, each release once, with its actual, consensus, previous, revision, surprise and the core's
// own surprise z (js/core/surpriseZ.js zPit), its source, its London time and whether the date is CONFIRMED (a published list, a bank's own schedule, the
// Treasury) or EXPECTED (worked out from the release's own past dates, js/releaseCadence.js, with a margin in days).
// data.events keeps exactly the rows it had (this week's file): the swing book, the catalysts and the recorder read it as the week and nothing about their
// membership changes; its rows now carry the same values as data.rows.

export const COUNTRIES = ['US', 'EU', 'GB', 'JP', 'CA', 'AU', 'NZ', 'CH'];
export const CCY = { US: 'USD', EU: 'EUR', GB: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', CN: 'CNY' };
export const BACK_DAYS = 7, AHEAD_DAYS = 35;
export const SOURCE_LABEL = { forexfactory: 'ForexFactory week file', nasdaq: 'Nasdaq forward list, rated as ForexFactory rates the same release', store: 'the desk\'s store of printed releases',
  'cb-calendar': 'the central bank\'s own meeting schedule', official: 'the statistics office\'s own release schedule', cadence: 'worked out from the release\'s own past dates', treasury: 'US TreasuryDirect', fiscal: 'the government\'s fiscal calendar', 'ism-rule': 'the institute\'s own rule (first and third business day of the month)', 'claims-rule': 'the Department of Labor\'s weekly rule (Thursday 08:30 New York)' };
const KIND_CB = /^(federal funds rate|main refinancing rate|official bank rate|boj policy rate|overnight rate|cash rate|official cash rate|snb policy rate)$/i;
const lc = s => String(s ?? '').trim().toLowerCase();
const WHEN = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** "Wed 23 Dec 13:30" in London. */
export const londonStamp = ms => { const p = Object.fromEntries(WHEN.formatToParts(ms).map(x => [x.type, x.value])); return p.weekday + ' ' + p.day + ' ' + p.month + ' ' + p.hour + ':' + p.minute; };

// ties at one minute: the higher tier first, then the country whose data moves the most markets on the desk (the dollar is in most of them), then the
// release that has moved them most (2026-12-23: the next-release tile named Canadian GDP over US core PCE, both due at 13:30)
const WEIGHT = { US: 8, EU: 6, GB: 5, JP: 4, CA: 3, AU: 3, CH: 2, NZ: 2, CN: 2 };
const HEAD = [/non-?farm employment|unemployment rate/i, /\bcpi\b/i, /\bpce\b/i, /gdp/i, /ism|retail sales|earnings/i];
export const tierOf = r => (r.impact === 'high' || r.kind === 'decision' ? 1 : r.impact === 'medium' ? 2 : 3);
export const rankOf = r => tierOf(r) * 1000 - (WEIGHT[r.country] ?? 1) * 10 - (r.kind === 'decision' ? 9 : HEAD.length - ((HEAD.findIndex(re => re.test(r.event)) + 1) || HEAD.length + 1));
// The headline releases of each economy: inflation, growth and jobs. They are listed (and dated when no list carries them) whatever ForexFactory rates them, so the
// euro area, Switzerland, Japan and New Zealand are not blank when none of theirs is rated high that month. Their own rating is shown unchanged.
const HEADLINE = /\bcpi\b|\bgdp\b|employment change|unemployment rate|non-?farm|average (?:hourly )?earnings/i, NOT_HEADLINE = /french|spanish|italian|\badp\b|trimmed|median|common|wage|deflator|indicator|expectations|trade|tokyo|weekly|\bfinal\b|revised|second estimate|third estimate/i;
export const isHeadline = r => HEADLINE.test(r.event ?? '') && !NOT_HEADLINE.test(r.event ?? '');
/** The order every "next release" uses: time, then tier, then the markets on the desk. */
export const byImportance = (a, b) => a.ms - b.ms || rankOf(a) - rankOf(b) || String(a.event).localeCompare(String(b.event));

/** One release's word key: its country and the words of its name without period tags, so "CPI y/y" and "CPI YoY" are one release. */
const sameAs = r => r.country + '|' + [...new Set(nameWords(r.ratedAs ?? r.event))].sort().join(' ');

const PERIOD = n => (/y\/y|\byoy\b/i.test(n) ? 'y' : /m\/m|\bmom\b/i.test(n) ? 'm' : /q\/q|\bqoq\b/i.test(n) ? 'q' : null);
const wordKey = n => [...new Set(nameWords(n))].sort().join(' ');
const PRINTED_AS = { 'GB|average earnings index 3m/y': 'average earnings index +bonus' };   // the same series under Nasdaq's name
/** Days after which the last print is no longer "the previous one": a monthly release has printed again by then, or our store missed it. */
const prevLife = (country, event) => (/q\/q|\bgdp\b|employment cost/i.test(event) && !/m\/m/i.test(event) || (country === 'NZ' && !/m\/m/i.test(event)) ? 110 : 45);
/**
 * The latest printed value of a release, for the "previous" of its next date. The store holds one release under several names (Nasdaq's "National Core CPI" beside
 * ForexFactory's "National Core CPI y/y") and GDP under its stages (flash, second, final): the newest of them is the previous value, not the newest under this exact
 * name (euro-area GDP was printed as -3.8%, the figure of April 2020). A name that gives no period counts only when it is the one such row of its minute; an old value is left out.
 */
export function previousOf(event, country, history = [], now) {
  const name = lc(event), alt = PRINTED_AS[country + '|' + name], per = PERIOD(name), words = wordKey(event), life = prevLife(country, name) * 864e5;
  const rows = (history ?? []).filter(h => String(h?.country).toUpperCase() === country && fin(Number(h.ms)) && Number(h.ms) <= now && now - Number(h.ms) <= life && h.actual != null && String(h.actual).trim() !== '');
  const exact = rows.filter(h => lc(h.event) === name), loose = rows.filter(h => PERIOD(h.event) == null && wordKey(h.event) === words);
  const ok = h => lc(h.event) === name || lc(h.event) === alt || (wordKey(h.event) === words && (PERIOD(h.event) === per
    || (PERIOD(h.event) == null && loose.filter(x => Math.abs(x.ms - h.ms) <= 2 * 60_000).length === 1 && !(/\b(cpi|ppi)\b/.test(name) && exact.length && !plausibleActual({ prev: exact.at(-1).actual }, h.actual)))));
  const best = rows.filter(ok).reduce((a, h) => (!a || h.ms > a.ms || (h.ms === a.ms && lc(h.event) === name) ? h : a), null);
  return best ? String(best.actual).trim() : null;
}

/** The expected rows: each tier-1 or headline release of the eight whose next date no published row carries. history = the store's printed rows; have = published rows. */
export function expectedRows(history = [], have = [], { now, days = AHEAD_DAYS } = {}) {
  const by = new Map();
  for (const r of history ?? []) {
    if (!COUNTRIES.includes(String(r?.country).toUpperCase()) || !fin(Number(r.ms)) || NO_NUMBER.test(r.event) || KIND_CB.test(String(r.event).trim())) continue;
    const k = String(r.country).toUpperCase() + '|' + lc(r.event); (by.get(k) ?? by.set(k, []).get(k)).push(r);
  }
  const listed = new Map(); for (const r of have) { const k = sameAs(r); (listed.get(k) ?? listed.set(k, []).get(k)).push(r.ms); }
  const out = [], seen = new Set();
  for (const rows of by.values()) {
    if (rows.every(r => /^nasdaq/i.test(String(r.src ?? '')))) continue;   // a name only Nasdaq uses is a second copy; its dates still count for a release ForexFactory names too (Swiss CPI, 2026-12-23)
    const last = rows.reduce((a, b) => (Number(b.ms) > Number(a.ms) ? b : a)); if (lc(last.impact) !== 'high' && !(isHeadline(last) && lc(last.impact) !== 'low')) continue;
    const country = String(last.country).toUpperCase(), ms = rows.map(r => Number(r.ms)).filter(t => t <= now);
    for (const k of [1, 2]) {
      const p = nextExpected(ms, country, { k }); if (!p || p.ms <= now || p.ms > now + days * 864e5 || now - p.last > (p.cadence === 'monthly' ? 45 : 110) * 864e5) continue;
      const row = { country, event: String(last.event).trim(), impact: lc(last.impact), ms: p.ms, estimate: null, prev: null, actual: null, source: 'cadence', certainty: 'expected', marginDays: p.marginDays, cadence: p.cadence, pastDates: p.n }, key = sameAs(row);
      if ((listed.get(key) ?? []).some(t => Math.abs(t - p.ms) < (p.cadence === 'monthly' ? 14 : 40) * 864e5) || seen.has(key + '|' + k)) continue;   // published already
      if (k === 1) row.prev = previousOf(row.event, country, history, now);
      seen.add(key + '|' + k); out.push(row);
    }
  }
  return out;
}

/** A release's family: rows of one country and family within two days are the same release whatever each list calls it ("CPI" / "CPI Flash Estimate y/y"). */
export const familyOf = r => { const e = String(r.event ?? ''); return /tokyo/i.test(e) ? 'tokyo' : /french|german|spanish|italian|\bboj core\b/i.test(e) ? 'other|' + lc(e) : /(core|trimm|median|common).*(cpi|pce|ppi|retail)/i.test(e) ? 'core|' + (/pce/i.test(e) ? 'pce' : /ppi/i.test(e) ? 'ppi' : /retail/i.test(e) ? 'retail' : lc(e.match(/trimm|median|common/i)?.[0] ?? 'cpi'))
  : /\bcpi\b/i.test(e) ? 'cpi' : /unemployment (rate|claims)/i.test(e) ? lc(e.match(/unemployment (rate|claims)/i)[0]) : /non-?farm|employment change/i.test(e) && !/adp|weekly/i.test(e) ? 'jobs' : /\bgdp\b/i.test(e) && !/price|deflator|now/i.test(e) ? 'gdp|' + (/m\/m/i.test(e) ? 'm' : 'q') : sameAs(r).split('|')[1]; };
/** The offices' own dates that no list carries yet, with the rating and the last print the release already has in the store. */
export function officialRows(official = [], have = [], history = [], now = Date.now()) {
  const last = new Map(); for (const h of history ?? []) { const k = String(h.country).toUpperCase() + '|' + lc(h.event); if (fin(Number(h.ms)) && !(Number(last.get(k)?.ms) >= Number(h.ms))) last.set(k, h); }
  const used = new Set();
  return [...official].sort((a, b) => a.ms - b.ms).flatMap(o => {
    const fam = familyOf(o); if (have.some(r => r.country === o.country && r.kind === 'release' && Math.abs(r.ms - o.ms) < 48 * 36e5 && (familyOf(r) === fam || sameAs(r) === sameAs(o)))) return [];
    const k = o.country + '|' + lc(o.event), h = last.get(k), first = !used.has(k) && !have.some(r => r.country === o.country && lc(r.event) === lc(o.event) && r.ms < o.ms && !text(r.actual)); used.add(k);
    return [{ ...o, impact: capImpact(lc(h?.impact) || o.impact, o.maxImpact), estimate: null, actual: null, prev: first && !NO_NUMBER.test(o.event) ? previousOf(o.event, o.country, history, now) : null }];
  });
}

const RANK = { high: 3, medium: 2, low: 1 };
/** Rows of a forward list that the statistics office says are a bigger release than the list rated them: euro-area CPI on 6 Jan 2027 is the flash estimate, which Nasdaq
 *  calls "CPI" and the rating read as the final one (low, so hidden). The office's name and rating are taken; the list's consensus and previous stay. -> [[row, name, impact]] */
export function officialUpgrades(official = [], have = [], history = []) {
  const out = [];
  for (const o of official) {
    const h = (history ?? []).filter(x => String(x.country).toUpperCase() === o.country && lc(x.event) === lc(o.event)).reduce((a, x) => (!a || x.ms > a.ms ? x : a), null), impact = lc(h?.impact) || o.impact;
    const r = have.find(x => x.source === 'nasdaq' && x.country === o.country && x.kind === 'release' && Math.abs(x.ms - o.ms) < 12 * 36e5 && familyOf(x) === familyOf(o) && (RANK[lc(x.impact)] ?? 0) < (RANK[impact] ?? 0));
    if (r && /flash|prelim|advance/i.test(o.event)) out.push([r, o.event, impact]);
  }
  return out;
}

/** Nasdaq's forward list had US CPI on both 12 and 13 Jan 2027; the government's schedule says the 13th. A forward row not yet printed, up to three days from the office's own
 *  date for the same release and with no office date of its own, takes the office's date. -> [[row, the office's ms]] */
export function officialMoves(official = [], have = [], now = Date.now()) {
  return have.flatMap(r => {
    if (r.source !== 'nasdaq' || r.kind !== 'release' || r.actual || !(r.ms > now)) return [];
    const fam = familyOf(r), own = official.filter(o => o.country === r.country && familyOf(o) === fam).map(o => ({ ms: o.ms, gap: Math.abs(o.ms - r.ms) })).sort((x, y) => x.gap - y.gap)[0];
    return own && own.gap > 12 * 36e5 && own.gap <= 72 * 36e5 ? [[r, own.ms]] : [];
  });
}

const KEEP = new Set(['estimate', 'actual', 'prev', 'impact', 'ccy']);
const text = v => (v == null || String(v).trim() === '' ? null : String(v).trim());
/** One row of data.rows from any source's row. */
export function calRow(r, now) {
  const country = String(r.country ?? '').toUpperCase(), kind = r.kind ?? (KIND_CB.test(String(r.event).trim()) ? 'decision' : /holiday/i.test(r.impact ?? '') ? 'holiday' : 'release'), ms = Number(r.ms);
  const o = { key: r.key ?? country + '|' + lc(r.event) + '|' + Math.round(ms / 60_000), ms, at: new Date(ms).toISOString(), london: londonStamp(ms), country, ccy: r.ccy ?? CCY[country] ?? null, event: String(r.event ?? '').trim(), kind, impact: r.impact ?? null,
    estimate: text(r.estimate), actual: text(r.actual), prev: text(r.prev), revision: r.revision ?? null,
    status: r.status ?? (text(r.actual) ? 'released' : ms <= now ? 'past' : 'upcoming'), numberless: !!r.numberless || NO_NUMBER.test(String(r.event ?? '')),
    surprise: r.surprise ?? null, surpriseText: r.surpriseText ?? null, unit: r.unit ?? null, z: fin(r.z) ? r.z : null, zN: r.zN ?? null, size: r.size ?? null, noZ: r.noZ ?? null, noSurprise: r.noSurprise ?? null,
    held: !!r.held, heldWhy: r.heldWhy ?? null, source: r.source ?? 'forexfactory', sourceLabel: r.sourceName ?? SOURCE_LABEL[r.source ?? 'forexfactory'] ?? r.source, actualFrom: r.actualFrom ?? null,
    certainty: r.certainty ?? 'confirmed', marginDays: r.marginDays ?? null, timeTentative: !!r.timeTentative, note: r.note ?? null };
  if (r.ratedAs) o.ratedAs = r.ratedAs;
  o.time = o.at.replace('T', ' ').slice(0, 19);   // the shape the /api/events readers know
  o.tier = tierOf(o); if (isHeadline(o)) o.headline = true;
  if (o.certainty === 'expected' && o.source === 'ism-rule') o.note = 'Expected about this day (give or take a day), by the institute\'s own rule. Its dated list is not public.';
  else if (o.certainty === 'expected' && r.why) o.note = r.why + ' Give or take ' + o.marginDays + ' day' + (o.marginDays === 1 ? '' : 's') + '.';
  else if (o.certainty === 'expected') o.note = 'Expected about this day (give or take ' + o.marginDays + ' day' + (o.marginDays === 1 ? '' : 's') + '): no published list carries it yet, so the date comes from its last ' + r.pastDates + ' releases.';
  else if (o.timeTentative) o.note = o.kind === 'decision' ? 'The day is confirmed; the bank gives no fixed time.' : (o.note ? o.note + '. ' : '') + 'The day is confirmed; the time is not on the list yet.';
  for (const k of Object.keys(o)) if ((o[k] === null || o[k] === false) && !KEEP.has(k)) delete o[k];   // 250 rows: an empty field is left out
  return o;
}

/**
 * data.rows. eco = the merged release rows (js/terminal/ecoGridCore.js buildEcoRows: the week, the forward lists, the store's prints, the held-back marks, z on
 * the core's scale); week = the week's rows (for its holidays); meetings = every bank decision ahead; auctions / fiscal = supply and budget dates.
 */
export function buildRows({ eco = [], week = [], meetings = [], history = [], auctions = [], fiscal = [], official = [], documents = [], rules = [] } = {}, now) {
  const from = now - BACK_DAYS * 864e5, to = now + AHEAD_DAYS * 864e5, out = new Map();
  const put = r => { const c = calRow(r, now); if (!(c.ms >= from) || !c.event || out.has(c.key)) return; out.set(c.key, c); };
  for (const r of eco) if (Number(r.ms) <= to) put(r);
  for (const r of week) if (/holiday/i.test(r.impact ?? '')) put(r);
  const near = (c, name, ms) => [...out.values()].some(r => r.country === c && lc(r.event) === lc(name) && Math.abs(r.ms - ms) < 18 * 36e5) || [...out.values()].some(r => r.country === c && r.kind === 'release' && /interest rate|rate decision/i.test(r.event) && Math.abs(r.ms - ms) < 18 * 36e5);
  for (const m of meetings) if (!near(m.cc, m.name, m.ms)) put({ country: m.cc, event: m.name, impact: 'high', kind: 'decision', ms: m.ms, source: 'cb-calendar', timeTentative: !!m.tentative });   // meetings run past the five weeks: all the desk holds
  for (const d of documents) if (Number(d.ms) <= to && ![...out.values()].some(r => r.country === d.country && Math.abs(r.ms - d.ms) < 18 * 36e5 && (wordKey(r.event) === wordKey(d.event) || (/fomc/i.test(d.event) && /fomc.*minutes/i.test(r.event))))) put(d);
  for (const [r, ms] of officialMoves(official, [...out.values()], now)) { out.delete(r.key); put({ ...r, key: null, ms, time: null, note: null }); }   // put() drops it when the right day already holds the release
  for (const [r, event, impact] of officialUpgrades(official, [...out.values()], history)) { out.delete(r.key); put({ ...r, key: null, event, impact, ratedAs: null, note: null }); }
  for (const r of officialRows(official, [...out.values()], history, now)) put(r);
  const ruled = new Set();   // a weekly release has several dates ahead: only the first carries the last print as its previous
  for (const r of rules) if (Number(r.ms) > now && Number(r.ms) <= to && ![...out.values()].some(x => x.country === r.country && wordKey(x.event) === wordKey(r.event) && Math.abs(x.ms - r.ms) < (r.gapDays ?? 14) * 864e5)) { put({ ...r, prev: ruled.has(r.event) || [...out.values()].some(x => x.country === r.country && wordKey(x.event) === wordKey(r.event) && x.ms > now && x.ms < r.ms) ? null : previousOf(r.event, r.country, history, now) }); ruled.add(r.event); }
  // an estimate gives way to any published date for the same release (its family), whatever that list calls it
  const pub = [...out.values()].filter(r => r.kind === 'release' && r.ms > now).map(r => ({ c: r.country, ms: r.ms, f: familyOf(r) }));
  for (const r of expectedRows(history, [...out.values()], { now })) { const f = familyOf(r), gap = (r.cadence === 'monthly' ? 14 : 40) * 864e5; if (!pub.some(x => x.c === r.country && x.f === f && Math.abs(x.ms - r.ms) < gap)) put(r); }
  for (const a of auctions) { const ms = fin(a.ms) ? a.ms : Date.parse(a.date + 'T18:00:00Z'); if (a.type === 'Bill' || !(ms <= to)) continue;
    put({ country: 'US', event: a.term + ' Treasury ' + String(a.type).toLowerCase().replace('tips', 'TIPS') + ' auction' + (a.reopening ? ' (reopening)' : ''), impact: 'low', kind: 'auction', ms, source: 'treasury', timeTentative: !fin(a.ms), note: a.amountB ? '$' + a.amountB + 'bn' : null }); }
  for (const f of fiscal) if (Number(f.ms) >= from && Number(f.ms) <= to + 60 * 864e5) put({ country: f.country, event: f.title, impact: 'high', kind: 'fiscal', ms: Number(f.ms), source: 'fiscal' });
  return settleRows([...out.values()], now, history).sort(byImportance);
}

// ONE RELEASE, ONE ROW, AND EACH ROW SAYS WHAT IT MEASURES (2026-12-29). The week file names a release with its period ("Retail Sales y/y"), Nasdaq without it
// ("Retail Sales"), so the grid showed Japan's November retail sales twice: once released (2.2%) and once still awaited. Rows of one country and minute whose names
// are the same words and whose numbers agree are now one row, under the week file's name and rating. Rows that share words but measure different things keep
// their own row and carry a `label` that says what each is.
const same2 = (a, b) => { const n = x => { const m = String(x ?? '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; }; const x = n(a), y = n(b); return x != null && y != null && Math.abs(x - y) < 1e-9; };
/** What a feed's bare name measures, for display. Only names whose stored prints settle it: the two Tokyo core series differ by the ampersand alone. */
const LABELS = { 'JP|cpi tokyo ex food & energy': 'Tokyo CPI excluding food and energy, y/y', 'JP|cpi tokyo ex food and energy': 'Tokyo CPI excluding food and energy, m/m', 'JP|tokyo cpi': 'Tokyo CPI y/y, all items',
  'JP|tokyo core cpi': 'Tokyo core CPI y/y, excluding fresh food', 'JP|tokyo core cpi y/y': 'Tokyo core CPI y/y, excluding fresh food', 'JP|industrial production forecast 1m ahead': 'Industrial production m/m: makers\' own plan for the next month',
  'JP|industrial production forecast 2m ahead': 'Industrial production m/m: makers\' own plan two months out', 'CA|average weekly earnings': 'Average weekly earnings y/y', 'CA|trimmed cpi': 'Trimmed CPI y/y', 'CA|median cpi': 'Median CPI y/y', 'CA|common cpi': 'Common CPI y/y', 'ES|spanish ppi': 'Spanish PPI y/y',
  'GB|average earnings index 3m/y': 'Average earnings 3m/y, including bonuses', 'GB|average earnings index +bonus': 'Average earnings 3m/y, including bonuses', 'GB|average earnings ex bonus': 'Average earnings 3m/y, excluding bonuses' };
export function settleRows(rows, now, history = []) {
  const gone = new Set();
  for (const a of rows) {
    if (a.kind !== 'release' || a.numberless || !PERIOD(a.event) || a.source === 'store' && a.actualFrom !== 'store') continue;
    const w = wordKey(a.event);
    const b = rows.find(x => x !== a && !gone.has(x) && x.kind === 'release' && x.country === a.country && x.source === 'store' && !PERIOD(x.event) && Math.abs(x.ms - a.ms) <= 2 * 60_000 && wordKey(x.event) === w
      && (a.actual != null ? same2(a.actual, x.actual) : a.estimate != null && same2(a.estimate, x.estimate)));
    if (!b) continue;
    gone.add(b); (a.aka ??= []).push(b.event);
    for (const k of ['actual', 'actualFrom', 'surprise', 'surpriseText', 'unit', 'z', 'zN', 'size', 'noZ', 'noSurprise', 'held', 'heldWhy', 'revision']) if (a[k] == null && b[k] != null) a[k] = b[k];
    if (a.actual != null) { a.status = 'released'; a.sourceLabel = SOURCE_LABEL.store; }
    // the two lists sometimes give a different previous (one carries the revision): the print's own list is shown, the other is said on the row
    if (b.prev != null && !same2(a.prev, b.prev)) { if (a.prev != null) a.prevNote = 'the other calendar list gives the previous as ' + a.prev; a.prev = b.prev; }
  }
  const out = rows.filter(r => !gone.has(r));
  for (const r of out) {
    const L = LABELS[r.country + '|' + lc(r.event)]; if (L) r.label = L;
    // Statistics Canada publishes its first estimate of the following month with each monthly GDP; the feed stamps it a minute later under the bare name "GDP"
    if (r.country === 'CA' && /^gdp( m\/m)?$/i.test(r.event)) r.label = lc(r.event) === 'gdp' && out.some(x => x !== r && x.country === 'CA' && /^gdp( m\/m)?$/i.test(x.event) && r.ms > x.ms && r.ms - x.ms <= 2 * 60_000) ? 'GDP m/m: first estimate for the following month' : 'GDP m/m';
    // a print far outside anything this release has printed before is shown and marked: it may be real or a slip on the feed
    if (r.actual != null && r.estimate == null && !r.aka) {
      const v = x => { const m = String(x ?? '').match(/^-?\d+(\.\d+)?/); return m ? Math.abs(+m[0]) : null; }, past = (history ?? []).filter(h => String(h.country).toUpperCase() === r.country && lc(h.event) === lc(r.event) && Number(h.ms) < r.ms - 36e5).map(h => v(h.actual)).filter(fin), prev = v(r.prev);
      if (past.length >= 8 && v(r.actual) > 2 * Math.max(...past, prev ?? 0)) r.oddWhy = 'more than twice the largest of the ' + past.length + ' earlier prints held (' + Math.max(...past) + '): it may be real or a slip on the feed, and no second source is held to check it';
    }
    // hours after its time with nothing on any feed, "awaiting" reads as "any minute now"
    if (r.status === 'awaiting' && now - r.ms > 6 * 36e5) r.noPrint = true;
  }
  return out;
}

/** What each economy has due in the next 14 days, China included: a place with nothing held says so on the page, so an empty day is not read as a quiet one. */
export function twoWeeksOf(rows, now, days = 14) {
  return [...COUNTRIES, 'CN'].map(c => { const r = (rows ?? []).filter(x => x.country === c && x.ms > now && x.ms <= now + days * 864e5 && /^(release|decision|document)$/.test(x.kind)).sort(byImportance), lead = x => (/non-?farm|payroll/i.test(x.event) && !/adp/i.test(x.event) ? 0 : 1), top = [...r].sort((a, b) => tierOf(a) - tierOf(b) || lead(a) - lead(b) || rankOf(a) - rankOf(b) || a.ms - b.ms)[0], one = x => (x ? { key: x.key, event: x.label ?? x.event, ms: x.ms, impact: x.impact ?? null, expected: x.certainty === 'expected' } : null);
    return { country: c, n: new Set(r.map(x => x.ms)).size, top: one(top), next: one(r[0]) }; });
}
/** How far the list reaches and how much of it is filled, per country: the coverage line under the calendar and the check in the tests. */
export function coverageOf(rows, now) {
  const by = {};
  for (const c of COUNTRIES) {
    const r = rows.filter(x => x.country === c), t1 = r.filter(x => (x.tier === 1 || x.headline) && x.ms > now), conf = t1.filter(x => x.certainty === 'confirmed' && x.kind === 'release');
    by[c] = { rows: r.length, released: r.filter(x => x.ms <= now && !x.numberless && x.kind !== 'holiday').length, withActual: r.filter(x => x.actual != null).length, tier1Ahead: t1.length, confirmedTo: conf.length ? new Date(Math.max(...conf.map(x => x.ms))).toISOString().slice(0, 10) : null,
      expected: t1.filter(x => x.certainty === 'expected').length, nextDecision: t1.find(x => x.kind === 'decision')?.at.slice(0, 10) ?? null };
  }
  const last = rows.filter(x => x.kind === 'decision').at(-1);   // rate decisions run past the five weeks: as far as the banks have published
  return { twoWeeks: twoWeeksOf(rows, now), from: new Date(now - BACK_DAYS * 864e5).toISOString().slice(0, 10), to: new Date(now + AHEAD_DAYS * 864e5).toISOString().slice(0, 10), decisionsTo: last && last.ms > now + AHEAD_DAYS * 864e5 ? last.at.slice(0, 10) : null, rows: rows.length, withActual: rows.filter(x => x.actual != null).length, countries: by };
}
/** The next tier-1 row (ties settled by byImportance), or null. */
export const nextOf = (rows, now, { tier = 1 } = {}) => (rows ?? []).filter(r => r.ms > now && r.tier <= tier && r.kind !== 'holiday').sort(byImportance)[0] ?? null;
