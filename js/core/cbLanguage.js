// js/core/cbLanguage.js: CORE BRAIN, layer 1 (one store per dataset). Dataset: CENTRAL-BANK LANGUAGE (what each bank says, per currency).
//
// WHY THIS FILE EXISTS (owner, 2026-12-03: "build it"). Everything the eight banks publish is already fetched and read once by the model onto one
// hawkish-dovish scale (-1 dovish .. +1 hawkish) and stored in KV as `<bank>_analysis_<kind>_<meetingDate>` (Beige Book: `beigebook_analysis_<date>`),
// and officials' speeches are scored into KV cb_speech_log_v1. But every reader reached into those raw keys itself, each with its own rule:
//   A  /api/macro-scorecard cbSentiment   the newest past meeting's statement only (server.js _loadCbSentiment); feeds the bias engines' "stance" (FROZEN)
//   B  /api/cb-board                      the statement board: last 10 meetings, change against the previous scored statement (js/terminal/cbBoardCore.js)
//   C  /api/speech-drift                  speakers against the last statement (server.js _cbspStatements + js/cbSpeeches.js speakerDrift)
//   D  /api/<bank>/latest, /history       per-bank pages
// and NOTHING read the follow-up documents (minutes, accounts, opinions, deliberations, transcripts, reports) as a set.
//
// WHAT THE CORE ADDS (no new maths: every score is the stored model read, unchanged):
//   1. One shape per bank: the statement, the change since the previous scored statement, every scored document of the last meetings, the follow-ups'
//      tone against their statement, the newest word from the bank, speaker drift, the next meeting.
//   2. POINT IN TIME. A stored read is keyed by the MEETING date and stamped with when it was SCORED (generatedAt), which for back-filled reads is weeks
//      after publication (2026-12-03: the 2026-10-28 FOMC statement was scored 2026-11-17). Neither says when the market saw the document. Each document
//      here carries publishedAt (the bank's own release time from its calendar module; for documents released inside a window, the URL date when it
//      carries one, else the latest it can have been: min(window end, scoredAt)), publishedBasis, scoredAt and backfilled (scored > 2 days after
//      publication). knownAt(doc) = when THIS SYSTEM could have used it = max(publishedAt, scoredAt): the field to use when replaying a past call.
//   3. Coverage said plainly: a bank whose newest meeting has no scored statement is 'no_read' (the RBNZ statement pages are behind a firewall: never read).
// The statement rule is A's exactly (newest past meeting, no fall back to an older one), so scorecardStance() gives A's numbers; A stays the scorecard's
// reader until the owner says otherwise, because it feeds the frozen bias engines.
// The answer is the standard core envelope (js/core/registry.js ENVELOPE). Pure: no fetch, no clock (now is passed in). Tested in js/core/cbLanguage.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

/** The quant check on every scored document and every bank (js/core/quality.js). A failed document is withheld (out of docs, follow-ups and the
 *  timeline; a failed statement turns the bank to status 'withheld', which readers treat like no read). */
export const QUALITY = [
  { id: 'score', what: 'the score is inside -1..+1', fail: 'outside it (a parse fault)' },
  { id: 'order', what: 'a document is published before it is scored', fail: 'scored more than an hour before its publication time (the meeting date or the calendar is wrong)' },
  { id: 'future', what: 'the publication time is not after now', fail: 'dated in the future' },
  { id: 'dup', what: 'one document per kind and meeting', fail: 'the same document twice' },
  { id: 'published-basis', what: 'the publication time is known (calendar, URL day or the publication window)', warn: 'only the scoring time is known' },
  { id: 'schedule', what: 'the newest meeting\'s statement has been read (RBNZ excepted: its pages answer 403)', warn: 'unread three days after the meeting' },
  { id: 'speakers', what: 'the officials\' average is inside -1..+1', fail: 'outside it' },
];
import { FOMC_MEETINGS, releasesForMeeting as fomcRel } from '../fomcCalendar.js';
import { ECB_MEETINGS, releasesForMeeting as ecbRel, accountsWindow } from '../ecbCalendar.js';
import { BOE_MEETINGS, releasesForMeeting as boeRel } from '../boeCalendar.js';
import { BOJ_MEETINGS, releasesForMeeting as bojRel, opinionsWindow, minutesWindow as bojMinutesWindow } from '../bojCalendar.js';
import { RBA_MEETINGS, releasesForMeeting as rbaRel, minutesWindow as rbaMinutesWindow } from '../rbaCalendar.js';
import { BOC_MEETINGS, releasesForMeeting as bocRel, deliberationsWindow } from '../bocCalendar.js';
import { SNB_MEETINGS, releasesForMeeting as snbRel } from '../snbCalendar.js';
import { RBNZ_MEETINGS, releasesForMeeting as rbnzRel } from '../rbnzCalendar.js';
import { BEIGE_BOOK_RELEASES, releasesForMeeting as beigeRel } from '../beigeBookCalendar.js';
import { stanceOf, pastDates, nextMeeting, phrasesOf } from '../terminal/cbBoardCore.js';
import { speakerDrift } from '../cbSpeeches.js';

