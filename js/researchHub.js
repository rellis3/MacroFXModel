/**
 * The research hub (owner, 2026-11-12): one front door for research, drawn as a loop. Everything that already exists
 * gets a place on it; nothing is moved or deleted.
 *
 *   ① IN     what comes in: the drop box (videos, links, images, text, PDFs), the paper backlog, the intake ledger
 *   ② ASK    the questions: the Director's agenda cards, the ROE scanner questions, New idea (the translator)
 *   ③ TALK   the research rooms (Quant, Macro, Flow, guests, the Head)
 *   ④ TEST   quick test, build & validate (Desk Office), the research register's live rows
 *   ⑤ KNOWN  the Evidence Book, the Research Log, forward records
 *   ⑥ SHELF  what everyone reads: the Library (its own password, linked only), intake notes, concept cards,
 *            Theory Lab and the C.OG notes, the method lessons
 *
 * Two ways in, one store. On a phone, the research-director skill reads the same things through the shared
 * read route (/api/research-shared/*, a bearer token, read-only except marking a queue item done). At the desk, the
 * rooms read them on the page. This file holds the pure parts: the parsers for the repo files (agendas, register,
 * intake ledger), the drop-box queue and the map's counts. Tested in js/researchHub.test.mjs.
 */
import { pickRelevant } from './researchCase.js';
import { confirmationSummary } from './forwardRecord.js';

export const QUEUE_KEY = 'research_intake_queue_v1';
export const MAX_QUEUE = 400;
export const LANES = {
  auto: 'Let the skill decide',
  cog: 'C.OG (highest quality)',
  informational: 'Informational (Crown, Jessinskip, podcasts)',
  technical: 'Technical (Quant Guild, method)',
};
export const AGENDA_DIR = '.claude/skills/research-director/agendas';
export const REGISTER_FILE = 'plans/RESEARCH_REGISTER.md';
export const INTAKE_INDEX = 'education/intake/INDEX.md';
export const METHOD_LESSONS = 'education/RESEARCH_METHOD_LESSONS.md';

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());

// ── the Director's agendas (.claude/skills/research-director/agendas/*.md) ─────────────────────────────────────

/**
 * One agenda file -> { theme, title, cards: [{ key, n, title, score, status, statusText, text }] }.
 * A card is a "### Q<n>. <title> — score <s>/15 <tail>" heading and the first block of quoted text under it.
 * status: run (the tail says RUN), parked, gated, open.
 */
