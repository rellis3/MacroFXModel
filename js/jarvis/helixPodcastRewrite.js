// js/jarvis/helixPodcastRewrite.js: ONE TARGETED REWRITE BEFORE RECORDING (owner, 2026-12-21: "build one rewrite and then compare which is the best before
// recording. Don't constantly build a loop of rewriting, just a single rewrite if context is missing or if the listener only partly got it, with targeted fixes").
//
// After a podcast script is written, the checks (context rules, claims check, listener) run BEFORE the laptop gets it. When they find missing context or a
// listener who only partly got it (or worse), the writer gets ONE call with the original script and the exact list of what went wrong, and answers with LINE EDITS only
// (changed lines and added lines; an edit that breaks a rule on its own is left out). The result must pass the same fact gate, keep every number the original says and stay within 70-130% of its length; then the checks run on it too, and the script with fewer problems
// is the one recorded. A tie, a failed check, a failed or missing call: the original goes out exactly as before. Never a second rewrite. Pure: no I/O.
import { SYSTEM_RULES, CHAPTERS, KINDS, SPEAKERS, castLine, seatOf, polishCheck, lint, numbersIn, matchNumber, allowedFrom, wordCount, termsIn, glossEntry } from './helixPodcastCore.js';
import { gradeCheck } from './helixChecksReview.js';

export const REWRITE_VERSION = 1;
const clip = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const isCtxClaim = x => x?.problem === 'missing-context';

/** Do the checks call for the one rewrite? { go, why[] }: context missing (the rules or the claims check), or the listener did not fully get it. */
export function needsRewrite(checks) {
  const why = [];
  if (checks?.context?.length) why.push(`context missing: ${checks.context.map(x => x.topic).join(', ')}`);
  const ctxClaims = (checks?.claims?.items ?? []).filter(isCtxClaim);
  if (ctxClaims.length) why.push(`claims check: ${ctxClaims.length} missing context`);
  const j = checks?.listener?.judged;
  if (j && (j.verdict === 'partial' || j.verdict === 'mismatch' || j.misled === 'mild' || j.misled === 'serious')) why.push(`listener: ${j.verdict}${j.misled && j.misled !== 'none' ? `, ${j.misled}ly misled` : ''}`);
  return { go: why.length > 0, why };
}

/** The targeted fix list from the checks: each item names the place (a quote) and what to do. rules: the context rules ({ id, topic, note }) for their figures. */
export function rewriteFixes(checks, rules = []) {
  const out = [], note = new Map((rules ?? []).map(r => [r.id, r.note]));
  for (const c of checks?.context ?? []) out.push(`Wherever ${c.topic} comes up, also say ${c.missing.join(' and ')}, in plain words${note.get(c.id) ? ` (the figures: ${clip(note.get(c.id), 400)})` : ''}.`);
  for (const x of checks?.claims?.items ?? []) {
    if (x?.severity !== 'high' && x?.severity !== 'medium') continue;
    out.push(`At "${clip(x.quote, 160)}": ${x.problem}${x.why ? ` (${clip(x.why, 200)})` : ''}.${x.fix ? ` Fix: ${clip(x.fix, 240)}` : ''}`);
  }
  const L = checks?.listener;
  if (L?.judged?.gap) out.push(`A listener heard this differently from what was meant: ${clip(L.judged.gap, 300)}${L.judged.fix ? ` Fix: ${clip(L.judged.fix, 300)}` : ''}`);
  for (const t of L?.heard?.lost ?? []) {
    // a term the bank covers gets the bank's tested explanation, not one invented live (2026-12-21)
    const bank = termsIn(t.quote).map(glossEntry).filter(Boolean).slice(0, 2);
    const how = bank.length ? bank.map(g => `"${g.term}" is ${g.plain}${g.like ? `; everyday comparison: ${g.like}` : ''}`).join('. ') : '';
    out.push(`A learner did not follow "${clip(t.quote, 80)}"${t.why ? ` (${clip(t.why, 160)})` : ''}: explain it in plain words, with a short everyday example, the first time it is said.${how ? ` Use this: ${clip(how, 500)}.` : ''}`);
  }
  return out.slice(0, 20);
}