export const DATASET = 'cb-language', VERSION = 'core-cbl-1';
export const STATEMENT_HISTORY = 10;   // meetings read back for the statement and its change (the statement board's CB_HISTORY)
export const DOC_MEETINGS = 4;         // meetings read back for the follow-up documents (minutes run up to ~70 days behind their meeting)
export const BACKFILL_DAYS = 2;        // scored more than this after publication = back-filled (the live pollers score within hours)
export const STALE_DAYS = 3;           // the newest meeting is this many days old and its statement is still unread = stale
const DAY = 864e5;

/** The eight banks: id = the KV stem, stmt = the kind that is the bank's headline statement, kinds = every kind its engine stores. */
const win = fn => d => fn(d);
export const BANKS = [
  { id: 'fomc', ccy: 'USD', bank: 'Fed', stmt: 'statement', kinds: ['statement', 'transcript', 'minutes', 'sep'], meetings: FOMC_MEETINGS, rel: fomcRel, windows: {} },
  { id: 'ecb', ccy: 'EUR', bank: 'ECB', stmt: 'statement', kinds: ['statement', 'projections', 'accounts'], meetings: ECB_MEETINGS, rel: ecbRel, windows: { accounts: win(accountsWindow) } },
  { id: 'boe', ccy: 'GBP', bank: 'BoE', stmt: 'summary', kinds: ['summary', 'report', 'transcript'], meetings: BOE_MEETINGS, rel: boeRel, windows: {} },
  { id: 'boj', ccy: 'JPY', bank: 'BoJ', stmt: 'statement', kinds: ['statement', 'outlook', 'opinions', 'minutes'], meetings: BOJ_MEETINGS, rel: bojRel, windows: { opinions: win(opinionsWindow), minutes: win(bojMinutesWindow) } },
  { id: 'rba', ccy: 'AUD', bank: 'RBA', stmt: 'statement', kinds: ['statement', 'smp', 'minutes'], meetings: RBA_MEETINGS, rel: rbaRel, windows: { minutes: win(rbaMinutesWindow) } },
  { id: 'rbnz', ccy: 'NZD', bank: 'RBNZ', stmt: 'statement', kinds: ['statement'], meetings: RBNZ_MEETINGS, rel: rbnzRel, windows: {} },
  { id: 'boc', ccy: 'CAD', bank: 'BoC', stmt: 'statement', kinds: ['statement', 'mpr', 'deliberations'], meetings: BOC_MEETINGS, rel: bocRel, windows: { deliberations: win(deliberationsWindow) } },
  { id: 'snb', ccy: 'CHF', bank: 'SNB', stmt: 'statement', kinds: ['statement', 'remarks', 'summary'], meetings: SNB_MEETINGS, rel: snbRel, windows: {} },
];
export const BEIGE = { id: 'beige', ccy: 'USD', bank: 'Beige Book', prefix: 'beigebook_analysis_', meetings: BEIGE_BOOK_RELEASES, rel: beigeRel };

/** The KV key of one stored read. */
// THE ONE DOOR TO THE CENTRAL-BANK READS (2026-12-05): every server read of a stored model read of a bank document (<bank>_analysis_<kind>_<date>,
// beigebook_analysis_<date>) comes through readDoc, the same store this dataset is built from. It returns kv.get's own answer (the raw text, or
// null) untouched, so each page keeps its own parse and its numbers cannot change. Writes stay with the pollers that score the documents.
export const DOC_KEY = /^(fomc|ecb|boe|boj|rba|rbnz|boc|snb|[a-z]{2,6})_analysis_[a-z_]+_\d{4}-\d{2}-\d{2}$|^beigebook_analysis_\d{4}-\d{2}-\d{2}$/;
export const docReads = { total: 0, offPattern: 0 };   // how many reads came through the door; offPattern = a key outside DOC_KEY (passed through as before)
export function readDoc(kv, key) {
  docReads.total++; if (!DOC_KEY.test(String(key))) docReads.offPattern++;
  return kv.get(key);   // never throws on its own: a bad key reads as kv.get always read it (null)
}
export const keyOf = (id, kind, meetingDate) => (id === 'beige' ? `beigebook_analysis_${meetingDate}` : `${id}_analysis_${kind}_${meetingDate}`);