export function parseAgenda(md, file = '') {
  const theme = String(file).replace(/^.*[\\/]/, '').replace(/\.md$/i, '');
  const lines = String(md ?? '').split(/\r?\n/);
  const h1 = lines.find(l => /^#\s+/.test(l));
  const title = clean(h1 ? h1.replace(/^#\s+/, '').replace(/^Agenda:\s*/i, '') : theme, 200);
  const cards = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^###\s+Q(\d+)\.\s+(.+)$/.exec(lines[i]); if (!m) continue;
    const parts = m[2].split(/\s+[—–-]\s+score\s+/i);
    const cardTitle = clean(parts[0].replace(/\*\*/g, ''), 200);
    const sm = /^(\d+)\s*\/\s*15(.*)$/.exec(parts[1] ?? ''), tail = clean((sm?.[2] ?? '').replace(/[*`]/g, '').replace(/^[\s,—–-]+/, ''), 200);
    const status = /\bRUN\b/.test(tail) ? 'run' : /park/i.test(tail) ? 'parked' : /gated/i.test(tail) ? 'gated' : 'open';
    // Register slugs the card names itself: `slug` in the heading tail, or a "Register: slug, slug" line in its body (2026-12-13).
    const register = new Set([...(parts[1] ?? '').matchAll(/`([a-z0-9][a-z0-9-]{2,})`/g)].map(x => x[1]));
    const quote = [];
    let quoting = true;
    for (let j = i + 1; j < lines.length && !/^#{1,3}\s/.test(lines[j]); j++) {
      const rm = /^\s*(?:[-*]\s+)?(?:\*\*)?Register(?:\s+rows?)?:(?:\*\*)?\s*(.+)$/i.exec(lines[j]);
      if (rm) { for (const s of slugsIn(rm[1])) register.add(s); continue; }
      if (!quoting) continue;
      if (/^>\s?/.test(lines[j])) quote.push(lines[j].replace(/^>\s?/, ''));
      else if (quote.length && !lines[j].trim()) quoting = false;
    }
    cards.push({ key: `${theme}#Q${m[1]}`, n: Number(m[1]), title: cardTitle, score: sm ? Number(sm[1]) : null, status, headingStatus: status, statusText: tail, text: clean(quote.join(' '), 1200), register: [...register], rows: [], verdict: null });
  }
  return { theme, title, cards };
}
/** Register slugs in a line: backticked ids and bare hyphenated lower-kebab words, in order. */
function slugsIn(s) {
  return [...String(s ?? '').replace(/`/g, ' ').matchAll(/(?:^|[\s,;(])([a-z0-9]+(?:-[a-z0-9]+)+)(?=$|[\s,;.)])/g)].map(x => x[1]);
}

// ── cards <-> register rows (2026-12-13: the hub read a card's status from its heading only, so cards whose question had a
// register row still showed "open" with an Open a room button; now the row decides) ──────────────────────────────────

/** Where a register row (its question and next columns) cites an agenda card: "<theme> agenda Q7", "gold-drivers Q1", "agendas/<theme>.md: Q1 … Q2". -> Map(rowId -> Set(cardKey)). */
export function cardCitations(rows, themes) {
  const out = new Map();
  for (const r of rows ?? []) {
    const t = `${r.question ?? ''} ${r.next ?? ''}`;
    for (const th of themes ?? []) {
      const re = new RegExp(`(?:^|[^a-z0-9-])${th.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.md)?(?=$|[^a-z0-9-])`, 'gi');
      for (const m of t.matchAll(re)) {
        const win = t.slice(Math.max(0, m.index - 60), m.index + th.length + 90);
        for (const q of win.matchAll(/\bQ(\d{1,2})\b/g)) { if (!out.has(r.id)) out.set(r.id, new Set()); out.get(r.id).add(`${th}#Q${q[1]}`); }
      }
    }
  }
  return out;
}

const ROW_STATUS = { CLAIMED: 'claimed', REGISTERED: 'claimed', DRAFT: 'claimed', RUNNING: 'running', 'RE-RUN': 'running', RESULTS: 'results', FORWARD: 'forward', BANKED: 'banked', EXPLORATORY: 'explored', DONE: 'explored', PARKED: 'parked', ABANDONED: 'parked' };
const RANK = { claimed: 1, explored: 2, running: 3, results: 4, forward: 5, banked: 6 };
/** Card statuses the hub treats as still open to a room. */
export const LIVE_CARD = new Set(['open', 'gated']);
const ledgerIds = r => String(r?.ledger ?? '').replace(/`/g, '').split(/[,\s]+/).map(x => x.trim()).filter(x => x && !/^[—–-]+$/.test(x));

/**
 * Register rows with the Evidence Book verdict of each finished row (BANKED, RESULTS, EXPLORATORY, ABANDONED, DONE, RE-RUN): by the row's
 * ledger ids, else an entry with the row's id, else an entry whose doc is the row's prereg. `verdict` is null for a row still in flight.
 */
export function withVerdicts(rows, evidence = null) {
  const evById = new Map((evidence ?? []).map(e => [e.id, e])), evByDoc = new Map();
  for (const e of evidence ?? []) for (const d of [e.doc, ...(e.also ?? [])]) { const k = String(d ?? '').split('#')[0].trim(); if (k && !evByDoc.has(k)) evByDoc.set(k, e); }
  return (rows ?? []).map(r => {
    if (!['BANKED', 'RESULTS', 'EXPLORATORY', 'ABANDONED', 'DONE', 'RE-RUN'].includes(r.status)) return { ...r, verdict: null };
    const hits = ledgerIds(r).map(id => evById.get(id)).filter(Boolean);
    if (!hits.length && evById.has(r.id)) hits.push(evById.get(r.id));
    const pre = String(r.prereg ?? '').replace(/`/g, '');
    if (!hits.length && pre && evByDoc.has(pre)) hits.push(evByDoc.get(pre));
    const vs = [...new Set(hits.map(e => String(e.verdict ?? '').toLowerCase()).filter(Boolean))];
    return { ...r, verdict: vs.length ? vs.join(', ') : null };
  });
}

/**
 * Join the Director's cards to the register rows that cite them (or that they name), and to the Evidence Book verdicts of banked rows.
 * A card with rows takes its status from the furthest row (claimed < explored < running < results < forward < banked; parked only when
 * every row is parked); a card with none keeps its heading status. Pure; returns new agenda objects.
 */
export function joinAgendas(agendas, rows, evidence = null) {
  if (!agendas) return agendas;
  const list = withVerdicts(rows ?? [], evidence), themes = agendas.map(a => a.theme), cites = cardCitations(list, themes), byId = new Map(list.map(r => [r.id, r]));
  const rowOf = r => ({ id: r.id, status: r.status, updated: r.updated ?? '', verdict: r.verdict ?? null, next: clean(r.next, 200), due: r.due ?? null });
  return agendas.map(a => ({ ...a, cards: a.cards.map(c => {
    const ids = new Set(c.register ?? []);
    for (const [rid, keys] of cites) if (keys.has(c.key)) ids.add(rid);
    const linked = [...ids].map(id => byId.get(id)).filter(Boolean).map(rowOf);
    if (!linked.length) return { ...c, rows: [], verdict: null, status: c.headingStatus ?? c.status };
    const live = linked.filter(r => ROW_STATUS[r.status] && ROW_STATUS[r.status] !== 'parked');
    const status = live.length ? live.map(r => ROW_STATUS[r.status]).sort((x, y) => (RANK[y] ?? 0) - (RANK[x] ?? 0))[0] : 'parked';
    const verdict = [...new Set(linked.map(r => r.verdict).filter(Boolean))].join(', ') || null;
    return { ...c, rows: linked, status, verdict };
  }) }));
}

// ── the research register (plans/RESEARCH_REGISTER.md) ─────────────────────────────────────────────────────────

/** Every status the register may carry (research-protocol references/register.md). FORWARD (2026-12-13): a frozen rule scored on data that arrives after it; not stale while it waits. */
export const REG_STATUS = new Set(['CLAIMED', 'REGISTERED', 'RUNNING', 'RESULTS', 'FORWARD', 'BANKED', 'EXPLORATORY', 'PARKED', 'ABANDONED', 'RE-RUN', 'DRAFT', 'DONE']);
/** Rows a person is working on now (shown under Test on the hub). */
export const REG_LIVE = ['CLAIMED', 'REGISTERED', 'RUNNING', 'RESULTS', 'RE-RUN', 'DRAFT'];
const MONTHS = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
const DUE_WORD = /\b(?:scored?|re-?scored?|judged?|read|evaluat\w*|one look|look|due|freeze|interim|on\/after|after)\b/i;
/**
 * The date a forward record is to be scored, read from the Next column ("score on/after 2027-06-02", "judge … or 2028-10-23",
 * "~Aug 2029"): the latest date that follows a scoring word within 70 characters, as YYYY-MM-DD (a month alone -> its first day). Null when none.
 */
export function dueDate(text) {
  const t = String(text ?? ''), found = [];
  const explicit = /\bdue:?\s*(\d{4}-\d{2}-\d{2})\b/i.exec(t); if (explicit) return explicit[1];   // "due 2027-06-02" in the Next column wins
  for (const m of t.matchAll(new RegExp(DUE_WORD.source, 'gi'))) {
    const win = t.slice(m.index, m.index + 70);
    for (const d of win.matchAll(/\b(\d{4})-(\d{2})(?:-(\d{2}))?\b/g)) found.push(`${d[1]}-${d[2]}-${d[3] ?? '01'}`);
    for (const d of win.matchAll(/~?\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})\b/gi)) found.push(`${d[2]}-${MONTHS[d[1].toLowerCase()]}-01`);
  }
  return found.length ? found.sort().at(-1) : null;
}
/** The register's table rows -> [{ id, question, status, branch, updated, prereg, results, ledger, next, due, section }]. Rows in the Done section carry section 'Done'. */
export function parseRegister(md) {
  const out = []; let section = 'Active';
  for (const line of String(md ?? '').split(/\r?\n/)) {
    const h = /^##\s+(.*)/.exec(line); if (h) { section = /^Done/i.test(h[1]) ? 'Done' : 'Active'; continue; }
    if (!/^\|/.test(line) || /^\|\s*-/.test(line) || /^\|\s*ID\s*\|/i.test(line)) continue;
    const c = cells(line); if (c.length < 5) continue;
    const status = (/^[A-Z-]+/.exec(clean(c[2], 30).toUpperCase()) ?? [''])[0];
    if (!REG_STATUS.has(status)) continue;
    const next = clean(c[c.length - 1], 300), full = c.length >= 9;
    out.push({ id: clean(c[0].replace(/`/g, ''), 80), question: clean(c[1], 300), status, branch: full ? clean(c[3].replace(/`/g, ''), 80) : '', updated: clean(c[4], 10),
      prereg: full ? clean(c[5].replace(/`/g, ''), 160) : '', results: full ? clean(c[6].replace(/`/g, ''), 160) : '', ledger: full ? clean(c[7], 200) : '',
      next, due: status === 'FORWARD' ? dueDate(c[c.length - 1]) : null, section });
  }
  return out;
}

