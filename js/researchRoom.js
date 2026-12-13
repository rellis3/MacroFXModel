/**
 * Research rooms (owner, 2026-11-12): one research case shown as a conversation at a table. Each idea gets a room. The
 * owner's words go to the brief translator, the Evidence Book check says what is already on file (code, free), the
 * librarian's papers are posted, and the three core researchers (quant, macro, flow) discuss, taking turns. Guests
 * (vol and options, rates and curves, a skeptic, the theory desk) join when the owner accepts them, at most two per room.
 * The Head of Research joins only when the owner calls. Nothing runs on its own: every model call starts with a button.
 *
 * A room IS a research case (js/researchCase.js, KV research_cases) with a `room` block:
 *   room: { v:1, brief, dataCheck, ownerText, shape, onFile[], library{ ids, papers[] }, reading{ cards[], intake[] }, suggested[], guests[], benched[], talk[] }
 * `reading` (js/researchHub.js relatedReading, code, free): the research director's open question cards and the owner's
 * intake notes most related to the room, so the room and the director skill work from the same shelf.
 * The rounds, the Head's reviews, the proposals and the jobs are the case's own, so the Desk Office research tab keeps working.
 *
 * Short remarks ("talk"): a guest's remark, or "Let them discuss" (each seat at the table gives one short reaction or
 * passes). Each is ONE small model call (task 'research-room') over the conversation only, not the whole Evidence Book,
 * so about a tenth of a researcher's answer. Hard cap in KV research_room_talk_v1, reserved before the call, fail closed.
 * The researchers and the Head read the remarks in their next prompt (roomText).
 *
 * Proposals and remarks, not results. Pure (the counter takes an injected kv). Tested in js/researchRoom.test.mjs.
 */
import { RESEARCHERS } from './researchPod.js';
import { newCase, latestReview, pickRelevant, clip, caseText } from './researchCase.js';
import { readingText } from './researchHub.js';

export const CORE = ['quant', 'macro', 'flow'];
/** Which model family the three researchers (and the guests' remarks) answer on in this room: the default routing (DeepSeek unless the AI models page says otherwise) or Claude. The agent scorecard splits the Head's peer-review flags by it (2026-12-13). */
export const SEAT_MODELS = { default: { label: 'Default (DeepSeek)', task: 'research-pod', talkTask: 'research-room' }, claude: { label: 'Claude', task: 'research-pod-claude', talkTask: 'research-room-claude' } };
export const seatsModel = c => (SEAT_MODELS[c?.room?.seatsModel] ? c.room.seatsModel : 'default');
export const podTask = c => SEAT_MODELS[seatsModel(c)].task;
export const talkTask = c => SEAT_MODELS[seatsModel(c)].talkTask;
export const MAX_GUESTS = 2;
export const MAX_TALK = 80;                       // remarks kept per room
export const TALK_CAP = 300;                      // model calls, ever (proposed default; the owner sets the number)
export const TALK_KV_KEY = 'research_room_talk_v1';
export const TALK_PER_PRESS = 5;
export const SHAPES = {
  'lead-lag': 'Does A lead B?',
  'after-event': 'After X, what happens next?',
  regime: 'When does it work (which regime)?',
  'fade-follow': 'Fade or follow at a level?',
  'read-something': 'Something I read or watched',
};

/** Every seat the page can draw: who they are and their initials. Core lenses come from the research pod. */
export const SEATS = {
  owner: { label: 'You', short: 'You' },
  translator: { label: 'Translator', short: 'Tr' },
  onfile: { label: 'Already on file', short: 'EB' },
  librarian: { label: 'Librarian', short: 'Li' },
  power: { label: 'Power clerk', short: 'Pw' },         // code: how much history the named series give, and the smallest effect it could find (2026-12-13)
  register: { label: 'Register', short: 'Rg' },         // code: the register rows and verdicts that answer this room (2026-12-13)
  quant: { label: RESEARCHERS.quant.label, short: 'Q' },
  macro: { label: RESEARCHERS.macro.label, short: 'M' },
  flow: { label: RESEARCHERS.flow.label, short: 'F' },
  head: { label: 'Head of Research', short: 'H' },
  system: { label: 'Room', short: '·' },
};

/**
 * The guests: a fixed list, picked to fit each room. Each is a short voice (a remark, not a full proposal round), with a
 * plain lens. `topics` decides when code suggests it. Adding a guest is one entry here.
 */
