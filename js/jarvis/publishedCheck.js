// js/jarvis/publishedCheck.js: THE CHECK AFTER PUBLISHING. The writers are checked before their words go out; nothing looked at the finished page, or at whether two routes serve the
// same quantity. 24 December 2026: the Letter's caption said the VIX closed at 15.7 while the line beside it stopped at 17.35, because one cached copy was a day behind the core.
// Both were found by hand. Three checks, all read only:
//   checkPage     the newest daily issue as its reader gets it (the Editor's words where there are any, the plain ones where there are not, the charts and the figure labels)
//   checkReaders  one quantity, every route that serves it, held against the core's reading
//   missingIssue  a weekday's morning or evening issue that never came out
// Pure: no fetch, no clock (now is passed in). The server (server.js _pcTick) reads, stores KV published_check_v1 and tells the owner; GET /api/published-check.
// Tested in js/jarvis/publishedCheck.test.mjs.
import { contradictions, editorParts, issueLine } from './helixConsistency.js';
import { boardClosed, sessionBefore } from '../marketCalendars.js';

export const KV_KEY = 'published_check_v1';
const fin = Number.isFinite, ISO = /\b20\d{2}-\d{2}-\d{2}\b/;

/** What a reader of letter.html sees, as [[where, text]]: the Editor's fields, and the plain text only of the scenes the Editor did not write. */
export function readerParts(e) {
  const ed = e?.editor ?? null, chapters = ed?.chapters ?? {}, secs = (e?.sections ?? []).filter(s => s.items?.length);
  return [...(ed ? editorParts(ed) : (Array.isArray(e?.standfirst) ? e.standfirst : [e?.standfirst]).map(t => ['standfirst', t])),
    ...secs.flatMap(s => (chapters[s.id] ? [] : s.items.map(i => [`scene ${s.id}`, i.text]))),
    ...secs.flatMap(s => s.items.filter(i => i.figure?.label).map(i => [`label in ${s.id}`, i.figure.label]))].filter(p => typeof p[1] === 'string' && p[1].trim());
}

