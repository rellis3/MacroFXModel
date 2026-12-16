// js/core/evidenceGame.js: CORE BRAIN, layer 6 (a view and a track record). Surface: BELIEVE IT OR BIN IT.
//
// WHY THIS FILE EXISTS (owner, 2026-12-16: the Null Gallery as a game, "classy and clean").
// The Evidence Book (js/deskEvidence.js) is 990 banked studies, and the desk reads it constantly so prose leans on measured results. But a verdict you are
// TOLD teaches very little: the pull of believing a plausible claim is the thing that has to be felt before the null can land. So this file turns the book
// into a judgement drill. The player sees the claim AS TESTED, its sample and its pre-registered bar -- and nothing else -- and calls the verdict:
// VALIDATED / NULL / UNDERPOWERED / CONTEXT, with a confidence. Then the whole entry is revealed.
//
// WHAT IS SHOWN BEFORE THE CALL, AND WHY (the redaction contract)
//   shown    claim (the question as pre-registered), domain, instruments, the date it was banked, the prereg doc path, the SAMPLE (citable().power.n:
//            "1,536 dates (date and week cluster bootstrap), 29,985 resolved first touches") and the PRE-REGISTERED BAR where the result states one.
//   withheld result, use, citable().power.note, the audit note, and the verdict itself. `power.note` is withheld on purpose: it usually carries the MDE,
//            and "MDE above the bar" IS the definition of UNDERPOWERED, so printing it hands over a quarter of the answers.
//   judged    whether the sample could have found the effect is left to the player. That is the skill being drilled, so the numbers needed for it
//            (n, period, bar) are given and the conclusion drawn from them is not.
//   note      31 claims mention a verdict word ("validated at the time, since demoted", "after the direction question was closed null"). Every one of
//            them refers to a DIFFERENT finding, not its own, so claims are shown verbatim; `leaks()` scans the derived fields, never the claim.
//
// ONLY SETTLED ENTRIES ARE DEALT. 156 of the 990 were reopened or could not be traced by the code audit (js/evidenceAudit.js, read through
// deskEvidence.shownVerdict): their banked word is not a fact to be scored against, so they are not dealt. 834 are settled; of those the ones with a
// recorded sample (citable().power) are the playable deck.
//
// THE BENCHMARK, NAMED (MD files/CLAUDE.md, "How we talk about results"). The settled deck is 36% null, 32% underpowered, 15% context, 17% validated, so
// answering "null" every time scores about 36%. `baseRates()` computes it from the deck that was actually dealt and the page shows it beside the player's
// hit rate. A score is only a score against that line.
//
// Pure: no fetch, no clock (now/date passed in), no storage. Tested in js/core/evidenceGame.test.mjs.

import { citable, shownVerdict } from '../deskEvidence.js';

export const DATASET = 'evidence-game', VERSION = 'core-eg-1';

/** The four verdict words, in the order the page shows them, with what each one means. Taken from the book's own header. */
export const VERDICTS = [
  { id: 'validated', label: 'Validated', hint: 'Pre-registered, passed, the interval clear of zero.' },
  { id: 'null', label: 'Null', hint: 'Tested, nothing found -- and the design could have found it.' },
  { id: 'underpowered', label: 'Underpowered', hint: 'Tested, but only a far larger effect than a realistic one could have shown up. Rules out a LARGE effect; says nothing about a small one.' },
  { id: 'context', label: 'Context', hint: 'A base rate or a description. No claim of prediction.' },
];
export const VERDICT_IDS = VERDICTS.map(v => v.id);

export const DOMAINS = ['macro', 'events', 'positioning', 'price', 'volatility', 'execution', 'misc'];

/** Confidence buckets for the calibration table: a call at 55% and a call at 95% are different claims about yourself. */
export const BANDS = [[25, 40], [40, 55], [55, 70], [70, 85], [85, 100]];

// ── the deck ──────────────────────────────────────────────────────────────────

/**
 * The playable deck: settled verdicts only (the code audit has not reopened them), each with a claim and a recorded sample.
 * `loose` keeps the settled entries whose power was never recorded -- free play only, and the card says the sample is not recorded.
 */
export function deck(entries, { loose = false } = {}) {
  return (entries ?? []).filter(e => {
    if (!e?.id || !e?.claim || !VERDICT_IDS.includes(e.verdict)) return false;
    if (!shownVerdict(e).settled) return false;
    return loose ? true : !!citable(e).power;
  });
}

/** How the deck splits by verdict, and what answering the commonest word every time would score. The page shows this as the benchmark. */
export function baseRates(cards) {
  const n = (cards ?? []).length, by = Object.fromEntries(VERDICT_IDS.map(v => [v, 0]));
  for (const c of cards ?? []) if (by[c.verdict] != null) by[c.verdict]++;
  const share = Object.fromEntries(VERDICT_IDS.map(v => [v, n ? by[v] / n : 0]));
  let best = VERDICT_IDS[0];
  for (const v of VERDICT_IDS) if (share[v] > share[best]) best = v;
  return { n, counts: by, share, commonest: best, alwaysSame: n ? share[best] : 0 };
}