export const GUESTS = {
  volopt: { label: 'Vol & options', short: 'VO', topics: /\b(vol|volatility|implied|iv|options?|gamma|gex|vix|skew|straddle|jump|jumps|variance|expir\w*|dealer|vanna|charm|strike|open interest)\b/i,
    lens: 'volatility and options: implied vs realised volatility, the vol surface and skew, dealer gamma and open interest, expiries, jumps and jump intensity. You know where options flows move spot and where they do not.' },
  rates: { label: 'Rates & curves', short: 'RC', topics: /\b(yield|yields|curve|curves|2s10s|slope|rate|rates|bond|bonds|treasur\w*|bund|gilt|jgb|swap|term premium|real yield|breakeven|central bank|fed|ecb|boe|boj|policy)\b/i,
    lens: 'rates and curves: yield levels and slopes, term premia, real yields and breakevens, policy expectations and how curves lead or follow currencies and equities.' },
  skeptic: { label: 'Skeptic', short: 'Sk', topics: /\b(edge|always|works|profit\w*|sure|proven|reverse.engineer\w*|layers?|system)\b/i,
    lens: 'the skeptic: you look for what is wrong with the idea before anyone tests it: look-ahead, data snooping, too many variants, a sample too small to tell, a cost that eats the effect, an Evidence Book null it repeats. You are fair: say what would convince you.' },
  theory: { label: 'Theory desk', short: 'Th', topics: /\b(theory|paper|papers|literature|model|merton|black.litterman|meta.label\w*|hmm|regime.switch\w*|garch|har)\b/i,
    lens: 'theory: what the established models and papers say about the mechanism, which assumptions they need, and which earlier questions in the register it repeats.' },
};
export const GUEST_IDS = Object.keys(GUESTS);
/** The skeptic sits at every table from the start (2026-12-13) and does not use one of the MAX_GUESTS chairs; the owner can still remove it. */
export const STANDING_GUESTS = ['skeptic'];
const chairsUsed = guests => (guests ?? []).filter(g => !STANDING_GUESTS.includes(g)).length;
const seatOf = who => SEATS[who] ?? (GUESTS[who] ? { label: GUESTS[who].label, short: GUESTS[who].short } : { label: String(who), short: '?' });
export const seatLabel = who => seatOf(who).label;

