/**
 * The shapes every desk-pipeline skill must answer in, and the code that checks and repairs them.
 *
 * WHY. A model's reply is read by code (the Head of Desk reads the analysts; the pages read the Head), so a reply
 * in the wrong shape breaks something far from its cause. Every reply is validated here. A small fault (a score
 * of 3 where the scale stops at 2, a rating written "Long" for "LONG") is repaired and NOTED. A reply that can't
 * be used fails, the run retries once, and after that the skill is recorded as failed. Nothing is ever silently
 * turned into a neutral reading: an instrument whose rating can't be read is REVIEW, never FLAT
 * (TradingAgents' rating.py rule, #1170 there).
 *
 * Pure. Tested in js/deskSchemas.test.mjs. Design: plans/DESK_ANALYST_PIPELINE.md §5.
 */
import { DESK_CCYS, allInstruments } from './deskPack.js';

/** The five-step instrument scale (owner, 2026-11-03), most bullish first, plus REVIEW for "unreadable". */
export const RATINGS = ['STRONG_LONG', 'LONG', 'FLAT', 'SHORT', 'STRONG_SHORT'];
export const RATING_REVIEW = 'REVIEW';
export const CONFIDENCE = ['low', 'medium', 'high'];
export const TONES = ['risk_on', 'risk_off', 'mixed'];

const str = (v, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const clampScore = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(-2, Math.min(2, n)) : null; };

/** A rating as written by a model → one of RATINGS, or REVIEW. Tolerates case, spaces, hyphens and common synonyms. */
export function normalizeRating(v) {
  const s = String(v ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (RATINGS.includes(s)) return s;
  const syn = { BUY: 'LONG', BULLISH: 'LONG', STRONG_BUY: 'STRONG_LONG', SELL: 'SHORT', BEARISH: 'SHORT', STRONG_SELL: 'STRONG_SHORT',
    NEUTRAL: 'FLAT', HOLD: 'FLAT', OVERWEIGHT: 'LONG', UNDERWEIGHT: 'SHORT' };
  return syn[s] ?? RATING_REVIEW;
}

/** Keys an impact may name: one of the eight currencies, an instrument, or RISK (global risk appetite). */
const IMPACT_KEYS = new Set([...DESK_CCYS, ...allInstruments(), 'RISK']);

/**
 * An analyst's report: { headline, points[{claim, evidence, impact{KEY: -2..2}}], gaps[], confidence }.
 * Returns { ok, value, notes } (value is the repaired report) or { ok: false, errors }.
 */
export function validateAnalystReport(obj, skillId) {
  const errors = [], notes = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 400);
  if (!headline) errors.push('headline missing');
  const rawPoints = Array.isArray(obj.points) ? obj.points : [];
  if (!rawPoints.length) errors.push('points missing or empty');
  const points = [];
  for (const [i, p] of rawPoints.slice(0, 10).entries()) {
    const claim = str(p?.claim, 500);
    if (!claim) { notes.push(`point ${i + 1} dropped: no claim`); continue; }
    const impact = {};
    for (const [k, v] of Object.entries(p?.impact && typeof p.impact === 'object' ? p.impact : {})) {
      const key = String(k).toUpperCase().replace('/', '');
      if (!IMPACT_KEYS.has(key)) { notes.push(`point ${i + 1}: impact key ${k} dropped`); continue; }
      const sc = clampScore(v);
      if (sc == null) { notes.push(`point ${i + 1}: impact ${k} not a number`); continue; }
      if (sc !== Number(v)) notes.push(`point ${i + 1}: impact ${k} ${v} clamped to ${sc}`);
      impact[key] = sc;
    }
    points.push({ claim, evidence: str(p?.evidence, 300), impact });
  }
  if (rawPoints.length > 10) notes.push(`${rawPoints.length - 10} points beyond 10 dropped`);
  if (rawPoints.length && !points.length) errors.push('no usable point');
  let confidence = String(obj.confidence ?? '').toLowerCase();
  if (!CONFIDENCE.includes(confidence)) { notes.push(`confidence "${obj.confidence}" read as low`); confidence = 'low'; }
  const gaps = (Array.isArray(obj.gaps) ? obj.gaps : []).map(g => str(g, 300)).filter(Boolean).slice(0, 20);
  if (errors.length) return { ok: false, errors };
  return { ok: true, notes, value: { skill: skillId, headline, points, gaps, confidence } };
}

/** true / false as a model may write it ('yes', 'no', 'agree'); null when it said neither. */
const bool = v => (v === true || v === false ? v : /^(true|yes|agree[sd]?)$/i.test(String(v ?? '').trim()) ? true : /^(false|no|disagree[sd]?)$/i.test(String(v ?? '').trim()) ? false : null);
/** The commentary fields of one instrument (owner 2026-12-22: the desk explains the site's call). Every one is optional; a missing field is ''. */
function commentaryFields(v) {
  if (!v || typeof v !== 'object') return {};
  const out = {}, explains = str(v.explains, 900), agreeWhy = str(v.agreeWhy, 400), wouldChange = str(v.wouldChange, 400), timing = str(v.timing, 400), agrees = bool(v.agrees);
  if (explains) out.explains = explains;
  if (agrees != null) out.agrees = agrees;
  if (agreeWhy) out.agreeWhy = agreeWhy;
  if (wouldChange) out.wouldChange = wouldChange;
  if (timing) out.timing = timing;
  return out;
}

/** One batch of the Head's commentary (part 2): { instruments{NAME{explains, agrees, agreeWhy, wouldChange, timing}} } for `names`. Under half the batch
 *  readable fails it (one retry); what was readable is still handed back in `salvage`. */
export function validateHeadCommentary(obj, names) {
  const src = obj?.instruments && typeof obj.instruments === 'object' ? obj.instruments : obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  const out = {}, notes = [];
  for (const n of names) { const c = commentaryFields(src[n] ?? src[n.replace(/^([A-Z]{3})([A-Z]{3})$/, '$1/$2')]); if (c.explains) out[n] = c; else notes.push(`${n}: no commentary`); }
  const got = Object.keys(out).length;
  return got * 2 >= names.length && got ? { ok: true, value: out, notes } : { ok: false, errors: [`commentary for only ${got} of ${names.length} markets: write "explains" for every one of ${names.join(', ')}`], ...(got ? { salvage: out } : {}) };
}