/** What the programme SAID and the Editor's page does not show (the lead, the story, the scenes under a written chapter): the video carries these words. */
export function spokenParts(e) {
  const s = e?.story ?? {}, arr = v => (Array.isArray(v) ? v : [v]);
  return [...arr(e?.standfirst).map(t => ['standfirst', t]), ...arr(e?.lead).map(t => ['lead', t]), ['story', s.say], ...(s.stories ?? []).map(x => ['story', x?.text]),
    ...(e?.sections ?? []).flatMap(x => (x.items ?? []).map(i => [`scene ${x.id}`, i.text]))].filter(p => typeof p[1] === 'string' && p[1].trim());
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_DATE = new RegExp(`\\b(${DAYS.join('|')}),? (?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTHS.join('|')})\\b`, 'g');
/** A weekday that is not that date's ("Tuesday 16 December", a Wednesday): the year is the one that puts the date nearest the issue. */
export function wrongWeekday(text, date) {
  for (const m of String(text ?? '').matchAll(DAY_DATE)) {
    const near = [-1, 0, 1].map(k => Date.UTC(+date.slice(0, 4) + k, MONTHS.indexOf(m[3]), +m[2], 12)).sort((a, b) => Math.abs(a - Date.parse(date)) - Math.abs(b - Date.parse(date)))[0], is = DAYS[new Date(near).getUTCDay()];
    if (is !== m[1]) return `"${m[0]}" is a ${is}`;
  }
  return null;
}
/** On a day everything is shut, a line that looks ahead but names the last session ("the outlook for Thursday", said on Friday 25 December). */
export function aheadInThePast(text, date) {
  if (!boardClosed(date)) return null; const last = DAYS[new Date(`${sessionBefore(date)}T12:00:00Z`).getUTCDay()];
  return new RegExp(`\\b(?:outlook for|to watch on|the rest of|still to come(?: on)?|ahead on) ${last}\\b`, 'i').exec(String(text ?? ''))?.[0] ?? null;
}

/** The faults on one issue: [{ id, text }]. held = /api/core/macro-series/points; facts = the day's core facts, or null when too much time has passed to hold live words against them. */
export function checkPage(e, { held = null, facts = null } = {}) {
  const out = [], parts = readerParts(e), add = (id, text) => (out.some(x => x.id === id) ? null : out.push({ id, text })), said = [...parts, ...spokenParts(e)];
  if (!e?.editor) add('plain', 'it is showing its plain version: the Editor\'s words are missing');
  for (const [key, c] of Object.entries(e?.charts?.series ?? {})) {
    const due = (held?.series?.[key]?.points ?? []).filter(p => fin(p[1]) && p[0] < e.date).at(-1);
    if (due && c.lastDate < due[0]) add(`chart:${key}`, `the ${c.name ?? key} chart stops at ${c.last} on ${c.lastDate}; the core holds ${due[1]} for ${due[0]}`);
  }
  for (const [where, t] of parts) if (ISO.test(t)) add(`date:${where}`, `a raw date in ${where}: "${t.slice(0, 80)}"`);
  for (const [where, t] of said) {
    const w = e?.date ? wrongWeekday(t, e.date) : null, a = e?.date ? aheadInThePast(t, e.date) : null;
    if (w) add(`weekday:${where}`, `a wrong weekday in ${where}: ${w}`); if (a) add(`ahead:${where}`, `a line about what comes next names the last session in ${where}: "${a}"`);
  }
  if (facts) for (const x of contradictions(said, facts)) add(`core:${x.kind}:${x.where}`, issueLine(x));
  return out;
}

/** readers = { route: { key: { date, value } } }; core = { key: { date, value } }. A reader behind the core's day, or with another figure for the same day. */
export function checkReaders(core, readers, { tol = 0.011 } = {}) {
  const out = [];
  for (const [route, vals] of Object.entries(readers ?? {})) for (const [key, v] of Object.entries(vals ?? {})) {
    const c = core?.[key]; if (!c || !v || !fin(v.value) || !fin(c.value) || !v.date) continue;
    if (v.date < c.date) out.push({ id: `behind:${route}:${key}`, text: `${route} serves ${key} ${v.value} of ${v.date}; the core holds ${c.value} of ${c.date}` });
    else if (v.date === c.date && Math.abs(v.value - c.value) > tol) out.push({ id: `differs:${route}:${key}`, text: `${route} serves ${key} ${v.value} for ${v.date}; the core holds ${c.value}` });
  }
  return out;
}

/**
 * ONE ANSWER ACROSS PANELS (site review 2026-12-28: the same quantity read differently on different tabs because each panel had its own pull, cache or definition,
 * and the check above only knew eight series). groups = [{ key, label, tol, pctTol?, items: [{ route, value, date? }] }]: every route that serves the SAME quantity.
 * A fault when two of them give different dates, or the same date and values further apart than tol (absolute) or pctTol (share of the value). Items with no
 * value are skipped (a route that is down is another check's business); fewer than two leaves nothing to compare.
 */
export function checkSame(groups) {
  const out = [];
  for (const g of groups ?? []) {
    const xs = (g.items ?? []).filter(x => x && fin(x.value));
    if (xs.length < 2) continue;
    const said = xs.map(x => `${x.route} ${x.value}${x.date ? ` of ${String(x.date).slice(0, 10)}` : ''}`).join('; ');
    const dates = [...new Set(xs.map(x => (x.date ? String(x.date).slice(0, 10) : null)).filter(Boolean))];
    if (dates.length > 1) { out.push({ id: `dates:${g.key}`, text: `${g.label ?? g.key} is served for different days: ${said}` }); continue; }
    const vs = xs.map(x => +x.value), lo = Math.min(...vs), hi = Math.max(...vs), tol = g.pctTol != null ? Math.abs(hi) * g.pctTol : (g.tol ?? 0.011);
    if (hi - lo > tol) out.push({ id: `differs:${g.key}`, text: `${g.label ?? g.key} differs between routes: ${said}` });
  }
  return out;
}
/**
 * THE CURRENCY AND ECONOMY FIGURES (site review 2026-12-29: one country's CPI, growth and unemployment, one bank's tone and one 12-month path each read two ways across Currencies,
 * Insight, Pair and Economy). Every route that serves one of them, as groups for checkSame. A figure is only held against another of the same period, meeting or pricing pull: a
 * route a few minutes behind a release is a cache, not a second answer. Inputs are the routes' own payloads; a missing one is skipped.
 */
export function currencyGroups({ cpi, labour, gdp, levels, state, tone, scorecard, priced, pricing } = {}) {
  const out = [], CC = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'], L = levels?.data?.ccys ?? levels?.ccys ?? {}, st = state?.data?.rows ?? state?.rows ?? [];
  const pair = (key, label, tol, a, b) => { if (fin(a?.value) && fin(b?.value) && a.date && String(a.date) === String(b.date)) out.push({ key, label, tol, items: [a, b] }); };
  const banks = x => (Array.isArray(x?.data?.banks ?? x?.banks) ? (x.data?.banks ?? x.banks) : Object.values(x?.data?.banks ?? x?.banks ?? {}));
  for (const c of CC) {
    const h = cpi?.byCcy?.[c]?.dims?.headlineLevel, u = labour?.byCcy?.[c]?.dims?.unemploymentTrend, g = gdp?.byCcy?.[c], s = st.find(r => r.ccy === c)?.growth, l = L[c] ?? {};
    pair(`cpi:${c}`, `${c} inflation on the year`, 0.011, { route: '/api/cpi', value: h?.latestYoy, date: h?.latestDate }, { route: '/api/core/econ-levels', value: l.cpiHeadline?.value, date: l.cpiHeadline?.date });
    pair(`unemployment:${c}`, `${c} unemployment (the scores' series)`, 0.011, { route: '/api/labor-market', value: u?.latestLevel, date: u?.latestDate }, { route: '/api/core/econ-levels', value: l.unemployment?.value, date: l.unemployment?.date });
    pair(`gdp:${c}`, `${c} growth on the quarter (the scores' series)`, 0.011, { route: '/api/gdp', value: g?.latestGrowth, date: g?.latestDate }, { route: '/api/state', value: s?.gdpQoq, date: s?.gdpQuarter });
    const t = banks(tone).find(b => b.ccy === c)?.read, k = scorecard?.cbSentiment?.[c];
    pair(`tone:${c}`, `${c} central-bank statement tone`, 0.011, { route: '/api/cb-board', value: t?.score, date: t?.date }, { route: '/api/macro-scorecard', value: k?.score, date: k?.meetingDate });
    const p = (priced?.rows ?? []).find(r => r.ccy === c)?.market, q = banks(pricing).find(b => b.ccy === c), at = x => String(x?.source?.asOf ?? '').slice(0, 16);
    if (at(p) && at(p) === at(q)) pair(`path12:${c}`, `${c} 12-month priced path (bp)`, 0.11, { route: '/api/priced-vs-desk', value: p?.m12?.bp, date: p?.m12?.date }, { route: '/api/core/cb-pricing', value: q?.m12?.bp, date: q?.m12?.date });
  }
  return out;
}
/** Plain yes/no rules that must hold across routes: rules = [{ id, ok, text }]; a rule whose ok is null (not readable) is skipped. */
export const checkRules = rules => (rules ?? []).filter(r => r && r.ok === false).map(r => ({ id: `rule:${r.id}`, text: r.text }));

/**
 * A reader that keeps ONE figure a week per series, dated the week's Friday, and only for weeks that have ended (the week map): series = { key: { latest: { date, value } } },
 * points = { key: [[date, value], ...] } as the core holds them, ascending. Its figure is held against the core's last print ON OR BEFORE that Friday, never against a print
 * of the week still running (which the map is not meant to hold yet). It is behind only once the core holds a print a full week past its Friday. alias: reader name -> core name.
 */
export function checkWeekly(series, points, keys, { tol = 0.011, route = '/api/weekmap', alias = { real: 'tips' } } = {}) {
  const out = [];
  for (const [name, x] of Object.entries(series ?? {})) {
    const key = alias[name] ?? name, l = x?.latest, pts = (points?.[key] ?? []).filter(q => fin(q?.[1]));
    if (!keys.includes(key) || !l?.date || !fin(l.value) || !pts.length) continue;
    const at = pts.filter(q => q[0] <= l.date).at(-1), newest = pts.at(-1);
    if (Date.parse(newest[0]) - Date.parse(l.date) >= 7 * 864e5) out.push({ id: `behind:${route}:${key}`, text: `${route} ends ${key} at the week of ${l.date}; the core holds ${newest[1]} of ${newest[0]}` });
    else if (at && Math.abs(at[1] - l.value) > tol) out.push({ id: `differs:${route}:${key}`, text: `${route} serves ${key} ${l.value} for the week of ${l.date}; the core holds ${at[1]} of ${at[0]}` });
  }
  return out;
}

/** The positioning report, from /api/cot-source: a fault only while the CFTC lists a newer one than we serve. [] otherwise. */
export const checkCot = s => (s?.state === 'ours-behind' ? [{ id: 'behind:cot', text: `positioning is the ${s.held} report; the CFTC has published ${s.atSource}` }] : []);

/** The issue that should be out by now and is not: morning by 08:45, evening by 22:15, Monday to Friday, London. null when nothing is late. min = London minutes past midnight, dow 0 = Sunday. */
export function missingIssue(ids, { date, min, dow }) {
  if (dow === 0 || dow === 6) return null;
  const late = min >= 22 * 60 + 15 ? 'evening' : min >= 8 * 60 + 45 && min < 21 * 60 ? 'morning' : null;
  return late && !(ids ?? []).includes(`${date}-${late}`) ? { id: `missing:${date}-${late}`, text: `today's ${late} Letter has not come out` } : null;
}

/**
 * What to tell now: a page fault or a missing issue at once; a route behind the core only once it has been behind for STUCK_H hours (the slowest cache refreshes every 6 h, so
 * less than that is a refresh on its way). Each fault is told once a day. prev = { since: { id: ms first seen }, told: { id: day } }.
 */
export const STUCK_H = 7;
export function toTell({ page = [], readers = [], missing = null, day, scope = '', now }, prev = {}) {
  const told = Object.fromEntries(Object.entries(prev.told ?? {}).filter(([, d]) => d === day)), since = Object.fromEntries(readers.map(x => [x.id, prev.since?.[x.id] ?? now]));
  const due = [...page.map(x => ({ ...x, id: `${scope}:${x.id}` })), ...(missing ? [missing] : []), ...readers.filter(x => now - since[x.id] >= STUCK_H * 3600e3)].filter(x => !told[x.id]);
  for (const x of due) told[x.id] = day;
  return { due, next: { since, told } };
}

// THE CALENDAR AGAINST ITSELF (site review 2026-12-29): Japan's retail sales read "released 2.2%" and "awaiting" in one grid, and one print's miss read differently on
// two tables. Three things are held together: a release is one row, the next high-impact time is one time, and a print's number is one number on every route.
const cNum = x => { const m = String(x ?? '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
const cWords = x => String(x ?? '').toLowerCase().replace(/\b[mqy]\/[mqy]\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
export function calendarChecks({ cal, week, surprises, reactions, now }) {
  const rows = cal?.rows ?? [], groups = {}, same = [];
  for (const r of rows) if (r.kind === 'release') (groups[`${r.country}|${cWords(r.event)}|${Math.round(r.ms / 6e4)}`] ??= []).push(r);
  // "CPI m/m" out and "CPI y/y" awaited are two releases: the same name, or one bare name whose forecast or previous agrees, is one
  const per = r => /\b[mqy]\/[mqy]\b/i.exec(r.event)?.[0].toLowerCase() ?? null, eq = (x, y) => cNum(x) != null && cNum(x) === cNum(y);
  const one = (a, b) => per(a) === per(b) || ((!per(a) || !per(b)) && (eq(a.estimate, b.estimate) || eq(a.prev, b.prev)));
  const twice = Object.values(groups).filter(g => g.some(r => r.status === 'released' && g.some(x => x.status === 'awaiting' && one(r, x)))).map(g => `${g[0].country} ${g[0].event}`);
  // a date worked out from past ones (certainty 'expected') is on the calendar only and marked there; the feed route carries confirmed dates (2026-12-31)
  const highs = (week ?? []).filter(e => e.impact === 'high' && e.ms > now).map(e => e.ms), coreHigh = rows.filter(r => r.impact === 'high' && r.ms > now && r.certainty !== 'expected').map(r => r.ms);
  if (highs.length && coreHigh.length) same.push({ key: 'cal:next-high', label: 'The time of the next high-impact release (minutes since 1970)', tol: 1, items: [{ route: '/api/events', value: Math.min(...highs) / 6e4 }, { route: '/api/core/event-calendar', value: Math.min(...coreHigh) / 6e4 }] });
  const byKey = l => Object.fromEntries((l ?? []).filter(x => x.key && !x.rejected).map(x => [x.key, x])), S = byKey(surprises), R = byKey(reactions), C = byKey(rows);
  for (const k of Object.keys(S)) {
    const items = [{ route: '/api/release-surprises', value: cNum(S[k].actual) }, { route: '/api/release-reactions', value: cNum(R[k]?.surprise?.actual) }, { route: '/api/core/event-calendar', value: cNum(C[k]?.actual) }].filter(x => x.value != null);
    if (items.length > 1) same.push({ key: `cal:${k}:actual`, label: `${S[k].country} ${S[k].event}: the printed number`, tol: 1e-6, items });
    const d = [{ route: '/api/release-surprises', value: S[k].surprise?.diff }, { route: '/api/release-reactions', value: R[k]?.surprise?.diff }].filter(x => Number.isFinite(x.value));
    if (d.length > 1) same.push({ key: `cal:${k}:miss`, label: `${S[k].country} ${S[k].event}: the miss against consensus`, tol: 0.0051, items: d });
  }
  return { same, rules: [{ id: 'calendar-once', ok: rows.length ? twice.length === 0 : null, text: `The calendar shows a release both released and awaited: ${twice.join(', ')}` }] };
}
