/**
 * The Oracle Ledger (pure): every dated market call the repo has on file, by source, with the outcome that was WRITTEN DOWN for it.
 *
 * Text in, objects out. No DOM, no fetch, no clock (pass `today` in). The calls live in hand-kept markdown written by the learn-intake process
 * (.claude/skills/learn-intake/references/routing.md, the "Call" row):
 *   - education/podcast_transcripts/PODCAST_INSIGHTS.md   "## Calls to Score": | Date | Speaker | Call | Check by | Level at call | Outcome |
 *   - MD files/CROWN_WATCH.md                             prose "**Call to score:** ..." under "## YYYY-MM-DD — title" headings (and a table, if one is ever added)
 *   - education/intake/**.md                              "## Calls to score" with a small table whose columns vary from note to note
 *
 * The one rule: a call's status comes ONLY from the hand-written outcome's leading bold label.
 *   **Right** -> right, **Wrong** -> wrong, any other bold label -> other (the label is kept), no outcome (or the bare word "open") -> open,
 *   outcome text with no leading bold label -> other with no label. Nothing here reads a price and nothing is guessed.
 * No Brier score: the calls carry no probabilities.
 *
 *   parsePodcastInsights(text, file?) / parseCrownWatch(text, file?) / parseIntakeNote(text, file) -> call[]
 *   call = { id, source, sourceDetail, file, speaker, speakers[], speakerName, date, dateApprox, call, checkBy, checkByDate, levelAtCall, how, outcomeText, outcomeLabel, status }
 *   buildLedger(calls, { today }) -> { calls, tallies: { all, bySpeaker[], bySource[] }, overdue[], undatedOpen }
 *   helixPanel(summary) -> the morning broadcast's own description scorecard, shaped for its separate panel (never part of the ranking)
 */

export const STATUSES = ['right', 'wrong', 'other', 'open'];
export const THIN_BELOW = 10;                                       // fewer than this many right + wrong: too few to say
export const SOURCES = {
  podcast: { label: 'Podcast', file: 'education/podcast_transcripts/PODCAST_INSIGHTS.md' },
  crown: { label: 'Crown Watch', file: 'MD files/CROWN_WATCH.md' },
  intake: { label: 'Intake notes', file: 'education/intake' },
  own: { label: 'Logged here', file: null },                       // calls the owner logs on the page itself (js/core/oracleRecords.js)
};
export const HONESTY_NOTE = 'Hand-scored by us from what the speaker later said or what happened. The counts are small, and these are only the calls someone noted down, so this is not a fair sample of anyone\'s record. No Brier score: the calls carry no probabilities.';

const ISO_RE = /(\d{4})-(\d{2})-(\d{2})/g;
const str = v => (v == null ? '' : String(v));
const clean = s => str(s).replace(/\s+/g, ' ').trim();
const orNull = s => { const t = clean(s); return t && !/^[-–—]+$/.test(t) ? t : null; };
const validDate = (y, m, d) => { const t = new Date(Date.UTC(+y, +m - 1, +d)); return t.getUTCFullYear() === +y && t.getUTCMonth() === +m - 1 && t.getUTCDate() === +d; };
const pad = n => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(+y, +m, 0)).getUTCDate();
const dayNum = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400e3;

/** A short stable id from the parts that identify a call (djb2, base 36). */
export function callId(...parts) {
  let h = 5381; const s = parts.map(clean).join('|');
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return 'c' + h.toString(36);
}

