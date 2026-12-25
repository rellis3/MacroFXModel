/**
 * js/deskPublic.js: the desk run's PUBLIC book. The site's call on a market is the kept bias system's (core chain swing book -> asset bias,
 * served at /api/core/bias-call); the desk run EXPLAINS that call, it does not issue one.
 *
 * WHY (owner, 2026-12-22): "I don't want the same site showing contradictory info." The desk terminal's cards showed the LLM desk run's own
 * rating (STRONG_SHORT and so on, a conviction, a size), which disagreed with the kept system on 8 of 39 markets and with its own prose (a
 * stability rule held four index cards SHORT while their "why" argued long). One bias system is kept, so the desk run's job changes: for each
 * market it is GIVEN the kept call and writes what is behind it, whether the desk agrees, what would change it and what today's timing means.
 *
 * TWO BOOKS, KEPT APART:
 *   - THE STORED RUN is unchanged where the forward record reads it. run.head.book is still the Head's OWN book in the shape it always had
 *     (rating, conviction, size, plan per card, after the same code steps: factor and pillar anchors, the stability hold, the pair cards
 *     derived from the currency biases, the built plans, the exposure cap). That is the object the pre-registered forward test scores
 *     (forge/DESK_ANALYST_PIPELINE_PREREG.md, amendment A26), and the trade watcher and paper trades read the same cards. It is the desk's
 *     "dissent": its own side, hidden from the screens. Each card also carries the new commentary fields (explains, agrees, agreeWhy,
 *     wouldChange, timing), and run.head.kept is the kept system's rows as they stood when the book was written.
 *   - THE PUBLIC BOOK is built here by code (publicBook / publicRun) and is what every screen and every text written from the book reads:
 *     each card's call is the kept system's (rating = that call in the old words, so a reader of `rating` shows the kept call), with the
 *     label, the evidence grade, the top layers, what changed and the stale flag, and the desk's text beneath as commentary. No conviction,
 *     no size, no plan. The asset desks' own ratings and the single-prompt control's cards are left out of it too (the asset desks' notes
 *     stay as text). GET /api/desk-run serves the public run; the stored run is served only to the owner's session on ?own=1.
 *
 * DEGRADATION (the run is unattended at 06:46 London): a card with no commentary shows the kept call and "no commentary today"; a Head that
 * failed outright still yields a public book of kept calls (with any commentary salvaged from its reply); a run with no kept rows and no live
 * envelope shows "call unavailable", never the desk's own rating.
 *
 * Pure: no fetch, no clock. Tested in js/deskPublic.test.mjs.
 */