/** { system, prompt, maxTokens } for the one rewrite. EDITS ONLY (2026-12-21: a whole-script rewrite came back 17% longer with new problems): the script goes out
 *  with numbered lines, and the writer answers with the lines it changes and the lines it adds, nothing else, so every untouched line stays as it was. */
export function rewritePrompt(segs, pack, fixes) {
  const own = (segs ?? []).filter(s => s.chapter !== CHAPTERS.signoff).map((s, i) => ({ n: i, chapter: s.chapter, speaker: seatOf(s.speaker), text: s.text }));
  const facts = (pack?.facts ?? []).filter(f => f.seg !== 'signoff').map(f => ({ chapter: CHAPTERS[f.seg] ?? f.seg, say: f.say }));
  const system = [SYSTEM_RULES,
    'THIS TIME YOU ARE EDITING a finished script, not writing one. Checks found the problems listed. Fix each one at the line where it happens: change that line, or add a line or two after it (a plain definition with an everyday example, the missing context, a clearer sentence). Touch nothing else.',
    'Every number in a line you change must still be in it. Use only numbers from the fact pack; if a fix needs a figure that is not there, say it in words. Never the banned words. Keep each speaker in their role; an added line may be any cast member in that chapter.',
    'Reply with JSON only: {"edits":[{"n":<line number>,"text":"<the whole new line>"}],"add":[{"after":<line number>,"speaker":"<cast name>","text":"..."}]}. Lines you do not list stay exactly as they are.'].join('\n');
  const prompt = [`The ${KINDS[pack?.kind] ?? ''} episode${pack?.topic?.title ? ` on ${pack.topic.title}` : ''}, ${wordCount(own)} words, for learners.`, castLine(pack?.kind),
    'WHAT TO FIX:', ...fixes.map((f, i) => `${i + 1}. ${f}`),
    'FACT PACK (every number you may say is in these sentences):', JSON.stringify(facts),
    'THE SCRIPT (numbered lines):', JSON.stringify(own)].join('\n');
  return { system, prompt, maxTokens: 12000 };
}