/**
 * The Head of Desk's book. TWO reply shapes validate into the same stored card (owner 2026-12-22, prereg A26):
 *   - the explain shape (SCHEMA_PROMPTS.head_explain): instruments{NAME{explains, agrees, agreeWhy, wouldChange, timing,
 *     dissent{rating, conviction, size, changedBecause}}}. `dissent` is the Head's OWN side on the five-step scale: it is stored as the
 *     card's rating / conviction / size exactly as the old shape's were, so the scored object and every reader of it are unchanged.
 *   - the old shape (SCHEMA_PROMPTS.head_book, still the single-prompt control's): instruments{NAME{rating, conviction, why,
 *     invalidation, size, plan}}. A Head that answers in it validates as before: its rating is the dissent.
 * The commentary fields are LENIENT: a card without them is a good card (the screens show the site's call and "no commentary today").
 * Every instrument in `instruments` gets a card: one the model left out, or whose own side is unreadable, is REVIEW and listed in notes.
 * A reply that fails still hands back what could be read of it in `salvage` (headline, global, currencies, risks, gaps and each
 * instrument's commentary), so a failed Head costs the desk's own side for the day, never the commentary it did write.
 */
export function validateHeadBook(obj, instruments = allInstruments()) {
  const errors = [], notes = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 400);
  if (!headline) errors.push('headline missing');
  let tone = String(obj.global?.tone ?? '').toLowerCase().replace(/[\s-]+/g, '_');
  if (!TONES.includes(tone)) { notes.push(`global tone "${obj.global?.tone}" read as mixed`); tone = 'mixed'; }
  const global = { tone, summary: str(obj.global?.summary, 1200) };
  const currencies = {};
  for (const c of DESK_CCYS) {
    const v = obj.currencies?.[c];
    const bias = clampScore(v?.bias);
    if (bias == null) notes.push(`currency ${c}: no bias`);
    currencies[c] = { bias, why: str(v?.why, 500), ...(str(v?.changedBecause, 300) ? { changedBecause: str(v.changedBecause, 300) } : {}) };
  }
  const src = obj.instruments && typeof obj.instruments === 'object' ? obj.instruments : {};
  if (!Object.keys(src).length) errors.push('instruments missing');
  const cards = {};
  let review = 0;
  for (const name of instruments) {
    const raw = src[name] ?? src[name.replace(/^([A-Z]{3})([A-Z]{3})$/, '$1/$2')];
    const v = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    if (!v) { cards[name] = { rating: RATING_REVIEW, conviction: 'low', why: '', invalidation: '', missing: true }; review++; continue; }
    // the Head's own side: `dissent` in the explain shape (an object, or just the rating as a string), else the old shape's top-level fields
    const d = v.dissent && typeof v.dissent === 'object' && !Array.isArray(v.dissent) ? v.dissent : (typeof v.dissent === 'string' ? { rating: v.dissent } : {});
    const com = commentaryFields(v), rawRating = d.rating ?? v.rating;
    const rating = normalizeRating(rawRating);
    if (rating === RATING_REVIEW) { review++; notes.push(`${name}: ${v.dissent != null ? 'dissent ' : ''}rating "${rawRating}" unreadable -> REVIEW`); }
    let conviction = String(d.conviction ?? v.conviction ?? '').toLowerCase();
    if (!CONFIDENCE.includes(conviction)) conviction = 'low';
    // the own card's why and invalidation: as written in the old shape; in the explain shape, the agree sentence and what would change the call
    const card = { rating, conviction, why: str(v.why, 600) || str(d.why, 600) || str([com.agreeWhy, com.explains].filter(Boolean).join(' '), 600),
      invalidation: str(v.invalidation, 300) || str(d.invalidation, 300) || str(com.wouldChange ?? '', 300) };
    const size = d.size ?? v.size;
    if (size != null) { const sz = Number(size); if (Number.isFinite(sz)) card.size = Math.max(0, Math.min(1.5, Math.round(sz * 100) / 100)); }
    const cb = str(d.changedBecause, 300) || str(v.changedBecause, 300);
    if (cb) card.changedBecause = cb;   // prereg A20
    const plan = v.plan && typeof v.plan === 'object' ? v.plan : d.plan && typeof d.plan === 'object' ? d.plan : null;
    if (plan) card.plan = { zone: str(plan.zone, 200), invalidation: str(plan.invalidation, 200), timing: str(plan.timing, 200) };
    // the explain shape has no plan object: a sized dissent takes the instrument's timing as its plan's timing (the only plan text the model writes; js/planBuilder.js builds the numbers)
    else if (com.timing && card.size > 0) card.plan = { zone: '', invalidation: '', timing: str(com.timing, 200) };
    Object.assign(card, com);
    cards[name] = card;
  }
  if (review) notes.push(`${review} of ${instruments.length} instruments are REVIEW`);
  if (review > instruments.length / 2) errors.push(`more than half the instruments have no readable rating of the desk's own side (${review}): give "dissent": { "rating": ... } for every instrument`);
  const risks = (Array.isArray(obj.risks) ? obj.risks : []).map(r => str(r, 300)).filter(Boolean).slice(0, 10);
  const gaps = (Array.isArray(obj.gaps) ? obj.gaps : []).map(g => str(g, 300)).filter(Boolean).slice(0, 20);
  if (errors.length) {
    // what could be read of a reply that failed: the screens still show it as commentary under the site's call (js/deskPublic.js)
    const com = Object.fromEntries(Object.entries(cards).map(([n, c]) => [n, { ...(c.explains ? { explains: c.explains } : {}), ...(c.agrees != null ? { agrees: c.agrees } : {}), ...(c.agreeWhy ? { agreeWhy: c.agreeWhy } : {}), ...(c.wouldChange ? { wouldChange: c.wouldChange } : {}), ...(c.timing ? { timing: c.timing } : {}) }]).filter(([, c]) => Object.keys(c).length));
    const any = headline || global.summary || Object.keys(com).length;
    return { ok: false, errors, ...(any ? { salvage: { headline, global, currencies, instruments: com, risks, gaps } } : {}) };
  }
  // Phase 7: the Head's answer to each red-team challenge (optional; only when there were challenges)
  const redTeamAnswers = (Array.isArray(obj.redTeamAnswers) ? obj.redTeamAnswers : []).slice(0, 12)
    .map(a => ({ id: Number.isFinite(Number(a?.id)) ? Number(a.id) : null, answer: str(a?.answer, 400), changed: a?.changed === true })).filter(a => a.answer);
  return { ok: true, notes, value: { headline, global, currencies, instruments: cards, risks, gaps, ...(redTeamAnswers.length ? { redTeamAnswers } : {}) } };
}