import { plainField, fallbackWhy } from './deskPlain.js';
import { publishedWarnings } from './publishedBook.js';
import { checkText, currencyLine } from './deskFactCheck.js';
export const PUBLIC_VERSION = 'desk-public-3';   // 3 (2026-12-25): the warnings are built from the published calls (js/publishedBook.js), not copied from the desk's own draft book, and a clause the day's own numbers contradict is dropped (js/deskFactCheck.js). 2 (2026-12-23): the text is made plain as the public book is built (js/deskPlain.js); the stored run keeps the desk's own words
/** The evidence grade in words, the same on every screen. */
export const GRADE_WORD = { V: 'validated rule', U: 'untested lean', '-': 'no view' };
export const NO_COMMENTARY = 'no commentary today';
export const CALL_UNAVAILABLE = 'call unavailable';
const DIR = { STRONG_LONG: 1, LONG: 1, FLAT: 0, NEUTRAL: 0, SHORT: -1, STRONG_SHORT: -1 };
const CALLS = ['LONG', 'SHORT', 'FLAT', 'NO VIEW'];
const str = (v, max = 700) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const fin = Number.isFinite;
const sg = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}` : '?');

/** One bias-call row (js/core/biasCall.js callFor) cut to what the desk run stores and the screens show. null in, null out. */
export function keptRow(r) {
  if (!r || typeof r !== 'object') return null;
  const call = CALLS.includes(r.call) ? r.call : 'NO VIEW';
  const tag = ['V', 'U', '-'].includes(r.evidence?.tag) ? r.evidence.tag : '-';
  return { call, label: str(r.label, 40) || call, bias: r.bias ?? null, strength: r.strength ?? null, score: fin(r.score) ? r.score : null,
    evidence: { tag, text: str(r.evidence?.text, 500) || 'No view.' },
    topLayers: (Array.isArray(r.topLayers) ? r.topLayers : []).slice(0, 3).map(l => ({ name: String(l?.name ?? ''), contribution: fin(l?.contribution) ? l.contribution : null })).filter(l => l.name),
    changed: !!r.changed, stale: !!r.stale, staleWhy: r.staleWhy ?? null, why: str(r.why, 300) || null };
}

/**
 * The kept system's rows as the desk run stores them: { asOf, version, source, calls: { MARKET: keptRow } }, from a /api/core/bias-call envelope.
 * null when the envelope holds no calls (the bias system's answer is not held): the caller then has no kept call to show.
 */
export function keptSnapshot(env) {
  const calls = env?.data?.calls;
  if (!calls || typeof calls !== 'object' || !Object.keys(calls).length || env.ok === false) return null;
  return { asOf: env.asOf ?? null, version: env.version ?? null, source: env.data?.source ?? null, stale: !!env.stale, staleWhy: env.staleWhy ?? null,
    calls: Object.fromEntries(Object.entries(calls).map(([m, r]) => [m, keptRow(r)]).filter(([, r]) => r)) };
}

/** One kept row as a line of prompt text: the call, the label, the grade and its sentence, the layers, what changed, stale. */
export function keptLine(r) {
  if (!r) return 'CALL UNAVAILABLE (the bias system gave no answer for this market)';
  if (r.call === 'NO VIEW') return `NO VIEW: ${r.why ?? 'the bias system has no view'}${r.stale && r.staleWhy ? ` (${r.staleWhy})` : ''}`;
  const layers = r.topLayers.length ? `; top layers: ${r.topLayers.map(l => `${l.name} ${sg(l.contribution)}`).join(', ')}` : '';
  return `${r.call}; read ${r.label}${fin(r.score) ? ` (score ${sg(r.score)})` : ''}; evidence ${r.evidence.tag === 'V' ? 'V (validated rule)' : r.evidence.tag === 'U' ? 'U (untested lean)' : '- (no view)'}: ${r.evidence.text}${layers}`
    + `${r.why ? `; because ${r.why}` : ''}${r.changed ? '; CHANGED since the last snapshot' : ''}${r.stale ? `; STALE: ${r.staleWhy ?? 'old data'}` : ''}`;
}

export const KEPT_TITLE = "The site's call for each market (the kept bias system: swing book -> asset bias). These calls are FIXED: you explain them, you do not set them. LONG / SHORT / FLAT is the system's call, FLAT is the system saying no trade, NO VIEW is the system having nothing to say. V = a validated rule is firing on the call's side; U = untested inputs only, no measured edge";
/** The Head's section: [[title, { asOf, calls: { MARKET: line } }]] (empty when there is no snapshot, so the prompt says so in the tail). */
export function keptSections(snap, instruments) {
  if (!snap?.calls) return [];
  const names = instruments ?? Object.keys(snap.calls);
  return [[KEPT_TITLE, { asOf: snap.asOf, calls: Object.fromEntries(names.map(n => [n, keptLine(snap.calls[n] ?? null)])) }]];
}

const codeNote = /\s*\((?:Direction from the currency legs|The call stays|Held at|Set to 0 by code)[\s\S]*$/;
/** The desk's commentary on one of its own cards: the new fields, or (an old-shape card) its why as the explanation. */
export function commentaryOf(own) {
  if (!own || typeof own !== 'object') return null;
  const explains = str(own.explains, 900), agreeWhy = str(own.agreeWhy, 400), wouldChange = str(own.wouldChange, 400), timing = str(own.timing, 400);
  if (explains || agreeWhy || wouldChange || timing) return { explains, agrees: typeof own.agrees === 'boolean' ? own.agrees : null, agreeWhy, wouldChange, timing, shape: 'new' };
  // an old-shape card (a run before 2026-12-22, or a model that answered in the old shape): its why is the commentary, less the notes code appended
  const why = str(String(own.why ?? '').replace(codeNote, ''), 900);
  if (!why) return null;
  return { explains: why, agrees: null, agreeWhy: '', wouldChange: str(String(own.invalidation ?? ''), 400), timing: '', shape: 'old' };
}

/**
 * One PUBLIC card. own = the Head's own card (or null: no commentary); row = the kept row (or null: the kept call is unavailable).
 * rating is the kept call in the old words so that any reader of `rating` shows the kept call: LONG / SHORT / FLAT, FLAT for NO VIEW,
 * REVIEW (the "unreadable" rating) when the call is unavailable. Never the Head's rating.
 */
export function publicCard(own, row, extra = null, { market = null, facts = null } = {}) {
  const k = row ? keptRow(row) : null, c0 = commentaryOf(own) ?? (extra ? commentaryOf(extra) : null);
  const call = k ? k.call : 'UNAVAILABLE', side = k ? call : null;
  // what a reader sees: plain names, no sentence on the desk's own side, no instruction, a word limit; with nothing left to show, the code's own sentence
  const ok = t => checkText(t, { market, kept: k, facts }).text;   // first, so a wrong clause never takes the place of a right one in the word limit
  const c = c0 ? { ...c0, explains: plainField(ok(c0.explains), { call: side, max: 60 }) || fallbackWhy(k), agreeWhy: plainField(ok(c0.agreeWhy), { call: side, max: 35 }), wouldChange: plainField(ok(c0.wouldChange), { call: side, max: 35 }), timing: plainField(ok(c0.timing), { call: side, max: 30 }) } : null;
  const ownDir = own && own.rating in DIR ? DIR[own.rating] : null, callDir = call === 'LONG' ? 1 : call === 'SHORT' ? -1 : call === 'FLAT' ? 0 : null;
  // an old-shape card never said whether it agrees: read it from its own side against the call (a fact about two directions, not a new opinion)
  const agrees = c ? (c.agrees != null ? c.agrees : (c.shape === 'old' && ownDir != null && callDir != null ? ownDir === callDir : null)) : null;
  return {
    rating: call === 'LONG' || call === 'SHORT' ? call : call === 'UNAVAILABLE' ? 'REVIEW' : 'FLAT',
    call, label: k ? k.label : CALL_UNAVAILABLE, tag: k ? k.evidence.tag : null, grade: k ? GRADE_WORD[k.evidence.tag] : null, evidence: k ? k.evidence : null, score: k ? k.score : null,
    topLayers: k ? k.topLayers : [], changed: k ? k.changed : false, stale: k ? k.stale : false, staleWhy: k ? k.staleWhy : null, callWhy: k ? k.why : null,
    source: 'bias system',
    commentary: !!c, why: c?.explains ?? '', explains: c?.explains ?? '', agrees, agreeWhy: c?.agreeWhy ?? '', wouldChange: c?.wouldChange ?? '', timing: c?.timing ?? '',
    invalidation: c?.wouldChange ?? '',
    ...(own?.levels ? { levels: own.levels } : {}),
  };
}

/**
 * The public book from the Head's own book and a kept snapshot. Every market of either is a card. The desk's currency biases stay, labelled
 * as commentary; the desk's own exposure, stability record and voice record (all about its own side) are left out.
 * opts.commentary: { MARKET: { explains, ... } } salvaged from a reply that failed (used where the book has no card).
 */
export function publicBook(book, snap, { commentary = null, core = null, facts: held = null } = {}) {
  // held = what the run was given to write from (run.textCheck.facts); the text is checked against it and the core facts
  const facts = held || core ? { ...(held ?? {}), core: held?.core ?? core } : null, ok = (t, ctx = {}) => checkText(t, { ...ctx, facts }).text;
  // core = the run's stored core facts (run.coreFacts): the public tone and the first lines of the summary are the core's, never the desk's own ruling
  const risk = core?.risk?.word ?? null;
  const coreTone = risk ? (risk === 'neutral' ? 'mixed' : risk.replace('-', '_')) : null;   // the core's own word in the book's old spelling
  const b = book ?? {}, own = b.instruments ?? {}, calls = snap?.calls ?? {};
  const names = [...new Set([...Object.keys(own), ...Object.keys(calls)])];
  const instruments = Object.fromEntries(names.map(n => [n, publicCard(own[n] ?? null, snap ? calls[n] ?? { call: 'NO VIEW', label: 'NO VIEW', why: 'not a market the bias system answers for' } : null, commentary?.[n] ?? null, { market: n, facts })]));
  const cards = Object.values(instruments), n = t => cards.filter(c => c.evidence?.tag === t && (c.call === 'LONG' || c.call === 'SHORT')).length;
  return {
    headline: plainField(ok(b.headline), { max: 40, risk }) || (snap ? `${n('V') + n('U') ? `${n('V') + n('U')} of ${cards.length} markets carry a call` : 'No market carries a call'} this morning; ${n('V') ? `${n('V')} on a validated rule` : 'none on a validated rule'}.` : ''),
    global: { ...(b.global ?? {}), tone: coreTone ?? b.global?.tone ?? 'mixed', toneFrom: risk ? 'core risk state' : 'desk',
      summary: risk ? [core.risk.line, core.credit?.line].filter(Boolean).join(' ') : plainField(b.global?.summary, { max: 90 }) },
    currencies: Object.fromEntries(Object.entries(b.currencies ?? {}).map(([c, v]) => [c, { ...v, why: plainField(ok(v?.why, { ccy: c }), { max: 45, risk }) || (v?.why ? currencyLine(c, facts) : ''), label: 'desk commentary, untested' }])),
    currenciesLabel: 'The desk\'s currency read: desk commentary, untested. It is not the call on any pair.',
    // the answers to the red team are about the desk's own side: not served. Neither are the desk's `risks` (2026-12-25): they were written about its DRAFT book
    // ("the index/commodity shorts" on a day the calls were bullish on four indices). The warnings are built here from the published calls.
    instruments, risks: publishedWarnings(instruments, { core }), gaps: (b.gaps ?? []).map(g => plainField(g, { max: 35 })).filter(Boolean),
    call: { source: 'bias system', dataset: 'bias-call', asOf: snap?.asOf ?? null, version: snap?.version ?? null, available: !!snap, stale: !!snap?.stale, staleWhy: snap?.staleWhy ?? null,
      long: cards.filter(c => c.call === 'LONG').length, short: cards.filter(c => c.call === 'SHORT').length, flat: cards.filter(c => c.call === 'FLAT').length,
      noView: cards.filter(c => c.call === 'NO VIEW').length, validated: n('V'), untested: n('U'), withCommentary: cards.filter(c => c.commentary).length },
    publicVersion: PUBLIC_VERSION,
  };
}

/**
 * The run as the screens read it. run = the stored run; opts.kept = a live kept snapshot (keptSnapshot of today's envelope) used only when the
 * run stored none AND it is today's run (opts.today, the London date): an older run with no stored rows shows "call unavailable", because the
 * kept call of that morning was not recorded and today's would be a different day's call.
 * A failed Head with kept rows still yields a book (head.ok true, head.fallback true, head.ownOk false) so no page shows an empty book.
 */
export function publicRun(run, { kept = null, today = null } = {}) {
  if (!run || typeof run !== 'object') return run;
  const snap = run.head?.kept ?? (kept && today && run.date === today ? kept : null);
  const { kept: _k, commentary: salvage, ...headRest } = run.head ?? {};
  let head;
  if (run.head?.ok) head = { ...headRest, ownOk: true, book: publicBook(run.head.book, snap, { core: run.coreFacts ?? null, facts: run.textCheck?.facts ?? null }) };
  else if (snap) {
    const s = salvage ?? {};
    head = { ...headRest, ok: true, ownOk: false, fallback: true,
      book: publicBook({ headline: s.headline || `No desk commentary today: the desk's own run did not finish${run.head?.errors?.[0] ? ` (${String(run.head.errors[0]).slice(0, 160)})` : ''}. The calls below are the bias system's.`,
        global: s.global ?? { tone: 'mixed', summary: '' }, currencies: s.currencies ?? {}, instruments: {}, risks: s.risks ?? [], gaps: s.gaps ?? [] }, snap, { commentary: s.instruments ?? null, core: run.coreFacts ?? null, facts: run.textCheck?.facts ?? null }) };
  } else head = { ...headRest, ownOk: false };
  // an issue written before A26 (or from a run with no kept rows) carried the desk's own views: its ideas are held to the public call here too
  const nl = run.newsletter?.ok && run.newsletter.issue && head.book?.call ? { ...run.newsletter, issue: { ...run.newsletter.issue, ideas: ideasOnPublicCall(run.newsletter.issue.ideas, head.book).ideas } } : run.newsletter;
  // the asset desks' own ratings and convictions (the working behind the Head's own side) and the single-prompt control's cards (scored on the
  // server, prereg H2) are not served: the asset desks' notes stay as text, the control keeps only whether it ran
  const facts = { ...(run.textCheck?.facts ?? {}), core: run.coreFacts ?? null };
  const debate0 = run.debate?.assets ? { ...run.debate, assets: Object.fromEntries(Object.entries(run.debate.assets).map(([g, a]) => [g, a?.view?.instruments
    ? { ...a, view: { ...a.view, instruments: Object.fromEntries(Object.entries(a.view.instruments).map(([n, c]) => [n, { why: plainField(checkText(str(c?.why, 900), { market: n, kept: head.book?.instruments?.[n] ?? null, facts }).text, { call: head.book?.instruments?.[n]?.call ?? null, max: 45 }), ...(c?.missing ? { missing: true } : {}) }])) } } : a])) } : run.debate;
  // the Currency Manager's own words are read beside the Head's (the currency pop-up): the same check, the same data line
  const cv = debate0?.currency?.view, debate = cv?.currencies ? { ...debate0, currency: { ...debate0.currency, view: { ...cv, currencies: Object.fromEntries(Object.entries(cv.currencies).map(([c, v]) => [c, v?.why ? { ...v, why: checkText(v.why, { ccy: c, facts }).text || currencyLine(c, facts) } : v])) } } } : debate0;
  const control = run.control ? { ok: !!run.control.ok, errors: run.control.errors ?? [], served: false } : run.control;
  return { ...run, head, ...(run.debate !== undefined ? { debate } : {}), ...(run.control !== undefined ? { control } : {}), ...(run.newsletter !== undefined ? { newsletter: nl } : {}), ...(run.textCheck ? { textCheck: { v: run.textCheck.v, at: run.textCheck.at, clauses: run.textCheck.clauses, dropped: run.textCheck.failed?.length ?? 0 } } : {}), publicVersion: PUBLIC_VERSION };
}

/** The Head's own cards of a stored run (the scored object, the desk's paper side): exactly run.head.book.instruments. Named so readers say which book they mean. */
export const ownCards = run => (run?.head?.ok ? run.head.book.instruments ?? {} : {});

/**
 * The newsletter's ideas held to the public call: an idea is kept only where the kept call is LONG or SHORT, its view is set to that call and
 * its size is dropped (the public book has no size). Returns { ideas, notes }.
 */
export function ideasOnPublicCall(ideas, pub) {
  const out = [], notes = [];
  for (const i of ideas ?? []) {
    const c = pub?.instruments?.[i.instrument];
    if (!c || (c.call !== 'LONG' && c.call !== 'SHORT')) { notes.push(`idea ${i.instrument} dropped: the site's call there is ${c?.call ?? 'unavailable'}`); continue; }
    if (DIR[i.view] !== DIR[c.call]) notes.push(`idea ${i.instrument}: its view differed from the site's call and was set to ${c.call}`);
    out.push({ ...i, view: c.call, size: null });
  }
  return { ideas: out, notes };
}
