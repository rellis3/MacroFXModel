// js/core/agentDesk.js: CORE BRAIN, layer 6 (a view and a track record over layers 1-4). Surface: THE AGENT DESK.
//
// WHY THIS FILE EXISTS (owner, 2026-12-18, from a "Grok Bot" advert: ten named AI agents turning $110 into $9,642 in 485 minutes on Solana launch
// tokens -- a rendered mock-up, labelled AI content by its own uploader, with a "scenario replay" tag on the equity panel. "Assume you can do better
// with higher quality bots based on the data we have.")
//
// What that advert gets RIGHT is the format, and we did not have it: ten seats, one job each, a visible handoff (SCOUT found -> SIGNAL confirmed ->
// SNIPER entered -> RISK stopped -> EXIT sold half), and a book you can see. We already run every piece of that -- js/core/swingBook.js makes calls
// with an entry, a stop, a tested hold, a risk % and a forward record; js/core/engines.js wraps ~70 engines with a layer and a freshness rule -- but
// nothing showed WHO on this desk is saying what, or on what authority.
//
// What that advert cannot have, and this file is built around:
//
//   EVERY SEAT CARRIES ITS EVIDENCE. Each seat declares the banked studies it stands on (`cites`), by id, into js/deskEvidence.js. The verdict is read
//   from the book at build time through shownVerdict(), never written here, so a seat cannot quietly keep claiming an entry that was demoted or
//   reopened. js/core/agentDesk.test.mjs fails if a seat cites an id the book does not hold. The honest headline this produces is not a flattering
//   one: most of what this desk has tested came back NULL or UNDERPOWERED, and the seats say so on their own cards.
//
//   RISK AUTHORITY IS EARNED, NOT ASSIGNED. A seat's `authority` is what it MAY do at most; `granted` is what it may do RIGHT NOW. The rule
//   (AUTHORITY below, unchanged from how swingBook already sizes): nothing on this desk sizes risk unless a seat graded V has a validated input
//   FIRING at this moment, past the threshold that input was tested at. No validated input firing tonight = the whole desk is reduced to description,
//   however strong the other nine seats feel. The intraday bench can never size at all: it has no forward record here yet, so its seats are watch-only
//   by construction and are marked that way rather than being quietly left out.
//
//   NOTHING HERE ORIGINATES A NUMBER. Layer 6. Every figure on every card is copied from the layer that owns it (swing-book L4, market-live /
//   catalysts / vol-forecast L1-3, the forward book) with its own asOf beside it. A seat whose input did not load says "not held" and shows nothing:
//   it never falls back to a stale copy or an average. The advert's ten agents have no record at all; these ten mostly have a record that says no.
//
//   THE LOG IS A LOG. Every line in `log` is a dated fact some engine already stated -- a snapshot being built, a call appearing or changing, a trade
//   opening or closing and why, a risk-tape change, a scheduled release -- carrying the route it came from. Nothing is narrated into it.
//
// Pure: no fetch, no clock (now and today are passed in), no storage. The server gathers the inputs by calling the other layers' functions directly
// (CORE_BRAIN_ARCHITECTURE rule 4: no self-fetch) and hands them in. Tested in js/core/agentDesk.test.mjs.

import { shownVerdict } from '../deskEvidence.js';
import { dayLinesOf } from './rangeLine.js';   // which daily range line the forecast was made with (switch OFF since it was built, 2026-12-23)

export const VERSION = 'core-agentdesk-1';

/** What a seat may do at most. `granted` on the built card is what it may do now. */
export const AUTHORITY = {
  size: 'may set risk on a live call — only while a validated input is firing past its tested threshold',
  veto: 'may cut, cap or close — never open',
  propose: 'may name a candidate — never size it',
  watch: 'may describe only — no forward record on this desk yet',
};

export const BENCHES = [
  { id: 'swing', name: 'Swing bench', clock: 'London midnight', what: 'The book that can hold risk: validated inputs, tested holds, a forward record.' },
  { id: 'intraday', name: 'Intraday bench', clock: 'The live session', what: 'Description of the session now. Watch-only: no seat here has a forward record on this desk.' },
  { id: 'head', name: 'Head of desk', clock: 'Both', what: 'Reads the other nine and states the one call, bound by what the bench is allowed to claim.' },
];

/**
 * The ten seats. `cites` are ids in js/deskEvidence.js — the verdict shown on the card is read from the book, not written here.
 * `reads` are the routes the card's figures come from (layer 6 reads through the core, never a raw store).
 */