// ── Phase 2: the debate layers (plans/DESK_ANALYST_PIPELINE.md §4, Layers 2 and 3) ─────────────────────────────

const strList = (v, n = 8, max = 300) => (Array.isArray(v) ? v : []).map(x => str(x, max)).filter(Boolean).slice(0, n);
const conf = v => { const c = String(v ?? '').toLowerCase(); return CONFIDENCE.includes(c) ? c : 'low'; };

/**
 * One advocate's case: { headline, cases{SUBJECT{argument, evidence[], strength}}, rebuttal }. Subjects are GLOBAL
 * for the global debate or the eight currencies for the currency debate. Every subject should be argued; more than
 * half missing fails the reply.
 */
export function validateDebateCase(obj, subjects) {
  const errors = [], notes = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 400);
  if (!headline) errors.push('headline missing');
  const src = obj.cases && typeof obj.cases === 'object' ? obj.cases : {};
  const cases = {}; let missing = 0;
  for (const subj of subjects) {
    const c = src[subj];
    const argument = str(c?.argument, 900);
    if (!argument) { missing++; notes.push(`${subj}: no argument`); continue; }
    cases[subj] = { argument, evidence: strList(c.evidence, 6, 200), strength: conf(c.strength) };
  }
  if (missing > subjects.length / 2) errors.push(`${missing} of ${subjects.length} subjects have no argument`);
  if (errors.length) return { ok: false, errors };
  return { ok: true, notes, value: { headline, cases, rebuttal: str(obj.rebuttal, 1200) } };
}

/** The Global Manager's ruling: { tone, conviction, summary, drivers[], flip[] }. */
export function validateGlobalView(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const notes = [];
  let tone = String(obj.tone ?? '').toLowerCase().replace(/[\s-]+/g, '_');
  if (!TONES.includes(tone)) { notes.push(`tone "${obj.tone}" read as mixed`); tone = 'mixed'; }
  const summary = str(obj.summary, 1500);
  if (!summary) return { ok: false, errors: ['summary missing'] };
  return { ok: true, notes, value: { tone, conviction: conf(obj.conviction), summary, drivers: strList(obj.drivers), flip: strList(obj.flip) } };
}

/** The Currency Manager's ruling: { currencies{CCY{bias, conviction, why, flip}}, ranking[] }. At least 6 of 8 need a bias. */
export function validateCurrencyViews(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const notes = [], currencies = {};
  let have = 0;
  for (const c of DESK_CCYS) {
    const v = obj.currencies?.[c];
    const bias = clampScore(v?.bias);
    if (bias == null) notes.push(`${c}: no bias`); else have++;
    currencies[c] = { bias, conviction: conf(v?.conviction), why: str(v?.why, 600), flip: str(v?.flip, 300) };
  }
  if (have < 6) return { ok: false, errors: [`only ${have} of 8 currencies have a bias`] };
  let ranking = (Array.isArray(obj.ranking) ? obj.ranking : []).map(x => String(x).toUpperCase()).filter(x => DESK_CCYS.includes(x));
  ranking = [...new Set(ranking)];
  if (ranking.length !== 8) {
    notes.push('ranking incomplete: rebuilt from the biases');
    ranking = [...DESK_CCYS].sort((a, b) => (currencies[b].bias ?? 0) - (currencies[a].bias ?? 0));
  }
  return { ok: true, notes, value: { currencies, ranking } };
}

/**
 * One asset desk's views for its group: { summary, instruments{NAME{rating, conviction, why, plan{zone, invalidation,
 * timing}}} }. Same REVIEW rule as the Head's cards.
 */
export function validateAssetViews(obj, instruments) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const notes = [], out = {};
  const src = obj.instruments && typeof obj.instruments === 'object' ? obj.instruments : {};
  let review = 0;
  for (const name of instruments) {
    const v = src[name] ?? src[name.replace(/^([A-Z]{3})([A-Z]{3})$/, '$1/$2')];
    if (!v) { out[name] = { rating: RATING_REVIEW, conviction: 'low', why: '', plan: null, missing: true }; review++; continue; }
    const rating = normalizeRating(v.rating);
    if (rating === RATING_REVIEW) { review++; notes.push(`${name}: rating "${v.rating}" unreadable -> REVIEW`); }
    const plan = v.plan && typeof v.plan === 'object' ? { zone: str(v.plan.zone, 200), invalidation: str(v.plan.invalidation, 200), timing: str(v.plan.timing, 200) } : null;
    out[name] = { rating, conviction: conf(v.conviction), why: str(v.why, 600), plan };
  }
  if (review > instruments.length / 2) return { ok: false, errors: [`more than half the group has no readable rating (${review} of ${instruments.length})`] };
  if (review) notes.push(`${review} of ${instruments.length} are REVIEW`);
  return { ok: true, notes, value: { summary: str(obj.summary, 800), instruments: out } };
}

/** One risk-desk voice: { headline, adjustments[{target, size 0..1.5, veto, reason}], warnings[] }. */
export function validateRiskCase(obj, targets) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 400);
  if (!headline) return { ok: false, errors: ['headline missing'] };
  const notes = [], ok = new Set(['ALL', ...targets]);
  const adjustments = [];
  for (const a of (Array.isArray(obj.adjustments) ? obj.adjustments : []).slice(0, 50)) {
    const target = String(a?.target ?? '').toUpperCase().replace('/', '');
    if (!ok.has(target)) { notes.push(`adjustment target ${a?.target} dropped`); continue; }
    const size = Number(a?.size);
    adjustments.push({ target, size: Number.isFinite(size) ? Math.max(0, Math.min(1.5, size)) : 1, veto: a?.veto === true, reason: str(a?.reason, 300) });
  }
  return { ok: true, notes, value: { headline, adjustments, warnings: strList(obj.warnings) } };
}

// ── Phase 4: the end-of-day reflection ──────────────────────────────────────────────────────────────────────────