/** Which (kind, meetingDate) keys the server must load for one bank at `now`: statements for the last STATEMENT_HISTORY meetings, every kind for the last DOC_MEETINGS. */
export function keysFor(b, now) {
  const dates = pastDates(b.meetings, now, STATEMENT_HISTORY), recent = new Set(dates.slice(-DOC_MEETINGS));
  const out = [];
  for (const d of dates) for (const k of (recent.has(d) ? b.kinds : [b.stmt])) out.push({ kind: k, meetingDate: d, key: keyOf(b.id, k, d) });
  return out;
}

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const r2 = v => (fin(v) ? Math.round(+v * 100) / 100 : null);
const iso = t => (Number.isFinite(t) ? new Date(t).toISOString() : null);
const clip = (s, n) => (typeof s === 'string' ? (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s) : null);

/** A stored payload cut to what the core keeps (the big diff arrays and quotes stay in KV; the diff's top wording changes are kept as `phrases`, the
 *  statement board's own phrasesOf). null when it carries no score. Idempotent: a compacted read compacts to itself. */
export function compact(p) {
  const a = p?.analysis;
  if (!a || !fin(a.hawkishScore)) return null;
  return { kind: p.kind ?? null, meetingDate: p.meetingDate ?? null, sourceUrl: p.sourceUrl ?? null, generatedAt: p.generatedAt ?? null, vote: p.vote ?? a.vote ?? null,
    phrases: Array.isArray(p.phrases) ? p.phrases : phrasesOf(p.diffSegments),
    analysis: { hawkishScore: +a.hawkishScore, regime: a.regime ?? null, confidence: a.confidence ?? null, headline: clip(a.headline, 240), whatChanged: clip(a.whatChanged, 280),
      voteNote: clip(a.voteNote, 220), dimensions: a.dimensions ?? null } };
}

/** The window a released-in-a-window document fell in, from its URL when the URL carries the day (ECB accounts: ...mgYYMMDD...). */
function urlDay(kind, url) {
  const m = String(url ?? '').match(/mg(\d{2})(\d{2})(\d{2})/);
  return kind === 'accounts' && m ? Date.UTC(2000 + +m[1], +m[2] - 1, +m[3], 12, 30) : NaN;   // ECB accounts: 13:30 CET
}

/**
 * When the market could first read one document. { at (ms), basis }:
 *   'calendar'  the bank calendar's release time for that kind (statements, transcripts, SEP, reports, FOMC minutes, SNB summary, Beige Book)
 *   'url'       the day in the document's own URL (ECB accounts)
 *   'window'    released some day inside the calendar's window: the LATEST it can have been, min(window end, scored) (it cannot be scored before it exists)
 *   'scored'    no calendar rule for the kind: the scoring time
 */
export function publishedOf(b, kind, meetingDate, meeting = null) {
  const m = meeting ?? (b.meetings ?? []).find(x => x?.date === meetingDate) ?? { date: meetingDate };
  const rel = (b.rel?.(m) ?? []).find(r => r.kind === kind);
  if (rel && Number.isFinite(rel.expectedAt)) return { at: rel.expectedAt, basis: 'calendar' };
  return null;
}
export function publishedAtFor(b, kind, meetingDate, scoredAtMs, url) {
  const cal = publishedOf(b, kind, meetingDate);
  if (cal) return cal;
  const u = urlDay(kind, url);
  if (Number.isFinite(u)) return { at: u, basis: 'url' };
  const w = b.windows?.[kind]?.(meetingDate);
  if (w?.to) { const end = Date.parse(`${w.to}T23:59:59Z`); return { at: Number.isFinite(scoredAtMs) ? Math.min(end, scoredAtMs) : end, basis: 'window' }; }
  return { at: Number.isFinite(scoredAtMs) ? scoredAtMs : NaN, basis: 'scored' };
}