export const SEATS = [
  {
    id: 'scout', name: 'SCOUT', bench: 'swing', authority: 'propose',
    job: 'Finds candidates: every asset the book has a direction on tonight, plus the ones whose validated input is close to its threshold but has not reached it.',
    reads: ['/api/core/swing-book'],
    cites: ['swing-engine-gap-test', 'swing-engine-gap-test-VIX20-h40', 'cross-asset-swing-test'],
    note: 'A candidate is not a trade. Nothing SCOUT names carries risk until SIGNAL grades it — and of the three families it screens, one passed and was then reopened by the code audit, and two are underpowered.',
  },
  {
    id: 'signal', name: 'SIGNAL', bench: 'swing', authority: 'size',
    job: 'The only seat that can turn a candidate into risk: names which validated input fired, at what z, past which tested threshold, and for how long it was tested to hold.',
    reads: ['/api/core/swing-book'],
    cites: ['macro-input-horizon-map-confirm-F5-h3', 'macro-input-horizon-map', 'macro-input-horizon-map-confirm-L-h10', 'macro-input-horizon-map-confirm-L-h20'],
    note: 'The one validated FX rule on this desk is the 5-day 2y yield-gap shock held 3 sessions. The carry version of the same family was tested and failed at both 10 and 20 days.',
  },
  {
    id: 'risk', name: 'RISK', bench: 'swing', authority: 'veto',
    job: 'One bet, one budget: groups calls that move together, caps each group and the whole book, and reports the risk actually used against the cap.',
    reads: ['/api/core/swing-book'],
    cites: ['swing-book-net-bench', 'swing-noise-stop'],
    note: 'The book\'s own net benchmark is UNDERPOWERED, so the sizing rule is a discipline, not a proven edge. RISK can only ever reduce.',
  },
  {
    id: 'exit', name: 'EXIT', bench: 'swing', authority: 'veto',
    job: 'Holds every open trade to the horizon its rule was tested at, or the stop, and re-reads the thesis each midnight: intact, inside noise, or flipped.',
    reads: ['/api/core/swing-book/book'],
    cites: ['swing-monitor-test3'],
    note: 'Exiting early on a weakening daily bias was scored on these same entries and did not beat the fixed hold, so the thesis exit is recorded beside the hold, not taken.',
  },
  {
    id: 'keeper', name: 'KEEPER', bench: 'swing', authority: 'veto',
    job: 'Audits the other nine against the Evidence Book: what each one cites, what that study actually returned, and anything being read as a reason that was tested and found to carry nothing.',
    reads: ['js/deskEvidence.js'],
    cites: ['cot-crowding-p9', 'cot-crowding-p10', 'swing-book-index-inputs', 'commodity-rules-heldout'],
    note: 'The seat the advert cannot have. Positioning adds nothing out of sample; the index composite is underpowered; the commodity rules are reopened. All three are shown and none of them votes.',
  },
  {
    id: 'tape', name: 'TAPE', bench: 'intraday', authority: 'watch',
    job: 'Where every market on the book is now against its open, in u, with the currency strength and the risk tape as they stand.',
    reads: ['/api/market-live'],
    cites: ['asia-day-bias-all', 'gr-dollar-tape-direction'],
    note: 'Describes, never predicts: the Asia move does not call the London day, and the broad dollar\'s 20-day move does not continue the next day. Both tested here, both null.',
  },
  {
    id: 'vol', name: 'VOL', bench: 'intraday', authority: 'propose',
    job: 'Today\'s expected range per instrument — the HL and OC lines, the vol percentile, the event multiplier — and how far price has gone into it.',
    reads: ['/api/core/vol-forecast'],
    cites: ['forecast-miss-shock-fx', 'forecast-miss-shock-idx', 'line-touch-reach'],
    note: 'The strongest evidence on this desk is about RANGE, not direction: after equity/vol stress the shipped forecast runs small, validated on FX and on indices. The line-touch odds sit beside that unconfirmed — the code audit could not verify that entry — so they are shown, not leaned on.',
  },
  {
    id: 'levels', name: 'LEVELS', bench: 'intraday', authority: 'watch',
    job: 'The structural levels drawn for today and the session references behind them, with where price sits among them.',
    reads: ['/api/core/intraday-levels', '/api/core/session-refs'],
    cites: ['level-touch', 'market-stats'],
    note: 'Price reacting at pre-drawn levels was tested here and came back null. These are reference points for sizing and stops, not entries.',
  },
  {
    id: 'catalyst', name: 'CATALYST', bench: 'intraday', authority: 'propose',
    job: 'What is scheduled, what the front end already prices, and what size of surprise would be unusual — per currency, for today and the sessions ahead.',
    reads: ['/api/core/catalysts'],
    cites: ['release-book', 'event-impact-map', 'priced-in', 'priced-in-direction'],
    note: 'Only one of the four is settled: the release book is validated. The impact map was left unverified by the code audit, and both "it is priced in" entries — size and direction — were reopened by it, so neither their null nor its opposite can be quoted. Read this seat as a schedule, not a signal.',
  },
  {
    id: 'chief', name: 'CHIEF', bench: 'head', authority: 'size',
    job: 'Reads the other nine, states the desk\'s one call, and says what is blocking it. Cannot size anything SIGNAL has not graded.',
    reads: ['/api/core/agent-desk'],
    cites: ['swing-book-net-bench'],
    note: 'The head of desk inherits the bench\'s limits. On a night with no validated input firing, CHIEF\'s call is "no trade", and that is the correct answer rather than a failure of the desk.',
  },
];

export const SEAT_IDS = SEATS.map(s => s.id);