const SCOPES = ['global', 'currency', 'asset', 'risk', 'process'];
/**
 * The reflection: what the morning book got right and wrong once the day is scored, and at most five lessons. Each
 * lesson is one day's anecdote and is labelled so wherever it is shown; nothing here is evidence until a prereg tests
 * it (forge/DESK_ANALYST_PIPELINE_PREREG.md; plans/DESK_ANALYST_PIPELINE.md §9k).
 */
export function validateReflection(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 300);
  if (!headline) return { ok: false, errors: ['headline missing'] };
  const notes = [], lessons = [];
  for (const l of (Array.isArray(obj.lessons) ? obj.lessons : []).slice(0, 5)) {
    const lesson = str(l?.lesson, 400); if (!lesson) { notes.push('a lesson with no text was dropped'); continue; }
    const scope = SCOPES.includes(String(l?.scope)) ? String(l.scope) : 'process';
    lessons.push({ lesson, scope, about: str(l?.about, 60) ?? '', evidence: str(l?.evidence, 400) ?? '' });
  }
  if (!lessons.length) return { ok: false, errors: ['at least one lesson is required'] };
  return { ok: true, notes, value: { headline, worked: strList(obj.worked).slice(0, 6), failed: strList(obj.failed).slice(0, 6), lessons, watch: strList(obj.watch).slice(0, 5) } };
}

// ── Phase 5: session updates ────────────────────────────────────────────────────────────────────────────────────

/**
 * A session update: what changed since the book and the few cards that must change. current: { INST: { rating, size } }
 * (the live view before this update). A "change" that changes nothing is dropped; at most 12 are kept.
 */
export function validateSessionUpdate(obj, current) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 300);
  if (!headline) return { ok: false, errors: ['headline missing'] };
  const notes = [], changes = [];
  for (const c of (Array.isArray(obj.changes) ? obj.changes : []).slice(0, 20)) {
    const instrument = String(c?.instrument ?? '').toUpperCase().replace('/', '');
    if (!current[instrument]) { notes.push(`change on unknown instrument ${c?.instrument} dropped`); continue; }
    const to = normalizeRating(c?.to);
    if (to === RATING_REVIEW) { notes.push(`${instrument}: rating "${c?.to}" unreadable, dropped`); continue; }
    const sz = Number(c?.size), size = Number.isFinite(sz) ? Math.max(0, Math.min(1.5, sz)) : null;
    if (to === current[instrument].rating && (size == null || size === current[instrument].size)) { notes.push(`${instrument}: no change, dropped`); continue; }
    const why = str(c?.why, 400); if (!why) { notes.push(`${instrument}: a change with no reason, dropped`); continue; }
    if (changes.length < 12) changes.push({ instrument, to, size, why });
  }
  return { ok: true, notes, value: { headline, globalStillHolds: obj.globalStillHolds !== false, changes, watch: strList(obj.watch).slice(0, 5) } };
}

// ── Phase 7: the red team ──────────────────────────────────────────────────────────────────────────────────────

const RT_KINDS = ['crowding', 'contradiction', 'tested-null', 'event', 'data', 'stretched', 'other'];
/** The red team's challenges to the draft book: at most 8, each aimed at a market, a currency or the whole book. */
export function validateRedTeam(obj, instruments) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 300);
  if (!headline) return { ok: false, errors: ['headline missing'] };
  const notes = [], ok = new Set(['ALL', ...instruments, 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF']), challenges = [];
  for (const c of (Array.isArray(obj.challenges) ? obj.challenges : []).slice(0, 12)) {
    const target = String(c?.target ?? '').toUpperCase().replace('/', '');
    if (!ok.has(target)) { notes.push(`challenge on unknown target ${c?.target} dropped`); continue; }
    const challenge = str(c?.challenge, 500); if (!challenge) continue;
    const severity = ['high', 'medium', 'low'].includes(c?.severity) ? c.severity : 'medium';
    if (challenges.length < 8) challenges.push({ id: challenges.length + 1, target, kind: RT_KINDS.includes(c?.kind) ? c.kind : 'other', severity, challenge, ask: str(c?.ask, 300) ?? '' });
  }
  return { ok: true, notes, value: { headline, challenges } };
}

// ── Phases 6 and 15: the economist's release briefs ─────────────────────────────────────────────────────────────

/** One brief per upcoming release, in the order given; at most as many as were given. */
export function validateEconomist(obj, releases) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const headline = str(obj.headline, 300);
  if (!headline) return { ok: false, errors: ['headline missing'] };
  const briefs = (Array.isArray(obj.briefs) ? obj.briefs : []).slice(0, releases.length).map((b, i) => ({
    family: releases[i]?.family ?? null, at: releases[i]?.at ?? null, event: str(b?.event, 160) ?? releases[i]?.event ?? '',
    priced: str(b?.priced, 400) ?? '', sizeAndSpeed: str(b?.sizeAndSpeed, 500) ?? '', ifHot: str(b?.ifHot, 400) ?? '', ifCold: str(b?.ifCold, 400) ?? '', bookAtRisk: str(b?.bookAtRisk, 400) ?? '', watch: str(b?.watch, 300) ?? '',
  })).filter(b => b.sizeAndSpeed);
  if (!briefs.length && releases.length) return { ok: false, errors: ['no usable brief'] };
  const notes = FORECAST_WORDS.test(JSON.stringify(briefs)) ? ['forecasting wording found'] : [];
  return { ok: true, notes, value: { headline, briefs } };
}

// ── Phase 3: the newsletter writer ───────────────────────────────────────────────────────────────────────────────

/** The house labels every newsletter section carries (the regular issue's legend). */
export const NL_LABELS = ['Observed data', 'Model output', 'Tested association', 'Context, not a signal', 'Hypothesis', 'Untested interpretation'];
const FORECAST_WORDS = /\b(will (?:rise|fall|rally|drop|climb|slide|bounce|break)|set to (?:rise|fall|rally)|expect(?:ed)? (?:a )?(?:rally|drop|rise|fall)|bound to)\b/i;

/**
 * The desk edition: { subject, standfirst, sections[{title, label, body}], ideas[{instrument, view, size, level,
 * invalidation, why}] }. A section with an unknown label gets "Untested interpretation" (the safe label) and a note.
 * Forecasting wording in the opening is reported in notes, so the owner can see it on the page.
 */