/** When this system could first have used a document: the later of its publication and its scoring. Use this, not publishedAt, to replay a past call. */
export const knownAt = doc => {
  const p = Date.parse(doc?.publishedAt ?? ''), s = Date.parse(doc?.scoredAt ?? '');
  return iso(Math.max(Number.isFinite(p) ? p : -Infinity, Number.isFinite(s) ? s : -Infinity));
};

/** One document row from a compacted read. */
export function docOf(b, kind, meetingDate, c) {
  const scoredMs = Date.parse(c.generatedAt ?? '');
  const pub = publishedAtFor(b, kind, meetingDate, scoredMs, c.sourceUrl);
  const back = Number.isFinite(pub.at) && Number.isFinite(scoredMs) ? (scoredMs - pub.at) / DAY > BACKFILL_DAYS : null;
  return { kind, meetingDate, score: r2(c.analysis.hawkishScore), stance: stanceOf(c.analysis.hawkishScore), aiRegime: c.analysis.regime, confidence: c.analysis.confidence,
    headline: c.analysis.headline, whatChanged: c.analysis.whatChanged, dims: c.analysis.dimensions, vote: c.vote,
    publishedAt: iso(pub.at), publishedBasis: pub.basis, scoredAt: iso(scoredMs), backfilled: back, url: c.sourceUrl };
}

/** speakerDrift's row for one bank -> the core's speakers block. */
const speakersOf = drift => (drift ? { speeches: drift.speeches, speechAvg: drift.speechAvg, drift: drift.drift, label: drift.label, big: drift.big, against: drift.statement?.date ?? null, latest: drift.latest ?? [] } : null);

/** One bank. reads = { 'meetingDate': { kind: compacted | null } }. speakers is filled by coreStore once every statement is known. */
export function bankOf(b, reads, now) {
  const dates = pastDates(b.meetings, now, STATEMENT_HISTORY), newest = dates.at(-1) ?? null;
  const docs = [];
  for (const d of dates) for (const [k, c] of Object.entries(reads?.[d] ?? {})) if (c) docs.push(docOf(b, k, d, c));
  const stmts = docs.filter(x => x.kind === b.stmt).sort((x, y) => x.meetingDate.localeCompare(y.meetingDate));
  const last = stmts.at(-1) ?? null, prior = stmts.length > 1 ? stmts.at(-2) : null;
  const current = !!last && last.meetingDate === newest;
  const recent = new Set(dates.slice(-DOC_MEETINGS));
  const shown = docs.filter(x => recent.has(x.meetingDate)).sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
  const followUps = last ? shown.filter(x => x.meetingDate === last.meetingDate && x.kind !== b.stmt)
    .map(x => ({ kind: x.kind, score: x.score, vsStatement: r2(x.score - last.score), publishedAt: x.publishedAt, publishedBasis: x.publishedBasis })) : [];
  const ageDays = newest ? Math.floor((now - Date.parse(newest)) / DAY) : null;
  return {
    id: b.id, ccy: b.ccy, bank: b.bank, statementKind: b.stmt,
    status: current ? 'read' : (stmts.length ? 'no_read' : 'none'),
    meeting: newest, meetingAgeDays: ageDays,
    statement: last, prior: prior ? { meetingDate: prior.meetingDate, score: prior.score } : null,
    change: last && prior ? { delta: r2(last.score - prior.score), from: prior.meetingDate } : null,
    latest: shown[0] ?? null,
    followUps,
    docs: shown,
    timeline: stmts.map(x => ({ meetingDate: x.meetingDate, score: x.score })),
    coverage: { statements: stmts.length, of: dates.length, docs: shown.length },
    speakers: null,
    next: nextMeeting(b.meetings, now),
  };
}

/** The statements the speech drift compares against, from the core: { CCY: { score, meetingDate, regime, headline } } for banks with a CURRENT read (A's rule). */
export function statementsOf(banks) {
  const out = {};
  for (const x of Object.values(banks ?? {})) if (x?.status === 'read' && x.statement) out[x.ccy] = { score: x.statement.score, meetingDate: x.statement.meetingDate, regime: x.statement.aiRegime, headline: x.statement.headline };
  return out;
}

