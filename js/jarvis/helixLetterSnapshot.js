// js/jarvis/helixLetterSnapshot.js: ONE PRICE SNAPSHOT PER EDITION (owner, 2026-12-28: "consistency is key in all the data I share with friends, otherwise they
// question me").
//
// WHY. A daily Letter is put together from parts written minutes apart: the day's story (stored when the desk wrote it), the programme's sections (written when the
// plan was made) and the edition's own board, awards and Editor text (read when the edition is built). Each took the session's moves at its own minute, so one issue
// said soybeans "fell 1.34%, about 1.9 times its usual day" in the standfirst, "dropped 1.3%, 1.8 times" in a section and "−1.29%, 1.8×" in the awards, and gave
// dollar-yen as up 0.36%, 0.37% and 0.42%. None was wrong when written. Together they read as three answers.
//
// WHAT IT DOES. The edition's own board (e.markets: each market's move since midnight London in percent, `oc`, and in usual days, `x`) is the one snapshot. In the
// written parts, a sentence that names a market and then gives its session move is brought to that snapshot: the percent, and the "times its usual day" figure after
// it. Only a figure that is plainly the SAME quantity read a few minutes apart is touched: within MAX_PCT of the board's percent (MAX_X for the multiple), in a
// sentence that is not about another window (a week, twenty sessions, the half hour after a release) or about the size of a usual day (SIZE). The words, the direction and the decimals written stay as they
// were. A figure further away than that is another quantity, or a real disagreement, and is left for the reader's eye and the consistency check.
//
// Pure: no fetch, no clock. Tested in js/jarvis/helixLetterSnapshot.test.mjs.
import { sentencesOf } from './helixConsistency.js';

export const MAX_PCT = 0.25, MAX_X = 0.4;
const OTHER_WINDOW = /\b(?:week|weeks|month|months|year|years|yesterday|(?:\d+|two|three|five|ten|twenty) sessions|minutes? (?:after|before|later)|in the \d+ minutes|hours? (?:after|before|later)|since (?!midnight|the open|00:00)|over the (?:past|last)|on the day before)\b/i;
// A sentence about how big a day usually is holds sizes, not moves (31 Dec 2026: "gold about 1.6%", the forecast median range, was rewritten to gold's move, 1.4%).
// "about 1.9 times its usual day" is a move and is not caught here.
const SIZE = /\b(?:(?:day|daily|median|usual|normal|typical|expected|forecast|average) ranges?|high[- ]to[- ]low|forecast median|normal day (?:for|in|on)\b[^.;\d]{0,40}\b(?:is|covers|runs|means|spans))\b/i;
const LONG = { 'can dollar': 'canadian dollar', 'aus dollar': 'australian dollar', 'nz dollar': 'new zealand dollar' };
const esc = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
const dp = s => (String(s).split('.')[1] ?? '').length;

/** The ways a market is written: its board name, the pair with a dash, a space or "against the", the long country names, and the key as AAA/BBB and AAABBB. */
export function aliasesOf(m) {
  const name = String(m?.name ?? '').toLowerCase().trim(), key = String(m?.key ?? '').toUpperCase(), out = new Set();
  if (name) {
    const forms = [name, ...Object.entries(LONG).filter(([k]) => name.includes(k)).map(([k, v]) => name.split(k).join(v))];
    for (const f of forms) {
      if (f.includes(' / ')) { const [a, b] = f.split(' / '); for (const j of ['-', ' ', ' / ', '/', ' against the ', ' against ']) out.add(`${a}${j}${b}`); }
      else { out.add(f); if (f.endsWith('s')) out.add(f.slice(0, -1)); }   // "soybeans" and "soybean"
    }
  }
  if (/^[A-Z]{6}$/.test(key)) { out.add(`${key.slice(0, 3)}/${key.slice(3)}`.toLowerCase()); out.add(key.toLowerCase()); }
  return [...out].filter(a => a.length >= 3).sort((a, b) => b.length - a.length);
}