const str = (v, n) => (typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const RESULT_WORDS = /\b(has an edge|is profitable|proven|guarantee[sd]?|always works|risk[- ]free|we found|the test shows|confirmed that)\b/i;
const BAD = /[<>]|https?:|www\./i;

// ── opening a room ──────────────────────────────────────────────────────────────────────────────────────────────

/** The brief as the case's question (what every prompt reads first). At most 1500 characters. */
export function briefQuestion(brief, { shape = null, ownerText = '' } = {}) {
  if (!brief?.hypothesis) return str(ownerText, 1500);
  const v = (brief.variables ?? []).map(x => `- ${x.name} (${x.role}): ${x.construction}${x.transform ? `; ${x.transform}` : ''}`);
  return [
    `${brief.title}${shape && SHAPES[shape] ? ` [${SHAPES[shape]}]` : ''}`,
    brief.kind ? `Kind: ${brief.kind}` : '',
    brief.restated && brief.restated !== brief.hypothesis ? `The idea: ${brief.restated}` : '',
    `In one line: ${brief.hypothesis}`,
    brief.mechanism ? `Underneath: ${brief.mechanism}` : '',
    brief.lenses?.length ? `Lenses offered: ${brief.lenses.map(x => `${x.name} (${x.angle})`).join('; ')}` : '',
    brief.target?.label || brief.target?.series ? `Predicted: ${brief.target.label || brief.target.series}` : '',
    v.length ? `Variables:\n${v.join('\n')}` : '',
    brief.assumptions?.length ? `Assumptions: ${brief.assumptions.join('; ')}` : '',
  ].filter(Boolean).join('\n').slice(0, 1500);
}

/** Guests code suggests for this text: the best topic matches, at most MAX_GUESTS; the skeptic when nothing matches. */
export function suggestGuests(text, { exclude = [] } = {}) {
  const t = String(text ?? '');
  const scored = GUEST_IDS.filter(g => !exclude.includes(g)).map((g, i) => ({ g, i, k: (t.match(new RegExp(GUESTS[g].topics.source, 'gi')) ?? []).length })).filter(x => x.k > 0);
  const out = scored.sort((a, b) => b.k - a.k || a.i - b.i).slice(0, MAX_GUESTS).map(x => x.g);
  return out.length ? out : (exclude.includes('skeptic') ? [] : ['skeptic']);
}

/** The Evidence Book entries most related to the room (code, free): [{ id, verdict, claim, use }]. */
export function onFileEntries(ledger, query, max = 4) {
  if (!String(query ?? '').trim()) return [];
  const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
  return pickRelevant(ledger ?? [], query, e => `${e.id} ${e.claim} ${e.use ?? ''} ${e.domain ?? ''}`, { max })
    .map(e => ({ id: e.id, verdict: e.verdict ?? null, claim: cut(e.claim, 220), use: cut(e.use, 220) }));
}

// ── the power clerk (code, free): how much history the room's series give, and the smallest effect that history could find ──────

export const POWER_HORIZONS = [1, 2, 5, 10, 20, 60];
export const POWER_TAIL = 0.1;                      // "at an extreme" = the top or bottom tenth of the conditioning variable
const MDE_Z = 2.8;                                  // z(0.975) + z(0.80): two-sided 5%, 80% power, one-sample mean against zero
const r2 = v => (Number.isFinite(v) ? +v.toFixed(2) : null);
/**
 * series: [{ id, label?, n, from?, to? }] (daily points held for each series the brief names; n 0 or missing = not held).
 * The overlap is taken as the shortest series. At each horizon h the windows overlap, so n_eff ≈ n / h; the smallest mean effect a
 * test could find with 80% power is about 2.8 / sqrt(n_eff) standard deviations of the h-day outcome, and conditioning on a 10% extreme
 * divides n_eff by ten again. Returns { n, from, to, held, missing, rows: [{ h, nEff, mde, nTail, mdeTail }], text } or null when nothing is held.
 */
export function powerSeat(series, { horizons = POWER_HORIZONS, tail = POWER_TAIL, floor = 750 } = {}) {
  const held = (series ?? []).filter(s => Number.isFinite(s?.n) && s.n > 0), missing = (series ?? []).filter(s => !(Number.isFinite(s?.n) && s.n > 0)).map(s => s.id);
  if (!held.length) return null;
  const shortest = held.reduce((a, b) => (a.n <= b.n ? a : b)), n = shortest.n;
  const from = held.map(s => s.from).filter(Boolean).sort().at(-1) ?? null, to = held.map(s => s.to).filter(Boolean).sort()[0] ?? null;
  const rows = horizons.map(h => { const nEff = Math.floor(n / h), nTail = Math.floor(nEff * tail); return { h, nEff, mde: nEff > 1 ? r2(MDE_Z / Math.sqrt(nEff)) : null, nTail, mdeTail: nTail > 1 ? r2(MDE_Z / Math.sqrt(nTail)) : null }; });
  const text = [
    `Power clerk (code, no model): ${held.length} of ${held.length + missing.length} series held; the shortest is ${shortest.id} with ${n.toLocaleString('en-GB')} daily points${from && to ? ` (overlap about ${from} to ${to})` : ''}.`,
    `Smallest mean effect the history could find (80% power, two-sided 5%), in standard deviations of the outcome: ${rows.map(r => `${r.h}d: n ${r.nEff.toLocaleString('en-GB')}, ${r.mde ?? '–'} sd (on a ${Math.round(tail * 100)}% extreme: n ${r.nTail}, ${r.mdeTail ?? '–'} sd)`).join('; ')}.`,
    rows[0]?.nEff < floor ? `Below the quick test's ${floor}-day floor at the 1-day horizon: any null here is UNDERPOWERED unless the effect is large.` : '',
    missing.length ? `Not held: ${missing.join(', ')}.` : '',
    'These are ceilings on what a test could see, not results.',
  ].filter(Boolean).join(' ');
  return { n, from, to, held: held.map(s => s.id), missing, rows, text };
}

/** A new room: a case with the room block. Nothing runs until the owner starts the discussion. */
export function newRoom({ id, date, at = new Date().toISOString(), brief = null, dataCheck = null, ownerText = '', shape = null, onFile = [], library = null, reading = null, fromCard = null, power = null, seatsModel = 'default' }) {
  const question = briefQuestion(brief, { shape, ownerText });
  if (!question) throw new Error('a room needs an idea or a brief');
  const c = newCase({ id, question, date, at, origin: 'owner' });
  if (brief?.title) c.title = brief.title;
  const card = /^[a-z0-9-]+#Q\d+$/.exec(String(fromCard ?? '').trim().split(/\s/)[0] ?? '') ? String(fromCard).trim().split(/\s/)[0] : null;
  return { ...c, room: { v: 1, brief: brief ?? null, dataCheck: dataCheck ?? null, ownerText: str(ownerText, 4000), shape: SHAPES[shape] ? shape : null,
    onFile, library, reading: reading?.cards?.length || reading?.intake?.length ? reading : null, suggested: suggestGuests(`${question} ${(library?.papers ?? []).map(p => p.title).join(' ')}`, { exclude: STANDING_GUESTS }),
    guests: [...STANDING_GUESTS], benched: [], talk: [], fromCard: card, power: power ?? null, seatsModel: SEAT_MODELS[seatsModel] ? seatsModel : 'default' } };
}

/** The room block of any case (an older case without one gets the defaults, so every case can be shown as a room). */
export const roomOf = c => ({ v: 1, brief: null, dataCheck: null, ownerText: '', shape: null, onFile: [], library: null, reading: null, suggested: [], guests: [], benched: [], talk: [], fromCard: null, power: null, seatsModel: 'default', ...(c?.room ?? {}) });

/**
 * The register rows that answer this room (code, free): the rows joined to the card the room was opened from (js/researchHub.js joinAgendas),
 * and any row whose question, next step or prereg names the room id (the room-clerk skill writes it into the prereg header).
 * -> [{ id, status, verdict, updated, next, due, via: 'card' | 'room' }]
 */
export function registerLinks(c, { cards = [], rows = [] } = {}) {
  const r = roomOf(c), out = new Map();
  const add = (row, via) => { if (row?.id && !out.has(row.id)) out.set(row.id, { id: row.id, status: row.status, verdict: row.verdict ?? null, updated: row.updated ?? '', next: str(row.next, 200), due: row.due ?? null, via }); };
  if (r.fromCard) for (const row of (cards ?? []).find(x => x.key === r.fromCard)?.rows ?? []) add(row, 'card');
  for (const row of rows ?? []) if (`${row.question ?? ''} ${row.next ?? ''} ${row.prereg ?? ''}`.includes(c.id)) add(row, 'room');
  return [...out.values()];
}
const BANKED_LINK = l => ['BANKED', 'RESULTS', 'EXPLORATORY', 'ABANDONED'].includes(l.status);

// ── seats: guests and the bench ─────────────────────────────────────────────────────────────────────────────────

/** Accept / remove a guest, bench / unbench a core researcher. Returns { ok, case } or { ok:false, error }. Free. */
export function setSeat(c, action, who, at = new Date().toISOString()) {
  const r = roomOf(c);
  if (action === 'accept') {
    if (!GUESTS[who]) return { ok: false, error: 'not a guest' };
    if (r.guests.includes(who)) return { ok: true, case: c };
    if (!STANDING_GUESTS.includes(who) && chairsUsed(r.guests) >= MAX_GUESTS) return { ok: false, error: `at most ${MAX_GUESTS} guests in a room: remove one first` };
    r.guests = [...r.guests, who]; r.suggested = r.suggested.filter(g => g !== who);
  } else if (action === 'remove') {
    if (!r.guests.includes(who)) return { ok: false, error: 'that guest is not at the table' };
    r.guests = r.guests.filter(g => g !== who);
  } else if (action === 'model') {
    if (!SEAT_MODELS[who]) return { ok: false, error: `the seats answer on one of: ${Object.keys(SEAT_MODELS).join(', ')}` };
    r.seatsModel = who;
  } else if (action === 'dismiss') {
    r.suggested = r.suggested.filter(g => g !== who);
  } else if (action === 'bench') {
    if (!CORE.includes(who)) return { ok: false, error: 'only Quant, Macro or Flow can be benched' };
    const benched = [...new Set([...r.benched, who])];
    if (benched.length >= CORE.length) return { ok: false, error: 'at least one researcher must stay at the table' };
    r.benched = benched;
  } else if (action === 'unbench') {
    r.benched = r.benched.filter(l => l !== who);
  } else return { ok: false, error: 'unknown action' };
  return { ok: true, case: { ...c, room: r, updatedAt: at } };
}

/** The core researchers who answer in a round (not benched), in speaking order. */
export const activeLenses = c => CORE.filter(l => !roomOf(c).benched.includes(l));

/** Who speaks on a talk press: one guest, or "discuss" (every active researcher and every guest, at most TALK_PER_PRESS). */
export function talkTargets(c, who) {
  const r = roomOf(c);
  if (who === 'discuss') return [...activeLenses(c), ...r.guests].slice(0, TALK_PER_PRESS);
  if (GUESTS[who]) return r.guests.includes(who) ? [who] : [];
  if (CORE.includes(who)) return activeLenses(c).includes(who) ? [who] : [];
  return [];
}

// ── short remarks ───────────────────────────────────────────────────────────────────────────────────────────────

export const TALK_RULES = [
  'You are one voice at a research table: the owner, three researchers (quant, macro, flow), sometimes guests, and a Head of Research who decides later.',
  'Read the conversation and add ONE short remark: at most three sentences. React to a specific message by name when you can (agree, disagree, add the piece it misses, or swap one part for a better one).',
  'If you have nothing useful to add, pass. Passing is fine and better than repeating someone.',
  'Never claim a result: nothing has been tested here. No trading advice. Plain text only: no markup and no links.',
  'Reply with ONE JSON object and nothing else: {"pass": false, "replyTo": "who you answer (quant, macro, flow, a guest, owner) or empty", "text": "your remark"}',
].map(s => `- ${s}`).join('\n');

/** The system prompt for one voice. */
export function talkSystem(who) {
  const lens = CORE.includes(who) ? `the desk's ${RESEARCHERS[who].label.toLowerCase()}: your lens is ${RESEARCHERS[who].lens}` : GUESTS[who] ? `a guest at the table, ${GUESTS[who].label}. Your lens is ${GUESTS[who].lens}` : 'a researcher';
  return `You are ${lens}\n\nRules:\n${TALK_RULES}`;
}

/** The remarks and the on-file list as text, for every prompt in the room (researchers, guests and the Head). */
export function roomText(c) {
  const r = roomOf(c), out = [];
  if (r.onFile.length) out.push(`Already on file in the Evidence Book (checked by code):\n${r.onFile.map(e => `- ${e.id} [${e.verdict ?? '?'}]: ${e.claim}`).join('\n')}`);
  if (r.power?.text) out.push(r.power.text);
  if (r.reading) out.push(readingText(r.reading));
  if (r.guests.length) out.push(`Guests at the table: ${r.guests.map(g => GUESTS[g]?.label ?? g).join(', ')}`);
  if (r.benched.length) out.push(`Benched by the owner for this room: ${r.benched.map(seatLabel).join(', ')}`);
  if (r.talk.length) out.push(`Short remarks made at the table (oldest first):\n${r.talk.map(t => `- ${seatLabel(t.who)}${t.replyTo ? ` (to ${seatLabel(t.replyTo)})` : ''}: ${t.pass ? '(passed)' : t.text}`).join('\n')}`);
  return out.join('\n\n');
}

/** The prompt for one short remark: the conversation (clipped) and the remarks so far. */
export function talkPrompt(c, who, { lib = [], earlier = [] } = {}) {
  const now = [...roomOf(c).talk, ...earlier];
  const remarks = now.length ? now.slice(-12).map(t => `- ${seatLabel(t.who)}${t.replyTo ? ` (to ${seatLabel(t.replyTo)})` : ''}: ${t.pass ? '(passed)' : t.text}`).join('\n') : '(none yet)';
  return [
    `THE CONVERSATION SO FAR (oldest first):\n${clip(caseText(c, lib, { replyChars: 700 }), 9000)}`,
    roomOf(c).onFile.length ? `ALREADY ON FILE (Evidence Book):\n${roomOf(c).onFile.map(e => `- ${e.id} [${e.verdict ?? '?'}]: ${e.claim}`).join('\n')}` : '',
    roomOf(c).power?.text ? `POWER (code): ${roomOf(c).power.text}` : '',
    roomOf(c).reading ? clip(readingText(roomOf(c).reading), 2500) : '',
    `SHORT REMARKS SO FAR:\n${remarks}`,
    `You are ${seatLabel(who)}. Add your one short remark now, or pass.`,
  ].filter(Boolean).join('\n\n');
}

/** A model reply -> { ok, value: { pass, replyTo, text }, notes } or { ok:false, errors }. */
export function validateTalk(o, { who } = {}) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, errors: ['the reply is not a JSON object'] };
  const pass = o.pass === true, text = str(o.text, 700);
  if (!pass && !text) return { ok: false, errors: ['no remark and no pass'] };
  if (text && BAD.test(text)) return { ok: false, errors: ['markup or a link in the remark'] };
  const rt = str(o.replyTo, 30).toLowerCase(), replyTo = (CORE.includes(rt) || GUESTS[rt] || rt === 'owner') && rt !== who ? rt : '';
  return { ok: true, value: { pass: pass && !text ? true : pass, replyTo, text: pass && !text ? '' : text }, notes: RESULT_WORDS.test(text) ? [`${who}: result wording in a remark`] : [] };
}