// ── small helpers (no clock, no I/O) ─────────────────────────────────────────────────────────────────────────────
const fin = x => typeof x === 'number' && Number.isFinite(x);
const r2 = x => (fin(x) ? Math.round(x * 100) / 100 : null);
const iso = t => (fin(t) ? new Date(t).toISOString() : null);
const ms = v => { const t = typeof v === 'number' ? v : Date.parse(String(v ?? '')); return Number.isFinite(t) ? t : null; };
/** The envelope's payload, or null. Accepts a bare payload too, so a caller that already unwrapped is not punished. */
const dataOf = e => (e && typeof e === 'object' ? (e.data ?? (e.ok === false ? null : e)) : null);

/** A seat's input is "held" when its envelope arrived and carries something. Everything else says so on the card. */
export function heldness(env, { label } = {}) {
  if (env == null) return { held: false, why: `${label ?? 'the input'} did not load` };
  if (env.ok === false) return { held: false, why: String(env.error ?? env.staleWhy ?? `${label ?? 'the input'} answered ok: false`).slice(0, 160) };
  if (dataOf(env) == null) return { held: false, why: `${label ?? 'the input'} answered with nothing` };
  return { held: true, why: null, stale: !!env.stale, staleWhy: env.stale ? (env.staleWhy ?? 'an input is stale') : null, asOf: env.asOf ?? null };
}

/** The banked verdict for each cited id, read from the book. Unknown ids come back as missing — the test fails on those. */
export function citations(ids = [], book = []) {
  const by = new Map((book ?? []).map(e => [e?.id, e]));
  return ids.map(id => {
    const e = by.get(id);
    if (!e) return { id, found: false, verdict: null, claim: null, doc: null };
    const v = shownVerdict(e);
    return { id, found: true, verdict: v.word, settled: v.settled, banked: v.banked, verdictNote: v.note || null, claim: String(e.claim ?? '').slice(0, 400), doc: e.doc ?? null, date: e.date ?? null };
  });
}

/** The desk-wide tally of what its own seats stand on. The honest counter to an advert: mostly not a yes. */
export function evidenceTally(seatCards = []) {
  const seen = new Map();
  for (const c of seatCards) for (const x of c.cites ?? []) if (x.found && !seen.has(x.id)) seen.set(x.id, x.verdict);
  const counts = {};
  for (const v of seen.values()) counts[v] = (counts[v] ?? 0) + 1;
  const total = seen.size;
  return { total, counts, validated: counts.VALIDATED ?? 0, share: total ? r2(((counts.VALIDATED ?? 0) / total) * 100) : null };
}

// ── the swing bench reads one payload: tonight's swing-book snapshot ────────────────────────────────────────────
/** Every input on every asset, flattened, so the seats can ask "which of these is validated and firing". */
export function allInputs(sb) {
  const out = [];
  for (const a of Object.values(sb?.assets ?? {})) for (const i of a.inputs ?? []) out.push({ ...i, asset: a.asset, assetLabel: a.label, cls: a.cls, call: a.call, confidence: a.confidence, watchOnly: a.watchOnly });
  return out;
}

/** Validated inputs firing right now: the only thing on this desk that unlocks risk. */
export const firingV = sb => allInputs(sb).filter(i => i.evidence === 'V' && i.firing);
/** Graded S or I (shadow / in-sample only): past its threshold, shown, no vote. Never unlocks anything. */
export const shadowV = sb => allInputs(sb).filter(i => (i.evidence === 'S' || i.evidence === 'I') && i.shadowFiring);
/** A validated input that has NOT reached its threshold, within `band` of it: what SCOUT watches. */
export function nearMisses(sb, band = 0.25) {
  return allInputs(sb).filter(i => i.evidence === 'V' && !i.firing && fin(i.z) && fin(i.threshold) && Math.abs(i.z) >= i.threshold - band && Math.abs(i.z) < i.threshold)
    .map(i => ({ asset: i.asset, label: i.label, z: i.z, threshold: i.threshold, short: r2(i.threshold - Math.abs(i.z)) }));
}

// ── the seat cards ───────────────────────────────────────────────────────────────────────────────────────────────
const card = (seat, { status, headline, lines = [], figures = {}, held = true, why = null, asOf = null, stale = false, staleWhy = null }) =>
  ({ ...seat, status, headline, lines, figures, held, why, asOf, stale, staleWhy });

/** status: 'live' (saying something that carries weight) | 'quiet' (held, nothing to say) | 'watch' (describing only) | 'blind' (input not held). */
function readScout(seat, { swingBook }) {
  const h = heldness(swingBook, { label: 'the swing book' }), sb = dataOf(swingBook);
  if (!h.held) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: h.why });
  const ranking = sb.ranking ?? [], live = ranking.filter(x => !x.watchOnly), watch = ranking.filter(x => x.watchOnly), near = nearMisses(sb);
  const lines = [
    ...live.slice(0, 6).map(x => ({ key: x.asset, text: `${x.label} ${x.call}`, detail: `${x.confidence} · score ${x.score} · hold ${x.hold ?? '–'} sessions`, tone: x.confidence === 'HIGH' ? 'strong' : 'plain' })),
    ...watch.slice(0, 3).map(x => ({ key: x.asset, text: `${x.label} ${x.call}`, detail: 'watch-only: no validated input for this class, risk 0', tone: 'muted' })),
    ...near.slice(0, 4).map(x => ({ key: `near:${x.asset}`, text: `${x.asset} close to firing`, detail: `${x.label}: z ${x.z} against a tested threshold of ${x.threshold} — ${x.short} short`, tone: 'muted' })),
  ];
  return card(seat, {
    status: live.length || near.length ? 'live' : 'quiet', asOf: h.asOf, stale: h.stale, staleWhy: h.staleWhy,
    headline: live.length ? `${live.length} candidate${live.length === 1 ? '' : 's'}, ${watch.length} watch-only, ${near.length} close to firing` : `No candidate tonight${near.length ? `, ${near.length} close to firing` : ''}`,
    figures: { candidates: live.length, watchOnly: watch.length, nearMisses: near.length }, lines,
  });
}