/** One sentence against the board. Returns { text, changes: [{ market, what, from, to }] }. */
export function alignSentence(sentence, markets) {
  const s = String(sentence ?? ''), changes = [];
  if (!s || OTHER_WINDOW.test(s) || SIZE.test(s)) return { text: s, changes };
  // every mention, longest alias first, so "Canadian dollar-yen" is not also read as "dollar-yen"
  const taken = [], hits = [];
  for (const { m, a } of markets.flatMap(m => m._al.map(a => ({ m, a }))).sort((p, q) => q.a.length - p.a.length)) {
    const rx = new RegExp(`(?<![a-z])${esc(a)}(?![a-z])`, 'gi'); let x;
    while ((x = rx.exec(s))) { const at = x.index, end = at + x[0].length; if (taken.some(([p, q]) => at < q && end > p)) continue; taken.push([at, end]); hits.push({ m, end }); }
  }
  hits.sort((a, b) => a.end - b.end);
  const edits = [];
  for (let i = 0; i < hits.length; i++) {
    const { m, end } = hits[i], stop = Math.min(hits[i + 1] ? hits[i + 1].end - 1 : s.length, end + 90), seg = s.slice(end, stop);
    const p = /(\d+(?:\.\d+)?)(\s?%| percent)/.exec(seg); if (!p || !Number.isFinite(m.oc)) continue;
    const want = Math.abs(m.oc), was = Number(p[1]);
    if (Math.abs(was - want) > MAX_PCT) continue;                       // another quantity, or a real disagreement: not ours to touch
    const to = want.toFixed(dp(p[1]));
    if (to !== p[1] && Number(to) > 0) edits.push({ at: end + p.index, len: p[1].length, to, market: m.name, what: 'percent', from: p[1] });
    // the multiple of a usual day that follows the percent, in the same stretch
    const after = seg.slice(p.index + p[0].length), t = /(\d+(?:\.\d+)?)(?=\s?(?:×|x\b| times))/.exec(after);
    if (t && Number.isFinite(m.x) && Math.abs(Number(t[1]) - Math.abs(m.x)) <= MAX_X) {
      const tx = Math.abs(m.x).toFixed(dp(t[1]));
      if (tx !== t[1] && Number(tx) > 0) edits.push({ at: end + p.index + p[0].length + t.index, len: t[1].length, to: tx, market: m.name, what: 'usual days', from: t[1] });
    }
  }
  let text = s;
  for (const e of edits.sort((a, b) => b.at - a.at)) { text = text.slice(0, e.at) + e.to + text.slice(e.at + e.len); changes.push({ market: e.market, what: e.what, from: e.from, to: e.to }); }
  return { text, changes: changes.reverse() };
}

/** A whole text field: sentence by sentence, joined as it was. */
export function alignText(text, markets) {
  const t = String(text ?? ''); if (!t.trim()) return { text: t, changes: [] };
  const changes = []; let out = t;
  for (const s of sentencesOf(t)) { const r = alignSentence(s, markets); if (r.changes.length) { out = out.split(s).join(r.text); changes.push(...r.changes); } }
  return { text: out, changes };
}

/** The written parts of a daily edition that quote session moves. The video's own title is the recording's and is left as spoken. */
const FIELDS = e => [
  ...(e.standfirst ?? []).map((_, i) => [e.standfirst, i, `standfirst ${i + 1}`]),
  ...(e.lead ?? []).map((_, i) => [e.lead, i, `lead ${i + 1}`]),
  ...(e.sections ?? []).flatMap(sec => (sec.items ?? []).map(it => [it, 'text', `section ${sec.name ?? sec.id ?? ''}`])),
  ...(e.story ? [[e.story, 'headline', 'story headline'], [e.story, 'say', 'story'], ...(e.story.stories ?? []).flatMap(x => [[x, 'title', 'story card'], [x, 'text', 'story card']])] : []),
  ...(e.leadMove ? [[e.leadMove, 'headline', 'lead move'], [e.leadMove, 'line', 'lead move']] : []),
];

/**
 * Bring an edition's written session moves to its own board. Changes `e` in place and returns { changed, changes: [{ where, market, what, from, to }] }.
 * An edition with no board (a weekly, a special) is left alone.
 */
export function oneSnapshot(e) {
  const markets = (e?.markets ?? []).filter(m => m?.name && Number.isFinite(m.oc)).map(m => ({ ...m, _al: aliasesOf(m) }));
  const all = [];
  if (!markets.length) return { changed: 0, changes: all };
  for (const [obj, key, where] of FIELDS(e)) {
    if (typeof obj?.[key] !== 'string') continue;
    const r = alignText(obj[key], markets);
    if (r.changes.length) { obj[key] = r.text; all.push(...r.changes.map(c => ({ where, ...c }))); }
  }
  return { changed: all.length, changes: all };
}
