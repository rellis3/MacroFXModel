// js/core/oracleRecords.js: THE ORACLE LEDGER'S SECOND HALF (owner, 2026-12-23: it was promised C.OG, the desk's own forecaster and the owner, and had none of them).
//   records(...)    one row per record the desk ALREADY scores by rule, each beside its own benchmark. They are different kinds of thing (a trade, a side of a
//                   number, a line crossed), so they are never added together, never ranked and never enter the speakers' scoreboard.
//   cogFromLog(..)  C.OG's dated trades: the signal log (KV cog_signal_log, resolved against prices by server.js _cogResolveDay) and the days only
//                   cog-replication/FORWARD_LOG.md holds. A trade is his alert as sent; the result is a full-rules replay with costs, at our fill, not his account.
//   applyMarks / ownCalls   what the owner writes on the page: an outcome for an open call, and calls of his own. A written outcome in the file always wins.
// Two of our records are scored against a coin; the forecaster against its own promise. Nothing here is a claim of edge. Pure. Tested in oracleRecords.test.mjs.
import { callId, parseCheckBy } from './oracleLedger.js';

export const KV_KEY = 'oracle_ledger_v1', MARKS = ['right', 'wrong', 'other'], THIN = 30;
const fin = v => typeof v === 'number' && Number.isFinite(v), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null), str = v => (typeof v === 'string' ? v : v == null ? '' : String(v));
/** 95% Wilson interval for k of n. */
export function wilson(k, n) { if (!(n > 0)) return { lo: null, hi: null }; const z = 1.96, p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), w = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)); return { lo: r3(Math.max(0, (c - w) / d)), hi: r3(Math.min(1, (c + w) / d)) }; }

/** The forward log's rows with a direction from him: [{ date, dir, written }] (written: 'loss' only when the row says he was stopped out). */
export function parseForwardLog(text) {
  const out = []; for (const line of str(text).split(/\r?\n/)) { const c = line.split('|').map(s => s.trim()); if (c.length < 10 || !/^\d{4}-\d{2}-\d{2}$/.test(c[1])) continue; const dir = /\*\*\s*(LONG|SHORT)\b/.exec(c[7])?.[1]; if (dir) out.push({ date: c[1], dir, written: /\b(he|his)\b[^|]*\bstopped out\b/i.test(c[9]) ? 'loss' : null }); }
  return out;
}
export function cogFromLog(entries, forwardText = '') {
  const by = new Map();
  for (const e of Array.isArray(entries) ? entries : []) { if (e?.entry?.action !== 'TRADE' || !['LONG', 'SHORT'].includes(e.entry.direction) || !/^\d{4}-\d{2}-\d{2}$/.test(e.date ?? '')) continue; const o = e.outcome, v = o?.account_return_pct; by.set(e.date, { date: e.date, dir: e.entry.direction, at: e.entry.t ?? null, ret: fin(v) ? v : null, move: fin(o?.net_move_pct) ? o.net_move_pct : null, exit: o?.exit_reason ?? null, assumed: !!o?.close_time_assumed, from: 'log' }); }
  for (const f of parseForwardLog(forwardText)) if (!by.has(f.date)) by.set(f.date, { date: f.date, dir: f.dir, at: null, ret: null, move: null, exit: f.written === 'loss' ? 'STOP' : null, written: f.written, from: 'notes' });
  return [...by.values()].sort((a, b) => b.date.localeCompare(a.date));
}
const rate = (id, who, what, k, n, bench, benchLabel, x = {}) => ({ id, who, what, n, k, rate: n ? r3(k / n) : null, ...wilson(k, n), bench, benchLabel, thin: n < (x.min ?? THIN), min: x.min ?? THIN, unit: x.unit ?? 'calls', ...x });

