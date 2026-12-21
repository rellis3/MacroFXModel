// js/core/stateContract.js: CORE BRAIN, the contract every STATE ENGINE follows (plans/STATE_ENGINES_SPEC.md section 3; owner 2026-12-21:
// "start the state engines build with the risk appetite pilot").
//
// A state engine is a layer 3 dataset that answers one question about the market with ONE WORD, the components behind it, the window of every
// percentile, the Evidence Book verdicts on that state as a signal, and what would falsify the read. It DESCRIBES. No field says what happens next.
// This file holds what the engines share: the data block's shape and its checker, the daily write-once record (key, window, the compact row), and
// the "last changed" read over the saved days. Pure: no fetch, no clock (now is passed in). Tested in js/core/stateContract.test.mjs.

export const VERSION = 'state-contract-2';   // 2: items (a state per bank, currency or market) beside the headline
export const CONSTRUCTIONS = ['market-prices', 'macro-data', 'mixed'];

/** The daily save (spec section 5, owner decision 3 still open: one save after the US close; a morning save can be added per engine).
 *  Write-once per London weekday inside the window; a late run is not stored, the day is simply missing (history is never back-dated). */
export const SAVE = { hour: 22, minute: 30, untilHour: 23, untilMinute: 30, keep: 4000 };
const KEY = e => String(e).replace(/^state-/, '').replace(/-/g, '_');
export const recordKey = (engine, date) => `core_state_${KEY(engine)}_${date}`;
export const indexKey = engine => `core_state_${KEY(engine)}_index`;
export const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''));

const fin = Number.isFinite;

/**
 * The data block of a state engine. words: the engine's fixed list (state must be one of them, or null when withheld).
 * components: [{ id, name, value, state, window, asOf, source, held, ... }]; evidence: [{ id, verdict }]; changed: { from, on } | null.
 * items (optional): one state per bank, currency or market, [{ id, name, state, changed, components[] }], each state from itemWords. An engine whose
 * question has no single answer (what is priced for EACH central bank) carries a null headline state and says so in `scope`.
 */
export function stateData({ words, state, score = null, scale = null, components = [], changed = null, windows = {}, evidence = [], falsifier, construction, items = null, itemWords = null, scope = 'headline', extra = {} }) {
  const data = { state: state ?? null, words: [...words], score: fin(score) ? score : null, scale, scope, components,
    disagree: disagreeing(state, components), changed, ...(items ? { itemWords: [...(itemWords ?? words)], items } : {}), windows, evidence, falsifier, construction, ...extra };
  const p = checkState(data);
  if (p.length) throw new Error(`state contract: ${p.join('; ')}`);
  return data;
}

/** Components whose own state word is the opposite of the headline (the first and last word of the engine's list are its two poles). */
export function disagreeing(state, components) {
  const mid = w => /^neutral$/i.test(String(w));
  return state == null || mid(state) ? [] : (components ?? []).filter(c => c.held !== false && c.state != null && c.state !== state && !mid(c.state)).map(c => c.id);
}

/** The problems with a state data block ([] = fine). */
export function checkState(d) {
  const p = [];
  if (!d || typeof d !== 'object') return ['not an object'];
  if (!Array.isArray(d.words) || d.words.length < 2) p.push('words: the engine\'s fixed list of state words');
  else if (d.state != null && !d.words.includes(d.state)) p.push(`state "${d.state}" is not one of ${d.words.join(' | ')}`);
  const comps = (list, where) => {
    if (!Array.isArray(list)) return p.push(`${where}components must be an array`);
    for (const c of list) {
      if (!c?.id || !c?.name) p.push(`${where}a component needs id and name`);
      else if (c.held !== false && !c.asOf) p.push(`${where}component ${c.id}: a held component needs asOf`);
      else if (c.held !== false && !c.window) p.push(`${where}component ${c.id}: needs its window (the lookback it is measured over)`);
      else if (c.held === false && !c.why) p.push(`${where}component ${c.id}: a missing component says why`);
    }
  };
  comps(d.components, '');
  if (!['headline', 'per-item'].includes(d.scope)) p.push('scope must be headline or per-item');
  if (d.items != null) {
    if (!Array.isArray(d.items) || !Array.isArray(d.itemWords)) p.push('items needs an array and itemWords');
    else for (const it of d.items) {
      if (!it?.id || !it?.name) { p.push('an item needs id and name'); continue; }
      if (it.state != null && !d.itemWords.includes(it.state)) p.push(`item ${it.id}: state "${it.state}" is not one of ${d.itemWords.join(' | ')}`);
      comps(it.components ?? [], `item ${it.id}: `);
    }
  } else if (d.scope === 'per-item') p.push('a per-item engine needs items');
  if (!Array.isArray(d.evidence)) p.push('evidence must be an array of { id, verdict }');
  if (typeof d.falsifier !== 'string' || d.falsifier.length < 20) p.push('falsifier: say what would make this read wrong');
  if (!CONSTRUCTIONS.includes(d.construction)) p.push(`construction must be one of ${CONSTRUCTIONS.join(' | ')}`);
  if (d.changed != null && !(isDate(d.changed.on) && 'from' in d.changed)) p.push('changed must be { from, on: YYYY-MM-DD } or null');
  return p;
}

