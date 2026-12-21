// js/jarvis/helixChecksReview.js: THE PROGRAMME CHECKS, GRADED AND REVIEWED (owner, 2026-12-19: "How do we alert to a badly written podcast script ... I don't mind
// for a short term but I want this reviewed on a periodic basis.")
//
// Every podcast script and every morning story already goes through the checks (the context rules, the claims check, the listener: js/jarvis/helixPodcast.js
// shadowChecks, server.js _hsBuild). This file turns one record into a grade, and a week of records into a review:
//   RED   = would be stopped if the checks were live: a number without its context, a high-severity claim, or the listener got the wrong message
//           (mismatch, or seriously misled). Sent to Telegram at once (one line), so a bad episode can be pulled.
//   AMBER = worth reading in the review: partly understood or mildly misled, a medium claim, a learner lost on three or more terms, or a check that did not run.
//   GREEN = nothing found. (Not "good": the checks only see what they are built to see.)
// The weekly review lists every programme with its grade and reason, the terms learners kept getting lost on, the claim problems that repeat, and the
// listener's suggested fixes. Pure: no I/O. server.js reads the records, sends and stores.

export const REVIEW_VERSION = 1;
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
import { termsIn } from './helixPodcastCore.js';
export const LOST_AMBER = 3;      // a learner lost on this many terms in one programme is worth a look

/** One programme's grade. rec = a podcast check record ({ context, claims, listener }) or a story record ({ claims, listener }); audience 'learner' | 'desk'. */
export function gradeCheck(rec, { audience = 'learner' } = {}) {
  const red = [], amber = [];
  const ctx = Array.isArray(rec?.context) ? rec.context : [];
  if (ctx.length) red.push(`a number without its context (${ctx.map(x => x.topic).join(', ')})`);
  const items = Array.isArray(rec?.claims?.items) ? rec.claims.items : [];
  const high = items.filter(x => x?.severity === 'high'), med = items.filter(x => x?.severity === 'medium');
  if (high.length) red.push(`claims check: ${high.length} serious (${clip(high[0].problem, 90)})`);
  if (med.length) amber.push(`claims check: ${med.length} medium (${clip(med[0].problem, 90)})`);
  if (!rec?.claims || rec.claims.error) amber.push(`the claims check did not run${rec?.claims?.error ? ` (${clip(rec.claims.error, 60)})` : ''}`);
  const L = rec?.listener, j = L?.judged;
  if (!L || L.error || !j) amber.push(`the listener did not run${L?.error ? ` (${clip(L.error, 60)})` : ''}`);
  else {
    if (j.verdict === 'mismatch' || j.misled === 'serious') red.push(`the listener got the wrong message${j.gap ? `: ${clip(j.gap, 140)}` : ''}`);
    else if (j.verdict === 'partial' || j.misled === 'mild') amber.push(`the listener only partly got it${j.gap ? `: ${clip(j.gap, 140)}` : ''}`);
    const lost = L.heard?.lost ?? [];
    if (audience === 'learner' && lost.length >= LOST_AMBER) amber.push(`a learner was lost on ${lost.length} terms (${lost.slice(0, 3).map(x => `"${clip(x.quote, 30)}"`).join(', ')})`);
  }
  return { grade: red.length ? 'red' : amber.length ? 'amber' : 'green', reasons: [...red, ...amber] };
}

/** The Telegram line for a RED programme (sent once, when its checks finish). */
export function alertText({ id, what, grade, reasons }) {
  if (grade !== 'red') return null;
  return `🔴 <b>Programme check</b>: ${esc(what)} (${esc(id)})\n${reasons.slice(0, 3).map(r => `• ${esc(r)}`).join('\n')}\n<i>Shadow: nothing was stopped. Read it before it goes out, or pull it.</i>`;
}