function readSignal(seat, { swingBook }) {
  const h = heldness(swingBook, { label: 'the swing book' }), sb = dataOf(swingBook);
  if (!h.held) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: h.why });
  const fired = firingV(sb), shadow = shadowV(sb);
  const lines = [
    ...fired.map(i => ({ key: `${i.asset}:${i.key}`, text: `${i.assetLabel}: ${i.label} FIRED`, tone: 'strong',
      detail: `z ${i.z} past the ${i.threshold} it was tested at · ${i.side === 'against' ? 'argues the other way' : 'argues this way'} · tested hold ${i.hold ?? '–'} sessions` })),
    ...shadow.map(i => ({ key: `${i.asset}:${i.key}`, text: `${i.assetLabel}: ${i.label} past its threshold — no vote`, tone: 'muted',
      detail: `graded ${i.evidence === 'S' ? 'shadow (its held-out test was reopened)' : 'in-sample for this market'}: shown, never sized` })),
  ];
  return card(seat, {
    status: fired.length ? 'live' : 'quiet', asOf: h.asOf, stale: h.stale, staleWhy: h.staleWhy,
    headline: fired.length ? `${fired.length} validated input${fired.length === 1 ? '' : 's'} firing` : 'No validated input firing — the desk may not size tonight',
    figures: { firing: fired.length, shadow: shadow.length }, lines,
  });
}

function readRisk(seat, { swingBook }) {
  const h = heldness(swingBook, { label: 'the swing book' }), sb = dataOf(swingBook);
  if (!h.held) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: h.why });
  const groups = sb.groups ?? [], used = sb.bookRiskPct ?? 0, rules = sb.rules ?? {}, cap = rules.bookRiskPct ?? null;
  const lines = groups.map((g, n) => ({ key: `g${n}`, text: `Group ${n + 1}: ${(g.members ?? g.assets ?? []).join(', ') || '–'}`, detail: `risk ${g.riskPct ?? '–'}%${fin(rules.groupRiskPct) ? ` of a ${rules.groupRiskPct}% group cap` : ''}`, tone: 'plain' }));
  if (fin(cap)) lines.push({ key: 'cap', text: `Book ${used}% of a ${cap}% cap`, detail: `risk ${rules.riskPct}% x size (HIGH 1, MEDIUM 0.75, LOW 0.5); correlated calls share one budget`, tone: used > cap ? 'warn' : 'plain' });
  return card(seat, {
    status: groups.length ? 'live' : 'quiet', asOf: h.asOf, stale: h.stale, staleWhy: h.staleWhy,
    headline: groups.length ? `${used}% of equity at risk across ${groups.length} group${groups.length === 1 ? '' : 's'}` : 'Nothing at risk tonight',
    figures: { bookRiskPct: used, cap, groups: groups.length }, lines,
  });
}

function readExit(seat, { book }) {
  const b = book && typeof book === 'object' ? book : null;
  if (!b || !Array.isArray(b.trades)) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: 'the forward book did not load' });
  const open = (b.open ?? b.trades.filter(t => t.status === 'open')) ?? [];
  const lines = open.slice(0, 8).map(t => ({
    key: t.id ?? `${t.asset}:${t.entryDate}`, text: `${t.asset} ${t.call ?? t.side ?? ''}`.trim(),
    detail: [fin(t.days) && fin(t.hold) ? `day ${t.days} of ${t.hold}` : null, fin(t.stopPx ?? t.stop) ? `stop ${t.stopPx ?? t.stop}` : null,
      t.thesis?.state ? `thesis ${t.thesis.state}` : null, t.thesis?.exit ? `shadow exit recorded ${t.thesis.exit.date}` : null].filter(Boolean).join(' · '),
    tone: t.thesis?.state === 'flipped' ? 'warn' : 'plain',
  }));
  const flipped = open.filter(t => t.thesis?.state === 'flipped').length;
  return card(seat, {
    status: open.length ? 'live' : 'quiet',
    headline: open.length ? `${open.length} open, held to the tested horizon${flipped ? `; ${flipped} with the thesis flipped (recorded, not closed)` : ''}` : 'No open trade',
    figures: { open: open.length, flipped }, lines,
  });
}

