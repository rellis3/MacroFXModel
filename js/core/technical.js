// js/core/technical.js: CORE BRAIN, layer 3. THE FRAME FOR TECHNICAL ENGINES (owner 2026-12-24: "build the technical engine but build in a way it can be one of many engines").
//
// One engine = one file that answers one question about each market in its own fixed words. This frame gives every engine the same things, so a new one brings only its idea:
//   - ONE BAR FEED. Each market's 1-minute bars are pulled once and handed to every bar engine, one closed bar at a time, with the volatility known before that day.
//   - A SMALL SAVED STATE. No engine reloads history after a restart. A lost or outdated book starts from js/core/technicalSeed.json and catches up.
//   - ONE ANSWER SHAPE. The state contract (js/core/stateContract.js): words, components, evidence, falsifier, the daily write-once record, history.
//   - ONE BOARD (dataset `technical`): every engine's read of a market side by side. It never adds them up: agreement between reads is not a signal until a test says so.
//
// TO ADD AN ENGINE (plans/TECHNICAL_ENGINE_PLAN.md section 9): 1) js/core/tech<Name>.js exporting ENGINE; 2) add it to ENGINES below; 3) its entry in js/core/registry.js and _coreQualityStores.
// A bar engine also needs `python scripts/technical/build_seed.py`. The feed, routes and daily save run over ENGINES by themselves.
//   kind 'bars': init() -> state; step(state, bar, { sigma, day }); read(state, ctx) -> { state, components, line }; stateVersion (raise it when the state's shape or rule changes)
//   kind 'core': reads: [core datasets]; read(inputs, ctx) -> the same
// Pure: no fetch, no clock. Tested in js/core/technical.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { stateData, lastItemChange } from './stateContract.js';
import { tradingDay, dailySigmas } from './swings.js';
import { ENGINE as STRUCTURE } from './techStructure.js';
import { ENGINE as ROOM } from './techRoom.js';

export const DATASET = 'technical', VERSION = 'core-tech-1', BOOK_V = 1;
export const ENGINES = [STRUCTURE, ROOM];
export const byId = id => ENGINES.find(e => e.id === id || e.id === `tech-${id}`) ?? null;
const DAYS_KEPT = 45, REAL_DAY = 60, TICK_STALE_MIN = 20, BAR_STALE_H = 3;
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** The problems with an engine's definition ([] = it fits the frame). */
export function checkEngine(e) {
  const p = [], need = (ok, m) => { if (!ok) p.push(`${e?.id ?? 'engine'}: ${m}`); };
  need(/^tech-[a-z][a-z-]*$/.test(e?.id ?? ''), 'id must be tech-<name>'); need(e?.version && e?.name, 'needs a version and a name');
  need(/\?$/.test(e?.question ?? ''), 'question: the one question it answers, ending in ?'); need(Array.isArray(e?.words) && e.words.length >= 2, 'words: its fixed list');
  need(Array.isArray(e?.evidence) && e.evidence.length, 'evidence: what the ledger says about this read (an untested read says so in its notes and lists the nearest test)');
  need(typeof e?.falsifier === 'string' && e.falsifier.length >= 20, 'falsifier'); need(typeof e?.read === 'function', 'read()');
  if (e?.kind === 'bars') need(typeof e.init === 'function' && typeof e.step === 'function' && Number.isInteger(e.stateVersion), 'a bar engine needs init(), step() and a whole-number stateVersion');
  else need(e?.kind === 'core' && Array.isArray(e.reads) && e.reads.length, 'kind is bars, or core with the datasets it reads');
  return p;
}

// ── the bar feed ──
export const barEngines = (engines = ENGINES) => engines.filter(e => e.kind === 'bars');
export const newMarket = (engines = ENGINES) => ({ last: null, close: null, day: null, sigma: null, days: [], eng: Object.fromEntries(barEngines(engines).map(e => [e.id, { v: e.stateVersion, s: e.init() }])) });
/** Does this saved market carry every bar engine at its current stateVersion? If not it restarts from the seed. */
export const fits = (m, engines = ENGINES) => !!m && fin(m.last) && Array.isArray(m.days) && barEngines(engines).every(e => m.eng?.[e.id]?.v === e.stateVersion);

/** Closed 1-minute bars { t, h, l, c } (t in seconds, ascending) into a market, changed in place. A bar already seen is skipped, so an overlap is harmless. Returns bars used. */
export function feedBars(m, bars, engines = ENGINES) {
  const list = barEngines(engines); let used = 0;
  for (const b of bars) {
    if (!(b.t > (m.last ?? -Infinity)) || ![b.h, b.l, b.c].every(v => v > 0) || b.h < b.l) continue;
    const day = tradingDay(b.t);
    if (day !== m.day) {
      m.day = day; m.days.push({ day, n: 0, close: b.c }); if (m.days.length > DAYS_KEPT) m.days.shift();
      // the new day is taken as a real one: whether it ends with under an hour of bars cannot be known at its first bar. dailySigmas never uses the day's own close.
      m.sigma = dailySigmas(m.days.map((d, i) => (i === m.days.length - 1 ? { ...d, n: REAL_DAY } : d))).get(day) ?? null;
    }
    const d = m.days[m.days.length - 1]; d.n++; d.close = b.c; m.last = b.t; m.close = b.c; used++;
    for (const e of list) e.step(m.eng[e.id].s, b, { sigma: m.sigma, day });
  }
  return used;
}

