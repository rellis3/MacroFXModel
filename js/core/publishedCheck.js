// js/core/publishedCheck.js: THE CHECK AFTER PUBLISHING. The writers are checked before their words go out; nothing looked at the finished page, or at whether two routes serve the
// same quantity. 24 December 2026: the Letter's caption said the VIX closed at 15.7 while the line beside it stopped at 17.35, because one cached copy was a day behind the core.
// Both were found by hand. Three checks, all read only:
//   checkPage     the newest daily issue as its reader gets it (the Editor's words where there are any, the plain ones where there are not, the charts and the figure labels)
//   checkReaders  one quantity, every route that serves it, held against the core's reading
//   missingIssue  a weekday's morning or evening issue that never came out
// Pure: no fetch, no clock (now is passed in). The server (server.js _pcTick) reads, stores KV published_check_v1 and tells the owner; GET /api/core/published-check.
// Tested in js/core/publishedCheck.test.mjs.
import { contradictions, editorParts, issueLine } from '../jarvis/helixConsistency.js';

export const KV_KEY = 'published_check_v1';
const fin = Number.isFinite, ISO = /\b20\d{2}-\d{2}-\d{2}\b/;

/** What a reader of letter.html sees, as [[where, text]]: the Editor's fields, and the plain text only of the scenes the Editor did not write. */
export function readerParts(e) {
  const ed = e?.editor ?? null, chapters = ed?.chapters ?? {}, secs = (e?.sections ?? []).filter(s => s.items?.length);
  return [...(ed ? editorParts(ed) : (Array.isArray(e?.standfirst) ? e.standfirst : [e?.standfirst]).map(t => ['standfirst', t])),
    ...secs.flatMap(s => (chapters[s.id] ? [] : s.items.map(i => [`scene ${s.id}`, i.text]))),
    ...secs.flatMap(s => s.items.filter(i => i.figure?.label).map(i => [`label in ${s.id}`, i.figure.label]))].filter(p => typeof p[1] === 'string' && p[1].trim());
}

/** The faults on one issue: [{ id, text }]. held = /api/core/macro-series/points; facts = the day's core facts, or null when too much time has passed to hold live words against them. */
export function checkPage(e, { held = null, facts = null } = {}) {
  const out = [], parts = readerParts(e), add = (id, text) => out.push({ id, text });
  if (!e?.editor) add('plain', 'it is showing its plain version: the Editor\'s words are missing');
  for (const [key, c] of Object.entries(e?.charts?.series ?? {})) {
    const due = (held?.series?.[key]?.points ?? []).filter(p => fin(p[1]) && p[0] < e.date).at(-1);
    if (due && c.lastDate < due[0]) add(`chart:${key}`, `the ${c.name ?? key} chart stops at ${c.last} on ${c.lastDate}; the core holds ${due[1]} for ${due[0]}`);
  }
  for (const [where, t] of parts) if (ISO.test(t)) add(`date:${where}`, `a raw date in ${where}: "${t.slice(0, 80)}"`);
  if (facts) for (const x of contradictions(parts, facts)) add(`core:${x.kind}:${x.where}`, issueLine(x));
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