function readKeeper(seat, { cards, swingBook }) {
  const sb = dataOf(swingBook), lines = [];
  const unbanked = (cards ?? []).flatMap(c => (c.cites ?? []).filter(x => !x.found).map(x => ({ seat: c.name, id: x.id })));
  for (const u of unbanked) lines.push({ key: `missing:${u.id}`, text: `${u.seat} cites ${u.id}, which the Evidence Book does not hold`, detail: 'A seat may not stand on a study that was never banked.', tone: 'warn' });
  if (sb) {
    const ins = allInputs(sb);
    const nulls = ins.filter(i => i.evidence === 'X');
    const byKey = new Map();
    for (const i of nulls) if (!byKey.has(i.key)) byKey.set(i.key, i);
    for (const i of [...byKey.values()].slice(0, 5)) lines.push({ key: `x:${i.key}`, text: `${i.label} — tested here, no edge`, detail: `${i.note ? `${i.note}. ` : ''}Shown on the cards, never votes.`, tone: 'muted' });
    const leaning = (sb.ranking ?? []).filter(x => !x.watchOnly && x.confidence === 'LOW');
    if (leaning.length) lines.push({ key: 'low', text: `${leaning.length} call${leaning.length === 1 ? '' : 's'} rest on unproven inputs only`, detail: 'No validated input fired for these: half size, 5-session hold, and they can never be above LOW.', tone: 'warn' });
  }
  const tally = evidenceTally(cards ?? []);
  return card(seat, {
    status: lines.some(l => l.tone === 'warn') ? 'live' : 'quiet',
    headline: tally.total ? `${tally.validated} of ${tally.total} studies this desk stands on are validated (${tally.share}%)` : 'No citations to audit',
    figures: tally, lines: lines.length ? lines : [{ key: 'ok', text: 'Nothing being read as a reason that was tested and found empty', detail: '', tone: 'plain' }],
  });
}

function readTape(seat, { marketLive }) {
  // THE FX WEEK BEING SHUT IS NOT A FAULT (2026-12-18). market-live answers ok:false all weekend, because its tick returns early once the week closes
  // (Friday 20:00 UTC) and there is nothing to describe. Routing that through heldness() made TAPE report itself BLIND and raised a desk warning every
  // weekend, next to warnings that mean a feed is broken — and it made this function's own 'the week is shut' branch unreachable. A desk that cries
  // fault two days in seven teaches you to ignore its warnings, so the closed week is read first, from the payload's own `open` flag, and is quiet.
  const raw = marketLive && typeof marketLive === 'object' ? marketLive : null;
  if (raw?.open === false) return card(seat, { status: 'quiet', asOf: iso(ms(raw.at)),
    headline: 'The FX week is shut — no live session to describe', figures: { closed: true }, lines: [] });
  const h = heldness(marketLive, { label: 'the live layer' }), ml = dataOf(marketLive);
  if (!h.held) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: h.why });
  const mk = Object.entries(ml.markets ?? {}).map(([k, v]) => ({ k, u: v?.u ?? v?.moveU ?? null, pct: v?.pct ?? v?.movePct ?? null }))
    .filter(x => fin(x.u)).sort((a, b) => Math.abs(b.u) - Math.abs(a.u));
  const ccy = (ml.ccy ?? []).filter(c => fin(c?.z ?? c?.value)).slice(0, 4);
  const lines = [
    ...mk.slice(0, 5).map(x => ({ key: x.k, text: `${x.k} ${x.u > 0 ? '+' : ''}${r2(x.u)} u`, detail: fin(x.pct) ? `${x.pct > 0 ? '+' : ''}${r2(x.pct)}% since the open` : 'since the open', tone: Math.abs(x.u) >= 1 ? 'strong' : 'plain' })),
    ...ccy.map(c => ({ key: `ccy:${c.ccy ?? c.id}`, text: `${c.ccy ?? c.id} ${r2(c.z ?? c.value)} σ`, detail: 'currency strength since 00:00 London', tone: 'muted' })),
    ...(ml.tape?.label ? [{ key: 'tape', text: `Risk tape: ${ml.tape.label}`, detail: ml.tape.since ? `since ${String(ml.tape.since).slice(11, 16)}` : '', tone: 'muted' }] : []),
  ];
  return card(seat, {
    status: 'watch', asOf: iso(ms(ml.at)),
    headline: mk.length ? `${mk.filter(x => Math.abs(x.u) >= 1).length} market${mk.filter(x => Math.abs(x.u) >= 1).length === 1 ? '' : 's'} beyond 1 u since the open` : 'No market on the book yet today',
    figures: { markets: mk.length, beyond1u: mk.filter(x => Math.abs(x.u) >= 1).length }, lines,
  });
}

/** The forecaster writes event_tag 'none' on an ordinary session, so a tag is only an event when it names one. */
export const eventTag = i => { const t = i?.ladder?.event_tag; return t && String(t).toLowerCase() !== 'none' ? String(t) : null; };