/** The book to start from: the saved one, with any market that is missing, damaged or on an old engine version taken from the seed. */
export function startBook(saved, seed, engines = ENGINES) {
  const markets = {}, from = {}, ok = saved?.v === BOOK_V;
  for (const k of new Set([...Object.keys(seed?.markets ?? {}), ...(ok ? Object.keys(saved.markets ?? {}) : [])])) {
    const a = ok ? saved.markets?.[k] : null, b = seed?.v === BOOK_V ? seed.markets?.[k] : null, m = fits(a, engines) ? a : fits(b, engines) ? b : null;
    if (m) { markets[k] = structuredClone(m); from[k] = m === a ? 'saved' : 'seed'; }
  }
  return { v: BOOK_V, at: ok ? saved.at ?? null : null, markets, from };
}

// ── the answers ──
const isoS = t => (fin(t) ? new Date(t * 1000).toISOString() : null);
export const QUALITY = [
  { id: 'price', what: 'the market has a price', fail: 'none (withheld)' },
  { id: 'bars', what: `while markets are open the newest bar is under ${BAR_STALE_H} hours old`, warn: 'older: the market is shut, on a holiday, or still catching up' },
  { id: 'engine', what: 'the engine\'s own check of its state', fail: 'it failed (withheld)' },
];

/** One engine's answer for every market, in the core envelope and the state contract. inputs[MARKET]: a core engine's slice. index: its saved days. */
export function coreStore(engine, { book, inputs = {}, index = [] } = {}, now, today, { open = true, londonMin = 0 } = {}) {
  const items = [], q = {};
  for (const [id, m] of Object.entries(book?.markets ?? {})) {
    const asOf = isoS(m.last), ageH = (now / 1000 - m.last) / 3600, bad = engine.kind === 'bars' ? engine.problems?.(m.eng[engine.id].s, { last: m.last }) ?? null : null;
    q[id] = Q.item([Q.rule('price', m.close > 0, 'fail', 'no price'), Q.rule('bars', !open || ageH < BAR_STALE_H, 'warn', `newest bar ${ageH.toFixed(1)} hours old`), Q.rule('engine', !bad, 'fail', bad)]);
    let r; try { r = q[id].status === 'fail' ? { state: null, components: [], line: null } : engine.read(engine.kind === 'bars' ? m.eng[engine.id].s : inputs[id] ?? {}, { market: id, price: m.close, asOf, ageMin: ageH * 60, londonMin, sigma: m.sigma }); }
    catch (e) { q[id] = Q.item([Q.res('engine', 'fail', e.message)]); r = { state: null, components: [], line: null }; }
    items.push({ id, name: id, state: r.state, changed: lastItemChange(index, today, id, r.state), price: m.close, asOf, dayMovePct: fin(m.sigma) ? Math.round(m.sigma * 1e4) / 100 : null, line: r.line, components: r.components });
  }
  const tickMin = book?.at ? (now - Date.parse(book.at)) / 6e4 : null, stale = !items.length || (open && !(tickMin < TICK_STALE_MIN)), newest = items.map(i => i.asOf).filter(Boolean).sort().at(-1) ?? null;
  return envelope(engine.id, { ok: items.length > 0, version: engine.version, builtAt: new Date(now).toISOString(), asOf: newest, stale, staleWhy: stale ? (!items.length ? 'no market is loaded yet' : tickMin == null ? 'the bar feed has not run since the start' : `the bar feed last ran ${Math.round(tickMin)} minutes ago`) : null, quality: Q.summarise(q, { now }),
    sources: [{ id: 'oanda-m1', label: 'OANDA 1-minute mid bars, one shared feed', asOf: newest }, ...(engine.reads ?? []).map(id => ({ id, label: `core dataset ${id}` }))],
    data: stateData({ words: engine.words, state: null, scope: 'per-item', items, itemWords: engine.words, windows: engine.windows ?? {}, evidence: engine.evidence, falsifier: engine.falsifier, construction: 'market-prices', extra: { question: engine.question } }),
    notes: ['Description only: it says what price has done and what is near, never which way it goes next.', ...(engine.notes ?? [])] });
}

/** The board: every engine's read of each market, side by side. envs: { [engine id]: its coreStore answer }. No total, no vote. */
export function board(envs, now) {
  const markets = {}, list = ENGINES.filter(e => envs[e.id]);
  for (const e of list) for (const it of envs[e.id].data?.items ?? []) (markets[it.id] ??= { price: it.price, asOf: it.asOf, reads: {} }).reads[e.id] = { state: it.state, line: it.line };
  const late = list.filter(e => envs[e.id].stale), n = Object.keys(markets).length;
  return envelope(DATASET, { ok: n > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: list.map(e => envs[e.id].asOf).filter(Boolean).sort().at(-1) ?? null, stale: late.length > 0, staleWhy: late.length ? late.map(e => `${e.name}: ${envs[e.id].staleWhy}`).join('; ') : null,
    sources: list.map(e => ({ id: e.id, label: e.name, asOf: envs[e.id].asOf })), data: { n, engines: list.map(e => ({ id: e.id, name: e.name, question: e.question, words: e.words, evidence: e.evidence })), markets },
    notes: ['The reads are listed side by side and never added up. Agreement between them has not passed a test (dbp-without-v1, mtf-structure-swing).'] });
}
