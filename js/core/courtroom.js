// js/core/courtroom.js: CORE BRAIN, layer 6 (a view). Surface: THE COURTROOM (courtroom.html).
//
// WHY THIS FILE EXISTS (owner, 2026-12-22: "put a study on trial", cute, and for research papers "why they aren't edge any more").
// Any banked study in the Evidence Book (js/deskEvidence.js) is read out as a small court scene: the claim is the charge, the result text is
// split into sentences and handed to the prosecution, the defence or the clerk, the standard checks are cross-examined, and the judge reads the
// verdict that is ALREADY banked. A paper from the library gets an inquest instead: "why is this not edge any more?".
//
// THE ONE RULE: THE COURT READS, IT DOES NOT THINK. Version 1 makes no model call and no calculation.
//   - Every quoted line is a verbatim substring of the entry's own claim / result / use / doc (or, for a paper, of its desk notes).
//   - Everything else that is "said" is one of the fixed connective phrases in SAY below. Nothing is composed.
//   - The verdict is always deskEvidence.shownVerdict(entry): the court never overturns the book. An entry the code audit reopened is read
//     as UNCONFIRMED, exactly as every other page shows it.
//   - The three piles are sorted by plain keyword rules, not by judgement. A sentence that matches both sides, or neither, or carries a
//     negation next to a "for" word, goes to the neutral record. Which pile a line sits in is theatre; the page says so.
//   - An inquest may only name a cause of death when an exhibit supports it: a line from the paper's own desk notes or a related Evidence Book
//     entry. With no related desk test the ruling is "open: a hypothesis, not a finding". Related tests are matched by shared terms
//     (js/paperCatalog.js deskLinks), so they are "related", never "a replication", and the ruling says that too.
//
// Pure: no DOM, no fetch, no clock, no storage, no Math.random (rng() is seeded). Tested over all entries in js/core/courtroom.test.mjs.

import { shownVerdict } from '../deskEvidence.js';

export const DATASET = 'courtroom', VERSION = 'core-court-1';

export const DOMAINS = ['macro', 'events', 'positioning', 'price', 'volatility', 'execution', 'misc'];
/** The words a verdict card may carry: the four banked words plus UNCONFIRMED (reopened or not traced by the code audit). */
export const VERDICT_WORDS = ['VALIDATED', 'NULL', 'UNDERPOWERED', 'CONTEXT', 'UNCONFIRMED'];
export const VERDICT_GLOSS = {
  VALIDATED: 'Pre-registered, passed, the interval clear of zero.',
  NULL: 'Tested, nothing found, and the design could have found it.',
  UNDERPOWERED: 'Tested, but only a far larger effect than a realistic one could have shown up.',
  CONTEXT: 'A base rate or a description. No claim of prediction.',
  UNCONFIRMED: 'The code audit reopened this study or could not trace it. The banked word is not settled.',
};

// ── sentences ─────────────────────────────────────────────────────────────────

// A full stop after one of these is not the end of a sentence.
const ABBREV = /(?:\b(?:vs|eg|ie|e\.g|i\.e|approx|etc|fig|no|cf|incl|excl|resp|est|avg|min|max|st|dr|mr|al|sec|eq|ref|pp|ca|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)|\b[A-Za-z])\.$/i;
const OPEN = '([{', CLOSE = ')]}';

/**
 * Split a text into sentences. Every piece is a trimmed, VERBATIM substring of the input, in order, no duplicates.
 * Splits on ". " / "! " / "? " when the next character starts a sentence, and on "; ", but never inside brackets (an interval such as
 * "[-0.53, +0.76]" or an aside such as "(n 1,121; halves +0.026 / -0.039)" stays whole). A piece left very long by an unclosed bracket
 * is split again without the bracket rule.
 */