/** The scorecard's cbSentiment shape from the core ({ CCY: { score, meetingDate, regime, aiRegime } }): A's rule exactly. Not wired (A feeds the frozen bias engines). */
export function scorecardStance(core) {
  const out = {};
  for (const x of Object.values(core?.data?.banks ?? {})) if (x?.status === 'read' && x.statement) out[x.ccy] = { score: x.statement.score, meetingDate: x.statement.meetingDate, regime: stanceOf(x.statement.score), aiRegime: x.statement.aiRegime };
  return out;
}

/**
 * The core store. reads = { bankId: { meetingDate: { kind: compacted payload | null } } }, beige = { date: compacted | null }, speechLog = cb_speech_log_v1 .log.
 * Raw payloads are accepted too (compacted here).
 */
export function coreStore({ reads = {}, beige = {}, speechLog = null } = {}, now = Date.now()) {
  // compact() keeps a compacted read as it is, so raw payloads and compacted ones are both accepted
  const C = o => Object.fromEntries(Object.entries(o ?? {}).map(([d, ks]) => [d, Object.fromEntries(Object.entries(ks ?? {}).map(([k, p]) => [k, compact(p)]))]));
  const banks = {};
  for (const b of BANKS) banks[b.id] = bankOf(b, C(reads[b.id]), now);
  // the quant check (before the drift, so a withheld statement is never its baseline): every document and bank; failed documents are withheld
  const qItems = {};
  for (const b of BANKS) qualityBank(banks[b.id], now, qItems, b.id !== 'rbnz');
  // speaker drift: the same function as /api/speech-drift, against the CORE's statements
  const drift = Array.isArray(speechLog) ? speakerDrift(speechLog, statementsOf(banks), now) : null;
  if (drift) for (const b of BANKS) {
    banks[b.id].speakers = speakersOf(drift.banks?.[b.bank]);
    const avg = banks[b.id].speakers?.speechAvg, it = qItems[b.id];
    if (Number.isFinite(avg) && it) { const r = Q.inRange('speakers', avg, { hard: [-1, 1] }); qItems[b.id] = Q.extend(it, [r]); if (r.status === 'fail') banks[b.id].speakers = { ...banks[b.id].speakers, speechAvg: null, drift: null, withheld: r.why }; }
  }
  const beigeReads = Object.fromEntries(Object.entries(beige ?? {}).map(([d, p]) => [d, { beigebook: compact(p) }]));
  const bb = bankOf({ ...BEIGE, stmt: 'beigebook', kinds: ['beigebook'], windows: {} }, beigeReads, now);

  qualityBank(bb, now, qItems, false);
  const all = [...Object.values(banks), bb].flatMap(x => x.docs);
  const pubs = all.map(x => Date.parse(x.publishedAt ?? '')).filter(Number.isFinite);
  const late = Object.values(banks).filter(x => x.status !== 'read' && x.id !== 'rbnz' && x.meetingAgeDays != null && x.meetingAgeDays >= STALE_DAYS);
  const sources = [...BANKS.map(b => ({ id: `${b.id}_analysis`, label: `${b.bank} documents (model read, KV ${b.id}_analysis_<kind>_<meeting>)`, asOf: banks[b.id].latest?.publishedAt ?? null,
    ageH: banks[b.id].latest?.publishedAt ? Math.round((now - Date.parse(banks[b.id].latest.publishedAt)) / 36e5) : null })),
  { id: 'beigebook_analysis', label: 'Fed Beige Book (model read)', asOf: bb.latest?.publishedAt ?? null, ageH: null },
  { id: 'cb_speech_log_v1', label: 'Officials\' speeches (model read, 7 banks)', asOf: null, ageH: null }];
  const notes = ['Scores are the stored model reads, unchanged: -1 dovish .. +1 hawkish, stance word from the one 0.5 threshold (js/terminal/cbBoardCore.js stanceOf).',
    'publishedAt = when the market could read the document; scoredAt = when it was read here; knownAt() = the later of the two (use it to replay a past call).',
    'Descriptive: the statement tone is priced within 30 minutes and does not predict the next-day dollar (Evidence Book cb-tone-direction, NULL).',
    'RBNZ: the statement pages answer 403 (firewall); no statement has been read.'];
  if (!drift) notes.push('speech log not loaded: no speaker drift');
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.values(banks).some(x => x.status === 'read'), version: VERSION, builtAt: iso(now), asOf: pubs.length ? iso(Math.max(...pubs.filter(t => t <= now))) : null,
    stale: late.length > 0, staleWhy: late.length ? `newest meeting unread: ${late.map(x => `${x.bank} ${x.meeting}`).join(', ')}` : null,
    sources, data: { banks, beige: bb, byCcy: Object.fromEntries(BANKS.map(b => [b.ccy, b.id])), params: { statementHistory: STATEMENT_HISTORY, docMeetings: DOC_MEETINGS, backfillDays: BACKFILL_DAYS }, driftParams: drift?.params ?? null }, notes });
}