// ── the card the player sees ──────────────────────────────────────────────────

const PERIOD_RX = /\b(\d{4}(?:-\d{2}(?:-\d{2})?)?)\s*(?:to|-|–|—|→)\s*(\d{4}(?:-\d{2}(?:-\d{2})?)?)\b/;
// the bar is written either way round: "against a 0.10 bar" and "under the +0.10 ATR bar" are the same pre-registered threshold.
const BAR_RX = /([+-]?\d+(?:\.\d+)?)\s*([A-Za-z%]{1,4})?\s*bar\b/i;
const BAR_RX2 = /\bbar (?:of |at )?([+-]?\d+(?:\.\d+)?)\b/i;

/** The period the study covered, from the result text: dates only, nothing else. Null when the text does not state one plainly. */
export function periodOf(e) {
  const m = PERIOD_RX.exec(String(e?.result ?? ''));
  if (!m) return null;
  const [, a, b] = m;
  if (+a.slice(0, 4) < 1970 || +b.slice(0, 4) > 2100 || +b.slice(0, 4) < +a.slice(0, 4)) return null;
  return `${a} to ${b}`;
}

/** The pre-registered bar the result was scored against ("against a 0.10 bar"), as a plain string. The threshold, never the estimate. */
export function barOf(e) {
  const t = String(e?.result ?? '');
  const m = BAR_RX.exec(t);
  if (m) return `${m[1]}${m[2] && !/^bar$/i.test(m[2]) ? ' ' + m[2] : ''}`;
  const m2 = BAR_RX2.exec(t);
  return m2 ? m2[1] : null;
}

/**
 * One card, player-facing. Everything here may be shown before the call; `leaks()` is the guard that keeps it that way.
 * `sample` is citable().power.n -- the recorded sample size and the clustering used -- and nothing from power.note.
 */
export function card(e) {
  const pw = citable(e).power;
  return {
    id: e.id,
    domain: e.domain ?? 'misc',
    claim: e.claim,
    instruments: Array.isArray(e.instruments) ? [...e.instruments] : [],
    banked: e.date ?? null,
    prereg: typeof e.doc === 'string' && !/^\s*memory[:\s]/i.test(e.doc) ? e.doc : null,
    sample: pw ? String(pw.n) : null,
    period: periodOf(e),
    bar: barOf(e),
  };
}

/** The full entry, for the reveal after the call: everything the book holds, plus how it may be quoted. */
export function reveal(e) {
  const c = citable(e), sv = shownVerdict(e);
  return {
    id: e.id, verdict: e.verdict, shown: sv.word, settled: sv.settled, note: sv.note,
    claim: e.claim, result: e.result, use: e.use, domain: e.domain ?? 'misc', date: e.date ?? null,
    doc: e.doc ?? null, also: Array.isArray(e.also) ? [...e.also] : [],
    tag: c.tag, power: c.power ? { n: String(c.power.n), note: c.power.note ? String(c.power.note) : null } : null,
    audit: c.audit, deflation: c.deflation,
  };
}

// ── the guard: nothing on the card may give the verdict away ──────────────────