export function validateNewsletterIssue(obj, instruments = allInstruments()) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['reply is not a JSON object'] };
  const errors = [], notes = [];
  const subject = str(obj.subject, 120);
  if (!subject) errors.push('subject missing');
  const standfirst = str(obj.standfirst, 1500);
  if (!standfirst) errors.push('standfirst missing');
  if (FORECAST_WORDS.test(standfirst)) notes.push('the opening uses forecasting wording');
  const sections = [];
  for (const [i, x] of (Array.isArray(obj.sections) ? obj.sections : []).slice(0, 8).entries()) {
    const title = str(x?.title, 120), body = str(x?.body, 2500);
    if (!title || !body) { notes.push(`section ${i + 1} dropped: no title or body`); continue; }
    let label = NL_LABELS.find(l => l.toLowerCase() === String(x?.label ?? '').trim().toLowerCase());
    if (!label) { notes.push(`section "${title}": label "${x?.label}" is not a house label, read as Untested interpretation`); label = 'Untested interpretation'; }
    sections.push({ title, label, body });
  }
  if (sections.length < 3) errors.push(`only ${sections.length} usable sections`);
  const ideas = [];
  for (const x of (Array.isArray(obj.ideas) ? obj.ideas : []).slice(0, 8)) {
    const instrument = String(x?.instrument ?? '').toUpperCase().replace('/', '');
    if (!instruments.includes(instrument)) { notes.push(`idea on unknown instrument ${x?.instrument} dropped`); continue; }
    const view = normalizeRating(x?.view);
    if (view === RATING_REVIEW) { notes.push(`idea ${instrument}: view "${x?.view}" unreadable, dropped`); continue; }
    const size = Number(x?.size);
    ideas.push({ instrument, view, size: Number.isFinite(size) ? Math.max(0, Math.min(1.5, size)) : null, level: str(x?.level, 200), invalidation: str(x?.invalidation, 200), why: str(x?.why, 400) });
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, notes, value: { subject, standfirst, sections, ideas } };
}