/** Is `now` inside the save window of `date`? londonMs(date, hour, minute) is the server's own London-time helper, passed in. */
export function inSaveWindow(now, date, londonMs, save = SAVE) {
  return now >= londonMs(date, save.hour, save.minute) && now < londonMs(date, save.untilHour, save.untilMinute);
}

/** The compact day record saved write-once: enough to answer "what was the state that day, and why", not the whole envelope. */
export function dayRecord(env, date, now) {
  const d = env?.data ?? {};
  return { date, engine: env?.dataset ?? null, version: env?.version ?? null, contract: VERSION, savedAt: new Date(now).toISOString(), asOf: env?.asOf ?? null,
    stale: !!env?.stale, staleWhy: env?.staleWhy ?? null, quality: env?.quality?.status ?? null, backfilled: false,
    state: d.state ?? null, score: d.score ?? null, disagree: d.disagree ?? [],
    components: (d.components ?? []).map(c => ({ id: c.id, value: c.value ?? null, state: c.state ?? null, asOf: c.asOf ?? null, held: c.held !== false })),
    ...(d.items ? { items: d.items.map(it => ({ id: it.id, state: it.state ?? null, score: it.score ?? null,
      components: (it.components ?? []).map(c => ({ id: c.id, value: c.value ?? null, state: c.state ?? null, asOf: c.asOf ?? null, held: c.held !== false })) })) } : {}),
    ...(d.record ?? {}) };
}
/** The index row for a day record. */
export const indexRow = rec => ({ date: rec.date, state: rec.state, score: rec.score, quality: rec.quality, version: rec.version,
  ...(rec.items ? { items: Object.fromEntries(rec.items.map(it => [it.id, it.state])) } : {}) });
/** Insert or replace a row, dates ascending, newest `keep` kept. */
export function mergeIndex(index, row, keep = SAVE.keep) {
  const rows = (Array.isArray(index) ? index : []).filter(r => r && r.date !== row.date);
  rows.push(row);
  rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return rows.slice(-keep);
}

/** When the state word last changed, from the saved days (rows ascending) and today's word: { from, on } or null (no change on record). */
export function lastChange(index, today, state) {
  const rows = (Array.isArray(index) ? index : []).filter(r => r && isDate(r.date) && r.date < today && r.state != null).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (state == null || !rows.length) return null;
  let on = null, cur = state, curDate = today;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].state !== cur) return { from: rows[i].state, on: curDate };
    curDate = rows[i].date;
  }
  return on;
}

/** Rows of the index inside [from, to] (inclusive, YYYY-MM-DD; either may be empty). */
export function historySlice(index, from, to) {
  return (Array.isArray(index) ? index : []).filter(r => r && (!isDate(from) || r.date >= from) && (!isDate(to) || r.date <= to));
}

/** lastChange for one item: the saved days' rows carry items as { id: state }. */
export function lastItemChange(index, today, id, state) {
  return lastChange((Array.isArray(index) ? index : []).filter(r => r?.items && id in r.items).map(r => ({ date: r.date, state: r.items[id] })), today, state);
}