/** Add remarks to the room (newest kept, MAX_TALK). Each: { who, at, pass, replyTo, text, model? }. */
export function appendTalk(c, items, at = new Date().toISOString()) {
  const r = roomOf(c);
  const add = items.map((t, i) => ({ id: `t${r.talk.length + i + 1}-${Date.parse(t.at ?? at) || 0}`, who: t.who, at: t.at ?? at, pass: !!t.pass, replyTo: t.replyTo || '', text: t.text ?? '', ...(t.model ? { model: t.model } : {}), ...(t.error ? { error: String(t.error).slice(0, 200) } : {}) }));
  return { ...c, room: { ...r, talk: [...r.talk, ...add].slice(-MAX_TALK) }, updatedAt: at };
}

/** The talk counter: reserve() before each call (fail closed), status() free. kv: { getStrict(key), put(key, text) }. */
export function createTalkCounter(kv, { cap = TALK_CAP, now = () => Date.now() } = {}) {
  let chain = Promise.resolve();
  const locked = fn => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
  const readUsed = async () => { const raw = await kv.getStrict(TALK_KV_KEY); let s = null; try { s = raw ? JSON.parse(raw) : null; } catch { s = null; } return Number.isFinite(s?.used) ? s.used : 0; };
  const reserve = () => locked(async () => { const used = await readUsed(); if (used >= cap) return false; await kv.put(TALK_KV_KEY, JSON.stringify({ v: 1, used: used + 1, at: now() })); return true; });
  const status = async () => { try { const used = await readUsed(); return { callsUsed: used, callsCap: cap, callsLeft: Math.max(0, cap - used) }; } catch { return { callsUsed: null, callsCap: cap, callsLeft: null }; } };
  return { reserve, status };
}