const parseObj = (reply, parseJson) => {
  if (reply && typeof reply === 'object' && (Array.isArray(reply.edits) || Array.isArray(reply.add))) return reply;
  const t = typeof reply === 'string' ? reply : reply?.text ?? '';
  try { return parseJson ? parseJson(t) : JSON.parse(String(t).replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')); } catch { return null; }
};
/** Does one line keep the rules on its own: no banned phrase, every number in the pack, and (for a changed line) every number the old line said? */
function lineOk(text, allowed, old = null) {
  if (lint(text).length) return false;
  const nums = numbersIn(text);
  if (!nums.every(n => matchNumber(n, allowed))) return false;
  if (old != null) { const have = new Set(nums.map(n => String(Math.abs(n.value)))); if (numbersIn(old).some(n => !have.has(String(Math.abs(n.value))))) return false; }
  return String(text).trim().length >= 10;
}

/** The edits applied and checked: { ok, segs, why, applied, reverted }. An edit or added line that breaks a rule on its own is left out (the original line stays);
 *  the whole script must then pass the fact gate and keep every number, within 70-130% of the length. The original sign-off is kept. */
export function acceptRewrite(orig, reply, pack, parseJson = null) {
  if (reply?.stop_reason === 'max_tokens') return { ok: false, why: 'the reply was cut off' };
  const j = parseObj(reply, parseJson);
  if (!j || (!Array.isArray(j.edits) && !Array.isArray(j.add))) return { ok: false, why: 'no edits' };
  const own = orig.filter(s => s.chapter !== CHAPTERS.signoff), sign = orig.filter(s => s.chapter === CHAPTERS.signoff), allowed = allowedFrom(pack);
  const lines = own.map(s => ({ ...s, speaker: seatOf(s.speaker) })), after = new Map(), reverted = [];
  let applied = 0;
  for (const e of j.edits ?? []) {
    const n = Number(e?.n), t = String(e?.text ?? '').trim();
    if (!Number.isInteger(n) || !lines[n]) continue;
    if (!lineOk(t, allowed, own[n].text)) { reverted.push({ n, text: t.slice(0, 160) }); continue; }
    lines[n] = { ...lines[n], text: t }; applied++;
  }
  for (const a of j.add ?? []) {
    const n = Number(a?.after), sp = String(a?.speaker ?? '').trim().toUpperCase(), t = String(a?.text ?? '').trim();
    if (!Number.isInteger(n) || !lines[n] || !SPEAKERS.includes(sp)) continue;
    if (!lineOk(t, allowed)) { reverted.push({ after: n, text: t.slice(0, 160) }); continue; }
    (after.get(n) ?? after.set(n, []).get(n)).push({ chapter: lines[n].chapter, speaker: seatOf(sp), text: t }); applied++;
  }
  if (!applied) return { ok: false, why: reverted.length ? 'every edit broke a rule' : 'no edits', reverted };
  const segs = [...lines.flatMap((s, i) => [s, ...(after.get(i) ?? [])]), ...sign];
  const c = polishCheck(orig, segs, pack);
  return c.ok ? { ok: true, segs, why: null, applied, reverted } : { ok: false, why: c.why, violations: (c.gate?.violations ?? []).slice(0, 6), applied, reverted };
}

/**
 * What the learner's lost terms say about the term bank: { relearn: [bank terms the episode treated as known that a learner still got lost on], missed: [{ quote, why }]
 * the bank does not cover yet }. known: the terms the pack treated as already explained. Pure.
 */
export function lostTerms(checks, known = []) {
  const k = new Set(known ?? []), relearn = new Set(), missed = [];
  for (const t of checks?.listener?.heard?.lost ?? []) {
    const hit = termsIn(t?.quote);
    if (!hit.length) { missed.push({ quote: clip(t?.quote, 140), why: clip(t?.why, 200) }); continue; }
    for (const term of hit) if (k.has(term)) relearn.add(term);
  }
  return { relearn: [...relearn], missed };
}

/** A number for how much the checks found (lower is better): context and serious claims weigh most, then the listener, then lost terms. */
export function problemScore(checks) {
  const items = checks?.claims?.items ?? [], j = checks?.listener?.judged;
  return 10 * (checks?.context?.length ?? 0) + 10 * items.filter(x => x.severity === 'high').length + 3 * items.filter(x => x.severity === 'medium').length
    + ({ mismatch: 10, partial: 4 }[j?.verdict] ?? 0) + ({ serious: 10, mild: 4 }[j?.misled] ?? 0) + (checks?.listener?.heard?.lost?.length ?? 0);
}
const RANK = { green: 0, amber: 1, red: 2 };
/** Which script goes out: 'rewrite' only when every check ran on it and it is better (a lower grade, or the same grade with a lower score). */
export function pickBetter(before, after, audience = 'learner') {
  const g0 = gradeCheck(before, { audience }), g1 = gradeCheck(after, { audience }), s0 = problemScore(before), s1 = problemScore(after);
  const ran = after?.claims && !after.claims.error && after?.listener?.judged;
  const better = ran && (RANK[g1.grade] < RANK[g0.grade] || (RANK[g1.grade] === RANK[g0.grade] && s1 < s0));
  return { pick: better ? 'rewrite' : 'original', why: !ran ? 'a check did not run on the rewrite' : better ? 'the rewrite has fewer problems' : 'the rewrite is no better',
    before: { grade: g0.grade, score: s0, reasons: g0.reasons }, after: { grade: g1.grade, score: s1, reasons: g1.reasons } };
}