function readVol(seat, { volForecast }) {
  const h = heldness(volForecast, { label: 'the vol forecast' }), vf = dataOf(volForecast);
  if (!h.held) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: h.why });
  const ins = Object.values(vf.instruments ?? {});
  const evented = ins.filter(eventTag);
  const lines = ins.filter(i => fin(dayLinesOf(i).hl50)).sort((a, b) => (b.vol_pct ?? 0) - (a.vol_pct ?? 0)).slice(0, 6).map(i => ({
    key: i.key, text: `${i.key} ${r2(dayLinesOf(i).hl50)}% expected range`,
    detail: [fin(dayLinesOf(i).hl75) ? `p75 ${r2(dayLinesOf(i).hl75)}%` : null, fin(i.vol_pct) ? `${Math.round(i.vol_pct)}th percentile of its own vol` : null, eventTag(i) ? `event: ${eventTag(i)} (x${i.ladder.event_mult ?? '–'})` : null].filter(Boolean).join(' · '),
    tone: fin(i.vol_pct) && i.vol_pct >= 80 ? 'strong' : 'plain',
  }));
  return card(seat, {
    status: lines.length ? 'live' : 'quiet', asOf: h.asOf, stale: h.stale, staleWhy: h.staleWhy,
    headline: lines.length ? `Range forecast for ${ins.length} instrument${ins.length === 1 ? '' : 's'}${evented.length ? `, ${evented.length} carrying an event multiplier` : ''}` : 'No forecast held for this session',
    figures: { instruments: ins.length, evented: evented.length, sessionDate: vf.sessionDate ?? null }, lines,
  });
}

function readLevels(seat, { intradayLevels, sessionRefs }) {
  const hL = heldness(intradayLevels, { label: 'the level engine' }), hS = heldness(sessionRefs, { label: 'the session references' });
  if (!hL.held && !hS.held) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: `${hL.why}; ${hS.why}` });
  const lv = dataOf(intradayLevels), sr = dataOf(sessionRefs), lines = [];
  const perInst = Object.entries(lv?.instruments ?? {});
  for (const [k, v] of perInst.slice(0, 5)) {
    const n = Array.isArray(v?.levels) ? v.levels.length : Object.keys(v?.levels ?? {}).length;
    if (n) lines.push({ key: `lv:${k}`, text: `${k}: ${n} level${n === 1 ? '' : 's'} drawn`, detail: 'prior high/low, pivots, swings, fibs, round numbers, profile, VWAP', tone: 'plain' });
  }
  const refs = Object.keys(sr?.instruments ?? {}).length;
  if (refs) lines.push({ key: 'refs', text: `${refs} instrument${refs === 1 ? '' : 's'} with session references`, detail: 'each named definition held as its own readers compute it; the dataset does not pick one', tone: 'muted' });
  return card(seat, {
    status: lines.length ? 'watch' : 'quiet', asOf: hL.asOf ?? hS.asOf, stale: !!(hL.stale || hS.stale), staleWhy: hL.staleWhy ?? hS.staleWhy,
    headline: lines.length ? `Levels and references for ${perInst.length || refs} instrument${(perInst.length || refs) === 1 ? '' : 's'}` : 'No levels drawn for today',
    figures: { instruments: perInst.length, refs }, lines,
  });
}

function readCatalyst(seat, { catalysts }) {
  const h = heldness(catalysts, { label: 'the catalyst board' }), c = dataOf(catalysts);
  if (!h.held) return card(seat, { status: 'blind', headline: 'Not held', held: false, why: h.why });
  const today = (c.events ?? []).filter(e => e.window === 'd1');
  const high = today.filter(e => e.impact === 'high');
  const meetings = (c.meetings ?? []).filter(m => m.window !== 'd20');
  const lines = [
    ...high.slice(0, 5).map(e => ({ key: `${e.ccy}:${e.event}`, text: `${e.ccy} ${e.event}`, detail: [e.time ?? null, fin(e.z1) ? `1 z ≈ ${e.z1} ${e.unit ?? ''}`.trim() : null, e.consensus != null ? `consensus ${e.consensus}` : null].filter(Boolean).join(' · '), tone: 'strong' })),
    ...meetings.slice(0, 3).map(m => ({ key: `cb:${m.bank}`, text: `${m.bank} decision ${String(m.date ?? '').slice(5)}`, detail: m.priced ? `priced: ${m.priced}` : '', tone: 'plain' })),
  ];
  return card(seat, {
    status: high.length || meetings.length ? 'live' : 'quiet', asOf: h.asOf, stale: h.stale, staleWhy: h.staleWhy,
    headline: high.length ? `${high.length} high-impact release${high.length === 1 ? '' : 's'} today${meetings.length ? `, ${meetings.length} decision${meetings.length === 1 ? '' : 's'} in the window` : ''}` : (c.headline ? String(c.headline).split('.')[0] : 'No high-impact catalyst today'),
    figures: { today: today.length, high: high.length, meetings: meetings.length, calendarTo: c.calendarTo ?? null }, lines,
  });
}