export function sentences(text, { brackets = true, maxLen = 700 } = {}) {
  const s = String(text ?? ''), out = [];
  let depth = 0, start = 0;
  const push = end => { const piece = s.slice(start, end).trim(); if (piece) out.push(piece); start = end; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (brackets) { if (OPEN.includes(c)) depth++; else if (CLOSE.includes(c)) depth = Math.max(0, depth - 1); }
    if (depth > 0) continue;
    const next = s[i + 1], after = s[i + 2];
    if (next !== ' ' && next !== '\n') continue;
    if (c === ';') { push(i + 1); continue; }
    if (c === '.' || c === '!' || c === '?') {
      if (after == null) continue;
      if (!/[A-Z0-9"'“‘(\[+\-−|<>~≥≤$£€%#]/.test(after)) continue;          // "vs. the" is not a break
      if (c === '.' && ABBREV.test(s.slice(Math.max(0, i - 8), i + 1))) continue;
      push(i + 1);
    }
  }
  push(s.length);
  const flat = [];
  for (const p of out) {
    if (brackets && p.length > maxLen) flat.push(...sentences(p, { brackets: false, maxLen })); else flat.push(p);
  }
  const seen = new Set();
  return flat.filter(p => (seen.has(p) ? false : (seen.add(p), true)));
}

// ── the three piles (plain keyword rules; when unsure: the record) ───────────

// Counts AGAINST the claim.
const CON = [
  /\bfail(?:s|ed|ing)?\b/i, /\bno better than\b/i, /\bnot better than\b/i, /\bworse than\b/i, /\b(?:inside|within) (?:the )?noise\b/i,
  /\bbelow (?:the |its |a )?(?:placebo|control|bar|benchmark|base rate|floor|hurdle|threshold|mde)\b/i, /\bunder (?:the |its )?(?:bar|hurdle|threshold)\b/i,
  /\bnot (?:statistically )?significant\b/i, /\binsignificant\b/i, /\bno (?:edge|effect|lift|skill|gain|signal|relationship|difference|evidence)\b/i,
  /\b(?:spans?|straddles?|includes?|crosses|covers?|contains?) zero\b/i, /\bindistinguishable\b/i, /\bnot distinguishable\b/i,
  /\bflip(?:s|ped)? sign\b/i, /\bsign flips?\b/i, /\bcosts? (?:eat|eats|ate|kill|kills|wipe|wipes|erase|erases|exceed|exceeds)\b/i,
  /\bnegative (?:after|net)\b/i, /\bnet negative\b/i, /\bruled out\b/i, /\bdid not (?:pass|hold|survive|replicate|beat|clear)\b/i,
  /\bdoes not (?:pass|hold|survive|replicate|beat|clear)\b/i, /\bnot replicated\b/i, /\bloses? to\b/i, /\blost to\b/i,
  /\bkill condition (?:met|fired|hit)\b/i, /\bdoes not survive\b/i,
];
// Counts FOR the claim. Kept narrow on purpose: "pass" alone is not here, because the book also says "price passed the p90 line", "0/18 pass",
// "11,218 passes" and "pass bar 0.985". Only a registered pass, a capital PASS, or a gate / test / check that passed counts.
const PRO = [
  /\bPASS(?:ES|ED)?\b/, /\bpass(?:es|ed)? as registered\b/i, /\b(?:gates?|tests?|checks?|rule) (?:is |was |were |all )?(?:pass(?:es|ed)?|cleared|met)\b/i,
  /\bclear of zero\b/i, /\bexcludes? zero\b/i, /\babove (?:the |its |a )?(?:placebo|control|bar|benchmark|base rate|hurdle|threshold|mde)\b/i,
  /\bclears? (?:the |its )?(?:bar|hurdle|threshold)\b/i, /\bholds? (?:out of (?:time|sample)|in both halves)\b/i, /\bboth halves (?:positive|agree|hold|pass)\b/i,
  /\bpositive in both halves\b/i, /\bstatistically significant\b/i, /\breplicat(?:es|ed)\b/i,
];
// A "for" word with one of these in the same sentence is not safe to hand to the defence ("the zero control passed", "0/18 pass",
// "worsening on a range clear of zero", "NULL: ...").
const NEGATION = /\b(?:not|no|never|none|neither|nor|without|cannot|fail\w*|zero control|placebos?|controls?|0 of|only|wors\w+|wrong|opposite|but|except|NULL|UNDERPOWERED|null|underpowered|demoted|deflated|post-hoc)\b|n't\b|\b0\s*\/\s*\d|\bwith both halves\b|>=|≥/;
// A "against" word next to one of these is not safe to hand to the prosecution either.
const CON_GUARD = /\bVALIDATED\b|\bvalidated\b|\bcontrols? fail|\bplacebos? fail/;
// A sentence that is only a verdict word ("NULL.", "CONTEXT (audit).") is the record: the verdict is the judge's line, not an exhibit.
const BARE_VERDICT = /^(?:(?:validated|null|underpowered|context|fail|pass|untestable|audit|marginal)\W*)+$/i;

// A signed interval written in the text: "[-0.53, +0.76]" spans zero (against), "[+0.007, +0.092]" is above zero (for), and one wholly below zero gives no cue. Both ends must carry
// a sign, so a ratio interval such as "[1.003, 1.036]" (which is not about zero) is left alone. Mixed intervals in one sentence: the record.
const INTERVAL = /\[\s*([+\-−])\s?\d[\d.,]*\s?[A-Za-z%]{0,3}\s*,\s*([+\-−])\s?\d[\d.,]*[^\]\[]{0,12}\]/g;
export function intervalCue(sentence) {
  let spans = 0, clear = 0, below = 0;
  for (const m of String(sentence ?? '').matchAll(INTERVAL)) { if (m[1] === '+' && m[2] === '+') clear++; else if (m[1] !== '+' && m[2] !== '+') below++; else spans++; }
  if (below) return spans || clear ? 'mixed' : null;      // wholly below zero: good for a loss, bad for a return. The text alone cannot say, so no cue.
  return spans && !clear ? 'spans' : clear && !spans ? 'clear' : spans && clear ? 'mixed' : null;
}

/** Which pile a sentence goes to: 'prosecution' | 'defence' | 'record'. Conservative: both sides, or a negated "for", is the record. */
export function sideOf(sentence) {
  let s = String(sentence ?? '');
  if (BARE_VERDICT.test(s.trim())) return 'record';
  const iv = intervalCue(s);
  if (iv === 'mixed') return 'record';
  let con = iv === 'spans';
  for (const rx of CON) if (rx.test(s)) { con = true; s = s.replace(new RegExp(rx.source, 'gi'), ' '); }
  const pro = iv === 'clear' || PRO.some(rx => rx.test(s));
  if (con && pro) return 'record';
  if (con) return CON_GUARD.test(s) ? 'record' : 'prosecution';
  if (pro) return NEGATION.test(s) ? 'record' : 'defence';
  return 'record';
}

// ── cross-examination (mentioned in the text, or not) ────────────────────────

export const CHECKS = [
  { id: 'prereg', label: 'Pre-registered', gloss: 'The pass and fail lines were written down before the test ran.', rx: /\bpre-?reg(?:ist\w*)?\b|\bregistered\b/i, doc: /PREREG/ },
  { id: 'costs', label: 'Costs', gloss: 'Spread, slippage or commission were taken off.', rx: /\bcosts?\b|\bspreads?\b|\bslippage\b|\bcommissions?\b|\bnet of\b|\bfees\b/i },
  { id: 'control', label: 'A placebo or control', gloss: 'A fake version of the signal, run the same way, to see what luck alone gives.', rx: /\bplacebos?\b|\bcontrols?\b|\bshuffl\w+\b|\bpermutation\b|\bmirror\b/i },
  { id: 'oot', label: 'Out of time / both halves', gloss: 'Checked on data the idea was not built on, or on each half of the sample.', rx: /\bout[- ]of[- ](?:time|sample)\b|\bOOS\b|\bOOT\b|\bhalves\b|\bhalf\b|\bwalk-?forward\b|\blockbox\b|\bhold-?out\b/i },
  { id: 'n', label: 'Sample size n', gloss: 'How many independent observations the test had.', rx: /\bn\s*[=:]?\s*\d|\b\d[\d,]*\s+(?:PIT |test |real |trading )?(?:sessions|days|dates|trades|events|observations|obs|weeks|months|touches|sites|releases|meetings|prints|bars)\b/i },
  { id: 'power', label: 'Power / MDE', gloss: 'MDE is the smallest effect the test could have detected. Below it, a miss means little.', rx: /\bMDE\b|\bpower(?:ed)?\b|\bunderpowered\b|\bminimum detectable\b/i },
  { id: 'audit', label: 'Bug audit', gloss: 'An independent check of the code for lookahead, alignment and indexing faults.', rx: /\baudit(?:ed|s)?\b/i },
];
export const ON_RECORD = 'on the record', NOT_STATED = 'not stated';

/**
 * The standard checks, each "on the record" or "not stated", purely from whether the entry's text mentions it. `quote` is the first sentence
 * (verbatim, from claim / result / use, or the doc path) that mentions it. "Not stated" means the text does not say it, not that it was skipped.
 */
export function crossExamination(entry) {
  const parts = [['claim', entry?.claim], ['result', entry?.result], ['use', entry?.use]];
  const pool = parts.flatMap(([from, t]) => sentences(t).map(text => ({ from, text })));
  return CHECKS.map(c => {
    let hit = pool.find(p => c.rx.test(p.text)) ?? null;
    if (!hit && c.doc && typeof entry?.doc === 'string' && c.doc.test(entry.doc)) hit = { from: 'doc', text: entry.doc };
    return { id: c.id, label: c.label, gloss: c.gloss, status: hit ? ON_RECORD : NOT_STATED, quote: hit?.text ?? null, from: hit?.from ?? null };
  });
}

// ── the case ──────────────────────────────────────────────────────────────────

/**
 * A study as a court case. `charge` is the claim. `piles` are the sentences of `result`, each in exactly one pile.
 * `verdict` is the shown verdict of the book (never anything else); `reasons` is the entry's `use` text.
 */
export function buildCase(entry) {
  const sv = shownVerdict(entry);
  const piles = { prosecution: [], defence: [], record: [] };
  for (const text of sentences(entry?.result)) piles[sideOf(text)].push(text);
  return {
    kind: 'trial', id: entry?.id ?? null, domain: entry?.domain ?? null, date: entry?.date ?? null,
    instruments: Array.isArray(entry?.instruments) ? entry.instruments : [],
    charge: String(entry?.claim ?? ''), piles, checks: crossExamination(entry),
    verdict: { word: sv.word, banked: sv.banked ?? null, settled: sv.settled, note: sv.note, gloss: VERDICT_GLOSS[sv.word] ?? '' },
    reasons: String(entry?.use ?? ''), doc: entry?.doc ?? null, also: Array.isArray(entry?.also) ? entry.also : [],
  };
}

// ── fixed phrases (the ONLY words the court adds) ────────────────────────────

export const SAY = {
  rise: 'All rise. The court of the Evidence Book is in session.',
  charge: 'The charge reads:',
  prosOpen: 'The prosecution reads the lines that, by keyword, count against the claim.',
  prosNone: 'The prosecution finds no line on the record to read.',
  defOpen: 'The defence reads the lines that, by keyword, count for the claim.',
  defNone: 'The defence finds no line on the record to read.',
  exhibit: n => `Exhibit ${n}.`,
  recordOpen: 'The clerk reads the rest of the record, taking no side.',
  recordMore: 'The remaining lines of the record are in the exhibits tray.',
  crossOpen: 'Cross-examination. The standard checks, from the text alone.',
  check: (label, status) => `${label}: ${status}.`,
  vote: 'Before the gavel: what is your verdict?',
  verdict: word => `The verdict banked in the book: ${word}.`,
  unconfirmed: 'The book marks this one as not settled:',
  reasons: 'The judge\'s reasons, as banked:',
  reasonsNone: 'No reasons are banked for this entry.',
  doc: 'The papers are filed at:',
  // the inquest
  iRise: 'All rise. This is an inquest, not a trial: why is this not edge any more?',
  iClaim: 'The paper claims:',
  iEffect: 'What its authors found, as the desk noted it:',
  iNoNotes: 'The desk holds no notes on this paper, so there is nothing to read out.',
  iCause: label => `Possible cause of death: ${label}.`,
  iNoCause: 'No exhibit on file supports any cause of death.',
  iRelatedOpen: 'The clerk reads the related desk tests. They share terms with the paper. They are not a like-for-like replication.',
  iRelated: word => `A related desk test, banked ${word}:`,
  iRelatedNone: 'The desk has no related test on file.',
  iRuling: text => `The ruling: ${text}`,
};
export const RULINGS = {
  open: 'open: a hypothesis, not a finding.',
  noCause: 'related desk tests are on file, but no exhibit supports a cause. Still a hypothesis.',
  supported: 'the exhibits on file point to the causes read out. Exhibits, not proof: the desk has not replicated this paper like for like.',
  alive: 'a related desk test is banked VALIDATED, so the premise that this is dead is not established. No cause is ruled.',
};

/** Every fixed phrase with numbers and labels blanked, for the test's whitelist. */
export function sayPatterns() {
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const words = VERDICT_WORDS.join('|');
  return [
    ...Object.values(SAY).filter(v => typeof v === 'string').map(v => new RegExp(`^${esc(v)}$`)),
    /^Exhibit \d+\.$/,
    new RegExp(`^(?:${CHECKS.map(c => esc(c.label)).join('|')}): (?:${ON_RECORD}|${NOT_STATED})\\.$`),
    new RegExp(`^The verdict banked in the book: (?:${words})\\.$`),
    new RegExp(`^Possible cause of death: (?:${CAUSES.map(c => esc(c.label)).join('|')})\\.$`),
    new RegExp(`^A related desk test, banked (?:${words}):$`),
    new RegExp(`^The ruling: (?:${Object.values(RULINGS).map(esc).join('|')})$`),
  ];
}

// ── the script the page plays ────────────────────────────────────────────────

const beat = (speaker, say, quote = null, extra = {}) => ({ speaker, say, quote, text: quote ? `${say} ${quote}` : say, ...extra });

/** How many neutral record lines the clerk reads aloud; the rest go straight to the tray. */
export const RECORD_READ_MAX = 4;

/**
 * The ordered beats of a case or an inquest: { speaker: judge | prosecution | defence | clerk, say, quote, text, exhibit?, kind? }.
 * `say` is a fixed phrase from SAY; `quote` is verbatim from the entry (or null); `text` is the two joined.
 * `exhibit` = { n, side, text } is added to the tray when the beat plays. `kind` marks the 'vote', 'verdict' and 'ruling' beats.
 */
export function script(c) {
  if (c?.kind === 'inquest') return inquestScript(c);
  const out = [];
  let n = 0;
  const ex = (side, text) => ({ n: ++n, side, text });
  out.push(beat('clerk', SAY.rise));
  out.push(beat('judge', SAY.charge, c.charge || null));
  for (const [side, open, none] of [['prosecution', SAY.prosOpen, SAY.prosNone], ['defence', SAY.defOpen, SAY.defNone]]) {
    const pile = c.piles[side];
    if (!pile.length) { out.push(beat(side, none)); continue; }
    out.push(beat(side, open));
    for (const t of pile) { const e = ex(side, t); out.push(beat(side, SAY.exhibit(e.n), t, { exhibit: e })); }
  }
  if (c.piles.record.length) {
    out.push(beat('clerk', SAY.recordOpen));
    c.piles.record.forEach((t, i) => {
      const e = ex('record', t);
      if (i < RECORD_READ_MAX) out.push(beat('clerk', SAY.exhibit(e.n), t, { exhibit: e }));
      else if (i === RECORD_READ_MAX) out.push(beat('clerk', SAY.recordMore, null, { exhibits: [e] }));
      else out[out.length - 1].exhibits.push(e);
    });
  }
  out.push(beat('judge', SAY.crossOpen, null, { kind: 'cross' }));
  for (const k of c.checks) out.push(beat('clerk', SAY.check(k.label, k.status), null, { check: k.id }));
  out.push(beat('judge', SAY.vote, null, { kind: 'vote' }));
  out.push(beat('judge', SAY.verdict(c.verdict.word), null, { kind: 'verdict' }));
  if (!c.verdict.settled && c.verdict.note) out.push(beat('clerk', SAY.unconfirmed, c.verdict.note, { kind: 'audit-note' }));
  out.push(c.reasons ? beat('judge', SAY.reasons, c.reasons) : beat('judge', SAY.reasonsNone));
  if (c.doc) out.push(beat('clerk', SAY.doc, c.doc));
  return out;
}

// ── the inquest (a paper) ────────────────────────────────────────────────────

export const CAUSES = [
  { id: 'arbitraged', label: 'arbitraged away after publication', gloss: 'Once a pattern is published, traders use it and the pattern shrinks.',
    rx: /\bpost-?publication\b|\bafter publication\b|\bsince publication\b|\barbitrag\w+ away\b|\bcrowd(?:ed|ing)\b|\bdecay(?:s|ed)?\b|\bdisappear(?:s|ed)?\b|\bweaken(?:s|ed)?\b|\bdiminish(?:es|ed)?\b|\bfaded?\b/i },
  { id: 'never-real', label: 'never real (data-mined)', gloss: 'Try enough ideas on one data set and some look good by luck alone.',
    rx: /\bdata[- ]min\w+\b|\bp-?hack\w*\b|\bmultiple[- ](?:test\w*|comparisons?)\b|\boverfit\w*\b|\bdata[- ]snoop\w*\b|\bin-?sample only\b|\bnot (?:checked|tested) out of sample\b|\bno out-of-sample\b|\bbest of \d+\b/i,
    flag: n => (String(n?.outOfSample ?? '').trim().toLowerCase() === 'no' ? 'outOfSample' : null) },
  { id: 'costs', label: 'killed by costs', gloss: 'The gross effect is smaller than the spread and slippage paid to trade it.',
    rx: /\btransaction costs?\b|\bbefore costs\b|\bafter costs\b|\bnet of costs?\b|\bcosts? (?:eat|eats|erase|erases|exceed|exceeds|wipe|wipes)\b|\bgross of\b|\bignor\w+ costs\b|\bno costs\b|\bturnover\b/i,
    flag: n => (String(n?.costs ?? '').trim().toLowerCase() === 'no' ? 'costs' : null) },
  { id: 'regime', label: 'regime change', gloss: 'The market the paper studied no longer behaves the same way.',
    rx: /\bregimes?\b|\bstructural break\b|\bpost-?crisis\b|\bpre-?crisis\b|\bzero lower bound\b|\bsample ends\b|\bno longer\b|\bdecimali[sz]ation\b/i },
  { id: 'too-small', label: 'alive but too small to harvest', gloss: 'An effect can be real and still too small to be worth trading.',
    rx: /\beconomically (?:small|insignificant|modest)\b|\btoo small\b|\bsmall (?:effect|magnitude|in magnitude)\b|\bcapacity\b|\bmodest\b|\bmarginal\b|\bbelow (?:the )?spread\b/i },
];

const NOTE_KEYS = ['claim', 'mechanism', 'method', 'effect', 'outOfSample', 'costs', 'caveats', 'relevance', 'stance', 'testHere'];
const NOTE_LABEL = { claim: 'claim', mechanism: 'mechanism', method: 'method', effect: 'effect', outOfSample: 'checked out of sample', costs: 'costs included', caveats: 'caveats', relevance: 'relevance', stance: 'stance', testHere: 'what the desk could test' };

/** The paper's desk notes as lines: [{ key, label, text }], each `text` a verbatim sentence of one string field of `notes`. */
export function noteLines(notes) {
  if (!notes || typeof notes !== 'object') return [];
  const out = [];
  for (const k of NOTE_KEYS) if (typeof notes[k] === 'string' && notes[k].trim()) for (const text of sentences(notes[k])) out.push({ key: k, label: NOTE_LABEL[k], text });
  return out;
}

/**
 * An inquest into "why is this not edge any more" for a paper.
 *   paper         { id, title, authors, year, venue, readFrom, notes:{ claim, mechanism, method, effect, outOfSample, costs, caveats, ... } }
 *                 (the shape of GET /api/library/paper?id= `paper`)
 *   relatedTests  full Evidence Book entries (the page maps paper.desk[].id onto DESK_EVIDENCE)
 * A cause is listed only with exhibits: a line of the paper's own desk notes, the yes/no desk note field itself (out of sample, costs),
 * or a sentence of a related entry's result / use that names the cause AND reads against by the pile rules (a bare mention of "regime" is not enough). No exhibit, no cause. With no related test the ruling is 'open'.
 */
export function buildInquest(paper, relatedTests = []) {
  const notes = paper?.notes && typeof paper.notes === 'object' ? paper.notes : null;
  const lines = noteLines(notes);
  const related = (Array.isArray(relatedTests) ? relatedTests : []).filter(e => e?.id && e.claim).map(e => {
    const sv = shownVerdict(e);
    return { id: e.id, claim: String(e.claim), result: String(e.result ?? ''), use: String(e.use ?? ''), doc: e.doc ?? null, word: sv.word, settled: sv.settled, note: sv.note };
  });
  const causes = [];
  for (const c of CAUSES) {
    const exhibits = [];
    for (const l of lines) if (l.key !== 'claim' && l.key !== 'testHere' && c.rx.test(l.text)) exhibits.push({ source: 'notes', key: l.key, label: `desk notes, ${l.label}`, text: l.text });
    const fk = c.flag?.(notes);
    if (fk && !exhibits.some(x => x.key === fk)) exhibits.push({ source: 'notes', key: fk, label: `desk notes, ${NOTE_LABEL[fk]}`, text: String(notes[fk]) });
    for (const r of related) for (const [from, t] of [['result', r.result], ['use', r.use]]) for (const text of sentences(t)) {
      if (c.rx.test(text) && sideOf(text) === 'prosecution') exhibits.push({ source: 'evidence', id: r.id, key: from, label: `Evidence Book, ${r.id} (${r.word})`, text });
    }
    if (exhibits.length) causes.push({ id: c.id, label: c.label, gloss: c.gloss, exhibits: exhibits.slice(0, 3) });
  }
  const alive = related.some(r => r.settled && r.word === 'VALIDATED');
  const ruling = !related.length ? 'open' : alive ? 'alive' : causes.length ? 'supported' : 'noCause';
  return {
    kind: 'inquest', id: paper?.id ?? null, title: String(paper?.title ?? ''), authors: Array.isArray(paper?.authors) ? paper.authors : [],
    year: paper?.year ?? null, venue: paper?.venue ?? null, readFrom: paper?.readFrom ?? null,
    hasNotes: lines.length > 0, claim: typeof notes?.claim === 'string' ? notes.claim : '', effect: typeof notes?.effect === 'string' ? notes.effect : '',
    causes, related, ruling: { id: ruling, text: RULINGS[ruling], hypothesis: true },
  };
}

function inquestScript(q) {
  const out = [];
  let n = 0;
  const ex = (side, text, label) => ({ n: ++n, side, text, label });
  out.push(beat('clerk', SAY.iRise));
  if (!q.hasNotes) out.push(beat('judge', SAY.iNoNotes));
  if (q.claim) out.push(beat('judge', SAY.iClaim, q.claim));
  if (q.effect) out.push(beat('defence', SAY.iEffect, q.effect));
  if (!q.causes.length) out.push(beat('prosecution', SAY.iNoCause));
  for (const c of q.causes) {
    out.push(beat('prosecution', SAY.iCause(c.label), null, { cause: c.id }));
    for (const x of c.exhibits) { const e = ex('prosecution', x.text, x.label); out.push(beat('prosecution', SAY.exhibit(e.n), x.text, { exhibit: e, cause: c.id })); }
  }
  if (!q.related.length) out.push(beat('clerk', SAY.iRelatedNone));
  else {
    out.push(beat('clerk', SAY.iRelatedOpen));
    for (const r of q.related) { const e = ex('record', r.claim, `Evidence Book, ${r.id} (${r.word})`); out.push(beat('clerk', SAY.iRelated(r.word), r.claim, { exhibit: e, related: r.id })); }
  }
  out.push(beat('judge', SAY.iRuling(q.ruling.text), null, { kind: 'ruling' }));
  return out;
}

// ── the docket ───────────────────────────────────────────────────────────────

/** One light row per entry for the docket list. */
export function docketRow(e) {
  const sv = shownVerdict(e);
  return { id: e.id, domain: e.domain ?? 'misc', date: e.date ?? null, claim: String(e.claim ?? ''), word: sv.word, settled: sv.settled, instruments: Array.isArray(e.instruments) ? e.instruments : [] };
}

/** Search and filter the book. `q` matches id, claim and instruments (every word must appear). `verdict` is a VERDICT_WORDS value or ''. Newest first. */
export function docket(entries, { q = '', domain = '', verdict = '' } = {}) {
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean);
  return (entries ?? []).filter(e => e?.id && e.claim).map(docketRow).filter(r => {
    if (domain && r.domain !== domain) return false;
    if (verdict && r.word !== verdict) return false;
    if (!words.length) return true;
    const hay = `${r.id} ${r.claim} ${r.instruments.join(' ')}`.toLowerCase();
    return words.every(w => hay.includes(w));
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.id.localeCompare(b.id));
}

/** A seeded generator (mulberry32): the same seed deals the same "random case". */
export function rng(seed) {
  let a = (Number(seed) || 0) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function pickRandom(list, seed) { const l = list ?? []; return l.length ? l[Math.floor(rng(seed)() * l.length)] : null; }

// ── the visitor's votes (kept by the page in localStorage only) ──────────────

/**
 * Record a vote against a case. Only a settled verdict is scored: an UNCONFIRMED entry has no fact to agree with.
 * votes: { [id]: { vote, word } } -> a new object.
 */
export function addVote(votes, c, vote) {
  const v = String(vote ?? '').toUpperCase();
  if (!c?.id || !c.verdict?.settled || !VERDICT_WORDS.slice(0, 4).includes(v)) return { ...(votes ?? {}) };
  return { ...(votes ?? {}), [c.id]: { vote: v, word: c.verdict.word } };
}
/** Your running agreement with the book: { n, agree, rate } (rate is null with no votes). A small n is a small sample. */
export function agreement(votes) {
  const rows = Object.values(votes ?? {}).filter(r => r && typeof r.vote === 'string' && typeof r.word === 'string');
  const agree = rows.filter(r => r.vote === r.word).length;
  return { n: rows.length, agree, rate: rows.length ? agree / rows.length : null, small: rows.length < 30 };
}
