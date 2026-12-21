// js/jarvis/helixPodcastRewrite.js: ONE TARGETED REWRITE BEFORE RECORDING (owner, 2026-12-21: "build one rewrite and then compare which is the best before
// recording. Don't constantly build a loop of rewriting, just a single rewrite if context is missing or if the listener only partly got it, with targeted fixes").
//
// After a podcast script is written, the checks (context rules, claims check, listener) run BEFORE the laptop gets it. When they find missing context or a
// listener who only partly got it (or worse), the writer gets ONE call with the original script and the exact list of what went wrong. The rewrite must pass the
// same fact gate, keep every number the original says and stay within 70-130% of its length; then the checks run on it too, and the script with fewer problems
// is the one recorded. A tie, a failed check, a failed or missing call: the original goes out exactly as before. Never a second rewrite. Pure: no I/O.
import { SYSTEM_RULES, CHAPTERS, KINDS, castLine, seatOf, parseDialogue, polishCheck, repairScript, factGate, wordCount } from './helixPodcastCore.js';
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
  for (const t of L?.heard?.lost ?? []) out.push(`A learner did not follow "${clip(t.quote, 80)}"${t.why ? ` (${clip(t.why, 160)})` : ''}: explain it in plain words, with a short everyday example, the first time it is said.`);
  return out.slice(0, 20);
}

/** { system, prompt, maxTokens } for the one rewrite: the writer's own rules, the fact pack, the script, and the fixes. */
export function rewritePrompt(segs, pack, fixes) {
  const own = (segs ?? []).filter(s => s.chapter !== CHAPTERS.signoff).map(s => ({ chapter: s.chapter, speaker: seatOf(s.speaker), text: s.text }));
  const facts = (pack?.facts ?? []).filter(f => f.seg !== 'signoff').map(f => ({ chapter: CHAPTERS[f.seg] ?? f.seg, say: f.say }));
  const system = [SYSTEM_RULES,
    'THIS TIME YOU ARE REVISING a finished script, not writing a new one. Checks found the problems listed. Fix each one where it happens, by adding or changing as few lines as needed (a plain definition, a missing line of context, a clearer sentence). Leave every other line exactly as it is, word for word, in the same order. Keep every number the script already says. The chapters, their titles and their order stay the same. The length may grow a little for the fixes, never by more than a quarter.'].join('\n');
  const prompt = [`The ${KINDS[pack?.kind] ?? ''} episode${pack?.topic?.title ? ` on ${pack.topic.title}` : ''}, ${wordCount(own)} words, for learners.`, castLine(pack?.kind),
    'WHAT TO FIX:', ...fixes.map((f, i) => `${i + 1}. ${f}`),
    'FACT PACK (every number you may say is in these sentences; if a fix needs a figure that is not here, say it in words without the number):', JSON.stringify(facts),
    'THE SCRIPT:', JSON.stringify({ segments: own })].join('\n');
  return { system, prompt, maxTokens: pack?.kind === 'weekly' ? 32000 : 24000 };
}

/** The rewrite as script lines, checked against the original: { ok, segs, why }. The original sign-off is kept; the same checks as the conversation pass. */
export function acceptRewrite(orig, reply, pack, parseJson = null) {
  if (reply?.stop_reason === 'max_tokens') return { ok: false, why: 'the reply was cut off' };
  const next = parseDialogue(reply?.text ?? reply, parseJson);
  if (!next.length) return { ok: false, why: 'no lines' };
  const sign = orig.filter(s => s.chapter === CHAPTERS.signoff);
  const segs = [...next.filter(s => s.chapter !== CHAPTERS.signoff), ...sign].map(s => ({ ...s, speaker: seatOf(s.speaker) }));
  const titles = a => [...new Set(a.filter(s => s.chapter !== CHAPTERS.signoff).map(s => s.chapter))].join('|');
  if (titles(segs) !== titles(orig)) return { ok: false, why: 'the chapters changed' };
  const c = polishCheck(orig, segs, pack);
  if (c.ok) return { ok: true, segs, why: null };
  // a stray banned word or a number not in the pack (21 Dec: one "short" threw a whole rewrite away): the same REPAIR as the first draft drops just the failing
  // sentences (no model call), then the same checks again
  if (c.why === 'fact gate') {
    const fixed = repairScript(segs, pack, factGate(segs, pack));
    const c2 = fixed ? polishCheck(orig, fixed.segs, pack) : null;
    if (c2?.ok) return { ok: true, segs: fixed.segs, why: null, repaired: { sentencesDropped: fixed.dropped, violations: (c.gate?.violations ?? []).slice(0, 6) } };
  }
  return { ok: false, why: c.why, violations: (c.gate?.violations ?? []).slice(0, 6) };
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