/** CHIEF reads the nine cards that are already built, so it can never see more than the desk does. */
function readChief(seat, { cards, swingBook, granted }) {
  const sb = dataOf(swingBook), lines = [];
  const blind = (cards ?? []).filter(c => !c.held);
  const top = (sb?.ranking ?? []).filter(x => !x.watchOnly)[0] ?? null;
  if (granted && top) lines.push({ key: 'call', text: `${top.label} ${top.call}`, detail: `${top.confidence} · ${top.why}`, tone: 'strong' });
  else lines.push({ key: 'call', text: 'No trade', detail: granted ? 'a validated input fired but the book has no call above the bar' : 'no validated input is firing: the desk may describe but not size', tone: 'plain' });
  if (sb?.counts) lines.push({ key: 'counts', text: `${sb.counts.calls} call${sb.counts.calls === 1 ? '' : 's'}, ${sb.counts.watch} watch-only`, detail: `HIGH ${sb.counts.high} · MEDIUM ${sb.counts.medium} · LOW ${sb.counts.low}`, tone: 'muted' });
  for (const b of blind) lines.push({ key: `blind:${b.id}`, text: `${b.name} is blind`, detail: b.why ?? '', tone: 'warn' });
  return card(seat, {
    status: granted ? 'live' : 'quiet',
    headline: granted ? (top ? `${top.label} ${top.call}, ${top.confidence}` : 'A validated input fired; no call above the bar') : 'No trade tonight — nothing validated is firing',
    figures: { granted, blind: blind.length, calls: sb?.counts?.calls ?? null }, lines,
  });
}

const READERS = { scout: readScout, signal: readSignal, risk: readRisk, exit: readExit, keeper: readKeeper, tape: readTape, vol: readVol, levels: readLevels, catalyst: readCatalyst, chief: readChief };

// ── the handoff log: dated facts the engines already stated, never narration ────────────────────────────────────
/**
 * One line per thing that actually happened, newest first. Each carries the seat it belongs to, the route it came from and its own time.
 * Nothing is invented here: a line exists only because an engine holds a dated fact for it.
 */
export function buildLog(inputs = {}, { now = Date.now(), limit = 40 } = {}) {
  const out = [], add = (at, seat, text, { detail = '', source = null, tone = 'plain' } = {}) => { const t = ms(at); if (t != null && t <= now + 60_000) out.push({ at: iso(t), seat, text, detail, source, tone }); };
  const sbEnv = inputs.swingBook, sb = dataOf(sbEnv);
  if (sb) {
    add(sbEnv?.builtAt ?? sbEnv?.asOf, 'scout', `Swing book built for ${sb.today ?? 'today'}`, { detail: `${sb.counts?.calls ?? 0} calls, ${sb.counts?.watch ?? 0} watch-only`, source: '/api/core/swing-book' });
    for (const i of firingV(sb)) add(i.asOf ?? sbEnv?.asOf, 'signal', `${i.asset}: ${i.label} fired`, { detail: `z ${i.z} past ${i.threshold}, tested hold ${i.hold ?? '–'}`, source: '/api/core/swing-book', tone: 'strong' });
    for (const a of Object.values(sb.assets ?? {})) {
      if (a.lifecycle && a.prevCall && a.prevCall !== a.call) add(sbEnv?.asOf, 'scout', `${a.asset}: ${a.prevCall} → ${a.call}`, { detail: a.lifecycle, source: '/api/core/swing-book', tone: 'warn' });
    }
  }
  const b = inputs.book;
  for (const t of b?.trades ?? []) {
    add(t.entryDate, 'signal', `${t.asset} opened ${t.call ?? t.side ?? ''}`.trim(), { detail: [fin(t.entry) ? `entry ${t.entry}` : null, fin(t.riskPct) ? `risk ${t.riskPct}%` : null].filter(Boolean).join(' · '), source: '/api/core/swing-book/book' });
    if (t.exitDate) add(t.exitDate, 'exit', `${t.asset} closed on the ${t.exitWhy ?? 'hold'}`, { detail: fin(t.pnlSigma) ? `${t.pnlSigma > 0 ? '+' : ''}${t.pnlSigma} sigma` : '', source: '/api/core/swing-book/book', tone: fin(t.pnlSigma) ? (t.pnlSigma > 0 ? 'strong' : 'warn') : 'plain' });
    if (t.thesis?.exit) add(t.thesis.exit.date, 'exit', `${t.asset}: thesis ${t.thesis.exit.state}`, { detail: 'shadow exit recorded beside the tested hold, not taken', source: '/api/core/swing-book/book', tone: 'muted' });
  }
  const ml = dataOf(inputs.marketLive);
  for (const h of ml?.tape?.history ?? []) add(h.at, 'tape', `Risk tape: ${h.label}`, { source: '/api/market-live', tone: 'muted' });
  const vf = dataOf(inputs.volForecast);
  if (vf?.computedAt) add(vf.computedAt, 'vol', `Range forecast computed for ${vf.sessionDate ?? 'the session'}`, { detail: `${Object.keys(vf.instruments ?? {}).length} instruments`, source: '/api/core/vol-forecast' });
  const cat = dataOf(inputs.catalysts);
  for (const e of (cat?.events ?? []).filter(x => x.window === 'd1' && x.impact === 'high')) add(e.at ?? e.datetime ?? (e.date && e.time ? `${e.date}T${e.time}` : null), 'catalyst', `${e.ccy} ${e.event}`, { detail: e.consensus != null ? `consensus ${e.consensus}` : 'scheduled', source: '/api/core/catalysts' });
  out.sort((a, b2) => Date.parse(b2.at) - Date.parse(a.at));
  return out.slice(0, limit);
}

