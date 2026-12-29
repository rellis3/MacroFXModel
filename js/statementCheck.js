// js/statementCheck.js: a central-bank statement's written headline against the bank's own record. PURE, code only. Tested in js/deskFactCheck.test.mjs.
// WHY (2026-12-25): the board said the ECB "stopped cutting, a hold after the last meeting's 25bp cut" (that meeting raised rates) and called the Bank of Canada's rise "a
// modestly hawkish cut". The board (js/terminal/cbBoardCore.js) and the core (js/core/cbLanguage.js) read their headlines through this one check.
const fin = Number.isFinite;
const HIKE = /\b(?:hik(?:es?|ed|ing)|rais(?:es?|ed|ing)|increas(?:es?|ed))\b/i, CUT = /\b(?:cuts?|cutting|lower(?:s|ed)|reduc(?:es?|ed))\b/i, HOLD = /\b(?:holds?|held|unchanged|maintain(?:s|ed))\b/i;
/** What the headline says the bank DID: its first action word that is not a wish, a vote or a denial. 1 hike, -1 cut, 0 hold, null none. */
export function actionOf(headline) {
  const h = String(headline ?? '').split(/[—–;,]| but | and /)[0];
  if (/\b(?:stopped|finished|done|ended) (?:cutting|hiking|raising)\b/i.test(h)) return 0;
  const i = [[HIKE, 1], [CUT, -1], [HOLD, 0]].map(([re, v]) => [h.search(re), v]).filter(([p]) => p >= 0).sort((a, b) => a[0] - b[0]);
  return i.length ? i[0][1] : null;
}
const ACT = { 1: 'a rise', 0: 'a hold', '-1': 'a cut' };
const dmy = d => { const t = new Date(`${d}T12:00:00Z`); return Number.isNaN(+t) ? d : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };
/**
 * A statement headline against the bank's own record. decision = { date, rate, prev } for THIS meeting (or null), prior = what the bank did at the meeting before (1/0/-1/null).
 * Two faults: the decision itself called by the opposite word ("hikes ... a modestly hawkish cut"), and the last meeting's move given the wrong way ("the last meeting's
 * 25bp cut" after a rise). A failing headline becomes a data line. Returns { headline, failed }.
 */
export function checkStatement(headline, { bank = 'The bank', date = null, decision = null, prior = null } = {}) {
  const h = String(headline ?? ''); if (!h) return { headline, failed: null };
  const held = fin(decision?.rate) && fin(decision?.prev) && decision.date === date ? Math.sign(+(decision.rate - decision.prev).toFixed(4)) : null, act = held ?? actionOf(h);
  let bad = null;
  const last = /\b(?:last|previous|prior) meeting's (?:\d+ ?bp |quarter-point )?(cut|hike|rise|increase|hold)\b/i.exec(h);
  if (last && prior != null) { const said = /cut/i.test(last[1]) ? -1 : /hold/i.test(last[1]) ? 0 : 1; if (said !== prior) bad = { found: last[0], held: `the meeting before was ${ACT[prior]}` }; }
  const as = /\b(?:hawkish|dovish)(?:[- ]\w+)? (cut|hike)\b/i.exec(h);
  if (!bad && as && act != null && (/cut/i.test(as[1]) ? -1 : 1) !== act && !/\b(?:no|not|than|risk of|toward)\b/i.test(h.slice(Math.max(0, as.index - 20), as.index))) bad = { found: as[0], held: `the decision was ${ACT[act]}` };
  if (!bad && held != null && actionOf(h) != null && actionOf(h) !== held) bad = { found: `${ACT[actionOf(h)]} in the headline`, held: `the decision was ${ACT[held]}` };
  if (!bad) return { headline, failed: null };
  const line = held != null ? `${bank} ${held > 0 ? 'raised' : held < 0 ? 'cut' : 'held'} its policy rate ${held ? `to ${decision.rate}% from ${decision.prev}%` : `at ${decision.rate}%`}${date ? ` on ${dmy(date)}` : ''}.`
    : `${bank} statement${date ? ` of ${dmy(date)}` : ''}.`;   // no decision on file: the action is not restated from the text that just failed
  return { headline: `${line} The written summary got this decision wrong, so only the decision is given.`, failed: { rule: 'wrong-action', text: h, ...bad } };
}

/**
 * A note about the votes that calls the last meeting's dissents a push for a BIGGER move when that meeting was a hold (2026-12-29: "removes the prior hawkish push for a
 * bigger hike" after a hold with votes for a hike). There was no move to enlarge, so the note is kept and corrected beside it. prior = what the bank did then (1/0/-1/null).
 */
export function noteFix(text, prior) {
  const t = String(text ?? '');
  if (prior !== 0 || !/\b(?:bigger|larger|deeper) (?:hike|cut|move|rise|increase)\b/i.test(t)) return text;
  return `${t}${/[.!?…]$/.test(t) ? '' : '.'} (Correction: the meeting before was a hold, so those votes were for a move at all, not for a bigger one.)`;
}
/** Every read of one bank, oldest first ([{ date, headline }]), each held to the action before it. decision = the latest decision on file. Returns { date: { headline, failed } }. */
export function checkStatements(rows, { bank, decision = null } = {}) {
  const out = {}; let prior = null;
  for (const r of rows ?? []) { out[r.date] = checkStatement(r.headline, { bank, date: r.date, decision: decision?.date === r.date ? decision : null, prior }); prior = out[r.date].failed ? prior : actionOf(r.headline); if (out[r.date].failed && decision?.date === r.date) prior = Math.sign(decision.rate - decision.prev); }
  return out;
}