// ── Research QA (scripts/research_qa.mjs writes analysis/output/<slug>/QA.json; the hub shows the outcome beside the row) ──

export const QA_FILE = slug => `analysis/output/${slug}/QA.json`;
/** A QA.json -> { codes: ['PASS' | 'UNDERPOWERED' | 'MISALIGNED' | 'MISSING_CONTROL' | 'WRONG_TEST' | 'NOT_REPLICATED' ...], at, blocksBanking }. Null when unreadable. */
// Which outcome blocks a bank when the QA.json predates the authority split (2026-12-13); a newer file carries `blocks` per outcome.
const QA_BLOCKS = { MISALIGNED: ['validated', 'null', 'underpowered', 'context'], UNDERPOWERED: ['validated', 'null'], WRONG_TEST: ['validated', 'null'] };
export function qaSummary(json) {
  const o = typeof json === 'string' ? (() => { try { return JSON.parse(json); } catch { return null; } })() : json;
  if (!o || typeof o !== 'object') return null;
  const rows = (Array.isArray(o.outcomes) ? o.outcomes : []).map(x => (typeof x === 'object' && x ? x : { code: String(x ?? '') }))
    .map(x => ({ code: String(x.code ?? '').toUpperCase(), blocks: Array.isArray(x.blocks) ? x.blocks : null, exempt: !!x.exemption }))
    .filter(x => x.code);
  const seen = new Map(); for (const r of rows) if (!seen.has(r.code) || seen.get(r.code).exempt) seen.set(r.code, r);
  const codes = [...seen.keys()], verdict = String(o.verdictWord ?? '').toLowerCase();
  // A heuristic outcome (asks) never blocks; an exempted one never blocks; a mechanical one blocks only the verdict words it names,
  // and blocks whatever the verdict when the word could not be read.
  const blocksBanking = [...seen.values()].some(r => { const b = r.blocks ?? QA_BLOCKS[r.code] ?? []; return b.length > 0 && (!verdict || b.includes(verdict)); });
  const asks = codes.filter(c => !seen.get(c).exempt && c !== 'PASS' && (seen.get(c).blocks ?? QA_BLOCKS[c] ?? []).length === 0);
  return { codes: codes.length ? codes : ['PASS'], at: String(o.at ?? '').slice(0, 10), verdict: verdict || null, blocksBanking, asks, exempt: codes.filter(c => seen.get(c).exempt) };
}

