// js/helixLiveRecorder.js: HELIX LIVE'S LOG OF THE DAY, kept on the server (service helixLiveLog; owner, 2026-12-23), so the timeline is complete whoever is
// watching and the scorecard fills while nobody is. Each pass reads the live layer, the wire, the live scan, the option levels and (US hours) the stock tape,
// lets the pure detectors say what changed (js/terminal/helixLiveCore.js, helixLiveDesk.js) and the producer shape it (helixLiveProducer.js), and an hour later
// writes down what price did. No model call. Description only: the outcome is recorded beside a coin toss, never used to choose or time anything.
//   createRecorder(deps) -> { tick(), view(rev) }
//   deps = { market(), news(), scan(), bars(inst), usual(inst, atSec), oi(), stocks(), get(key), put(key, text), now() }
// KV: helix_live_day_<London date> (the day's items, written at most every 15 minutes), helix_live_score_v1 (the outcome rows, newest 6,000).
import * as H from './terminal/helixLiveCore.js';
import * as D from './terminal/helixLiveDesk.js';
import * as P from './terminal/helixLiveProducer.js';

const MIN = 60_000, SAVE_MS = 15 * MIN, MAX_ITEMS = 600, MAX_ROWS = 6000, SCORE_KEY = 'helix_live_score_v1';
export const dayKey = date => `helix_live_day_${date}`;
export const londonDate = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
/** 00:00 London on a date, in ms. */
export function londonMidnight(date) { const u = Date.parse(`${date}T00:00:00Z`), h = +new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/London' }).format(new Date(u)); return u - h * 3600e3; }
const slim = it => { const o = {}; for (const [k, v] of Object.entries(it)) if (v != null && v !== '' && k !== 'queuedAt') o[k] = v; return o; };

export function createRecorder(d) {
  const S = { date: null, items: [], rev: 0, day: null, rows: null, score: [], dirty: false, savedAt: 0, scoreDirty: false, running: false, at: null };
  const fresh = () => ({ snap: null, scan: null, stocks: null, seenM: {}, seenN: {}, seenD: {}, seenS: {}, first: true, prod: P.freshState() });
  const soft = async (name, f) => { try { return await f(); } catch (e) { console.warn(`[helix-live] ${name}:`, e.message); return null; } };
  const read = async k => { const raw = await d.get(k); return raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null; };
  const add = it => { const i = S.items.findIndex(x => x.id === it.id), v = { ...slim(it), rev: ++S.rev }; if (i >= 0) S.items[i] = { ...S.items[i], ...v }; else S.items.push(v); if (S.items.length > MAX_ITEMS) S.items.shift(); S.dirty = true; };
  async function save(force = false) {
    const t = d.now(); if (!S.date || (!force && t - S.savedAt < SAVE_MS)) return;
    if (S.dirty) { await d.put(dayKey(S.date), JSON.stringify({ date: S.date, savedAt: new Date(t).toISOString(), items: S.items })); S.dirty = false; }
    if (S.scoreDirty) { await d.put(SCORE_KEY, JSON.stringify({ v: 1, rows: S.rows })); S.scoreDirty = false; }
    S.savedAt = t;
  }
  async function tick() {
    if (S.running) return { ok: false, why: 'already running' }; S.running = true;
    try {
      const t = d.now(), date = londonDate(t);
      if (S.rows == null) { const s = await read(SCORE_KEY); S.rows = Array.isArray(s?.rows) ? s.rows : []; S.score = P.tally(S.rows); }   // a failed read throws: the pass stops before it could write an empty record over a full one
      if (S.date !== date) { if (S.date) await save(true); const old = await read(dayKey(date)); S.items = (old?.items ?? []).map(i => ({ ...i, rev: ++S.rev })); S.date = date; S.day = fresh(); S.savedAt = t; S.dirty = false; }
      const Y = S.day, [snap, wire, scan, oi, stocks] = await Promise.all([soft('live layer', d.market), soft('wire', d.news), soft('scan', d.scan), soft('option levels', d.oi), soft('stocks', d.stocks)]), from = londonMidnight(date), ev = [], has = new Set(S.items.map(i => i.id));
      const put = (e, item) => { if (item) ev.push({ e, item }); }, live = snap?.ok && snap.markets && snap.date === date && snap.open !== false;
      if (live) { const r = H.detect(Y.snap, snap, Y.seenM, t); Y.seenM = r.seen;
        for (const e of r.events) put(e, H.lineFor(e, snap));
        if (!Y.snap) for (const q of snap.reactions ?? []) { const e = { id: `rel|${q.ccy}|${q.event}|${q.ms}`, at: q.ms, kind: 'release', pri: H.PRI.release, ccy: q.ccy, data: { ...q } }; if (q.ms >= from && !has.has(e.id)) add({ ...H.lineFor(e, snap), at: q.ms, fam: 'data', earlier: true }); }
        Y.snap = snap; }
      if (Array.isArray(wire)) { const r = H.detectNews(wire.filter(h => h.ms >= from), Y.seenN, t, { first: Y.first, freshMin: 1e6 }); Y.seenN = r.seen; for (const e of r.events) if (!has.has(e.id)) { const item = { ...H.lineFor(e, snap), fam: 'news' }; if (Y.first && t - e.at > 10 * MIN) add({ ...item, earlier: true }); else put(e, item); } Y.first = false; }
      if (scan?.ok && live) { const r = D.detectScan(Y.scan, scan, oi, Y.seenD, t); Y.seenD = r.seen; Y.scan = scan; for (const e of r.events) put(e, D.deskLine(e)); }
      if (stocks?.ok) { const r = D.detectStocks(Y.stocks, stocks, Y.seenS, t); Y.seenS = r.seen; Y.stocks = stocks; for (const e of r.events) put(e, D.deskLine(e)); }
      for (const x of ev) if (x.e.kind === 'release') x.item.at = x.e.data.ms;
      const r = P.produce(ev, Y.prod, t, { scan: scan?.ok ? scan : null }); Y.prod = r.state; for (const it of [...r.items, ...r.updates]) add({ ...it, fam: P.famOf(it) });
      let scored = 0;   // the hour after, once
      for (const it of S.items) { const k = it.inst ?? it.focus; if (it.o || it.earlier || it.kind === 'ccy' || !k || t - it.at < 65 * MIN || t - it.at > 4 * 60 * MIN) continue; const o = P.outcomeOf(it, d.bars(k), d.usual(k, Math.floor(it.at / 1000)), t); if (!o) continue; add({ ...it, o }); S.rows.push(P.rowOf(it, o)); scored++; }
      if (scored) { if (S.rows.length > MAX_ROWS) S.rows = S.rows.slice(-MAX_ROWS); S.score = P.tally(S.rows); S.scoreDirty = true; }
      S.at = new Date(t).toISOString(); await save(); return { ok: true, added: r.items.length, scored };
    } finally { S.running = false; }
  }
  /** What a page needs: the items changed since `rev` (all of them for 0, or when the day has turned), and the scorecard. */
  function view(rev = 0, date = null) { const all = !(rev > 0) || rev > S.rev || (date && date !== S.date); return { ok: !!S.date, date: S.date, at: S.at, rev: S.rev, all, from: S.date ? londonMidnight(S.date) : null, items: all ? S.items : S.items.filter(i => i.rev > rev), score: S.score }; }
  return { tick, view, save };
}