// ── what the page shows ─────────────────────────────────────────────────────────────────────────────────────────

/** Who the room waits on: { on: 'you' | 'team' | 'closed', why }. */
export function waitingOn(c, job = null) {
  if (c.status === 'parked' || c.status === 'closed') return { on: 'closed', why: c.status === 'parked' ? 'parked' : 'closed' };
  if (job?.status === 'running') return { on: 'team', why: job.stage ? `working: ${job.stage}` : 'working' };
  if (c.pending?.owner) return { on: 'team', why: 'your message is waiting for the researchers' };
  if (c.lastError) return { on: 'you', why: 'the last run failed: read it and try again' };
  if (!c.rounds.length) return { on: 'you', why: 'start the discussion' };
  const rv = latestReview(c);
  if (rv && rv.afterRound === c.rounds.length) return { on: 'you', why: rv.nextStep ? `the Head says: ${rv.nextStep}` : 'read the Head\'s review' };
  return { on: 'you', why: `round ${c.rounds.length} done: reply, let them discuss, or ask the Head` };
}

/** The stage line across the top: it follows what happened, the owner never moves anything. links: registerLinks(c, …) (2026-12-13: a register row moves Test and Verdict). */
export function stages(c, job = null, { links = [] } = {}) {
  const r = roomOf(c), rv = latestReview(c), closed = c.status === 'closed';
  const test = (rv && ['quick-test', 'architect', 'preregister'].includes(rv.nextStep)) || links.length > 0;
  const banked = links.filter(BANKED_LINK), live = links.find(l => !BANKED_LINK(l));
  const list = [
    { id: 'brief', label: 'Brief', done: !!(r.brief || c.question) },
    { id: 'papers', label: 'Papers', done: !!(r.library?.papers?.length) },
    { id: 'discussion', label: c.rounds.length ? `Discussion · round ${c.rounds.length}` : 'Discussion', done: c.rounds.length > 0 },
    { id: 'head', label: 'Head', done: !!rv },
    { id: 'test', label: live ? `Test · ${live.id} ${live.status.toLowerCase()}` : rv?.nextStep ? `Test · ${rv.nextStep}` : 'Test', done: !!test },
    { id: 'verdict', label: banked.length ? `Verdict · ${[...new Set(banked.map(l => l.verdict).filter(Boolean))].join(', ') || banked[0].status.toLowerCase()}` : 'Verdict', done: closed || banked.length > 0 },
  ];
  const nowIdx = job?.status === 'running' ? (job.kind === 'review' ? 3 : 2) : list.findIndex(s => !s.done && s.id !== 'papers');
  return list.map((s, i) => ({ ...s, state: s.done ? 'done' : i === nowIdx ? 'now' : 'todo' }));
}