// ── the desk ─────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * The whole desk. inputs:
 *   swingBook      envelope from /api/core/swing-book        book        { trades, open, stats, latestReview } from /api/core/swing-book/book
 *   marketLive     the /api/market-live payload              volForecast envelope from /api/core/vol-forecast
 *   intradayLevels envelope                                  sessionRefs envelope
 *   catalysts      envelope                                  evidence    the DESK_EVIDENCE array
 * Anything missing makes its seat blind and says so; nothing is substituted.
 */
export function desk(inputs = {}, { now = Date.now(), today = null, logLimit = 40 } = {}) {
  const book = inputs.evidence ?? [];
  const sbHeld = heldness(inputs.swingBook, { label: 'the swing book' });
  const sb = dataOf(inputs.swingBook);
  const fired = sb ? firingV(sb) : [];

  // THE RULE. Risk is unlocked only by a validated input firing past the threshold it was tested at, AND only while the book that found it is held.
  // A book that answered ok: false has a seat that is blind, and a blind seat unlocks nothing — whatever its half-built payload still contains.
  const granted = sbHeld.held && fired.length > 0;
  const gate = {
    granted,
    why: granted
      ? `${fired.length} validated input${fired.length === 1 ? '' : 's'} firing: ${[...new Set(fired.map(i => i.label))].join('; ')}`
      : !sbHeld.held ? `the swing book is not held: ${sbHeld.why}${fired.length ? ` (its half-built payload shows ${fired.length} firing, which is not enough to open the gate)` : ''}`
        : 'no validated input is firing past the threshold it was tested at',
    rule: 'A seat may size risk only while a seat graded V has a validated input firing past its tested threshold, and only while the book that found it is held. The intraday bench may never size: it has no forward record on this desk.',
  };

  const built = [];
  for (const seat of SEATS) {
    if (seat.id === 'keeper' || seat.id === 'chief') continue;        // these two read the others, so they are built last
    const c = READERS[seat.id](seat, inputs);
    c.cites = citations(seat.cites, book);
    c.granted = seat.bench === 'intraday' ? 'watch' : (seat.authority === 'size' ? (granted ? 'size' : 'propose') : seat.authority);
    built.push(c);
  }
  const keeper = READERS.keeper(SEATS.find(s => s.id === 'keeper'), { cards: built, swingBook: inputs.swingBook });
  keeper.cites = citations(keeper.cites, book); keeper.granted = 'veto';
  built.push(keeper);
  const chief = READERS.chief(SEATS.find(s => s.id === 'chief'), { cards: built, swingBook: inputs.swingBook, granted });
  chief.cites = citations(chief.cites, book); chief.granted = granted ? 'size' : 'propose';
  built.push(chief);

  const byId = Object.fromEntries(built.map(c => [c.id, c]));
  const seats = SEAT_IDS.map(id => byId[id]);
  // KEEPER is built before CHIEF (it reads the others), so its own citations and CHIEF's are not in the tally it saw. Settle it over the full roster,
  // so the seat and the desk never quote two different counts of the same thing.
  const tally = evidenceTally(seats);
  byId.keeper.figures = tally;
  byId.keeper.headline = tally.total ? `${tally.validated} of ${tally.total} studies this desk stands on are validated (${tally.share}%)` : 'No citations to audit';
  const blind = seats.filter(s => !s.held);
  const stats = inputs.book?.stats ?? null;
  const open = inputs.book?.open ?? (inputs.book?.trades ?? []).filter(t => t.status === 'open');

  return {
    ok: seats.some(s => s.held), version: VERSION, builtAt: iso(now), today: today ?? sb?.today ?? null,
    benches: BENCHES, authority: AUTHORITY, gate, seats,
    book: { open, risk: { usedPct: sb?.bookRiskPct ?? null, capPct: sb?.rules?.bookRiskPct ?? null, groups: sb?.groups?.length ?? null }, record: stats, latestReview: inputs.book?.latestReview ?? null },
    evidence: tally,
    log: buildLog(inputs, { now, limit: logLimit }),
    warnings: [
      ...blind.map(s => `${s.name} is blind: ${s.why}`),
      ...seats.filter(s => s.held && s.stale).map(s => `${s.name} is reading a stale input: ${s.staleWhy}`),
      ...(keeper.lines ?? []).filter(l => l.tone === 'warn').map(l => `KEEPER: ${l.text}`),
    ],
    notes: [
      'Layer 6. Nothing here originates a number: every figure is copied from the layer that owns it, with that layer\'s own as-of beside it.',
      gate.rule,
      'The swing book is itself in SHADOW: its forward record starts with the first midnight snapshot and it is not live until that record supports it.',
      'Each seat shows the banked studies it stands on; the verdict is read from js/deskEvidence.js at build time, so a demoted or reopened study changes the card on its own.',
      'UNCONFIRMED is not a verdict: it means the code audit (js/evidenceAudit.js) reopened or could not verify that entry, so neither its banked word nor its opposite may be quoted. A seat standing on one has to say so on its own card.',
    ],
  };
}