/** One document's checks (rules: QUALITY). */
export function docQuality(d, repeated, now) {
  const pub = Date.parse(d.publishedAt ?? ''), sc = Date.parse(d.scoredAt ?? '');
  return Q.item([
    Q.inRange('score', d.score, { hard: [-1, 1] }),
    Number.isFinite(pub) && Number.isFinite(sc) ? Q.rule('order', pub <= sc + 3600e3, 'fail', `scored ${d.scoredAt}, before its publication time ${d.publishedAt} (${d.publishedBasis})`) : null,
    Q.notFuture('future', d.publishedAt, now),
    Q.rule('dup', !repeated, 'fail', 'the same document is held twice'),
    Q.rule('published-basis', d.publishedBasis !== 'scored', 'warn', 'publication time unknown: the scoring time stands in'),
  ]);
}
/** A bank's checks; withholds failed documents in place. bank = bankOf(...); qItems collects { 'fomc statement 2026-10-28': item, fomc: item }. */
export function qualityBank(bank, now, qItems, scheduled = true) {
  if (!bank) return;
  const all = [...(bank.docs ?? []), ...(bank.statement && !(bank.docs ?? []).includes(bank.statement) ? [bank.statement] : [])];
  const count = new Map(); for (const d of bank.docs ?? []) { const k = `${d.kind}|${d.meetingDate}`; count.set(k, (count.get(k) ?? 0) + 1); }
  const failed = new Set();
  for (const d of all) {
    const it = docQuality(d, (count.get(`${d.kind}|${d.meetingDate}`) ?? 0) > 1, now);
    qItems[`${bank.id} ${d.kind} ${d.meetingDate}`] = it;
    if (it.status === 'fail') failed.add(`${d.kind}|${d.meetingDate}`);
  }
  qItems[bank.id] = Q.item([
    scheduled && bank.status !== 'read' && bank.meetingAgeDays != null ? Q.rule('schedule', bank.meetingAgeDays < STALE_DAYS, 'warn', `the ${bank.meeting} meeting has no statement read (${bank.meetingAgeDays} days)`) : null,
  ]);
  if (!failed.size) return;
  const ok = d => !failed.has(`${d.kind}|${d.meetingDate}`);
  bank.docs = bank.docs.filter(ok); bank.latest = bank.docs[0] ?? null;
  bank.followUps = (bank.followUps ?? []).filter(f => !failed.has(`${f.kind}|${bank.statement?.meetingDate}`));
  bank.timeline = (bank.timeline ?? []).filter(t => !failed.has(`${bank.statementKind}|${t.meetingDate}`));
  if (bank.statement && !ok(bank.statement)) { bank.withheld = `statement ${bank.statement.meetingDate} failed its checks`; bank.statement = null; bank.change = null; bank.followUps = []; bank.status = 'withheld'; }
}

// ── compare ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const TOL_SCORE = 0.005;   // the stored read is the same number or it is not
/** The old ways and who reads them (kept by hand; checked against the code on 2026-12-03). */
export const WAYS = {
  scorecard: { label: 'Macro scorecard cbSentiment: newest past meeting statement only (server.js _loadCbSentiment)', file: 'server.js',
    readers: ['Macro scorecard cbSentiment dimension (layer 2)', 'Bias engine V1 and V2 "stance" (server.js inputs.stance from the scorecard): FROZEN forward records, not switched'] },
  'cb-board': { label: 'Statement board, last 10 meetings + change (/api/cb-board, js/terminal/cbBoardCore.js over KV)', file: 'js/terminal/cbBoardCore.js',
    readers: [] },   // switched 2026-12-03: the board's reads come through the core loader (all eight tiles identical); its shaping (tone timeline, themes, RBNZ headline) stays the view's
  'speech-drift': { label: 'Speaker drift against the last statement (/api/speech-drift; server.js _cbspStatements)', file: 'js/cbSpeeches.js', readers: [] },
  history: { label: 'Per-bank statement history (/api/<bank>/history)', file: 'server.js', readers: ['the per-bank sentiment pages'] },
};
export const CORE_READERS = ['Speech drift statements (server.js _cbspStatements -> statementsOf(core)): /api/speech-drift, the Macro speakers card, Helix week',
  'Statement board reads (server.js _cbBoardBuild -> _coreCblGet, the core compacted reads): /api/cb-board, its Desk terminal board and bank summary, Desk Pack, desk snapshot, currency card, map stance'];