const normTerm = q => String(q ?? '').toLowerCase().replace(/["'“”‘’.,:;!?()]/g, '').replace(/\s+/g, ' ').trim();

/** A week's review. entries = [{ id, date, kind, what, audience, rec }]. Returns { counts, rows, jargon, claims, fixes, text, md }. */
export function weekReview(entries, { from, to } = {}) {
  const rows = (entries ?? []).filter(e => e?.rec).map(e => ({ id: e.id, date: e.date, kind: e.kind, what: e.what, audience: e.audience, ...gradeCheck(e.rec, { audience: e.audience }),
    verdict: e.rec.listener?.judged?.verdict ?? null, feeling: e.rec.listener?.heard?.feeling ?? null, fix: e.rec.listener?.judged?.fix || null,
    rewrite: e.rec.rewrite?.wanted ? (e.rec.rewrite.pick ?? (e.rec.rewrite.skipped ? 'skipped' : 'failed')) : null })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const counts = { red: 0, amber: 0, green: 0 }; for (const r of rows) counts[r.grade]++;
  // the terms learners got lost on, across programmes: a term lost in two or more is a teaching gap, not a one-off
  const lost = new Map();
  for (const e of entries ?? []) if (e?.audience === 'learner') for (const x of e.rec?.listener?.heard?.lost ?? []) { const k = normTerm(x.quote); if (!k) continue; const o = lost.get(k) ?? { term: clip(x.quote, 60), n: 0, ids: [], bank: termsIn(x.quote) }; o.n++; o.ids.push(e.id); lost.set(k, o); }
  const jargon = [...lost.values()].sort((a, b) => b.n - a.n).slice(0, 12);
  const prob = new Map();
  for (const e of entries ?? []) for (const x of e.rec?.claims?.items ?? []) { const k = clip(x.problem, 80); const o = prob.get(k) ?? { problem: k, n: 0, high: 0 }; o.n++; if (x.severity === 'high') o.high++; prob.set(k, o); }
  const claims = [...prob.values()].sort((a, b) => b.high - a.high || b.n - a.n).slice(0, 8);
  // the one rewrite before recording (2026-12-21): how often it was wanted, and how often the rewrite was the better script
  const rw = { wanted: rows.filter(r => r.rewrite).length, kept: rows.filter(r => r.rewrite === 'rewrite').length, original: rows.filter(r => r.rewrite === 'original').length, failed: rows.filter(r => r.rewrite === 'failed' || r.rewrite === 'skipped').length };
  const fixes = rows.filter(r => r.grade !== 'green' && r.fix).map(r => ({ id: r.id, fix: r.fix })).slice(0, 8);
  const span = from && to ? `${from} to ${to}` : '';
  const dot = { red: '🔴', amber: '🟠', green: '🟢' };
  const text = [`📋 <b>Programme checks: the week</b>${span ? ` (${span})` : ''}`,
    rows.length ? `${rows.length} checked: ${counts.red} red, ${counts.amber} amber, ${counts.green} green` : 'Nothing was checked this week.',
    ...rows.filter(r => r.grade !== 'green').slice(0, 10).map(r => `${dot[r.grade]} ${esc(r.date)} ${esc(r.what)}: ${esc(r.reasons[0] ?? '')}`),
    jargon.filter(x => x.n >= 2).length ? `\n<b>Learners lost on, more than once:</b> ${jargon.filter(x => x.n >= 2).slice(0, 8).map(x => `${esc(x.term)} (${x.n})`).join(', ')}` : '',
    jargon.some(x => !x.bank.length) ? `<b>Not in the term bank yet:</b> ${jargon.filter(x => !x.bank.length).slice(0, 6).map(x => esc(x.term)).join(', ')}` : '',
    rw.wanted ? `<b>One rewrite:</b> wanted ${rw.wanted}, rewrite kept ${rw.kept}, original kept ${rw.original}, could not run ${rw.failed}` : '',
    claims.length ? `<b>Claim problems:</b> ${claims.slice(0, 3).map(x => `${esc(x.problem)} (${x.n})`).join('; ')}` : '',
    '<i>Shadow checks: nothing was stopped. The full review is at /api/helix/checks/review.</i>'].filter(Boolean).join('\n');
  const md = [`# Programme checks${span ? `, ${span}` : ''}`, '', `${rows.length} programmes checked: ${counts.red} red, ${counts.amber} amber, ${counts.green} green. Shadow: nothing was stopped.`, '',
    '| Date | Programme | Audience | Grade | Listener | Rewrite | Why |', '|---|---|---|---|---|---|---|',
    ...rows.map(r => `| ${r.date} | ${r.what} | ${r.audience} | ${r.grade} | ${r.verdict ?? '-'}${r.feeling ? `, ${r.feeling}` : ''} | ${r.rewrite ?? '-'} | ${r.reasons.join('; ').replace(/\|/g, '/') || '-'} |`), '',
    rw.wanted ? `One rewrite before recording: wanted ${rw.wanted}, the rewrite was kept ${rw.kept}, the original was kept ${rw.original}, could not run ${rw.failed}. Both versions are in each record (helix/checks/podcast/<id>.json, rewrite).` : '', '',
    '## Terms learners got lost on', '', jargon.length ? jargon.map(x => `- ${x.term}: ${x.n} programme${x.n > 1 ? 's' : ''}${x.bank.length ? ` (in the term bank: ${x.bank.join(', ')})` : ' (not in the term bank yet)'}`).join('\n') : '- none', '',
    '## Claim problems', '', claims.length ? claims.map(x => `- ${x.problem}: ${x.n}${x.high ? ` (${x.high} serious)` : ''}`).join('\n') : '- none', '',
    "## The listener's suggested fixes", '', fixes.length ? fixes.map(x => `- ${x.id}: ${x.fix}`).join('\n') : '- none'].join('\n');
  return { v: REVIEW_VERSION, from: from ?? null, to: to ?? null, counts, rewrites: rw, rows, jargon, claims, fixes, text, md };
}