/** '~2026-09-05' -> { date: '2026-09-05', approx: true }. Only a full YYYY-MM-DD counts as the date a call was made. */
export function parseCallDate(raw) {
  const t = clean(raw), m = /(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (!m || !validDate(m[1], m[2], m[3])) return { date: null, approx: false };
  return { date: m[0], approx: /^(~|about|around|circa|c\.)/i.test(t) || t.replace(/\*/g, '').trim() !== m[0] };
}

/**
 * The date a call can be checked, when the text names one: the LATEST full date in it ('2027-05-30 and 2027-11-30' -> the second),
 * else a month ('~2027-11' -> its last day), else 'end 2027' -> 31 December. 'rolling', 'Dec FOMC', '~2 weeks' and day-month without a year
 * give null: no year is ever assumed.
 */
export function parseCheckBy(raw) {
  const t = clean(raw); if (!t) return { date: null, approx: false };
  const full = [...t.matchAll(ISO_RE)].filter(m => validDate(m[1], m[2], m[3])).map(m => m[0]).sort();
  if (full.length) return { date: full[full.length - 1], approx: /~|about|around/i.test(t) };
  const mo = /(?:^|[^\d-])(\d{4})-(\d{2})(?![\d-])/.exec(t);
  if (mo && +mo[2] >= 1 && +mo[2] <= 12) return { date: `${mo[1]}-${mo[2]}-${pad(lastDay(mo[1], mo[2]))}`, approx: true };
  const end = /\bend(?:\s+of)?\s+(\d{4})\b/i.exec(t);
  if (end) return { date: `${end[1]}-12-31`, approx: true };
  return { date: null, approx: false };
}

/**
 * The status of a call, from the hand-written outcome text only.
 * -> { status, label }: label is the leading bold label's text (null when there is none).
 */
export function classifyOutcome(raw) {
  const t = clean(raw);
  if (!t || /^[-–—]+$/.test(t) || /^(open|pending|tbd|not (yet )?scored|not yet)\.?$/i.test(t)) return { status: 'open', label: null };
  const m = /^\*\*\s*(.+?)\s*\*\*/.exec(t);
  if (!m) return { status: 'other', label: null };                 // words but no leading bold label: never counted right or wrong
  const label = m[1].replace(/[:.,;]+$/, '').trim();
  if (/^right$/i.test(label)) return { status: 'right', label };
  if (/^wrong$/i.test(label)) return { status: 'wrong', label };
  if (/^open$/i.test(label)) return { status: 'open', label };
  return { status: 'other', label: label || null };
}

/** One markdown table row -> trimmed cells (handles \| inside a cell), or null if the line is not a table row. */
export function splitRow(line) {
  const t = str(line).trim(); if (!t.startsWith('|')) return null;
  const cells = t.replace(/\\\|/g, '\u0000').split('|').map(c => c.replace(/\u0000/g, '|').trim());
  cells.shift(); if (cells.length && cells[cells.length - 1] === '') cells.pop();
  return cells;
}
const isRule = cells => cells.length > 0 && cells.every(c => /^:?-{2,}:?$/.test(c) || c === '');

/** The first markdown table at or after line `from` (stops at the first non-table line after it starts, or at a heading) -> { header, rows, end }. */
export function readTable(lines, from = 0, to = lines.length) {
  let i = from;
  while (i < to && !splitRow(lines[i])) { if (i > from && /^#{1,6}\s/.test(lines[i])) return null; i++; }
  if (i >= to) return null;
  const header = splitRow(lines[i]); const rows = [];
  for (i++; i < to; i++) { const c = splitRow(lines[i]); if (!c) break; if (!isRule(c)) rows.push(c); }
  return { header, rows, end: i };
}

const bare = s => clean(s).replace(/\*\*/g, '');
const splitSpeakers = s => bare(s).split(/\s*(?:\/|&|\+|,|\band\b)\s*/i).map(x => x.trim()).filter(Boolean);
/** Which field a table column holds, from its header text. */
function columnKind(h) {
  const t = bare(h).toLowerCase();
  if (/^(made|date|when|called)\b/.test(t)) return 'date';
  if (/^(speaker|who)\b/.test(t)) return 'speaker';
  if (/^(check by|check|score when|score on|score by|due)\b/.test(t)) return 'checkBy';
  if (/^level\b/.test(t)) return 'level';
  if (/^(outcome|result|scored)\b/.test(t)) return 'outcome';
  if (/^how\b/.test(t)) return 'how';
  if (/^call\b/.test(t)) return 'call';
  return null;
}

function makeCall({ source, sourceDetail = null, file = null, speaker, names = {}, dateRaw, dateFallback = null, call, checkBy, level, how, outcome }) {
  const text = clean(call); if (!text) return null;
  let d = parseCallDate(dateRaw);
  if (!d.date && dateFallback?.date) d = { date: dateFallback.date, approx: true };
  const speakers = splitSpeakers(speaker), tag = speakers.join(' / ') || null;
  const cb = parseCheckBy(checkBy), o = classifyOutcome(outcome);
  return {
    id: callId(source, file, tag, d.date, text),
    source, sourceDetail, file, speaker: tag, speakers,
    speakerName: speakers.length ? speakers.map(s => names[s] ?? s).join(' / ') : null,
    date: d.date, dateApprox: d.approx, call: text,
    checkBy: orNull(checkBy), checkByDate: cb.date, checkByApprox: cb.approx,
    levelAtCall: orNull(level), how: orNull(how),
    outcomeText: orNull(outcome), outcomeLabel: o.label, status: o.status,
  };
}

/** Table rows -> calls, with the columns found by header name. `defaults` fills a speaker or date the table does not carry. */
function callsFromTable(table, base, defaults = {}) {
  const kinds = table.header.map(columnKind), at = k => kinds.indexOf(k);
  if (at('call') < 0) return [];
  const headTag = /\(([A-Z]{2,5})\)/.exec(bare(table.header[at('call')] ?? ''))?.[1] ?? null;
  const out = []; let prevCheck = '';
  for (const r of table.rows) {
    const get = k => (at(k) >= 0 ? r[at(k)] ?? '' : '');
    let checkBy = get('checkBy');
    if (/^(same|same as above|ditto|as above|")\.?$/i.test(checkBy.trim())) checkBy = prevCheck; else prevCheck = checkBy;   // "same" points at the row above
    const c = makeCall({ ...base, speaker: get('speaker') || headTag || defaults.speaker || '', dateRaw: get('date') || defaults.dateRaw || '', dateFallback: defaults.dateFallback,
      call: get('call'), checkBy, level: get('level'), how: get('how'), outcome: get('outcome') });
    if (c) out.push(c);
  }
  return out;
}

/** The "### Speakers" table of PODCAST_INSIGHTS.md -> { BD: 'Brent Donnelly', ... } (the name is the "Who" cell up to its first comma or semicolon). */
export function parseSpeakers(text) {
  const lines = str(text).split(/\r?\n/), i = lines.findIndex(l => /^#{2,4}\s+Speakers\b/i.test(l)), out = {};
  if (i < 0) return out;
  const t = readTable(lines, i + 1); if (!t) return out;
  for (const r of t.rows) { const tag = bare(r[0]), name = bare(r[1] ?? '').split(/[,;]/)[0].trim(); if (tag && name) out[tag] = name; }
  return out;
}

const sectionEnd = (lines, from, level) => { for (let i = from; i < lines.length; i++) { const m = /^(#{1,6})\s/.exec(lines[i]); if (m && m[1].length <= level) return i; } return lines.length; };

/** PODCAST_INSIGHTS.md -> calls from its "## Calls to Score" table. Throws if the section or its table is missing (the route reports it). */
export function parsePodcastInsights(text, file = SOURCES.podcast.file) {
  const lines = str(text).split(/\r?\n/), h = lines.findIndex(l => /^##\s+Calls to Score\b/i.test(l));
  if (h < 0) throw new Error('no "## Calls to Score" section');
  const table = readTable(lines, h + 1, sectionEnd(lines, h + 1, 2));
  if (!table) throw new Error('"## Calls to Score" has no table');
  return callsFromTable(table, { source: 'podcast', sourceDetail: 'The Macro Trading Floor', file, names: parseSpeakers(text) });
}

const CALL_MARK = /\*\*Calls? to score:?\*\*:?\s*/i, OUTCOME_MARK = /^\*\*(?:Outcome|Result|Scored)(?:\s*\([^)]*\))?:?\*\*:?\s*/i;
/**
 * CROWN_WATCH.md -> calls. Today the file holds calls as prose: "**Call to score:** text" inside a dated "## YYYY-MM-DD — title" section; the call
 * runs to the next blank line, "Note:" line, heading or table. A following "**Outcome:** ..." line in the same section is its outcome (none on file yet).
 * A "Calls to score" heading with a table under it is read too. The speaker is Nicholas Crown (NC).
 */
export function parseCrownWatch(text, file = SOURCES.crown.file) {
  const lines = str(text).split(/\r?\n/), base = { source: 'crown', sourceDetail: 'Nicholas Crown clips', file, names: { NC: 'Nicholas Crown' } }, out = [];
  let secDate = null, secTitle = null;
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i], h = /^(#{2,4})\s+(.*)$/.exec(L);
    if (h) {
      const d = /^(\d{4}-\d{2}-\d{2})\b/.exec(h[2]);
      if (h[1].length === 2) { secDate = d ? d[1] : null; secTitle = d ? clean(h[2].slice(10).replace(/^\s*(\(\d+\))?\s*[—–-]\s*/, '')) : null; }
      if (/^Calls to score\b/i.test(h[2])) {
        const t = readTable(lines, i + 1, sectionEnd(lines, i + 1, h[1].length));
        if (t) { out.push(...callsFromTable(t, base, { speaker: 'NC', dateRaw: secDate ?? '' })); i = t.end - 1; }
      }
      continue;
    }
    const m = CALL_MARK.exec(L); if (!m || splitRow(L)) continue;
    const parts = [L.slice(m.index + m[0].length)]; let j = i + 1;
    for (; j < lines.length; j++) { const n = lines[j]; if (!n.trim() || /^(#{1,6}\s|\||Note:|\*\*)/.test(n.trim())) break; parts.push(n); }
    let outcome = '';
    for (let k = j; k < lines.length && !/^#{1,6}\s/.test(lines[k]) && !CALL_MARK.test(lines[k]); k++) {
      const o = OUTCOME_MARK.exec(lines[k].trim());
      if (o) { const op = [lines[k].trim().slice(o[0].length)]; for (let q = k + 1; q < lines.length && lines[q].trim() && !/^(#{1,6}\s|\||Note:)/.test(lines[q].trim()); q++) op.push(lines[q]); outcome = op.join(' '); break; }
    }
    const c = makeCall({ ...base, speaker: 'NC', dateRaw: secDate ?? '', call: parts.join(' '), outcome });
    if (c) { c.context = secTitle; out.push(c); }
    i = j - 1;
  }
  return out;
}

/** True when a note has a "Calls to score" heading (so the route can skip the many notes that have none). */
export const hasCallsSection = text => /^#{2,4}\s+Calls to score\b/im.test(str(text));

/**
 * An education/intake note -> calls from its "## Calls to score" table. The columns vary by note (Made | Call | Check by | Result; Made | Call (MC) |
 * Score when | How; Call | Score on), so they are found by header name. The speaker comes from a Speaker column, the "(MC)" in the Call header, the
 * heading's "(RW, dated 2026-11-30, ...)", or the note's "Speaker(s)" row when it names exactly one. A date the table does not give falls back to the
 * heading's "dated", then the "Recorded" row, then the file name, and is then marked approximate. No section -> [].
 */
export function parseIntakeNote(text, file = null) {
  const lines = str(text).split(/\r?\n/), out = [], names = {};
  let lane = null, recorded = null;
  for (const l of lines.slice(0, 30)) {
    const c = splitRow(l); if (!c || c.length < 2) continue;
    const k = bare(c[0]).toLowerCase();
    if (/^speaker/.test(k)) for (const m of c[1].matchAll(/\b([A-Z]{2,5})\s*=\s*([^;|.(]+)/g)) names[m[1]] = clean(m[2]).replace(/\s+tags?$/i, '');
    else if (/^lane/.test(k)) lane = bare(c[1]);
    else if (/^recorded/.test(k)) recorded = parseCallDate(c[1]).date;
  }
  const fileDate = /(\d{4}-\d{2}-\d{2})/.exec(str(file).split('/').pop() ?? '')?.[1] ?? null;
  const only = Object.keys(names).length === 1 ? Object.keys(names)[0] : null;
  for (let i = 0; i < lines.length; i++) {
    const h = /^(#{2,4})\s+Calls to score\b(.*)$/i.exec(lines[i]); if (!h) continue;
    const table = readTable(lines, i + 1, sectionEnd(lines, i + 1, h[1].length)); if (!table) continue;
    const tag = /\(\s*([A-Z]{2,5})\b/.exec(h[2])?.[1] ?? null, dated = /dated\s+(\d{4}-\d{2}-\d{2})/i.exec(h[2])?.[1] ?? null;
    out.push(...callsFromTable(table, { source: 'intake', sourceDetail: lane, file, names }, { speaker: tag ?? only ?? '', dateRaw: dated ?? '', dateFallback: { date: recorded ?? fileDate } }));
    i = table.end - 1;
  }
  return out;
}

/** Counts for a set of calls. hitRate = right / (right + wrong), null when nothing is scored right or wrong; thin when right + wrong < 10. */
export function tally(calls) {
  const t = { n: 0, right: 0, wrong: 0, other: 0, open: 0 };
  for (const c of calls ?? []) { t.n++; t[STATUSES.includes(c.status) ? c.status : 'other']++; }
  const scored = t.right + t.wrong;
  return { ...t, scored, hitRate: scored ? Math.round(t.right / scored * 1000) / 1000 : null, thin: scored < THIN_BELOW };
}

const isISO = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && validDate(s.slice(0, 4), s.slice(5, 7), s.slice(8, 10));

/** Open calls whose check-by date is before `today`: the owner's to-do queue, longest overdue first. Nothing is scored here. */
export function overdueCalls(calls, today) {
  if (!isISO(today)) return [];
  return (calls ?? []).filter(c => c.status === 'open' && !c.outcomeText && isISO(c.checkByDate) && c.checkByDate < today)
    .map(c => ({ ...c, daysOverdue: dayNum(today) - dayNum(c.checkByDate) }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue || str(a.date).localeCompare(str(b.date)));
}

/**
 * calls -> the ledger. A call made jointly ("AP / BD") counts once in `all` and in its source, and once for EACH speaker in bySpeaker,
 * so the speaker rows can add up to more than the total.
 */
export function buildLedger(calls, { today = null } = {}) {
  const seen = new Set(), list = [];
  for (const c of calls ?? []) { if (!c || seen.has(c.id)) continue; seen.add(c.id); list.push(c); }
  list.sort((a, b) => str(b.date).localeCompare(str(a.date)) || str(a.speaker).localeCompare(str(b.speaker)) || a.id.localeCompare(b.id));
  const bySp = new Map(), bySrc = new Map();
  for (const c of list) {
    for (const s of c.speakers?.length ? c.speakers : ['?']) {
      if (!bySp.has(s)) bySp.set(s, { calls: [], name: null, sources: new Set() });
      const g = bySp.get(s); g.calls.push(c); g.sources.add(c.source);
      if (!g.name && c.speakers?.length === 1 && c.speakerName) g.name = c.speakerName;
      if (!g.name && c.speakers?.length > 1) { const nm = str(c.speakerName).split(' / ')[c.speakers.indexOf(s)]; if (nm && nm !== s) g.name = nm; }
    }
    if (!bySrc.has(c.source)) bySrc.set(c.source, []);
    bySrc.get(c.source).push(c);
  }
  const order = (a, b) => b.n - a.n || str(a.speaker ?? a.source).localeCompare(str(b.speaker ?? b.source));
  const bySpeaker = [...bySp].map(([speaker, g]) => ({ speaker, speakerName: g.name ?? (speaker === '?' ? 'Not named' : speaker), sources: [...g.sources].sort(), ...tally(g.calls) })).sort(order);
  const bySource = [...bySrc].map(([source, cs]) => ({ source, label: SOURCES[source]?.label ?? source, ...tally(cs) })).sort(order);
  const overdue = overdueCalls(list, today);
  return { calls: list, tallies: { all: tally(list), bySpeaker, bySource }, overdue,
    undatedOpen: list.filter(c => c.status === 'open' && !c.checkByDate).length };
}

const fin = v => typeof v === 'number' && Number.isFinite(v);
/**
 * helix/scores/_summary.json (js/terminal/helixScoreCore.js mergeSummary) -> the separate Helix panel. These are the morning broadcast's checkable
 * DESCRIPTIONS scored at the close by rule, not market calls, so they never enter the ledger's calls or tallies. null when there is no summary.
 */
export function helixPanel(summary) {
  if (!summary || typeof summary !== 'object' || !summary.kinds) return null;
  const row = (id, k) => ({ id, label: k?.label ?? id, rule: k?.rule ?? null, n: fin(k?.n) ? k.n : 0, hits: fin(k?.hits) ? k.hits : 0, days: fin(k?.days) ? k.days : null,
    rate: fin(k?.rate) ? k.rate : null, lo: fin(k?.lo) ? k.lo : null, hi: fin(k?.hi) ? k.hi : null, chancePerMember: fin(k?.chancePerMember) ? k.chancePerMember : null });
  return { from: summary.from ?? null, to: summary.to ?? null, nDays: fin(summary.nDays) ? summary.nDays : null, updatedAt: summary.updatedAt ?? null,
    all: summary.all ? row('all', { label: 'All kinds', ...summary.all }) : null,
    kinds: Object.entries(summary.kinds).map(([id, k]) => row(id, k)),
    note: 'What Helix described in the morning, checked by rule against the close. Descriptions, not market calls, so it sits apart from the scoreboard.' };
}