/** The seats at the table and their state: spoke | waiting | benched | suggested | idle. */
export function seats(c, job = null) {
  const r = roomOf(c), spoke = new Set(c.rounds.flatMap(x => Object.keys(x.answers ?? {})));
  for (const t of r.talk) if (!t.pass) spoke.add(t.who);
  const working = job?.status === 'running';
  const core = CORE.map(l => ({ who: l, ...seatOf(l), kind: 'core', state: r.benched.includes(l) ? 'benched' : working && job.kind !== 'review' && job.kind !== 'talk' ? 'thinking' : spoke.has(l) ? 'spoke' : 'waiting' }));
  return [
    { who: 'translator', ...seatOf('translator'), kind: 'fixed', state: r.brief ? 'spoke' : 'idle' },
    { who: 'librarian', ...seatOf('librarian'), kind: 'fixed', state: r.library?.papers?.length ? 'spoke' : 'idle', note: r.library?.papers?.length ? `${r.library.papers.length} papers` : '' },
    { who: 'power', ...seatOf('power'), kind: 'fixed', state: r.power ? 'spoke' : 'idle', note: r.power ? `${r.power.n.toLocaleString('en-GB')} days` : 'no series named' },
    ...core,
    { who: 'head', ...seatOf('head'), kind: 'fixed', state: working && job.kind === 'review' ? 'thinking' : c.reviews.length ? 'spoke' : 'idle', note: c.reviews.length ? '' : 'when you call' },
    ...r.guests.map(g => ({ who: g, ...seatOf(g), kind: 'guest', standing: STANDING_GUESTS.includes(g), state: working && job.kind === 'talk' ? 'thinking' : spoke.has(g) ? 'spoke' : 'waiting' })),
    ...r.suggested.filter(g => !r.guests.includes(g)).slice(0, Math.max(0, MAX_GUESTS - chairsUsed(r.guests))).map(g => ({ who: g, ...seatOf(g), kind: 'guest', state: 'suggested' })),
  ];
}