/** The JSON shape each schema asks for, written into the prompt so the model sees the exact contract. */
export const SCHEMA_PROMPTS = {
  analyst_report: `{
  "headline": "one sentence: the single most important thing your data says today",
  "points": [
    { "claim": "what the data shows, with the number", "evidence": "the feed id it came from, or the ledger tag",
      "impact": { "USD": 1, "RISK": -1 } }
  ],
  "gaps": ["feed id: why it could not be used"],
  "confidence": "low | medium | high"
}
impact keys: the eight currencies (USD EUR GBP JPY AUD NZD CAD CHF), an instrument name (e.g. GOLD, NQ, EURJPY), or RISK (global risk appetite).
impact values: integers from -2 (strongly negative for it) to +2 (strongly positive). Leave impact empty when a point has no direction. 1 to 8 points.`,
  head_book: `{
  "headline": "one sentence for the day",
  "global": { "tone": "risk_on | risk_off | mixed", "summary": "2-4 sentences" },
  "currencies": { "USD": { "bias": 1, "why": "one sentence", "changedBecause": "only when the side differs from yesterday: the input that changed, with the number" }, "EUR": { ... }, ... all eight },
  "instruments": { "EURUSD": { "rating": "STRONG_LONG | LONG | FLAT | SHORT | STRONG_SHORT", "conviction": "low | medium | high",
                    "why": "one or two sentences naming the legs and the analysts behind it", "invalidation": "what would prove this wrong today",
                    "size": 1.0, "changedBecause": "only when the direction differs from yesterday's card", "plan": { "zone": "where, if the asset desk gave one", "invalidation": "level or event", "timing": "session or window" } }, ... every instrument listed },
  "risks": ["the things that could break the day"],
  "gaps": ["what the desk could not see today"]
}
currency bias: integer -2..+2. Every instrument must have a card. size: 0 (stand aside) to 1.5, 1 = normal; include size and plan only when the risk desk and asset desks gave you the material.`,
  // the Head of Desk from 2026-12-22 (prereg A26): the site's call is the kept bias system's and is GIVEN in the prompt; the Head explains it.
  // head_book above stays the single-prompt control's shape. validateHeadBook reads both.
  // The Head is asked in PARTS (2026-12-23): its model writes at most 8,192 tokens a reply, and 51 markets of commentary plus the desk's own side never fitted
  // (the first explain-shape run was cut off twice: no book, no newsletter). Part 1 = the desk's own book, short; part 2 = the commentary, a batch at a time.
  head_own: `{
  "headline": "one sentence, matching the site's calls",
  "global": { "tone": "risk_on|risk_off|mixed", "summary": "2-3 sentences" },
  "currencies": { "USD": { "bias": -2..2, "why": "one or two sentences", "changedBecause": "feed id and number, only when the side changed" }, "EUR": {...}, "GBP": {...}, "JPY": {...}, "CHF": {...}, "CAD": {...}, "AUD": {...}, "NZD": {...} },
  "instruments": { "NAME": { "dissent": { "rating": "STRONG_LONG|LONG|FLAT|SHORT|STRONG_SHORT", "conviction": "low|medium|high", "size": 0..1.5, "why": "at most 12 words", "changedBecause": "only when the side changed" } } },
  "risks": ["up to 6, one sentence each"], "gaps": ["up to 6, one sentence each"],
  "redTeamAnswers": [{ "id": 1, "answer": "one sentence", "changed": false }]
}`,
  head_commentary: `{
  "instruments": { "NAME": { "explains": "2 or 3 short sentences", "agrees": true|false|null, "agreeWhy": "one sentence naming one feed and its number", "wouldChange": "one sentence, checkable, with the number", "timing": "one sentence or null" } }
}`,
  head_explain: `{
  "headline": "one sentence for the day, consistent with the site's calls you were given",
  "global": { "tone": "risk_on | risk_off | mixed", "summary": "2-4 sentences" },
  "currencies": { "USD": { "bias": 1, "why": "one sentence", "changedBecause": "only when the side differs from yesterday: the input that changed, with the number" }, "EUR": { ... }, ... all eight },
  "instruments": { "EURUSD": {
      "explains": "2-3 plain sentences: what is behind the site's call on this market today, naming the feeds you used",
      "agrees": true,
      "agreeWhy": "one sentence naming a specific feed and its number: why the desk agrees or disagrees with the site's call",
      "wouldChange": "the concrete, checkable thing that would change the call: a level, a print, a data point",
      "timing": "what today's calendar or session means for it, or null",
      "dissent": { "rating": "STRONG_LONG | LONG | FLAT | SHORT | STRONG_SHORT", "conviction": "low | medium | high", "size": 1.0, "changedBecause": "only when your own direction differs from yesterday's card" }
    }, ... every instrument listed },
  "risks": ["the things that could break the day"],
  "gaps": ["what the desk could not see today"]
}
currency bias: integer -2..+2. Every instrument must have an entry, and every entry must have "dissent" with a "rating": that is the desk's OWN side, recorded and scored but never shown; it may differ from the site's call. size: 0 (stand aside) to 1.5, 1 = normal.
The site's call itself is not yours to write: do not repeat it as a field and do not argue a different call in "explains". A market the site has NO VIEW on gets one sentence in "explains" saying what the desk sees there, and its dissent.`,
  debate_case: `{
  "headline": "your case in one sentence",
  "cases": { "SUBJECT": { "argument": "the strongest honest case, with numbers", "evidence": ["analyst id or ledger tag"], "strength": "low | medium | high" }, ... one per subject },
  "rebuttal": "if you were shown the other side's case: where it is weakest, with evidence (empty on an opening)"
}
strength is how strong your own case honestly is for that subject, not how loudly you argue it.`,
  global_view: `{
  "tone": "risk_on | risk_off | mixed", "conviction": "low | medium | high",
  "summary": "3-5 sentences: the ruling and why the winning side won",
  "drivers": ["the facts that decided it"], "flip": ["what would reverse the ruling today"]
}`,
  currency_views: `{
  "currencies": { "USD": { "bias": 1, "conviction": "low | medium | high", "why": "1-2 sentences naming the side that won and why", "flip": "what would change it" }, ... all eight },
  "ranking": ["strongest", "...", "weakest"]   // all eight currencies, once each
}
bias: integer -2..+2.`,
  asset_views: `{
  "summary": "2-3 sentences for the group",
  "instruments": { "NAME": { "rating": "STRONG_LONG | LONG | FLAT | SHORT | STRONG_SHORT", "conviction": "low | medium | high",
                   "why": "the legs and asset evidence behind it", "plan": { "zone": "where it would be taken, from the levels and vol reports", "invalidation": "level or event that proves it wrong", "timing": "session or window" } }, ... every instrument in your group }
}`,
  risk_case: `{
  "headline": "your stance in one sentence",
  "adjustments": [ { "target": "ALL | an instrument name", "size": 1.0, "veto": false, "reason": "one sentence" } ],
  "warnings": ["what could go wrong today"]
}
size: 0 to 1.5 (1 = normal). veto: true only when the trade should not be taken today at all.`,
  economist_briefs: `{
  "headline": "the release that matters most for the book, in one sentence",
  "briefs": [ { "event": "the release", "priced": "consensus vs previous, and what that means", "sizeAndSpeed": "typical move by market at 30 min and 4 h, peak time, how much is kept, with counts",
               "ifHot": "what history shows after hot prints, with counts", "ifCold": "after cold prints, with counts", "bookAtRisk": "the desk's cards exposed, view and size", "watch": "one thing to watch" } ]   // one per release, in the order given
}`,
  day_forecast: `{
  "headline": "the day in one sentence",
  "markets": { "EURUSD": { "range": "narrow | normal | wide", "type": "trend | range", "extremes": "london | ny | split", "confidence": "low | medium | high", "why": "one short line" }, ... every market listed }
}`,
  news_read: `{
  "items": [ { "i": 0, "tier": 1, "impact": { "USD": -2, "GOLD": 1 }, "why": "one line", "book": "the card it bears on and how, or null" }, { "i": 1, "tier": 3 } ]   // one per headline, by its number; impact -2..+2
}`,
  weekly_view: `{
  "headline": "the week's view in one sentence",
  "lastWeek": "what the desk believed last week, whether it held, and what the scores say",
  "themes": [ { "title": "short", "body": "the theme and the evidence behind it" } ],   // 2 to 5
  "currencies": { "USD": { "bias": -2..2, "why": "one sentence" }, ... all eight: USD EUR GBP JPY AUD NZD CAD CHF },
  "ranking": ["strongest", ..., "weakest"],   // all eight
  "week": [ { "when": "Wed 13:30", "event": "US CPI", "why": "what it means for the view, with the history's counts" } ],
  "scenarios": [ { "if": "what happens", "then": "how the view changes" } ],   // 2 to 5
  "watch": ["what to check on Monday morning"]
}`,
  claims_check: `{
  "verdict": "clean | fix | hold",   // hold = do not share as written; fix = change the listed items first
  "summary": "one sentence for the owner",
  "items": [ { "quote": "the exact words from the published text", "problem": "unsourced | overstated | tested-null | forecast | contradiction | missing-context | other",
               "severity": "high | medium | low", "why": "what the desk's material actually says", "fix": "the corrected wording" } ]   // [] when clean
}`,
  theory_ideas: `{
  "headline": "the most promising question this week, in one sentence",
  "theories": [ { "title": "short name", "variable": "the variable to construct, exactly, from data we have", "condition": "the regime or extreme to condition on",
                 "horizons": "the family of horizons to sweep", "outcome": "what is measured", "benchmark": "what it must beat", "placebo": "the shuffle or placebo",
                 "data": "the feeds or files it needs, and the span", "power": "rough count of events and whether that is enough", "source": "the note, paper, ledger entry or scored-history fact it comes from",
                 "whyNew": "why it is not a repeat of a register row or Evidence Book entry", "priority": "high | medium | low" } ]   // 3 to 6
}`,
  system_proposals: `{
  "headline": "the most promising new system this week, in one sentence",
  "proposals": [ { "title": "short name", "family": "the catalogue system it belongs to, e.g. FX Fair Value Forecasting System",
                  "thesis": "the idea as a story: what happens in the market and why it repeats", "mechanism": "why the edge should exist",
                  "counterparty": "who is on the other side and why they keep paying",
                  "sources": [ { "title": "paper, post or note", "ref": "its URL or the repo file" } ],
                  "inputs": [ { "what": "a data input or tool the system needs", "status": "have | partial | missing", "how": "the feed id we have, or how to get it" } ],
                  "rules": { "universe": "markets", "signal": "how it is computed", "entry": "when", "exit": "when", "horizon": "holding period", "sizing": "how much" },
                  "test": { "variable": "what to construct", "benchmark": "what it must beat", "placebo": "the shuffle or control", "horizons": "the family to sweep", "power": "rough count of events" },
                  "killIf": "the result that would end it", "fleetOverlap": "which existing bot it resembles, and how it differs",
                  "buildSteps": ["what to build, in order"], "effort": "S | M | L", "priority": "high | medium | low",
                  "citations": ["paper ids from 'Papers you have read', e.g. arxiv:1406.4322 or doi:10.1111/..."] } ],   // 1 to 3, new systems only; one or two sentences per field
  "questionsForOwner": ["what you need the owner to decide or tell you"]   // 0 to 3
}`,
  literature_queries: `{
  "restated": "the hypothesis restated precisely: the variable, the market, the horizon and the outcome",
  "queries": [ { "q": "a search query of 3 to 8 words, the words a paper's title or abstract would use", "why": "which part of the hypothesis it covers" } ],   // 4 to 8: the core claim, its mechanism, synonyms, the opposite result, the asset class it is better studied in
  "names": ["known literature on this: author(s) year and short title, e.g. Lustig Roussanov Verdelhan 2011 common risk factors in currency markets"]   // 0 to 8
}`,
  paper_notes: `{
  "notes": [ { "paperId": "the id in square brackets, exactly",
               "claim": "the paper's main finding in one or two sentences, with its numbers",
               "mechanism": "why the authors say it happens",
               "data": { "market": "assets / universe", "period": "years", "frequency": "tick | daily | monthly ..." },
               "method": "how they tested it (sorts, regressions, event study, backtest, model) and against what benchmark",
               "effect": "effect size and significance as reported (t-stat, Sharpe, bp, R2); 'not reported' if absent",
               "outOfSample": "yes | no | partly | unclear",   // a held-out period, another market, or a later replication
               "costs": "yes | no | unclear",   // transaction costs / spreads charged
               "relevance": "how it bears on the hypothesis you were given",
               "stance": "supports | contradicts | mixed | neutral",   // towards that hypothesis
               "caveats": ["data snooping, small sample, survivorship, regime, look-ahead, a different market..."],
               "testHere": "how the finding could be checked on this repo's data (name the feed)",
               "crossRefs": [ { "paperId": "an id from the library index", "relation": "confirms | contradicts | extends | replicates | uses-same-data", "note": "one line" } ] } ]   // one note per paper you were given
}
Report what the paper says, not what you would like it to say. An abstract-only read must say so in caveats.`,
  research_dossier: `{
  "hypothesis": "the hypothesis restated precisely and testably",
  "summary": "the answer in three or four sentences: what the literature says and what we should do",
  "evidenceFor": [ { "point": "a finding that supports it, with its numbers and setting", "papers": ["paper ids it rests on"] } ],
  "evidenceAgainst": [ { "point": "a finding that contradicts or limits it", "papers": ["paper ids"] } ],
  "unknowns": ["what no paper read here settles: other markets, costs, recent years, intraday..."],
  "testHere": { "design": "how to test it on THIS repo's data: the variable, the condition, the horizons, the benchmark, the placebo",
                "data": ["feed ids from the data inventory"], "alreadyHere": ["Evidence Book or register ids that already touch it, and what they found"] },
  "verdict": "worth-testing | weak | already-tested",
  "verdictWhy": "one or two sentences",
  "proposals": [ /* 1 to 3, the system_proposals shape, each with "lens": "quant | macro | flow" and "citations": [paper ids] */ ],
  "questionsForOwner": ["what you need the owner to decide or tell you"]   // 0 to 3
}
Every evidence point cites at least one paper id from the notes; a point with no paper is dropped. Never claim the
hypothesis "works": the literature is a reason to test, not a result.`,
  system_card: `{
  "name": "the system's name", "hypothesis": "one testable sentence", "mechanism": "who pays and why",
  "universe": ["EURUSD", "..."], "horizon": "holding period", "signal": "exact computation from named feeds", "entry": "exact rule", "exit": "exact rule",
  "sizing": "exact rule (vol target, cap)", "costs": "which costs are charged",
  "data": [ { "feed": "feed id or file", "status": "have | partial | missing", "span": "dates", "how": "how to get it if missing" } ],
  "test": { "primary": "the one metric that decides", "benchmark": "what it must beat", "placebo": "the shuffle", "sample": "in-sample span", "holdout": "untouched span",
            "cells": ["each variant reported"], "tuned": false, "power": "events and the effect size that count can detect" },
  "kill": ["result that ends it"], "risks": ["what could make a pass false"],
  "build": [ { "step": "what to build", "files": ["path"], "effort": "S | M | L" } ],
  "fleet": "how it would sit with the existing bots"
}`,
  allocation_review: `{
  "headline": "the week's allocation in one sentence",
  "fleet": "what the fleet as a whole is exposed to, and its biggest risk this week",
  "bots": [ { "bot": "the bot's name as given", "action": "keep | cut | pause | raise | promote-filter", "riskPerTrade": 0.5,   // % of equity per 1R you suggest; null to leave as is
              "why": "the numbers behind it", "wouldChangeIf": "what would change the call", "confidence": "low | medium | high" } ],
  "watch": ["what to check during the week"]
}`,
  system_postmortem: `{
  "verdict": "dead | revivable | needs-data | working",   // dead = nothing in the diagnostics or your lens suggests a fix worth testing
  "headline": "what went wrong, in one sentence",
  "whatWentWrong": [ { "issue": "specific: the entry, the exit, the market, the regime, costs, the period", "evidence": "the numbers from the diagnostics that show it" } ],   // 1 to 4
  "revival": [ { "title": "the revived system's name", "family": "catalogue family", "thesis": "what to change and why it should help, as a story", "mechanism": "why the edge would exist after the change",
                 "sources": [ { "title": "the diagnostic line, paper or note it rests on", "ref": "" } ],
                 "inputs": [ { "what": "data or tool needed", "status": "have | partial | missing", "how": "" } ],
                 "rules": { "universe": "", "signal": "", "entry": "", "exit": "", "horizon": "", "sizing": "" },
                 "test": { "variable": "the filter or change", "benchmark": "the unfiltered system on the same untouched period", "placebo": "a random filter of the same size", "horizons": "", "power": "trades left after the filter" },
                 "killIf": "", "fleetOverlap": "", "buildSteps": [""], "effort": "S | M | L", "priority": "high | medium | low" } ],   // 0 to 3; [] when dead
  "questionsForOwner": [""]
}`,
  // a research case (js/researchCase.js), round 2 on: each researcher answers the owner, the others and the Head
  case_answer: `{
  "headline": "your position now, in one sentence",
  "reply": "your answer to the owner's message, then where you agree or disagree with the other researchers and the Head's review, and why (under 250 words)",
  "revise": [ { "id": "one of YOUR proposal ids in this case", "thesis": "...", "rules": { "signal": "..." }, "test": { "benchmark": "..." }, "inputs": [ { "what": "...", "status": "have | partial | missing", "how": "..." } ], "buildSteps": ["..."], "killIf": "..." } ],   // only the fields that change; [] if none
  "proposals": [ /* 0 to 2 NEW proposals in the system_proposals shape, only if the conversation calls for one */ ],
  "questionsForOwner": ["what you need the owner to decide or tell you"]   // 0 to 3
}`,
  // the Head of Research's peer review of a research case (desk/roles/head_of_research.md)
  head_review: `{
  "headline": "the case in one sentence: what the three are converging on, or where they split",
  "agree": ["a point all three agree on"],   // 0 to 6
  "disagree": [ { "issue": "what they disagree about", "positions": { "quant": "its view", "macro": "its view", "flow": "its view" }, "side": "quant | macro | flow | none", "why": "which side you take and why, with the evidence" } ],   // 0 to 4
  "peerReview": { "quant": { "summary": "one or two sentences", "errors": ["a factual or numeric error, with the right figure and its source"], "overclaims": ["a claim stronger than its evidence"], "contradictions": ["where it contradicts the Evidence Book or the register: the id and what it says"] }, "macro": { ... }, "flow": { ... } },   // every researcher who answered
  "plan": { "title": "short name", "variable": "the one variable to construct, exactly", "condition": "the regime or extreme to condition on", "universe": "markets", "horizons": "the family of horizons to sweep", "benchmark": "what it must beat", "placebo": "the shuffle or control", "feeds": ["feed ids from the data inventory"], "killIf": "the result that ends it", "builds": ["the proposal ids it combines"] },
  "alreadyKnown": [ { "ref": "an Evidence Book or register id", "says": "what it found and how it bears on this case" } ],   // 0 to 6
  "questionsForOwner": ["what the owner must decide or tell the pod"],   // 0 to 3
  "nextStep": "quick-test | architect | preregister | park | drop",
  "nextStepWhy": "one or two sentences",
  "quickTest": { "x": "a series id from the quick-test catalogue (the leader)", "y": "a series id (the follower)", "horizons": [1, 5, 20], "xTransform": "level | chg1 | chg5 | chg20 | z60", "why": "what the first look would show" }   // or null when no quick test fits
}
Proposals and reviews, not results: never say an idea works, is profitable or has an edge.`,
  research_reply: `{
  "reply": "your answer to the owner, in plain words: what you would change, what you need, what the evidence says",
  "revise": { "thesis": "...", "rules": { "signal": "..." }, "test": { "benchmark": "..." }, "inputs": [ { "what": "...", "status": "have | partial | missing", "how": "..." } ], "buildSteps": ["..."], "killIf": "..." },   // only the fields you change; omit or null if nothing changes
  "questions": ["what you need the owner to tell you"]   // 0 to 3
}`,
  validation_review: `{
  "verdict": "pass | fix | reject",   // reject = the design cannot give a trustworthy answer; fix = change the listed items first
  "summary": "one sentence for the owner",
  "issues": [ { "kind": "leakage | look-ahead | survivorship | data-fault | multiple-testing | costs | power | regime | overfit | mechanism | other",
               "severity": "high | medium | low", "issue": "what is wrong, specifically", "test": "the check or change that settles it" } ],
  "gates": ["the promotion gates this system must clear before paper trading"]
}`,
  red_team: `{
  "headline": "the biggest weakness in the draft book, in one sentence",
  "challenges": [ { "target": "ALL | an instrument | a currency", "kind": "crowding | contradiction | tested-null | event | data | stretched | other", "severity": "high | medium | low", "challenge": "what is wrong, with the numbers", "ask": "what the Head should do or answer" } ]   // at most 8, most serious first; [] if the book is sound
}`,
  session_update: `{
  "headline": "what changed since the book, in one sentence",
  "globalStillHolds": true,
  "changes": [ { "instrument": "EURUSD", "to": "STRONG_LONG | LONG | FLAT | SHORT | STRONG_SHORT", "size": 0.5, "why": "the new fact that forces it" } ],   // only the cards that must change; [] is a good answer
  "watch": ["what to check before the next session"]
}`,
  reflection: `{
  "headline": "the day against the book, in one sentence",
  "worked": ["what the book got right, naming the cards and the move in u"],
  "failed": ["what it got wrong, naming the cards and the move in u"],
  "lessons": [ { "lesson": "one sentence a desk could act on tomorrow", "scope": "global | currency | asset | risk | process", "about": "USD, GOLD, the risk desk...", "evidence": "the cards, scores and data behind it" } ],   // 1 to 5
  "watch": ["what tomorrow's desk should check because of today"]
}
A lesson from one day is an anecdote, not evidence. Never claim an edge or a pattern from a single day.`,
  newsletter_issue: `{
  "subject": "the headline, under 70 characters",
  "standfirst": "the opening paragraph, 3-5 sentences",
  "sections": [ { "title": "The global backdrop", "label": "one of: Observed data | Model output | Tested association | Context, not a signal | Hypothesis | Untested interpretation", "body": "2-5 sentences" }, ... 4 to 6 sections, in the order given ],
  "ideas": [ { "instrument": "EURUSD", "view": "STRONG_LONG | LONG | FLAT | SHORT | STRONG_SHORT", "size": 0.85, "level": "zone or level from the book", "invalidation": "what proves it wrong", "why": "one sentence" } ]   // at most 8
}`,
};