/** x = { cog: cogFromLog rows, release: [{ result, modelResult, day, event, call, key }], game: evidenceGame tally, fcard: forecastScorecard summarise() }. A missing source is left out of `rows` and named in `missing`. */
export function records(x = {}) {
  const rows = [], missing = [];
  if (Array.isArray(x.cog)) {
    const won = x.cog.filter(t => t.ret != null && t.ret > 0).length, done = x.cog.filter(t => t.ret != null || t.written).length, a = x.cog.map(t => t.ret).filter(fin);
    rows.push(rate('cog', 'C.OG', 'His dated Nasdaq trades', won, done, 0.586, 'the win rate he publishes', { unit: 'trades', open: x.cog.length - done, avg: a.length ? r3(a.reduce((s, v) => s + v, 0) / a.length) : null, avgN: a.length, trades: x.cog.slice(0, 60), link: 'cog-signal-log.html',
      note: 'His alerts as logged by us, replayed on real prices with costs from the next five-minute bar, at the size his own stop and risk imply. Only the days somebody logged, so not a fair sample of his record. A win rate alone says nothing about profit: his published wins are bigger than his losses.' }));
  } else missing.push('C.OG signal log');
  if (Array.isArray(x.release)) {
    const s = x.release.filter(c => c.result === 'hit' || c.result === 'miss'), m = x.release.filter(c => c.modelResult === 'hit' || c.modelResult === 'miss');
    rows.push(rate('release', 'You', 'Higher or lower than forecast, called before the release', s.filter(c => c.result === 'hit').length, s.length, 0.5, 'a coin', { link: 'today.html', push: x.release.filter(c => c.result === 'push').length, open: x.release.filter(c => !c.result).length, model: m.length ? { k: m.filter(c => c.modelResult === 'hit').length, n: m.length } : null,
      note: 'The side of the forecast you picked before the number came out. A number exactly on forecast counts for neither side. Calls close at the release.' }));
  } else missing.push('your release calls');
  if (x.game && fin(x.game.n)) rows.push(rate('game', 'You', 'Guessing a study’s verdict before seeing it', x.game.hits, x.game.n, x.game.benchmark?.accuracy ?? null, x.game.benchmark ? `always saying “${x.game.benchmark.word}”` : null, { unit: 'guesses', link: 'evidence-game.html', note: 'From Believe It or Bin It. It measures your judgement of evidence, not of markets.' })); else missing.push('your Believe It or Bin It record');
  const d = x.fcard?.daily?.ivadj ?? x.fcard?.daily?.plain ?? null;
  if (d && fin(d.hl?.[1])) {
    const s = x.fcard.sessions ?? 0; rows.push({ id: 'forecast', who: 'Your forecaster', what: 'Days whose range passed the p75 line', n: s, k: null, rate: r3(d.hl[1]), lo: null, hi: null, bench: 0.25, benchLabel: 'what the line promises', thin: s < 15, min: 15, unit: 'sessions', link: 'daily-plan.html', closer: true, markets: d.n, p50: r3(d.hl[0]), p90: r3(d.hl[2]),
      note: `The p75 line should be passed on 25% of days: more means the lines are too tight, less too wide. Counted over ${d.n} market-days, but markets move together, so the honest sample is the ${s} sessions. It forecasts how far, never which way.` });
  } else missing.push('the forecaster’s scorecard');
  return { rows, missing };
}

/** The owner's marks on open calls: { [id]: { status, note, at } }. A call whose file already has an outcome keeps the file's. */
export function applyMarks(calls, marks = {}) { return (calls ?? []).map(c => { const m = marks?.[c.id]; return m && MARKS.includes(m.status) && c.status === 'open' ? { ...c, status: m.status, outcomeText: str(m.note).trim() || `Marked ${m.status} on this page.`, outcomeLabel: m.status === 'other' ? 'Other' : null, marked: m.at ?? true } : c; }); }
const LIMIT = { speaker: 60, call: 400, checkBy: 60, level: 120, note: 400 }, clean = (v, n) => str(v).replace(/\s+/g, ' ').trim().slice(0, n);
/** A new call from the page's form, checked. { ok, call } or { ok: false, error }. The date is today's: a call is logged when it is made, never back-dated. */
export function newCall(body, today) {
  const speaker = clean(body?.speaker, LIMIT.speaker) || 'You', call = clean(body?.call, LIMIT.call), checkBy = clean(body?.checkBy, LIMIT.checkBy), by = parseCheckBy(checkBy), iso = typeof by === 'string' ? by : by?.date ?? null;
  if (call.length < 8) return { ok: false, error: 'write the call: which market, which way or what level' }; if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return { ok: false, error: 'give a check-by date (year-month-day), so it can be scored' }; if (iso < today) return { ok: false, error: 'the check-by date has already passed' };
  return { ok: true, call: { id: callId('own', speaker, today, call), speaker, call, checkBy: iso, level: clean(body?.level, LIMIT.level) || null, date: today } };
}
export const ownCalls = list => (list ?? []).map(c => ({ id: c.id, source: 'own', file: null, speaker: c.speaker, speakers: [c.speaker], speakerName: c.speaker, date: c.date, dateApprox: false, call: c.call, checkBy: c.checkBy, checkByDate: c.checkBy, levelAtCall: c.level ?? null, outcomeText: null, outcomeLabel: null, status: 'open', own: true }));
/** One write applied to the stored document: { op: 'add' | 'mark' | 'unmark' | 'remove', ... }. Returns { ok, doc } or { ok: false, error }. */
export function applyOp(doc, op, { today, now, known = null }) {
  const d = { v: 1, calls: Array.isArray(doc?.calls) ? doc.calls : [], marks: doc?.marks && typeof doc.marks === 'object' ? doc.marks : {} }, id = str(op?.id);
  if (op?.op === 'add') { const n = newCall(op, today); if (!n.ok) return n; if (d.calls.some(c => c.id === n.call.id)) return { ok: false, error: 'that call is already on file' }; return { ok: true, doc: { ...d, calls: [...d.calls, { ...n.call, at: now }] } }; }
  if (op?.op === 'mark') { if (!MARKS.includes(op.status)) return { ok: false, error: 'mark it right, wrong or other' }; if (known && !known.has(id)) return { ok: false, error: 'no such open call' }; return { ok: true, doc: { ...d, marks: { ...d.marks, [id]: { status: op.status, note: clean(op.note, LIMIT.note) || null, at: now } } } }; }
  if (op?.op === 'unmark') { const { [id]: _gone, ...marks } = d.marks; return { ok: true, doc: { ...d, marks } }; }
  if (op?.op === 'remove') { const c = d.calls.find(q => q.id === id); if (!c) return { ok: false, error: 'only calls added on this page can be removed' }; if (c.date !== today) return { ok: false, error: 'a call can be removed only on the day it was logged: after that it stands' }; return { ok: true, doc: { ...d, calls: d.calls.filter(q => q.id !== id) } }; }
  return { ok: false, error: 'unknown request' };
}