/**
 * The conversation, oldest first: [{ key, at, who, kind, ... }]. kinds: owner | brief | onfile | library | answer |
 * error | head | talk | pending | system. Built from the case, so an older case shows as a room too.
 */
export function timeline(c, lib = [], { links = [] } = {}) {
  const r = roomOf(c), byId = Object.fromEntries((lib ?? []).map(p => [p.id, p])), out = [];
  const t0 = c.createdAt ?? c.updatedAt ?? '';
  const pics = list => (list ?? []).filter(a => a?.id && a?.url).map(a => ({ id: a.id, url: a.url }));
  const push = (m, i) => out.push({ ...m, order: i });
  let i = 0;
  push({ key: 'q', at: t0, who: 'owner', kind: 'owner', text: r.ownerText || c.question || c.title, images: pics(c.images) }, i++);
  if (r.brief) push({ key: 'brief', at: t0, who: 'translator', kind: 'brief', brief: r.brief, dataCheck: r.dataCheck }, i++);
  if (r.onFile.length) push({ key: 'onfile', at: t0, who: 'onfile', kind: 'onfile', entries: r.onFile }, i++);
  if (r.power) push({ key: 'power', at: t0, who: 'power', kind: 'power', power: r.power }, i++);
  if (r.library?.papers?.length) push({ key: 'library', at: t0, who: 'librarian', kind: 'library', papers: r.library.papers }, i++);
  if (r.reading) push({ key: 'reading', at: t0, who: 'librarian', kind: 'reading', cards: r.reading.cards ?? [], intake: r.reading.intake ?? [] }, i++);
  if (c.dossier) push({ key: 'dossier', at: t0, who: 'librarian', kind: 'system', text: `Literature dossier ${c.dossier.id}: ${c.dossier.verdict ?? ''} ${c.dossier.summary ?? ''}`.trim() }, i++);
  for (const rd of c.rounds) {
    if (rd.owner && (rd.n > 1 || r.brief || c.room)) push({ key: `r${rd.n}-o`, at: rd.at, who: 'owner', kind: 'owner', text: rd.owner, round: rd.n, images: pics(rd.images) }, i++);
    push({ key: `r${rd.n}-s`, at: rd.at, who: 'system', kind: 'system', text: `Round ${rd.n}` }, i++);
    for (const lens of [...CORE.filter(l => rd.answers?.[l]), ...Object.keys(rd.answers ?? {}).filter(l => !CORE.includes(l))]) {
      const a = rd.answers[lens];
      push({ key: `r${rd.n}-${lens}`, at: rd.at, who: lens, kind: 'answer', round: rd.n, headline: a.headline ?? '', text: a.reply ?? '', questions: a.questions ?? [],
        proposals: [...(a.proposals ?? []), ...(a.revised ?? [])].map(id => ({ id, title: byId[id]?.title ?? id, revised: (a.revised ?? []).includes(id) })) }, i++);
    }
    for (const [lens, e] of Object.entries(rd.errors ?? {})) push({ key: `r${rd.n}-${lens}-e`, at: rd.at, who: lens, kind: 'error', text: `did not answer: ${String(e).slice(0, 200)}` }, i++);
    for (const rv of c.reviews.filter(x => x.afterRound === rd.n)) push({ key: `h${rv.n}`, at: rv.at, who: 'head', kind: 'head', headline: rv.headline ?? '', agree: rv.agree ?? [],
      disagree: (rv.disagree ?? []).map(d => d.issue ?? '').filter(Boolean), nextStep: rv.nextStep ?? null, nextStepWhy: rv.nextStepWhy ?? '', plan: rv.plan ?? null }, i++);
  }
  for (const t of r.talk) push({ key: t.id, at: t.at, who: t.who, kind: 'talk', text: t.pass ? '' : t.text, pass: t.pass, replyTo: t.replyTo || '', error: t.error ?? null }, i++);
  if (c.pending?.owner) push({ key: 'pending', at: c.pending.at, who: 'owner', kind: 'pending', text: c.pending.owner, images: pics(c.pending.images) }, i++);
  if (c.lastError) push({ key: 'err', at: c.lastError.at ?? c.updatedAt, who: 'system', kind: 'error', text: String(c.lastError.error ?? c.lastError.message ?? c.lastError).slice(0, 300) }, i++);
  // What the register says back (code, free): each linked row as a message dated by its last update, so a verdict lands in the conversation.
  for (const l of links ?? []) push({ key: `reg-${l.id}`, at: /^\d{4}-\d{2}-\d{2}$/.test(l.updated) ? `${l.updated}T23:59:00.000Z` : (c.updatedAt ?? t0), who: 'register', kind: 'register', id: l.id, status: l.status, verdict: l.verdict ?? null, next: l.next ?? '', due: l.due ?? null, via: l.via,
    text: `${l.id}: ${l.status}${l.verdict ? ` · ${l.verdict.toUpperCase()}` : ''}${l.next ? ` · ${l.next}` : ''}` }, i++);
  return out.sort((a, b) => String(a.at).localeCompare(String(b.at)) || a.order - b.order).map(({ order, ...m }) => m);
}

/** The rooms list row. links: registerLinks(c, …). */
export function roomSummary(c, job = null, { links = [] } = {}) {
  const tl = timeline(c, [], { links }), line = m => m.text || m.headline || '', last = [...tl].reverse().find(m => line(m) && m.kind !== 'system');
  return { id: c.id, title: c.title, status: c.status, updatedAt: c.updatedAt, createdAt: c.createdAt, isRoom: !!c.room, origin: c.origin, fromCard: roomOf(c).fromCard, seatsModel: seatsModel(c),
    waiting: waitingOn(c, job), stages: stages(c, job, { links }), seats: seats(c, job).filter(s => s.state !== 'suggested' && s.state !== 'idle').map(s => ({ who: s.who, short: s.short, state: s.state })),
    register: links.map(l => ({ id: l.id, status: l.status, verdict: l.verdict ?? null })),
    last: last ? { who: last.who, label: seatLabel(last.who), text: String(line(last)).slice(0, 200) } : null, rounds: c.rounds.length, reviews: c.reviews.length };
}