function check(ccy, measure, way, core, other, { tol = TOL_SCORE, note = null } = {}) {
  const c = fin(core) ? +core : null, o = fin(other) ? +other : null;
  if (c == null && o == null) return null;
  const diff = c != null && o != null ? r2(o - c) : null;
  const verdict = diff == null ? (c != null ? 'old-missing' : 'core-missing') : Math.abs(diff) <= tol + 1e-9 ? 'agree' : 'differ';
  return { ccy, measure, way, core: r2(c), other: r2(o), diff, verdict, note };
}
const same = (ccy, measure, way, a, b, note = null) => (a == null && b == null ? null : { ccy, measure, way, core: a ?? null, other: b ?? null, diff: null, verdict: a == null ? 'core-missing' : b == null ? 'old-missing' : a === b ? 'agree' : 'differ', note });

/** core = coreStore(); scorecard = _loadCbSentiment() ({ CCY: { score, meetingDate } }); board = /api/cb-board; drift = /api/speech-drift; history = { bankId: /api/<bank>/history }. */
export function compare({ core, scorecard = null, board = null, drift = null, history = null, now = Date.now() } = {}) {
  const rows = [], push = r => { if (r) rows.push(r); };
  const banks = core?.data?.banks ?? {};
  for (const b of BANKS) {
    const k = banks[b.id]; if (!k) continue;
    const st = k.status === 'read' ? k.statement : null;
    if (scorecard) { const s = scorecard[b.ccy];
      push(check(b.ccy, 'statement score', 'scorecard', st?.score, s?.score)); push(same(b.ccy, 'statement meeting', 'scorecard', st?.meetingDate ?? null, s?.meetingDate ?? null)); }
    const t = board?.banks?.find(x => x.id === b.id);
    if (t) {
      push(check(b.ccy, 'latest scored statement', 'cb-board', k.statement?.score, t.read?.score, { note: t.status !== 'read' ? `board status ${t.status}` : null }));
      push(check(b.ccy, 'change vs previous statement', 'cb-board', k.change?.delta, t.change?.delta));
      push(same(b.ccy, 'status', 'cb-board', k.status === 'none' ? 'no_read' : k.status, t.status === 'headline_only' ? 'no_read' : t.status, t.status === 'headline_only' ? 'board shows the RBNZ news headline' : null));
    }
    const d = drift?.banks?.[b.bank];
    if (d) { push(check(b.ccy, 'statement the drift compares with', 'speech-drift', st?.score, d.statement?.score)); push(check(b.ccy, 'speaker drift', 'speech-drift', k.speakers?.drift, d.drift, { tol: 0.01 })); }
    const h = history?.[b.id]?.history?.filter(x => fin(x.hawkishScore)).at(-1);
    if (h) push(check(b.ccy, 'newest statement in history', 'history', k.statement?.score, h.hawkishScore, { note: h.meetingDate !== k.statement?.meetingDate ? `history ${h.meetingDate} vs core ${k.statement?.meetingDate}` : null }));
  }
  const bt = board?.banks?.find(x => x.id === 'beige'), cb = core?.data?.beige;
  if (bt) push(check('USD', 'Beige Book latest scored', 'cb-board', cb?.statement?.score, bt.read?.score));
  // the point-in-time findings: how many documents were scored long after publication
  const docs = [...Object.values(banks), cb].filter(Boolean).flatMap(x => x.docs ?? []);
  const context = { documents: docs.length, backfilled: docs.filter(x => x.backfilled).length, byBasis: docs.reduce((m, x) => ((m[x.publishedBasis] = (m[x.publishedBasis] ?? 0) + 1), m), {}),
    note: 'backfilled = scored more than 2 days after publication: a replay must use knownAt(), not the meeting date' };
  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); if (r.verdict === 'agree') w.agree++; else if (r.verdict === 'differ') w.differ++; else w.missing++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: iso(now), tol: { score: TOL_SCORE }, rows, byWay, ways: WAYS, coreReaders: CORE_READERS, context,
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