const LEAK = [
  [/\bvalidated\b/i, 'the word "validated"'],
  [/\bunderpowered\b/i, 'the word "underpowered"'],
  [/\btested null\b/i, 'the phrase "tested null"'],
  [/\bNULL\b/, 'NULL'],
  [/\b(?:FAIL|FAILED|PASSED)\b/, 'a pass/fail word'],
  [/\bMDE\b/, 'the MDE (its relation to the bar IS the underpowered verdict)'],
  [/\bHolm\b/i, 'the multiple-testing correction result'],
  [/\[[-+]?\d/, 'a confidence interval'],
  [/\bp[ =]\s?0\.\d/i, 'a p-value'],
  [/\bskill\b/i, 'a skill score'],
  [/\bno effect\b/i, 'the phrase "no effect"'],
  [/\bnothing (?:found|there)\b/i, 'the phrase "nothing found"'],
];

/**
 * Everything on a card EXCEPT the claim, scanned for anything that states the outcome. Returns the reasons it leaks, [] when clean.
 * The claim is excluded by design: it is the question, pre-registered before the answer existed (see the header note on the 31 claims).
 */
export function leaks(c) {
  const text = [c?.sample, c?.period, c?.bar, ...(c?.instruments ?? [])].filter(Boolean).join(' | ');
  return LEAK.filter(([rx]) => rx.test(text)).map(([, why]) => why);
}

// ── dealing ───────────────────────────────────────────────────────────────────

/** Deterministic PRNG (mulberry32) so a date always deals the same hand: everyone gets the same questions on the same day, as the Practice Lab does. */
export function rngFrom(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const claimKey = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, '').split(/\s+/).slice(0, 10).join(' ');

/**
 * A hand of cards. Deterministic in `seed` (the London date for the daily hand). No two cards in one hand share a prereg doc or
 * open with the same claim: the book holds q1/q2/q3 triplets off one prereg whose claims differ by a clause, and three of those in
 * one hand is one question asked three times.
 *
 * `seen` ids are dealt last, so a daily player works through the book rather than round the same 8 cards.
 */
export function deal(cards, { seed = '', size = 8, domain = null, seen = [], exclude = [] } = {}) {
  const seenSet = new Set(seen), excl = new Set(exclude);
  let pool = (cards ?? []).filter(c => !excl.has(c.id) && (!domain || c.domain === domain));
  const rnd = rngFrom(seed);
  const shuffled = pool.map(c => ({ c, k: rnd() })).sort((x, y) => x.k - y.k).map(x => x.c);
  const fresh = shuffled.filter(c => !seenSet.has(c.id)), old = shuffled.filter(c => seenSet.has(c.id));
  const out = [], docs = new Set(), claims = new Set();
  for (const c of [...fresh, ...old]) {
    if (out.length >= size) break;
    const d = typeof c.doc === 'string' ? c.doc : null, k = claimKey(c.claim);
    if (d && docs.has(d)) continue;
    if (claims.has(k)) continue;
    if (d) docs.add(d);
    claims.add(k);
    out.push(c);
  }
  return out;
}

// ── scoring ───────────────────────────────────────────────────────────────────

const clampC = c => Math.min(99, Math.max(25, Math.round(Number(c) || 25)));

/**
 * One call, scored. The confidence is a probability on the chosen word; the other three share what is left, so the Brier score is the
 * proper multi-class one (sum over the four of (p - outcome)^2): 0 is perfect, 2 is the worst possible, 0.75 is a shrug at 25% each.
 * A proper score is the point: it punishes a confident wrong call harder than a hedged one, and punishes hedging a call you knew.
 */
export function scoreCall({ verdict, pick, confidence = 25 } = {}) {
  const c = clampC(confidence) / 100;
  const other = (1 - c) / 3;
  let brier = 0;
  for (const v of VERDICT_IDS) {
    const p = v === pick ? c : other;
    const y = v === verdict ? 1 : 0;
    brier += (p - y) ** 2;
  }
  return { correct: pick === verdict, confidence: clampC(confidence), brier: +brier.toFixed(4) };
}

/**
 * Every call so far, read as a record. Accuracy and mean Brier against the always-the-commonest-word line, the calibration table by
 * confidence band, accuracy by domain and by the true verdict (which word do you miss?), and the current run of correct calls.
 * `calls` are { id, verdict, pick, confidence, at }.
 */
export function tally(calls, { base = null } = {}) {
  const rows = (calls ?? []).filter(c => c && VERDICT_IDS.includes(c.verdict) && VERDICT_IDS.includes(c.pick));
  const n = rows.length;
  const scored = rows.map(c => ({ ...c, ...scoreCall(c) }));
  const hits = scored.filter(s => s.correct).length;

  const bands = BANDS.map(([lo, hi]) => {
    const inB = scored.filter(s => s.confidence >= lo && (hi === 100 ? s.confidence <= hi : s.confidence < hi));
    return { lo, hi, n: inB.length, said: inB.length ? inB.reduce((a, s) => a + s.confidence, 0) / inB.length / 100 : null, hit: inB.length ? inB.filter(s => s.correct).length / inB.length : null };
  });

  const byDomain = {}, byVerdict = {}, confusion = {};
  for (const s of scored) {
    const d = byDomain[s.domain ?? 'misc'] ??= { n: 0, hit: 0 };
    d.n++; if (s.correct) d.hit++;
    const v = byVerdict[s.verdict] ??= { n: 0, hit: 0 };
    v.n++; if (s.correct) v.hit++;
    if (!s.correct) { const k = `${s.verdict}>${s.pick}`; confusion[k] = (confusion[k] ?? 0) + 1; }
  }

  let streak = 0;
  for (let i = scored.length - 1; i >= 0 && scored[i].correct; i--) streak++;
  let bestStreak = 0, run = 0;
  for (const s of scored) { run = s.correct ? run + 1 : 0; if (run > bestStreak) bestStreak = run; }

  const brier = n ? scored.reduce((a, s) => a + s.brier, 0) / n : null;
  const p = base?.alwaysSame ?? null;   // the benchmark: the commonest word every time, at the rate it actually occurs in the deck dealt

  return {
    n, hits, accuracy: n ? hits / n : null, brier: brier == null ? null : +brier.toFixed(4),
    benchmark: p == null ? null : { word: base.commonest, accuracy: p },
    edge: p == null || !n ? null : +(hits / n - p).toFixed(4),
    bands, byDomain, byVerdict, confusion, streak, bestStreak,
  };
}