// ── the intake ledger (education/intake/INDEX.md) ───────────────────────────────────────────────────────────────

/** Ledger rows -> [{ processed, lane, source, title, url, note, ideas, lessons, routes }]. routes: the Routes column split on commas
 * (owner 2026-11-30, learn-intake routing.md), [] for older rows. */
export function parseIntakeIndex(md) {
  const out = [];
  for (const line of String(md ?? '').split(/\r?\n/)) {
    if (!/^\|/.test(line) || /^\|\s*-/.test(line) || /^\|\s*Processed\s*\|/i.test(line)) continue;
    const c = cells(line); if (c.length < 6 || !/\d{4}-\d{2}-\d{2}/.test(c[0])) continue;
    const link = s => (/\(([^)]+)\)/.exec(s)?.[1] ?? s.replace(/`/g, '')).trim();
    out.push({ processed: c[0].slice(0, 10), lane: clean(c[1], 20).toLowerCase(), source: clean(c[2], 80), title: clean(c[3].replace(/\[|\]\([^)]*\)/g, ''), 200),
      url: link(c[4] ?? ''), note: link(c[5] ?? ''), ideas: clean(c[6] ?? '', 200), lessons: clean(c[7] ?? '', 200),
      routes: clean(c[8] ?? '', 200).split(',').map(x => x.trim()).filter(x => x && !/^[—–-]+$/.test(x)).slice(0, 8) });
  }
  return out;
}

/** Method lessons: how many, and how many are waiting on the owner (PROPOSED). */
export function methodLessonCounts(md) {
  const rows = String(md ?? '').split(/\r?\n/).filter(l => /^\|\s*\d+\s*\|/.test(l));
  return { total: rows.length, proposed: rows.filter(l => /\bPROPOSED\b/.test(l)).length };
}

// ── the drop box queue (KV research_intake_queue_v1) ────────────────────────────────────────────────────────────

const URL_RE = /^https?:\/\/[^\s<>"']{4,2000}$/i;
const VIDEO_RE = /(youtube\.com|youtu\.be|instagram\.com|tiktok\.com|facebook\.com|fb\.watch|x\.com|twitter\.com|vimeo\.com)/i;
const PAPER_RE = /(ssrn\.com|arxiv\.org|doi\.org|\.pdf(\?|$))/i;
export const kindOfUrl = u => VIDEO_RE.test(u) ? 'video' : PAPER_RE.test(u) ? 'paper' : 'link';

/**
 * What the owner dropped -> { ok, item } or { ok:false, error }. One of url, text or image (an id already stored).
 * The item waits in the queue until a Claude session runs learn-intake on it (videos, links, images, text) or the
 * paper backlog takes it (PDF uploads go straight to the library's own upload route, not here).
 */
export function normaliseDrop(body, { now = new Date().toISOString(), id = null } = {}) {
  const b = body && typeof body === 'object' ? body : {};
  const lane = LANES[b.lane] ? b.lane : 'auto', note = clean(b.note, 600);
  const url = clean(b.url, 2000), text = String(b.text ?? '').trim().slice(0, 20000), image = b.image && typeof b.image === 'object' ? b.image : null;
  let item;
  if (url) { if (!URL_RE.test(url)) return { ok: false, error: 'that does not look like a web address (it must start with http)' }; item = { kind: kindOfUrl(url), url }; }
  else if (image) { if (!/^[a-z0-9-]{8,80}$/i.test(String(image.id ?? ''))) return { ok: false, error: 'bad picture id' }; item = { kind: 'image', image: { id: image.id, ext: clean(image.ext, 5), name: clean(image.name, 120), bytes: Number(image.bytes) || null } }; }
  else if (text.length >= 20) item = { kind: 'text', text };
  else return { ok: false, error: 'paste a link, drop a picture, or write at least a sentence' };
  return { ok: true, item: { id: id ?? `in-${Date.parse(now).toString(36)}-${Math.random().toString(36).slice(2, 7)}`, at: now, lane, note, status: 'queued', ...item } };
}

/** Add an item (a repeat of a queued or done URL is refused, so a video is not transcribed twice). Newest first. */
export function addDrop(queue, item) {
  const items = Array.isArray(queue?.items) ? queue.items : [];
  if (item.url) { const dup = items.find(x => x.url && x.url.replace(/\/+$/, '') === item.url.replace(/\/+$/, '')); if (dup) return { ok: false, error: `already in the queue (${dup.status}, ${String(dup.at).slice(0, 10)})`, queue: { v: 1, items } }; }
  return { ok: true, queue: { v: 1, items: [item, ...items].slice(0, MAX_QUEUE) } };
}

/** Mark an item done (or failed / dropped) with where the note went. */
export function markItem(queue, id, { status = 'done', note = '', path = '', at = new Date().toISOString() } = {}) {
  if (!['done', 'failed', 'dropped', 'queued'].includes(status)) return { ok: false, error: 'status must be done, failed, dropped or queued' };
  const items = Array.isArray(queue?.items) ? queue.items : [], i = items.findIndex(x => x.id === id);
  if (i < 0) return { ok: false, error: 'no such item' };
  const next = [...items]; next[i] = { ...items[i], status, doneAt: status === 'queued' ? null : at, result: { note: clean(note, 600), path: clean(path, 300) } };
  return { ok: true, queue: { v: 1, items: next } };
}

// ── related reading for a room (code, free) ─────────────────────────────────────────────────────────────────────

/** The Director's cards and the intake notes most related to a room's text: { cards: [...], intake: [...] }. */
export function relatedReading(query, { cards = [], intake = [] } = {}, { maxCards = 3, maxIntake = 3 } = {}) {
  const q = String(query ?? ''); if (!q.trim()) return { cards: [], intake: [] };
  const c = pickRelevant(cards.filter(x => LIVE_CARD.has(x.status)), q, x => `${x.title} ${x.text} ${x.agendaTitle ?? ''}`, { max: maxCards });
  const n = pickRelevant(intake, q, x => `${x.title} ${x.source} ${x.ideas} ${x.lessons}`, { max: maxIntake });
  return {
    cards: c.map(x => ({ key: x.key, title: x.title, agenda: x.agendaTitle ?? x.key.split('#')[0], score: x.score, text: clean(x.text, 500) })),
    intake: n.map(x => ({ title: x.title, source: x.source, lane: x.lane, note: x.note, ideas: x.ideas })),
  };
}

/** The related reading as prompt text, for the researchers and the Head. */
export function readingText(r) {
  const out = [];
  if (r?.cards?.length) out.push(`Open questions the research director has already set (agenda cards, ranked out of 15):\n${r.cards.map(c => `- [${c.key}] ${c.title} (${c.score ?? '?'}/15): ${c.text}`).join('\n')}`);
  if (r?.intake?.length) out.push(`Lessons the owner fed in (intake notes: videos, papers, posts):\n${r.intake.map(n => `- ${n.title} (${n.source}, ${n.lane})${n.ideas ? `: ideas ${n.ideas}` : ''}`).join('\n')}`);
  return out.join('\n\n');
}

// ── the theory desk on the hub (2026-12-13) ──────────────────────────────────────────────────────────────────────────
/** The latest theory desk record (KV desk_theory_latest, /api/desk-theory) cut to what the Ask step shows: proposals, never results. */
export function theoryForHub(rec) {
  if (!rec || !Array.isArray(rec.theories)) return null;
  return { week: rec.week ?? null, date: rec.date ?? null, headline: clean(rec.headline, 300), label: rec.label ?? 'proposals to pre-register, not results',
    theories: rec.theories.slice(0, 8).map((t, i) => ({ n: i + 1, title: clean(t.title, 160), variable: clean(t.variable, 500), condition: clean(t.condition, 400), horizons: clean(t.horizons, 200),
      benchmark: clean(t.benchmark, 300), placebo: clean(t.placebo, 300), data: clean(t.data, 400), power: clean(t.power, 300), source: clean(t.source, 300), whyNew: clean(t.whyNew, 400),
      priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium', near: Array.isArray(t.near) ? t.near.slice(0, 3).map(x => ({ kind: x.kind, id: x.id, status: x.status })) : [] })) };
}
// ── the map ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The six steps of the loop with their live counts and links. Every input is optional: a source that could not be
 * read is null and its tile says "could not read" (never a silent zero).
 */
export function hubMap({ rooms = null, roe = null, agendas = null, register = null, intake = null, queue = null, lessons = null, evidence = null, papers = null, backlog = null, concepts = null, theory = null, week = null, today = new Date().toISOString().slice(0, 10) } = {}) {
  const n = v => (v == null ? null : v);
  const cards = agendas ? agendas.flatMap(a => a.cards) : null;
  const openCards = cards ? cards.filter(c => LIVE_CARD.has(c.status)) : null;
  const answered = cards ? cards.filter(c => c.rows?.length) : null;
  const regLive = register ? register.filter(r => REG_LIVE.includes(r.status)) : null;
  const forward = register ? register.filter(r => r.status === 'FORWARD') : null;
  const due = forward ? forward.filter(r => r.due && r.due <= today) : null;
  const qd = queue?.items ?? null;
  // The confirmation stage: validated is not the end of a study (js/forwardRecord.js). Needs both lists, or it says nothing.
  const confirm = evidence && register ? confirmationSummary(evidence, register, { today }) : null;
  const evCounts = evidence ? evidence.reduce((o, e) => { const v = String(e.verdict ?? 'other').toLowerCase(); o[v] = (o[v] ?? 0) + 1; return o; }, {}) : null;
  const latest = evidence ? [...evidence].filter(e => e.date).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6).map(e => ({ id: e.id, verdict: e.verdict, date: e.date, claim: clean(e.claim, 180) })) : null;
  return [
    { id: 'in', n: 1, title: 'In', sub: 'what comes in', tiles: [
      { label: 'Waiting for the intake skill', value: qd ? qd.filter(x => x.status === 'queued').length : null, href: '#in', hint: 'videos, links, pictures and text you dropped' },
      { label: 'Papers waiting to be read', value: n(backlog?.pending ?? null), href: 'desk-office.html#research/ideas', hint: 'the library backlog (Literature desk)' },
      { label: 'Items learned so far', value: intake ? intake.length : null, href: '#shelf', hint: 'the intake ledger, all lanes' },
    ] },
    { id: 'ask', n: 2, title: 'Ask', sub: 'the questions', tiles: [
      { label: "Director's open questions", value: openCards ? openCards.length : null, href: '#ask', hint: agendas ? `${agendas.length} agendas · ${answered.length} cards have a register row` : '' },
      { label: 'Theory desk proposals', value: theory ? theory.theories.length : null, href: '#theory', hint: theory ? `${theory.week ?? theory.date ?? ''} · ${theory.theories.filter(t => !t.near.length).length} not near a banked study · proposals, not results` : 'Saturday 09:00: the theory desk reads the Evidence Book, the register and the desk\'s repeated lessons' },
      { label: 'Scanner questions', value: n(roe?.questions ?? null), href: 'roe.html', hint: roe?.status ?? '' },
      { label: 'New idea', value: null, link: true, href: '#new', hint: 'your words become a brief, then a room' },
    ] },
    { id: 'talk', n: 3, title: 'Talk', sub: 'the rooms', tiles: [
      { label: 'Rooms waiting on you', value: rooms ? rooms.filter(r => r.waiting?.on === 'you').length : null, href: '#rooms', hint: 'reply, ask the Head, or park', warn: true },
      { label: 'Rooms working', value: rooms ? rooms.filter(r => r.waiting?.on === 'team').length : null, href: '#rooms', hint: 'the team is answering' },
      { label: 'Open rooms', value: rooms ? rooms.filter(r => r.status === 'open').length : null, href: '#rooms', hint: rooms ? `${rooms.length} in all` : '' },
    ] },
    { id: 'test', n: 4, title: 'Test', sub: 'pre-registered, then run', tiles: [
      { label: 'Studies claimed or running', value: regLive ? regLive.length : null, href: '#test', hint: 'the research register' },
      { label: 'Forward records', value: forward ? forward.length : null, href: '#test', hint: due ? (due.length ? `${due.length} due to score` : 'none due yet') : 'frozen rules waiting for data', warn: !!due?.length },
      { label: 'Quick test', value: null, link: true, href: 'desk-office.html#research/ideas', hint: 'a fast check on the data catalogue' },
      { label: 'Build & validate', value: null, link: true, href: 'desk-office.html#research/build', hint: 'the architect, validation desk, system catalogue' },
    ] },
    { id: 'known', n: 5, title: 'Known', sub: 'the verdicts', tiles: [
      { label: 'Evidence Book entries', value: evidence ? evidence.length : null, href: 'evidence.html', hint: evCounts ? Object.entries(evCounts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${v} ${k}`).join(' · ') : '' },
      { label: 'Validated, re-tested forward', value: confirm ? confirm.confirmed : null, href: '#test',
        hint: confirm ? confirm.text : 'a validated result passed on the sample it was scored on; the forward record is the second test, on data it never saw',
        warn: !!(confirm && (confirm.due || confirm.gaps)) },
      { label: 'Banked in the last 7 days', value: week ? week.n : null, href: 'evidence.html', hint: week ? (week.n ? ['validated', 'null', 'underpowered', 'context'].filter(v => week.counts[v]).map(v => `${week.counts[v]} ${v}`).join(' · ') : 'no study banked this week') : '' },
      { label: 'Research Log', value: null, link: true, href: 'research-log.html', hint: 'what each study found, in plain words' },
      { label: 'Banked studies', value: register ? register.filter(r => r.status === 'BANKED').length : null, href: '#test', hint: 'closed rows in the register' },
    ], latest },
    { id: 'shelf', n: 6, title: 'Shelf', sub: 'what everyone reads', tiles: [
      { label: 'Papers in the library', value: n(papers?.count ?? null), href: 'library.html', hint: papers ? `${papers.read ?? 0} with desk notes · password` : 'password', lock: true },
      { label: 'Paper cross-analysis', value: null, link: true, href: 'paper-synthesis.html', hint: 'every paper vs every other: system blueprints, agreements, contradictions' },
      { label: 'Concept cards', value: n(concepts ?? null), href: 'roe.html#concepts', hint: 'ideas from the papers and courses' },
      { label: 'Method lessons', value: lessons ? lessons.total : null, href: '#shelf', hint: lessons?.proposed ? `${lessons.proposed} proposed edits wait on you` : 'how the teachers run research', warn: !!lessons?.proposed },
    ] },
  ];
}
